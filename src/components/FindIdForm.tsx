"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { findId } from "@/lib/api";
import { formatPhoneInput } from "@/lib/phone";

export default function FindIdForm() {
  const t = useTranslations("auth");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<
    { email_masked: string; auth_provider: string }[] | null
  >(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setAccounts(null);
    setSubmitting(true);
    try {
      const res = await findId({ name, phone });
      setAccounts(res.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  function providerLabel(provider: string) {
    if (provider === "google") return t("google");
    if (provider === "apple") return t("apple");
    if (provider === "kakao") return t("kakao");
    return t("email");
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("findIdTitle")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">{t("findIdSub")}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("name")}</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder={t("namePlaceholder")}
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("phone")}</span>
          <input
            required
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder={t("phonePlaceholder")}
          />
        </label>

        {error && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {submitting ? t("processing") : t("findIdSubmit")}
        </button>
      </form>

      {accounts && (
        <div className="rounded-md border border-studio-lavender/60 bg-white p-4">
          <p className="text-sm font-semibold text-studio-charcoal">
            {t("findIdResultTitle")}
          </p>
          <ul className="mt-3 space-y-2">
            {accounts.map((account) => (
              <li
                key={`${account.email_masked}-${account.auth_provider}`}
                className="text-sm text-studio-charcoal"
              >
                <span className="font-medium">{account.email_masked}</span>
                <span className="ml-2 text-xs text-studio-slate">
                  ({providerLabel(account.auth_provider)})
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-studio-slate">{t("findIdHint")}</p>
        </div>
      )}

      <p className="text-center text-sm text-studio-slate">
        <Link href="/login" className="font-semibold text-studio-charcoal">
          {t("backToLogin")}
        </Link>
        {" · "}
        <Link href="/find-password" className="underline-offset-2 hover:underline">
          {t("findPasswordTitle")}
        </Link>
      </p>
    </div>
  );
}
