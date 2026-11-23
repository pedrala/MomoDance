"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, locales, type Locale } from "@/i18n/routing";

const labels: Record<Locale, string> = {
  ko: "한국어",
  en: "EN",
  ja: "日本語",
  zh: "中文",
};

type Props = {
  variant?: "light" | "dark";
};

export default function LanguageSwitcher({ variant = "light" }: Props) {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const dark = variant === "dark";

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        onChange={(e) => {
          const next = e.target.value as Locale;
          router.replace(pathname, { locale: next });
        }}
        className={`appearance-none rounded-md border py-2 pl-2.5 pr-7 text-xs font-semibold outline-none transition sm:text-sm ${
          dark
            ? "border-white/20 bg-white/10 text-white hover:border-white/40"
            : "border-studio-charcoal/15 bg-white/70 text-studio-charcoal backdrop-blur-sm hover:border-studio-charcoal/30"
        }`}
        aria-label={t("language")}
      >
        {locales.map((code) => (
          <option key={code} value={code} className="text-studio-charcoal">
            {labels[code]}
          </option>
        ))}
      </select>
      <span
        className={`pointer-events-none absolute right-2 text-[10px] ${
          dark ? "text-studio-lavender" : "text-studio-slate"
        }`}
      >
        ▾
      </span>
    </label>
  );
}
