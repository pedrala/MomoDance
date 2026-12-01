"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { captureGuestPayPalOrder, capturePayPalOrder } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { getGuestOrderToken, saveGuestOrderToken } from "@/lib/guestCart";

type Props = {
  orderId: number;
};

export default function PayPalReturn({ orderId }: Props) {
  const t = useTranslations("payment");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const guestFromQuery = searchParams.get("guest");
  const paypalToken = searchParams.get("token");
  const isDemo = searchParams.get("demo") === "1";
  const cancelled = searchParams.get("paypal") === "cancel";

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

  async function complete(paypalOrderId: string) {
    setBusy(true);
    setError("");
    try {
      const paid =
        guestToken && !user
          ? await captureGuestPayPalOrder(orderId, guestToken, paypalOrderId)
          : await capturePayPalOrder(orderId, paypalOrderId);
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
    if (cancelled) {
      setError(t("paypalCancel"));
      return;
    }
    // Demo: wait for explicit approve click
    if (isDemo) return;
    if (!paypalToken) {
      setError(t("paypalMissingToken"));
      return;
    }
    ran.current = true;
    void complete(paypalToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot capture
  }, [loading, user, guestToken, paypalToken, isDemo, cancelled]);

  if (loading || (!user && !guestToken)) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  if (isDemo && !cancelled) {
    return (
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-md border border-[#003087]/40 bg-[#003087]/5 p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-studio-slate">
            {t("paypalBrand")}
          </p>
          <h1 className="mt-3 font-display text-2xl font-bold text-studio-charcoal">
            {t("paypalDemoTitle")}
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            {t("paypalDemoBody", { id: orderId })}
          </p>
          {error && (
            <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy || !paypalToken}
              onClick={() => {
                if (!paypalToken) return;
                void complete(paypalToken);
              }}
              className="rounded-md bg-[#003087] px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {busy ? t("processing") : t("paypalApprove")}
            </button>
            <Link
              href={
                guestToken
                  ? `/orders/${orderId}/pay?guest=${encodeURIComponent(guestToken)}`
                  : `/orders/${orderId}/pay`
              }
              className="rounded-md bg-white px-4 py-3 text-center text-sm font-semibold text-studio-slate"
            >
              {t("paypalBack")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-2xl font-bold text-studio-charcoal">
        {t("paypalProcessingTitle")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {busy || (!error && paypalToken)
          ? t("paypalProcessingBody")
          : t("paypalCancel")}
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
          {t("paypalRetry")}
        </Link>
      )}
    </div>
  );
}
