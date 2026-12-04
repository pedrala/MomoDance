"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { cancelOrder, formatPrice, getGuestOrder, getOrder } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { getGuestOrderToken, saveGuestOrderToken } from "@/lib/guestCart";
import type { Order } from "@/lib/types";
import { useColorLabel } from "@/lib/useColorLabel";

type Props = {
  orderId: number;
};

export default function OrderDetail({ orderId }: Props) {
  const colorLabel = useColorLabel();
  const locale = useLocale();
  const t = useTranslations("orders");
  const tp = useTranslations("products");
  const router = useRouter();
  const searchParams = useSearchParams();
  const justPaid = searchParams.get("paid") === "1";
  const guestFromQuery = searchParams.get("guest");
  const { user, loading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Resolve synchronously so we don't race the login redirect
  const guestToken = useMemo(() => {
    if (guestFromQuery) return guestFromQuery;
    return getGuestOrderToken(orderId);
  }, [guestFromQuery, orderId]);

  useEffect(() => {
    if (guestFromQuery) {
      saveGuestOrderToken(orderId, guestFromQuery);
    }
  }, [guestFromQuery, orderId]);

  function statusLabel(status: string) {
    if (status === "pending_payment") return t("statusPending");
    if (status === "paid") return t("statusPaid");
    if (status === "cancelled") return t("statusCancelled");
    return status;
  }

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  useEffect(() => {
    if (loading) return;
    if (!user && !guestToken) router.replace("/login");
  }, [loading, user, guestToken, router]);

  useEffect(() => {
    if (loading) return;
    if (!user && !guestToken) return;
    let cancelled = false;
    (async () => {
      try {
        // Prefer guest token when present (order lookup / guest checkout)
        const next = guestToken
          ? await getGuestOrder(orderId, guestToken)
          : await getOrder(orderId);
        if (!cancelled) setOrder(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, guestToken, orderId, loading]);

  async function onCancel() {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      setOrder(await cancelOrder(orderId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (loading || (!user && !guestToken)) {
    return <p className="text-sm text-studio-slate">{t("detailLoading")}</p>;
  }
  if (error && !order) return <p className="text-sm">{error}</p>;
  if (!order) {
    return <p className="text-sm text-studio-slate">{t("detailLoading")}</p>;
  }

  const methodLabel =
    order.payment_method === "card"
      ? t("methodCard")
      : order.payment_method === "transfer"
        ? t("methodTransfer")
        : order.payment_method === "kakaopay"
          ? t("methodKakaoPay")
          : order.payment_method === "paypal"
            ? t("methodPayPal")
            : order.payment_method === "tosspay"
              ? t("methodTossPay")
              : order.payment_method === "naverpay"
                ? t("methodNaverPay")
                : order.payment_method;

  return (
    <div>
      {justPaid && order.status === "paid" && (
        <p className="mb-6 rounded-md bg-pink-soft/30 px-4 py-3 text-sm font-medium text-studio-charcoal">
          {t("paidBanner")}
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-studio-charcoal">
            {t("orderLabel", { id: order.id })}
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            {statusLabel(order.status)} ·{" "}
            {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <Link
          href={user ? "/orders" : "/order-lookup"}
          className="text-sm text-studio-slate underline"
        >
          {user ? t("list") : t("lookupLink")}
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-lg font-semibold">{t("items")}</h2>
          <ul className="mt-4 divide-y divide-studio-lavender/50 border-y border-studio-lavender/50">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4">
                <div className="relative h-24 w-20 shrink-0 overflow-hidden bg-studio-mist">
                  <Image
                    src={item.image}
                    alt={itemName(item.product_id, item.name)}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                </div>
                <div className="text-sm">
                  <p className="font-semibold">
                    {itemName(item.product_id, item.name)}
                  </p>
                  <p className="mt-1 text-studio-slate">
                    {colorLabel(item.color)} · {item.size} · {item.quantity}
                  </p>
                  <p className="mt-2 font-medium">
                    {formatPrice(item.line_total, locale)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 font-display text-2xl font-bold">
            {formatPrice(order.total_price, locale)}
          </p>
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {t("shipping")}
            </h2>
            <div className="mt-3 space-y-1 text-sm text-studio-slate">
              <p>{order.recipient_name}</p>
              <p>{order.phone}</p>
              <p>
                {order.address} {order.address_detail}
              </p>
              {order.memo && <p>{t("memo", { memo: order.memo })}</p>}
            </div>
          </div>

          {order.status === "paid" && (
            <div>
              <h2 className="font-display text-lg font-semibold">
                {t("paymentInfo")}
              </h2>
              <div className="mt-3 space-y-1 text-sm text-studio-slate">
                <p>{t("method", { method: methodLabel })}</p>
                <p>{t("ref", { ref: order.payment_ref })}</p>
                {order.paid_at && (
                  <p>
                    {t("paidAt", {
                      date: new Date(order.paid_at).toLocaleString(),
                    })}
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
          )}

          <div className="flex flex-wrap gap-3">
            {order.status === "pending_payment" && (
              <>
                <Link
                  href={
                    guestToken
                      ? `/orders/${order.id}/pay?guest=${encodeURIComponent(guestToken)}`
                      : `/orders/${order.id}/pay`
                  }
                  className="rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
                >
                  {t("continuePay")}
                </Link>
                {user && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onCancel}
                    className="rounded-md border border-studio-charcoal/20 px-5 py-3 text-sm font-semibold disabled:opacity-60"
                  >
                    {t("cancel")}
                  </button>
                )}
              </>
            )}
            <Link
              href="/#products"
              className="rounded-md border border-studio-charcoal/20 px-5 py-3 text-sm font-semibold"
            >
              {t("continueShop")}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
