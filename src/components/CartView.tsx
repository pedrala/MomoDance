"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { formatPrice, getOrders } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import PurchaseLimitModal from "./PurchaseLimitModal";
import { orderedUnits, overPurchaseLimit } from "@/lib/purchaseLimit";
import type { Cart } from "@/lib/types";
import { useColorLabel } from "@/lib/useColorLabel";

export default function CartView() {
  const colorLabel = useColorLabel();
  const locale = useLocale();
  const t = useTranslations("cart");
  const tp = useTranslations("products");
  const router = useRouter();
  const { user, cart, loading, updateCartLine, removeCartLine } = useAuth();
  const [localCart, setLocalCart] = useState<Cart | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [ordered, setOrdered] = useState(0);
  const [limitOpen, setLimitOpen] = useState(false);

  useEffect(() => {
    setLocalCart(cart);
  }, [cart]);

  useEffect(() => {
    if (!user) {
      setOrdered(0);
      return;
    }
    let cancelled = false;
    getOrders()
      .then((orders) => {
        if (!cancelled) setOrdered(orderedUnits(orders));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  const view = localCart ?? { items: [], total_quantity: 0, total_price: 0 };

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  async function changeQty(itemId: number, quantity: number) {
    setError("");
    setBusyId(itemId);
    try {
      await updateCartLine(itemId, quantity);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("qtyFail"));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(itemId: number) {
    setError("");
    setBusyId(itemId);
    try {
      await removeCartLine(itemId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("removeFail"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {user
          ? t("subtitle", { name: user.name })
          : t("guestSubtitle")}
      </p>
      {!user && (
        <p className="mt-2 text-xs text-studio-slate">
          {t("guestHint")}{" "}
          <Link href="/login" className="font-semibold text-studio-charcoal underline-offset-2 hover:underline">
            {t("loginLink")}
          </Link>
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {view.items.length === 0 ? (
        <div className="mt-10">
          <p className="text-sm text-studio-slate">{t("empty")}</p>
          <Link
            href="/#products"
            className="mt-4 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep"
          >
            {t("shop")}
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_280px]">
          <ul className="divide-y divide-studio-lavender/50 border-y border-studio-lavender/50">
            {view.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-5 sm:gap-6">
                <Link
                  href={`/products/${item.product_id}`}
                  className="relative h-28 w-24 shrink-0 overflow-hidden bg-studio-mist sm:h-32 sm:w-28"
                >
                  <Image
                    src={item.image}
                    alt={itemName(item.product_id, item.name)}
                    fill
                    className="object-cover"
                    sizes="112px"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link
                    href={`/products/${item.product_id}`}
                    className="font-display text-lg font-semibold text-studio-charcoal hover:text-pink-deep"
                  >
                    {itemName(item.product_id, item.name)}
                  </Link>
                  <p className="mt-1 text-sm text-studio-slate">
                    {colorLabel(item.color)} · {item.size}
                  </p>
                  <p className="mt-2 text-sm font-semibold">
                    {formatPrice(item.line_total, locale)}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id || item.quantity <= 1}
                        onClick={() => changeQty(item.id, item.quantity - 1)}
                        className="h-8 w-8 rounded-md border border-studio-charcoal/15 text-sm disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-sm font-medium">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === item.id || item.quantity >= 20}
                        onClick={() => changeQty(item.id, item.quantity + 1)}
                        className="h-8 w-8 rounded-md border border-studio-charcoal/15 text-sm disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => remove(item.id)}
                      className="text-sm text-studio-slate underline-offset-2 hover:underline disabled:opacity-40"
                    >
                      {t("remove")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <aside className="fixed inset-x-0 bottom-[5.25rem] z-40 flex items-center gap-4 border-t border-studio-lavender/60 bg-white px-4 py-3 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] lg:static lg:z-auto lg:block lg:h-fit lg:border lg:p-5 lg:shadow-none">
            <div className="min-w-0 flex-1 lg:flex-none">
              <p className="text-xs text-studio-slate lg:text-sm">
                {t("totalCount", { count: view.total_quantity })}
              </p>
              <p className="font-display text-lg font-bold text-studio-charcoal lg:mt-2 lg:text-2xl">
                {formatPrice(view.total_price, locale)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (overPurchaseLimit(ordered, view.total_quantity)) {
                  setLimitOpen(true);
                  return;
                }
                router.push("/checkout");
              }}
              className="shrink-0 rounded-md bg-studio-charcoal px-6 py-3 text-sm font-semibold text-white transition hover:bg-studio-black lg:mt-5 lg:w-full lg:px-4"
            >
              {user ? t("checkout") : t("guestCheckout")}
            </button>
          </aside>
        </div>
      )}
      {limitOpen && <PurchaseLimitModal onClose={() => setLimitOpen(false)} />}
    </div>
  );
}
