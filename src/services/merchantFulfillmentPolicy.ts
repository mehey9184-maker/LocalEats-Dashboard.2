export type FulfillmentSnapshot = {delivery_type?: unknown} | null | undefined;

export const isOrderDelivery = (order: FulfillmentSnapshot): boolean =>
  order?.delivery_type === "delivery";

export const isOrderCollection = (order: FulfillmentSnapshot): boolean =>
  order?.delivery_type === "collection";

export const hasKnownOrderFulfillment = (order: FulfillmentSnapshot): boolean =>
  isOrderDelivery(order) || isOrderCollection(order);

export const orderFulfillmentLabel = (order: FulfillmentSnapshot): "Delivery" | "Collection" | "Unavailable" =>
  isOrderDelivery(order) ? "Delivery" : isOrderCollection(order) ? "Collection" : "Unavailable";
