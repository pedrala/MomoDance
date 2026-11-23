"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { USUAL_SIZES } from "@/lib/size";

type Mode = "login" | "signup";

type Props = {
  mode: Mode;
};

export default function AuthForm({ mode }: Props) {
  const t = useTranslations("auth");
  const router = useRouter();
  const { login, signup } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [usualSize, setUsualSize] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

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

  return (
    <form onSubmit={onSubmit} className="mx-auto w-full max-w-md space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {isSignup ? t("signupTitle") : t("loginTitle")}
        </h1>
        <p className="mt-2 text-sm text-studio-slate">
          {isSignup ? t("signupSub") : t("loginSub")}
        </p>
      </div>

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
        disabled={submitting}
        className="w-full rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
      >
        {submitting
          ? t("processing")
          : isSignup
            ? t("signupSubmit")
            : t("loginSubmit")}
      </button>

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
    </form>
  );
}
