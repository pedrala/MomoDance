"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { lookupGuestOrder } from "@/lib/api";
import { saveGuestOrderToken } from "@/lib/guestCart";

export default function GuestOrderLookupForm() {
  const t = useTranslations("orderLookup");
  const router = useRouter();
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const id = Number(orderId.trim());
    if (!Number.isFinite(id) || id < 1) {
      setError(t("invalidOrderId"));
      return;
    }

    setSubmitting(true);
    try {
      const order = await lookupGuestOrder({
        order_id: id,
        guest_email: email.trim(),
      });
      if (!order.guest_token) {
        setError(t("notFound"));
        return;
      }
      saveGuestOrderToken(order.id, order.guest_token);
      router.push(
        `/orders/${order.id}?guest=${encodeURIComponent(order.guest_token)}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t("notFound"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">{t("sub")}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">
            {t("orderId")}
          </span>
          <input
            required
            inputMode="numeric"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value.replace(/[^\d]/g, ""))}
            placeholder={t("orderIdPlaceholder")}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("email")}</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
          />
          <span className="mt-1 block text-xs text-studio-slate">
            {t("emailHint")}
          </span>
        </label>

        {error && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {submitting ? t("processing") : t("submit")}
        </button>
      </form>

      <p className="text-center text-sm text-studio-slate">
        {t("memberHint")}{" "}
        <Link href="/login" className="font-semibold text-studio-charcoal">
          {t("login")}
        </Link>
      </p>
    </div>
  );
}
