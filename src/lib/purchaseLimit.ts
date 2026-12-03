import type { Order } from "./types";

/** Buying this many units or more is refused (per member, or per guest email). */
export const PURCHASE_UNIT_LIMIT = 5;

export function isPurchaseLimitError(err: unknown): boolean {
  return err instanceof Error && err.message === "purchase_limit";
}

/** Units on orders that still count. Cancelled orders are left out. */
export function orderedUnits(orders: Order[]): number {
  return orders
    .filter((order) => order.status !== "cancelled")
    .reduce(
      (sum, order) => sum + order.items.reduce((line, item) => line + item.quantity, 0),
      0,
    );
}

export function overPurchaseLimit(already: number, adding: number): boolean {
  return already + adding >= PURCHASE_UNIT_LIMIT;
}
