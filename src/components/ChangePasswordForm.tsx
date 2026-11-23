"use client";

import { FormEvent, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { changePassword } from "@/lib/api";
import PasswordField from "@/components/PasswordField";

export default function ChangePasswordForm() {
  const t = useTranslations("profile");
  const ta = useTranslations("auth");
  const router = useRouter();
  const { user, loading } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEmailAccount = (user?.auth_provider || "email") === "email";

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);
    if (newPassword !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }
    setSubmitting(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("passwordTitle")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">{t("passwordHint")}</p>

      {!isEmailAccount ? (
        <div className="mt-8 space-y-4">
          <p className="rounded-md bg-studio-mist px-3 py-2 text-sm text-studio-slate">
            {t("passwordSocialOnly")}
          </p>
          <Link
            href="/profile"
            className="inline-block text-sm font-semibold text-studio-charcoal underline-offset-2 hover:underline"
          >
            {t("backToProfile")}
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <PasswordField
            label={t("currentPassword")}
            value={currentPassword}
            onChange={setCurrentPassword}
            required
            autoComplete="current-password"
            placeholder={ta("passwordHint")}
            clearLabel={ta("clearPassword")}
            showLabel={ta("showPassword")}
            hideLabel={ta("hidePassword")}
          />
          <PasswordField
            label={t("newPassword")}
            value={newPassword}
            onChange={setNewPassword}
            required
            autoComplete="new-password"
            placeholder={ta("passwordHint")}
            clearLabel={ta("clearPassword")}
            showLabel={ta("showPassword")}
            hideLabel={ta("hidePassword")}
          />
          <PasswordField
            label={t("confirmPassword")}
            value={confirmPassword}
            onChange={setConfirmPassword}
            required
            autoComplete="new-password"
            placeholder={ta("passwordHint")}
            clearLabel={ta("clearPassword")}
            showLabel={ta("showPassword")}
            hideLabel={ta("hidePassword")}
          />

          {error && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
          )}
          {saved && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-md border border-pink-deep/30 bg-pink-soft/40 px-4 py-3 text-sm font-semibold text-studio-charcoal"
            >
              {t("passwordSaved")}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-studio-charcoal px-4 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60"
          >
            {submitting ? t("passwordSaving") : t("passwordChange")}
          </button>

          <Link
            href="/profile"
            className="block text-center text-sm text-studio-slate underline-offset-2 hover:underline"
          >
            {t("backToProfile")}
          </Link>
        </form>
      )}
    </div>
  );
}
