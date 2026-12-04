"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { formatPrice, getOrders } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/lib/types";

export default function OrderList() {
  const locale = useLocale();
  const t = useTranslations("orders");
  const router = useRouter();
  const { user, loading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  function statusLabel(status: string) {
    if (status === "pending_payment") return t("statusPending");
    if (status === "paid") return t("statusPaid");
    if (status === "cancelled") return t("statusCancelled");
    return status;
  }

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const next = await getOrders();
        if (!cancelled) setOrders(next);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error");
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || !user) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {t("subtitle", { name: user.name })}
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {ready && orders.length === 0 ? (
        <div className="mt-10">
          <p className="text-sm text-studio-slate">{t("empty")}</p>
          <Link
            href="/#products"
            className="mt-4 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
          >
            {t("shop")}
          </Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-studio-lavender/50 border-y border-studio-lavender/50">
          {orders.map((order) => (
            <li key={order.id} className="py-5">
              <Link
                href={`/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-display text-lg font-semibold text-studio-charcoal">
                    {t("orderLabel", { id: order.id })}
                  </p>
                  <p className="mt-1 text-sm text-studio-slate">
                    {statusLabel(order.status)} ·{" "}
                    {new Date(order.created_at).toLocaleString()} ·{" "}
                    {t("kinds", { count: order.items.length })}
                  </p>
                </div>
                <p className="text-sm font-semibold">
                  {formatPrice(order.total_price, locale)}
                </p>
              </Link>
              {order.status === "pending_payment" && (
                <Link
                  href={`/orders/${order.id}/pay`}
                  className="mt-3 inline-block text-sm font-semibold text-pink-deep"
                >
                  {t("goPay")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
