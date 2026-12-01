"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { confirmGuestTossPayOrder, confirmTossPayOrder } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { getGuestOrderToken, saveGuestOrderToken } from "@/lib/guestCart";

type Props = {
  orderId: number;
};

export default function TossPayReturn({ orderId }: Props) {
  const t = useTranslations("payment");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const guestFromQuery = searchParams.get("guest");
  const paymentKey = searchParams.get("paymentKey");
  const tossOrderId = searchParams.get("orderId");
  const amountRaw = searchParams.get("amount");
  const isDemo = searchParams.get("demo") === "1";
  const failed =
    searchParams.get("toss") === "fail" || Boolean(searchParams.get("code"));

  const guestToken = useMemo(() => {
    if (guestFromQuery) return guestFromQuery;
    return getGuestOrderToken(orderId);
  }, [guestFromQuery, orderId]);

  useEffect(() => {
    if (guestFromQuery) saveGuestOrderToken(orderId, guestFromQuery);
  }, [guestFromQuery, orderId]);

  useEffect(() => {
    if (loading) return;
    if (!user && !guestToken) router.replace("/login");
  }, [loading, user, guestToken, router]);

  async function complete(payload: {
    payment_key: string;
    toss_order_id: string;
    amount: number;
  }) {
    setBusy(true);
    setError("");
    try {
      const paid =
        guestToken && !user
          ? await confirmGuestTossPayOrder(orderId, guestToken, payload)
          : await confirmTossPayOrder(orderId, payload);
      router.replace(
        guestToken
          ? `/orders/${paid.id}?paid=1&guest=${encodeURIComponent(guestToken)}`
          : `/orders/${paid.id}?paid=1`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
      setBusy(false);
    }
  }

  useEffect(() => {
    if (loading || ran.current) return;
    if (!user && !guestToken) return;
    if (failed) {
      setError(
        searchParams.get("message") || t("tossFail"),
      );
      return;
    }
    if (isDemo) return;
    if (!paymentKey || !tossOrderId || !amountRaw) {
      setError(t("tossMissingToken"));
      return;
    }
    const amount = Number(amountRaw);
    if (!Number.isFinite(amount) || amount < 1) {
      setError(t("tossMissingToken"));
      return;
    }
    ran.current = true;
    void complete({
      payment_key: paymentKey,
      toss_order_id: tossOrderId,
      amount,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot confirm
  }, [
    loading,
    user,
    guestToken,
    paymentKey,
    tossOrderId,
    amountRaw,
    isDemo,
    failed,
  ]);

  if (loading || (!user && !guestToken)) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  if (isDemo && !failed) {
    return (
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-md border border-[#0064FF]/35 bg-[#0064FF]/5 p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-studio-slate">
            {t("tossBrand")}
          </p>
          <h1 className="mt-3 font-display text-2xl font-bold text-studio-charcoal">
            {t("tossDemoTitle")}
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            {t("tossDemoBody", { id: orderId })}
          </p>
          {error && (
            <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy || !paymentKey || !tossOrderId || !amountRaw}
              onClick={() => {
                if (!paymentKey || !tossOrderId || !amountRaw) return;
                void complete({
                  payment_key: paymentKey,
                  toss_order_id: tossOrderId,
                  amount: Number(amountRaw),
                });
              }}
              className="rounded-md bg-[#0064FF] px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {busy ? t("processing") : t("tossApprove")}
            </button>
            <Link
              href={
                guestToken
                  ? `/orders/${orderId}/pay?guest=${encodeURIComponent(guestToken)}`
                  : `/orders/${orderId}/pay`
              }
              className="rounded-md bg-white px-4 py-3 text-center text-sm font-semibold text-studio-slate"
            >
              {t("tossBack")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-2xl font-bold text-studio-charcoal">
        {t("tossProcessingTitle")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {busy || (!error && paymentKey)
          ? t("tossProcessingBody")
          : t("tossFail")}
      </p>
      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
      )}
      {error && (
        <Link
          href={
            guestToken
              ? `/orders/${orderId}/pay?guest=${encodeURIComponent(guestToken)}`
              : `/orders/${orderId}/pay`
          }
          className="mt-6 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
        >
          {t("tossRetry")}
        </Link>
      )}
    </div>
  );
}
