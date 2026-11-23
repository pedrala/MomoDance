"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { oauthDemoLogin } from "@/lib/api";

type Props = {
  provider: string;
  state: string;
};

export default function OAuthConsent({ provider, state }: Props) {
  const t = useTranslations("auth");
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const label = useMemo(() => {
    if (provider === "google") return t("google");
    if (provider === "apple") return t("apple");
    if (provider === "kakao") return t("kakao");
    return provider;
  }, [provider, t]);

  const panelClass =
    provider === "kakao"
      ? "border-[#FEE500] bg-[#FFF9C4]"
      : provider === "apple"
        ? "border-studio-charcoal/20 bg-studio-charcoal text-white"
        : "border-studio-lavender/70 bg-white";

  async function onAllow() {
    setError("");
    setBusy(true);
    try {
      const res = await oauthDemoLogin(provider, state);
      await loginWithToken(res.access_token);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("oauthFailed"));
      setBusy(false);
    }
  }

  function onDeny() {
    router.replace("/login");
  }

  if (!["google", "apple", "kakao"].includes(provider) || !state) {
    return (
      <div className="mx-auto max-w-md text-center">
        <h1 className="font-display text-2xl font-bold text-studio-charcoal">
          {t("oauthErrorTitle")}
        </h1>
        <p className="mt-3 text-sm text-studio-slate">{t("oauthMissing")}</p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
        >
          {t("loginTitle")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className={`rounded-md border p-6 ${panelClass}`}>
        <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
          {t("consentBrand", { provider: label })}
        </p>
        <h1
          className={`mt-3 font-display text-2xl font-bold ${
            provider === "apple" ? "text-white" : "text-studio-charcoal"
          }`}
        >
          {t("consentTitle", { provider: label })}
        </h1>
        <p
          className={`mt-3 text-sm ${
            provider === "apple" ? "text-white/80" : "text-studio-slate"
          }`}
        >
          {t("consentBody", { app: "MomoStation", provider: label })}
        </p>
        <ul
          className={`mt-4 list-disc space-y-1 pl-5 text-sm ${
            provider === "apple" ? "text-white/80" : "text-studio-slate"
          }`}
        >
          <li>{t("consentScopeProfile")}</li>
          <li>{t("consentScopeEmail")}</li>
        </ul>
        <p
          className={`mt-4 text-xs ${
            provider === "apple" ? "text-white/60" : "text-studio-slate"
          }`}
        >
          {t("consentSimHint", { provider: label })}
        </p>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
      )}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onAllow}
          disabled={busy}
          className="flex-1 rounded-md bg-pink-soft px-4 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {busy ? t("processing") : t("consentAllow")}
        </button>
        <button
          type="button"
          onClick={onDeny}
          disabled={busy}
          className="flex-1 rounded-md border border-studio-charcoal/20 bg-white px-4 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:opacity-60"
        >
          {t("consentDeny")}
        </button>
      </div>
    </div>
  );
}
