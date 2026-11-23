"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";

export default function AuthCallback() {
  const t = useTranslations("auth");
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function finish() {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("token");
      const oauthError = params.get("error");

      if (oauthError) {
        if (!cancelled) setError(t("oauthFailed"));
        return;
      }

      if (!token) {
        if (!cancelled) setError(t("oauthMissing"));
        return;
      }

      try {
        await loginWithToken(token);
        if (!cancelled) {
          router.replace("/");
          router.refresh();
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t("oauthFailed"));
        }
      }
    }

    finish();
    return () => {
      cancelled = true;
    };
  }, [loginWithToken, router, t]);

  if (error) {
    return (
      <div className="mx-auto max-w-md text-center">
        <h1 className="font-display text-2xl font-bold text-studio-charcoal">
          {t("oauthErrorTitle")}
        </h1>
        <p className="mt-3 text-sm text-studio-slate">{error}</p>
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
    <p className="mx-auto max-w-md text-center text-sm text-studio-slate">
      {t("oauthProcessing")}
    </p>
  );
}
