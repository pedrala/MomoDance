"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { forgotPassword } from "@/lib/api";

export default function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const res = await forgotPassword({
        email,
        name: name.trim() || undefined,
      });
      if (res.reset_token) {
        router.push(`/reset-password?token=${encodeURIComponent(res.reset_token)}`);
        return;
      }
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("findPasswordTitle")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">{t("findPasswordSub")}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("email")}</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder="you@email.com"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">
            {t("name")}{" "}
            <span className="font-normal text-studio-slate">
              ({t("usualSizeOptional")})
            </span>
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder={t("namePlaceholder")}
          />
        </label>

        {error && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
        )}
        {message && (
          <p className="rounded-md bg-studio-lavender/30 px-3 py-2 text-sm text-studio-charcoal">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {submitting ? t("processing") : t("findPasswordSubmit")}
        </button>
      </form>

      <p className="text-center text-sm text-studio-slate">
        <Link href="/login" className="font-semibold text-studio-charcoal">
          {t("backToLogin")}
        </Link>
        {" · "}
        <Link href="/find-id" className="underline-offset-2 hover:underline">
          {t("findIdTitle")}
        </Link>
      </p>
    </div>
  );
}
