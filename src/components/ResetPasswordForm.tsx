"use client";

import { FormEvent, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { resetPassword } from "@/lib/api";
import PasswordField from "@/components/PasswordField";

export default function ResetPasswordForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") || "", [searchParams]);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!token) {
      setError(t("resetMissingToken"));
      return;
    }
    if (password !== confirm) {
      setError(t("resetMismatch"));
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword({ token, password });
      setDone(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-md text-center">
        <h1 className="font-display text-2xl font-bold text-studio-charcoal">
          {t("resetTitle")}
        </h1>
        <p className="mt-3 text-sm text-studio-slate">{t("resetMissingToken")}</p>
        <Link
          href="/find-password"
          className="mt-6 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
        >
          {t("findPasswordTitle")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("resetTitle")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">{t("resetSub")}</p>
      </div>

      {done ? (
        <p className="rounded-md bg-studio-lavender/30 px-3 py-2 text-sm text-studio-charcoal">
          {t("resetSuccess")}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <PasswordField
            label={t("newPassword")}
            value={password}
            onChange={setPassword}
            required
            autoComplete="new-password"
            placeholder={t("passwordHint")}
            clearLabel={t("clearPassword")}
            showLabel={t("showPassword")}
            hideLabel={t("hidePassword")}
          />
          <PasswordField
            label={t("confirmPassword")}
            value={confirm}
            onChange={setConfirm}
            required
            autoComplete="new-password"
            placeholder={t("passwordHint")}
            clearLabel={t("clearPassword")}
            showLabel={t("showPassword")}
            hideLabel={t("hidePassword")}
          />

          {error && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-studio-charcoal px-5 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60"
          >
            {submitting ? t("processing") : t("resetSubmit")}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-studio-slate">
        <Link href="/login" className="font-semibold text-studio-charcoal">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
