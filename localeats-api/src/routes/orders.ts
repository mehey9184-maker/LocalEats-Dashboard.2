import {assertPickupAdmission, canSubmitPickup} from "../middleware/controlledPickup.js";
import {assertPickupWritesDisabled} from "../middleware/pickupWriteGate.js";
import {assertDeliveryWritesEnabled} from "../middleware/launchCapabilityGate.js";
import { Router, type Response } from "express";
import { authenticateFirebase, type AuthenticatedRequest } from "../middleware/authenticateFirebase.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";
import {
  assertLifecycleTransition,
  OrderContractError,
} from "../orders/orderContract.js";
import {
  lifecycleStateFromOrder,
  lifecycleUpdateFor,
  orderRequiresDeliveryProof,
  SupabaseOrderRepository,
  type StoredOrder,
} from "../orders/orderService.js";
import { merchantCommandReceipt, commandPickup, createPickup, parsePickupInput, pickupPricing, pickupQuote } from "../orders/pickupService.js";
import { drainPickupPush } from "../orders/pickupPush.js";
import {tryMerchantPickupPush} from "../orders/merchantPush.js";
import { readCompleteMerchantInbox, MERCHANT_UNFINISHED_FILTER, MERCHANT_INBOX_RECENT_LIMIT } from "../orders/merchantInboxRead.js";
import { deriveDeliveryProof } from "../orders/deliveryProof.js";
import { customerHistoryBefore, CUSTOMER_HISTORY_PAGE_SIZE } from "../orders/customerHistory.js";

const router = Router();
const repository = new SupabaseOrderRepository(supabaseAdmin);

const withoutDeliveryProofState = (
  order: StoredOrder,
): Omit<
  StoredOrder,
  | "delivery_pin_hash"
  | "delivery_qr_hash"
  | "delivery_pin_failed_attempts"
  | "delivery_pin_locked_until"
> => {
  const {
    create_intent_hash: _intentHash,
    delivery_pin_hash: _pinHash,
    delivery_qr_hash: _qrHash,
    delivery_pin_failed_attempts: _pinAttempts,
    delivery_pin_locked_until: _pinLockedUntil,
    ...safeOrder
  } = order;
  // Sensitive fields are intentionally dropped from the outward response.
  void _intentHash; void _pinHash; void _qrHash; void _pinAttempts; void _pinLockedUntil;
  return safeOrder;
};

export const customerOrderResponse = (order: StoredOrder) => {
  const safeOrder = {
    ...withoutDeliveryProofState(order),
    is_delivery: order.delivery_type === "delivery",
    order_type: order.delivery_type,
  };
  if (!orderRequiresDeliveryProof(order) || typeof order.idempotency_key !== "string") return safeOrder;
  const proof = deriveDeliveryProof(order.idempotency_key, process.env.DELIVERY_PROOF_SECRET);
  return {
    ...safeOrder,
    delivery_confirmation: { pin: proof.pin, qr_token: proof.qr_token },
  };
};

const routeParam = (value: string | string[]): string =>
  Array.isArray(value) ? value[0] ?? "" : value;

const sendOrderError = (res: Response, error: unknown): void => {
  if (error instanceof OrderContractError) {
    res.status(error.status).json({ success: false, code: error.code, error: error.message });
    return;
  }
  console.error("Order API error");
  res.status(500).json({ success: false, code: "INTERNAL_ERROR", error: "Internal Server Error" });
};

router.post("/quote", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");

    const request = parsePickupInput(req.body,false);
    const quote = pickupQuote(await pickupPricing(repository,userId,request));
    const canSubmit = !req.authUser?.isAnonymous && canSubmitPickup({
      shop_id: request.input.shop_id,
      user_id: userId,
    });
    res.status(200).json({ success: true, quote: { ...quote, can_submit: canSubmit } });
  } catch (error) {
    sendOrderError(res, error);
  }
});

router.post("/", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");

    assertPickupWritesDisabled({delivery_type:"collection"});
    if(req.authUser?.isAnonymous)throw new OrderContractError(403,"REGISTERED_ACCOUNT_REQUIRED","Sign in with a registered account to order.");
    const request=parsePickupInput(req.body,true);
    const admission = {shop_id:request.input.shop_id,user_id:userId};
    assertPickupAdmission(admission, process.env, true);
    const result = await createPickup(supabaseAdmin, repository, userId, request, () => assertPickupAdmission(admission));
    // Creation is already committed. Never notify for an idempotent replay,
    // and never let provider outages turn a persisted order into checkout fail.
    if (!result.replayed) {
      await tryMerchantPickupPush({
        findOwner: async(shopId)=>{
          const {data,error}=await supabaseAdmin.from("shops").select("owner_id").eq("id",shopId).maybeSingle();
          return error ? null : typeof data?.owner_id==="string" ? data.owner_id : null;
        },
        findTokens: async(ownerUid)=>{
          const {data,error}=await supabaseAdmin.from("pickup_push_subscriptions")
            .select("fcm_token").eq("user_id",ownerUid).is("revoked_at",null).limit(5);
          return error ? [] : (data??[]).map(s=>s.fcm_token).filter((token):token is string=>typeof token==="string");
        }
      },{id:result.order.id,shop_id:String(result.order.shop_id),
         status:String(result.order.status),delivery_type:String(result.order.delivery_type)},false);
    }
    res.status(result.replayed ? 200 : 201).json({
      success: true,
      replayed: result.replayed,
      order: withoutDeliveryProofState(result.order),
    });
  } catch (error) {
    sendOrderError(res, error);
  }
});

router.get("/", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");

    const { data, error } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50);
    if (error) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Orders could not be loaded.");
    res.status(200).json({
      success: true,
      orders: (data ?? []).map((order) => customerOrderResponse(order as StoredOrder)),
    });
  } catch (error) {
    sendOrderError(res, error);
  }
});

router.get("/history", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");
    const before = customerHistoryBefore(req.query);
    let query = supabaseAdmin.from("orders").select("*").eq("user_id", userId).eq("delivery_type", "collection");
    if (before) query = query.or(before);
    const { data, error } = await query
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .limit(CUSTOMER_HISTORY_PAGE_SIZE + 1);
    if (error || !Array.isArray(data)) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Older orders could not be loaded.");
    res.json({
      success: true,
      orders: data.slice(0, CUSTOMER_HISTORY_PAGE_SIZE).map(order => customerOrderResponse(order as StoredOrder)),
      has_more: data.length > CUSTOMER_HISTORY_PAGE_SIZE,
    });
  } catch (error) {
    sendOrderError(res, error);
  }
});

router.get("/:id", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");

    const { data, error } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Order could not be loaded.");
    if (!data) throw new OrderContractError(404, "ORDER_NOT_FOUND", "Order not found.");
    let events: unknown[] = [];
    if (data.create_intent_hash != null) {
      const facts=await supabaseAdmin.from("pickup_order_events").select("id,kind,revision,occurred_at,details")
        .eq("order_id",data.id).order("revision",{ascending:true});
      if(facts.error) throw new OrderContractError(503,"DATABASE_UNAVAILABLE","Order history could not be loaded.");
      events=facts.data ?? [];
    }
    res.status(200).json({ success: true, order: customerOrderResponse(data as StoredOrder), events });
  } catch (error) {
    sendOrderError(res, error);
  }
});

router.post("/:id/cancel", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.authUser?.uid;
    if (!userId) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");
    const orderId = routeParam(req.params.id);
    const { data: existing, error: loadError } = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", userId)
      .maybeSingle();
    if (loadError) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Order could not be loaded.");
    if (!existing) throw new OrderContractError(404, "ORDER_NOT_FOUND", "Order not found.");
    if (existing.create_intent_hash != null || existing.delivery_type === "collection") {
      assertPickupAdmission(existing, process.env, true);
      assertPickupWritesDisabled({delivery_type:"collection"});
      const result=await commandPickup(supabaseAdmin,userId,orderId,"cancel",req.body);
      res.status(200).json({success:true,replayed:result.replayed,order:customerOrderResponse(result.order)});
      return;
    }
    assertDeliveryWritesEnabled(); // Non-pickup legacy mutations require a separate capability.
    if (lifecycleStateFromOrder(existing as StoredOrder) !== "pending") {
      throw new OrderContractError(
        409,
        "CANCELLATION_REQUIRES_SUPPORT",
        "Only pending orders can be cancelled immediately. Contact the shop for an accepted order.",
      );
    }
    const { data, error } = await supabaseAdmin
      .from("orders")
      .update({ status: "cancelled", delivery_status: "none", updated_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("user_id", userId)
      .eq("status", "pending")
      .eq("delivery_status", "none")
      .is("rider_id", null)
      .select("*")
      .maybeSingle();
    if (error) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Cancellation could not be saved.");
    if (!data) throw new OrderContractError(409, "ORDER_STATE_CHANGED", "The order changed before cancellation. Refresh and try again.");
    res.status(200).json({ success: true, order: customerOrderResponse(data as StoredOrder) });
  } catch (error) {
    sendOrderError(res, error);
  }
});

export const customerOrderRoutes = router;

export const merchantOrderRoutes = Router();

merchantOrderRoutes.get(
  "/",
  authenticateFirebase,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");

      const { data: shops, error: shopError } = await supabaseAdmin
        .from("shops")
        .select("id")
        .eq("owner_id", uid)
        .is("archived_at", null);
      if (shopError) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Shop ownership could not be verified.");
      const shopIds = (shops ?? []).map((shop) => String(shop.id));
      if (shopIds.length === 0) {
        res.status(200).json({ success: true, orders: [] });
        return;
      }

      const orders = await readCompleteMerchantInbox({
        recent: async () => {
          const { data, error } = await supabaseAdmin.from("orders")
            .select("*")
            .in("shop_id", shopIds)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(MERCHANT_INBOX_RECENT_LIMIT);
          if (error || !data) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Orders could not be loaded.");
          return data as StoredOrder[];
        },
        unfinishedPage: async (start, end) => {
          const { data, error } = await supabaseAdmin.from("orders")
            .select("*")
            .in("shop_id", shopIds)
            .or(MERCHANT_UNFINISHED_FILTER)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(start, end);
          if (error || !data) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Unfinished orders could not be verified.");
          return data as StoredOrder[];
        },
      }, shopIds);
      res.status(200).json({
        success: true,
        orders: orders.map((order) => withoutDeliveryProofState(order)),
      });
    } catch (error) {
      sendOrderError(res, error);
    }
  },
);

const loadMerchantOrder = async (uid: string, orderId: string): Promise<StoredOrder> => {
  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Order could not be loaded.");
  if (!order) throw new OrderContractError(404, "ORDER_NOT_FOUND", "Order not found.");

  const { data: shop, error: shopError } = await supabaseAdmin
    .from("shops")
    .select("id,owner_id")
    .eq("id", String(order.shop_id))
    .maybeSingle();
  if (shopError) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Shop ownership could not be verified.");
  if (!shop || shop.owner_id !== uid) {
    throw new OrderContractError(403, "FORBIDDEN", "This order does not belong to your shop.");
  }
  return order as StoredOrder;
};

const updateMerchantOrder = async (
  uid: string,
  orderId: string,
  action: "accept" | "ready",
  body: unknown,
): Promise<{order:StoredOrder;replayed?:boolean;command_receipt?:ReturnType<typeof merchantCommandReceipt>}> => {
  const order = await loadMerchantOrder(uid, orderId);
  if (order.create_intent_hash != null || order.delivery_type === "collection") {
    assertPickupAdmission(order, process.env, true);
    assertPickupWritesDisabled({delivery_type:"collection"});
    const result=await commandPickup(supabaseAdmin,uid,orderId,action,body);
    if (action === "ready") await drainPickupPush(supabaseAdmin,uid);
    return {order:result.order,replayed:result.replayed,command_receipt:merchantCommandReceipt(result)};
  }
  assertDeliveryWritesEnabled(); // Pickup activation must not activate legacy delivery.
  const current = lifecycleStateFromOrder(order);

  let update: Record<string, unknown>;
  if (action === "accept") {
    update = lifecycleUpdateFor(order, "preparing");
  } else {
    assertLifecycleTransition(current, "ready_for_pickup");
    const isDelivery = order.delivery_type === "delivery";
    if (isDelivery) assertLifecycleTransition("ready_for_pickup", "finding_rider");
    update = {
      status: "ready_for_pickup",
      delivery_status: isDelivery ? "finding_rider" : "none",
      updated_at: new Date().toISOString(),
    };
  }

  const query = supabaseAdmin
    .from("orders")
    .update(update)
    .eq("id", orderId)
    .eq("status", String(order.status))
    .is("rider_id", null);
  const { data, error } = order.delivery_status === null
    ? await query.is("delivery_status", null).select("*").maybeSingle()
    : await query.eq("delivery_status", String(order.delivery_status)).select("*").maybeSingle();
  if (error) throw new OrderContractError(503, "DATABASE_UNAVAILABLE", "Order state could not be saved.");
  if (!data) {
    throw new OrderContractError(409, "ORDER_STATE_CHANGED", "The order changed before this action completed. Refresh and try again.");
  }
  return {order:data as StoredOrder};
};

merchantOrderRoutes.post(
  "/:id/accept",
  authenticateFirebase,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");
      const result = await updateMerchantOrder(uid, routeParam(req.params.id), "accept", req.body);
      res.status(200).json({ ...result, success: true, order: withoutDeliveryProofState(result.order) });
    } catch (error) {
      sendOrderError(res, error);
    }
  },
);

merchantOrderRoutes.post(
  "/:id/ready",
  authenticateFirebase,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) throw new OrderContractError(401, "UNAUTHORIZED", "Authentication is required.");
      const result = await updateMerchantOrder(uid, routeParam(req.params.id), "ready", req.body);
      res.status(200).json({ ...result, success: true, order: withoutDeliveryProofState(result.order) });
    } catch (error) {
      sendOrderError(res, error);
    }
  },
);

for (const [path,action] of [["reject","reject"],["payment-confirmation","confirm_payment"],["collect","collect"]] as const) {
  merchantOrderRoutes.post(`/:id/${path}`,authenticateFirebase,async(req:AuthenticatedRequest,res:Response):Promise<void>=>{
    try {
      const uid=req.authUser?.uid;
      if (!uid) throw new OrderContractError(401,"UNAUTHORIZED","Authentication required.");
      assertPickupWritesDisabled({delivery_type:"collection"});
      const order=await loadMerchantOrder(uid,routeParam(req.params.id));
      assertPickupAdmission(order, process.env, true);
      const result=await commandPickup(supabaseAdmin,uid,routeParam(req.params.id),action,req.body);
      if (action==="collect") await drainPickupPush(supabaseAdmin,uid);
      res.status(200).json({success:true,replayed:result.replayed,command_receipt:merchantCommandReceipt(result),order:withoutDeliveryProofState(result.order)});
    } catch(error) { sendOrderError(res,error); }
  });
}
