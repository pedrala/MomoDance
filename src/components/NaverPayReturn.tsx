"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { applyGuestNaverPayOrder, applyNaverPayOrder } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { getGuestOrderToken, saveGuestOrderToken } from "@/lib/guestCart";

type Props = {
  orderId: number;
};

export default function NaverPayReturn({ orderId }: Props) {
  const t = useTranslations("payment");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const guestFromQuery = searchParams.get("guest");
  const paymentId = searchParams.get("paymentId");
  const resultCode = searchParams.get("resultCode");
  const isDemo = searchParams.get("demo") === "1";
  const failed =
    searchParams.get("naver") === "fail" ||
    (Boolean(resultCode) && resultCode !== "Success" && !isDemo);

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

  async function complete(id: string) {
    setBusy(true);
    setError("");
    try {
      const paid =
        guestToken && !user
          ? await applyGuestNaverPayOrder(orderId, guestToken, id)
          : await applyNaverPayOrder(orderId, id);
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
        searchParams.get("resultMessage") || t("naverFail"),
      );
      return;
    }
    if (isDemo) return;
    if (!paymentId) {
      setError(t("naverMissingToken"));
      return;
    }
    ran.current = true;
    void complete(paymentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot apply
  }, [loading, user, guestToken, paymentId, isDemo, failed]);

  if (loading || (!user && !guestToken)) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  if (isDemo && !failed) {
    return (
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-md border border-[#03C75A]/40 bg-[#03C75A]/10 p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-studio-slate">
            {t("naverBrand")}
          </p>
          <h1 className="mt-3 font-display text-2xl font-bold text-studio-charcoal">
            {t("naverDemoTitle")}
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            {t("naverDemoBody", { id: orderId })}
          </p>
          {error && (
            <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy || !paymentId}
              onClick={() => {
                if (!paymentId) return;
                void complete(paymentId);
              }}
              className="rounded-md bg-[#03C75A] px-4 py-3 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
            >
              {busy ? t("processing") : t("naverApprove")}
            </button>
            <Link
              href={
                guestToken
                  ? `/orders/${orderId}/pay?guest=${encodeURIComponent(guestToken)}`
                  : `/orders/${orderId}/pay`
              }
              className="rounded-md bg-white px-4 py-3 text-center text-sm font-semibold text-studio-slate"
            >
              {t("naverBack")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-2xl font-bold text-studio-charcoal">
        {t("naverProcessingTitle")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {busy || (!error && paymentId)
          ? t("naverProcessingBody")
          : t("naverFail")}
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
          {t("naverRetry")}
        </Link>
      )}
    </div>
  );
}
