import type { Cart, CartItem } from "@/lib/types";

const STORAGE_KEY = "momostation_guest_cart";

export type GuestCartLineInput = {
  product_id: number;
  name: string;
  image: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
};

function emptyCart(): Cart {
  return { items: [], total_quantity: 0, total_price: 0 };
}

function withTotals(items: CartItem[]): Cart {
  const total_quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const total_price = items.reduce((sum, item) => sum + item.line_total, 0);
  return { items, total_quantity, total_price };
}

export function readGuestCart(): Cart {
  if (typeof window === "undefined") return emptyCart();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return emptyCart();
    const items = parsed.map((item) => ({
      ...item,
      line_total: item.price * item.quantity,
    }));
    return withTotals(items);
  } catch {
    return emptyCart();
  }
}

function writeGuestCart(items: CartItem[]): Cart {
  const cart = withTotals(items);
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart.items));
  }
  return cart;
}

export function clearGuestCart(): Cart {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEY);
  }
  return emptyCart();
}

export function addGuestCartItem(input: GuestCartLineInput): Cart {
  const cart = readGuestCart();
  const existing = cart.items.find(
    (item) =>
      item.product_id === input.product_id &&
      item.size === input.size &&
      item.color === input.color,
  );
  let items: CartItem[];
  if (existing) {
    items = cart.items.map((item) =>
      item.id === existing.id
        ? {
            ...item,
            quantity: Math.min(20, item.quantity + input.quantity),
            line_total:
              item.price * Math.min(20, item.quantity + input.quantity),
          }
        : item,
    );
  } else {
    const next: CartItem = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      product_id: input.product_id,
      name: input.name,
      image: input.image,
      price: input.price,
      size: input.size,
      color: input.color,
      quantity: input.quantity,
      line_total: input.price * input.quantity,
    };
    items = [...cart.items, next];
  }
  return writeGuestCart(items);
}

export function updateGuestCartItem(itemId: number, quantity: number): Cart {
  const cart = readGuestCart();
  const items = cart.items
    .map((item) =>
      item.id === itemId
        ? {
            ...item,
            quantity,
            line_total: item.price * quantity,
          }
        : item,
    )
    .filter((item) => item.quantity > 0);
  return writeGuestCart(items);
}

export function removeGuestCartItem(itemId: number): Cart {
  const cart = readGuestCart();
  return writeGuestCart(cart.items.filter((item) => item.id !== itemId));
}

const GUEST_ORDER_TOKEN_KEY = "momostation_guest_order_token";

export function saveGuestOrderToken(orderId: number, token: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(`${GUEST_ORDER_TOKEN_KEY}:${orderId}`, token);
}

export function getGuestOrderToken(orderId: number): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(`${GUEST_ORDER_TOKEN_KEY}:${orderId}`);
}
