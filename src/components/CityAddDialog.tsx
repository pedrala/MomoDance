"use client";

import { FormEvent, useEffect, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { createCommunityCity } from "@/lib/api";
import { matchesSiteLanguage } from "@/lib/siteLanguage";
import type { CommunityCityStat } from "@/lib/types";

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

type Props = {
  /** Continent names already in the list, offered as suggestions. */
  continents: string[];
  onClose: () => void;
  onCreated: (city: CommunityCityStat) => void;
};

/** Modal form for adding a city: its name, country and continent. */
export default function CityAddDialog({ continents, onClose, onCreated }: Props) {
  const t = useTranslations("community");
  const locale = useLocale();
  const { user, loading: authLoading } = useAuth();
  const listId = useId();
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [continent, setContinent] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !country.trim() || !continent.trim()) {
      setError(t("cityAddRequired"));
      return;
    }
    // The page language decides the script: Korean page, Hangul only, and so on.
    if (![name, country, continent].every((value) => matchesSiteLanguage(value, locale))) {
      setError(t("cityAddLanguage"));
      return;
    }
    setSubmitting(true);
    try {
      const created = await createCommunityCity({
        name: name.trim(),
        country: country.trim(),
        continent: continent.trim(),
        locale,
      });
      onCreated(created);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "city_exists") setError(t("cityAddExists"));
      else if (message === "city_language") setError(t("cityAddLanguage"));
      else setError(message || t("cityAddFail"));
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("cityAddTitle")}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl md:p-6"
      >
        <h2 className="text-lg font-bold text-studio-charcoal">{t("cityAddTitle")}</h2>

        {authLoading ? null : !user ? (
          <div className="mt-3 text-sm">
            <p className="text-studio-charcoal">{t("cityAddLoginNeeded")}</p>
            <div className="mt-3 flex gap-2">
              <Link
                href="/login"
                className="rounded-md bg-studio-charcoal px-4 py-2 font-semibold text-white transition hover:bg-studio-black"
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className="rounded-md border border-studio-lavender px-4 py-2 font-semibold text-studio-charcoal transition hover:bg-studio-mist"
              >
                {t("signup")}
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-studio-lavender px-4 py-2 font-semibold text-studio-charcoal transition hover:bg-studio-mist"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-3 space-y-4">
            <p className="text-sm leading-relaxed text-studio-slate">{t("cityAddIntro")}</p>
            <label className="block text-sm">
              <span className="font-medium text-studio-charcoal">
                {t("cityAddName")} <span className="text-pink-deep">*</span>
              </span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoFocus
                placeholder={t("cityAddNamePlaceholder")}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-studio-charcoal">
                {t("cityAddCountry")} <span className="text-pink-deep">*</span>
              </span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                maxLength={60}
                placeholder={t("cityAddCountryPlaceholder")}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-studio-charcoal">
                {t("cityAddContinent")} <span className="text-pink-deep">*</span>
              </span>
              <input
                value={continent}
                onChange={(e) => setContinent(e.target.value)}
                maxLength={60}
                list={listId}
                placeholder={t("cityAddContinentPlaceholder")}
                className={inputClass}
              />
              <datalist id={listId}>
                {continents.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <span className="mt-1 block text-xs text-studio-slate">
                {t("cityAddContinentHint")}
              </span>
            </label>
            {error && (
              <p role="alert" className="text-sm font-medium text-pink-deep">
                {error}
              </p>
            )}
            <div className="flex justify-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? t("cityAddSubmitting") : t("cityAddSubmit")}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-studio-lavender px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist"
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
