"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { getAuthProviders } from "@/lib/api";
import { USUAL_SIZES } from "@/lib/size";
import type { AuthProvider } from "@/lib/types";

type Mode = "login" | "signup";

type Props = {
  mode: Mode;
};

const SOCIAL_ORDER = ["google", "apple", "kakao"] as const;

export default function AuthForm({ mode }: Props) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const { login, signup, startSocialLogin } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [usualSize, setUsualSize] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [socialBusy, setSocialBusy] = useState<string | null>(null);
  const [providers, setProviders] = useState<AuthProvider[]>([]);

  const isSignup = mode === "signup";

  useEffect(() => {
    let cancelled = false;
    getAuthProviders()
      .then((list) => {
        if (!cancelled) setProviders(list);
      })
      .catch(() => {
        if (!cancelled) {
          setProviders(
            SOCIAL_ORDER.map((id) => ({
              id,
              mode: "demo",
              start_url: "",
            })),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const callbackUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const prefix = locale === "ko" ? "" : `/${locale}`;
    return `${window.location.origin}${prefix}/auth/callback`;
  }, [locale]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isSignup) {
        await signup({
          name,
          email,
          password,
          usual_size: usualSize || null,
        });
      } else {
        await login(email, password);
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  function onSocial(provider: string) {
    setError("");
    setSocialBusy(provider);
    startSocialLogin(provider, callbackUrl);
  }

  function providerLabel(id: string) {
    if (id === "google") return t("google");
    if (id === "apple") return t("apple");
    if (id === "kakao") return t("kakao");
    return id;
  }

  function providerStyle(id: string) {
    if (id === "google") {
      return "border border-studio-charcoal/20 bg-white text-studio-charcoal hover:bg-studio-mist";
    }
    if (id === "apple") {
      return "bg-studio-charcoal text-white hover:bg-studio-black";
    }
    return "bg-[#FEE500] text-[#191919] hover:brightness-95";
  }

  const orderedProviders =
    providers.length > 0
      ? SOCIAL_ORDER.map(
          (id) => providers.find((p) => p.id === id) || { id, mode: "demo", start_url: "" },
        )
      : SOCIAL_ORDER.map((id) => ({ id, mode: "demo", start_url: "" }));

  const anyDemo = orderedProviders.some((p) => p.mode === "demo");

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {isSignup ? t("signupTitle") : t("loginTitle")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">
          {isSignup ? t("signupSub") : t("loginSub")}
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        {isSignup && (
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
        )}

        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("email")}</span>
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder="you@email.com"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("password")}</span>
          <input
            required
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            placeholder={t("passwordHint")}
          />
        </label>

        {isSignup && (
          <div>
            <p className="text-sm font-medium text-studio-charcoal">
              {t("usualSize")}{" "}
              <span className="font-normal text-studio-slate">
                ({t("usualSizeOptional")})
              </span>
            </p>
            <p className="mt-1 text-xs text-studio-slate">{t("usualSizeHint")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setUsualSize("")}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                  !usualSize
                    ? "bg-studio-mist text-studio-charcoal ring-1 ring-studio-charcoal/20"
                    : "bg-studio-mist/60 text-studio-slate"
                }`}
              >
                {t("usualSizeSkip")}
              </button>
              {USUAL_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setUsualSize(size)}
                  className={`min-w-[3rem] rounded-md px-3 py-2 text-sm font-semibold transition ${
                    usualSize === size
                      ? "bg-studio-charcoal text-white"
                      : "bg-studio-mist text-studio-slate hover:bg-studio-lavender/40"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm text-studio-charcoal">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || Boolean(socialBusy)}
          className="w-full rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {submitting
            ? t("processing")
            : isSignup
              ? t("signupSubmit")
              : t("loginSubmit")}
        </button>

        {!isSignup && (
          <p className="text-center text-sm text-studio-slate">
            <Link href="/find-id" className="underline-offset-2 hover:underline">
              {t("findIdTitle")}
            </Link>
            <span className="mx-2 text-studio-lavender">|</span>
            <Link
              href="/find-password"
              className="underline-offset-2 hover:underline"
            >
              {t("findPasswordTitle")}
            </Link>
          </p>
        )}
      </form>

      <div className="flex items-center gap-3 text-xs text-studio-slate">
        <span className="h-px flex-1 bg-studio-lavender/70" />
        {t("orSocial")}
        <span className="h-px flex-1 bg-studio-lavender/70" />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-studio-charcoal">{t("socialTitle")}</p>
        {orderedProviders.map((provider) => (
          <button
            key={provider.id}
            type="button"
            disabled={Boolean(socialBusy) || submitting}
            onClick={() => onSocial(provider.id)}
            className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${providerStyle(provider.id)}`}
          >
            {socialBusy === provider.id
              ? t("processing")
              : t("continueWith", { provider: providerLabel(provider.id) })}
          </button>
        ))}
        {anyDemo && (
          <p className="text-xs text-studio-slate">{t("socialDemoHint")}</p>
        )}
      </div>

      <p className="text-center text-sm text-studio-slate">
        {isSignup ? (
          <>
            {t("hasAccount")}{" "}
            <Link href="/login" className="font-semibold text-studio-charcoal">
              {t("loginTitle")}
            </Link>
          </>
        ) : (
          <>
            {t("noAccount")}{" "}
            <Link href="/signup" className="font-semibold text-studio-charcoal">
              {t("signupTitle")}
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
