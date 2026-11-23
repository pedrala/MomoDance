"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, locales, type Locale } from "@/i18n/routing";

const labels: Record<Locale, string> = {
  ko: "한국어",
  en: "EN",
  ja: "日本語",
  zh: "中文",
};

export default function LanguageSwitcher() {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        onChange={(e) => {
          const next = e.target.value as Locale;
          router.replace(pathname, { locale: next });
        }}
        className="appearance-none rounded-md border border-studio-charcoal/15 bg-white/70 py-2 pl-2.5 pr-7 text-xs font-semibold text-studio-charcoal backdrop-blur-sm outline-none transition hover:border-studio-charcoal/30 sm:text-sm"
        aria-label={t("language")}
      >
        {locales.map((code) => (
          <option key={code} value={code}>
            {labels[code]}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2 text-[10px] text-studio-slate">
        ▾
      </span>
    </label>
  );
}
