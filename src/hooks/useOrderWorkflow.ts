import {hasKnownOrderFulfillment,isOrderCollection,isOrderDelivery} from "../services/merchantFulfillmentPolicy";
import React from "react";
import { toast } from "sonner";
import { MerchantApi, MerchantApiError } from "../services/MerchantApi";
import type { MenuItem, Order, OrderStatus, Shop } from "../types";

interface OrderWorkflowProps {
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  menuItems: MenuItem[];
  setMenuItems: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  currentShop: Shop | undefined;
  // Retained temporarily so existing call sites do not need a broad UI rewrite.
  // Authoritative order mutations no longer use this frontend database adapter.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  fetchOrders: () => void;
}

const asOrder = (value: Record<string, unknown>): Order => value as unknown as Order;

const displayWorkflowError = (error: unknown): void => {
  const message =
    error instanceof MerchantApiError || error instanceof Error
      ? error.message
      : "The order could not be updated.";
  toast.error(message);
};

export const useOrderWorkflow = ({
  orders,
  setOrders,
  fetchOrders,
}: OrderWorkflowProps) => {
  const replaceConfirmedOrder = (order: Record<string, unknown>): void => {
    const confirmed = asOrder(order);
    setOrders((current) =>
      current.map((candidate) =>
        String(candidate.id) === String(confirmed.id) ? confirmed : candidate,
      ),
    );
  };

  const updateOrderStatus = async (
    id: string,
    status: OrderStatus,
    _message?: string,
    _estimatedTime?: string,
  ) => {
    void _estimatedTime; // Legacy display hint is not an authoritative order write.
    try {
      const current=orders.find(order=>String(order.id)===String(id));
      if(!current)throw new MerchantApiError("Refresh the API orders before changing this order.",409);
      if(!hasKnownOrderFulfillment(current))throw new MerchantApiError("Fulfillment type is unavailable. Refresh this order; no action was saved.",409);
      if(isOrderCollection(current)){
        const action=status==="preparing" ? "accept" : status==="ready" ? "ready" : status==="cancelled" ? "reject" : status==="completed" ? "collect" : null;
        if(!action)throw new MerchantApiError("Unsupported pickup action.",409);
        const order=await MerchantApi.transitionPickupOrder(current as unknown as Record<string,unknown>,action, action==="reject" ? {reason:_message || ""} : {});
        replaceConfirmedOrder(order);await fetchOrders();return;
      }
      if (status === "preparing") {
        const order = await MerchantApi.transitionOrder(id, "accept");
        replaceConfirmedOrder(order);
        toast.success("Order accepted and moved to Preparing.");
      } else if (status === "ready" || String(status) === "ready_for_pickup") {
        const order = await MerchantApi.transitionOrder(id, "ready");
        replaceConfirmedOrder(order);
        toast.success(
          order.delivery_status === "finding_rider"
            ? "Order is ready. Approved riders can now claim it."
            : "Order is ready for customer pickup.",
        );
      } else {
        throw new MerchantApiError(
          "That order action is disabled until it has a dedicated server-authorized transition.",
          409,
        );
      }
      await fetchOrders();
    } catch (error) {
      displayWorkflowError(error);
      throw error;
    }
  };

  const requestRider = async (
    id: string,
    targetRiderId?: string,
    targetRiderName?: string,
    _targetRiderPhone?: string,
  ) => {
    void _targetRiderPhone;
    try {
      if(!isOrderDelivery(orders.find(order=>String(order.id)===String(id))))throw new MerchantApiError("Rider dispatch is available only for orders with persisted delivery_type=delivery. Refresh this order; no dispatch was attempted.",409);
      if (targetRiderId || targetRiderName) {
        throw new MerchantApiError(
          "Direct rider assignment is disabled until the server can verify the rider and shop pairing.",
          409,
        );
      }
      const order = await MerchantApi.transitionOrder(id, "ready");
      replaceConfirmedOrder(order);
      toast.success("Order is ready. Approved riders can now claim it.");
      await fetchOrders();
    } catch (error) {
      displayWorkflowError(error);
      throw error;
    }
  };

  const dispatchOrderToRider = async (
    _id: string,
    _riderId: string,
    _riderName?: string,
    _riderPhone?: string,
  ) => {
    void _id; void _riderId; void _riderName; void _riderPhone;
    const error = new MerchantApiError(
      "Rider assignment must be claimed through the LocalEats server and cannot be set by this screen.",
      409,
    );
    displayWorkflowError(error);
    throw error;
  };

  const convertOrderToPickup = async (_id: string) => {
    void _id;
    const error = new MerchantApiError(
      "Changing delivery type is disabled until a server-authorized conversion flow is available.",
      409,
    );
    displayWorkflowError(error);
    throw error;
  };

  const unassignRider = async (_id: string) => {
    void _id;
    const error = new MerchantApiError(
      "Rider reassignment requires a server-authorized transition.",
      409,
    );
    displayWorkflowError(error);
    throw error;
  };

  return {
    updateOrderStatus,
    requestRider,
    dispatchOrderToRider,
    convertOrderToPickup,
    unassignRider,
  };
};
