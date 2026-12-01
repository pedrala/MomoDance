"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

const sizes = ["XS", "S", "M", "L", "XL"] as const;
type Size = (typeof sizes)[number];

const nextSize: Record<Size, Size> = {
  XS: "S",
  S: "M",
  M: "L",
  L: "XL",
  XL: "XL",
};

const SIZE_CHART_BY_LOCALE: Record<string, string> = {
  ko: "/size/koreanSize.png",
  en: "/size/americaSize.png",
  ja: "/size/japanSize.png",
};

export default function SizeGuide() {
  const t = useTranslations("sizeGuide");
  const locale = useLocale();
  const [usual, setUsual] = useState<Size>("M");
  const [chartOpen, setChartOpen] = useState(false);
  const recommended = nextSize[usual];
  const chartSrc = SIZE_CHART_BY_LOCALE[locale] ?? SIZE_CHART_BY_LOCALE.ko;

  useEffect(() => {
    if (!chartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChartOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [chartOpen]);

  return (
    <section id="size" className="bg-studio-white px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl">
          {t("title")}
        </h2>
        <p className="mt-3 max-w-lg text-sm text-studio-slate md:text-base">
          {t("description")}
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-sm font-medium text-studio-charcoal">{t("usual")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setUsual(size)}
                  className={`min-w-[3.25rem] rounded-md px-4 py-2.5 text-sm font-semibold transition ${
                    usual === size
                      ? "bg-studio-charcoal text-white"
                      : "bg-studio-mist text-studio-slate hover:bg-studio-lavender/40"
                  }`}
                >
                  {size}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setChartOpen(true)}
                className="rounded-md border border-studio-charcoal/20 bg-pink-soft/50 px-3.5 py-2.5 text-xs font-semibold tracking-wide text-studio-charcoal transition hover:bg-pink-soft sm:text-sm"
              >
                {t("openGuide")}
              </button>
            </div>

            <div className="mt-8 border-l-2 border-pink-soft pl-5">
              <p className="text-sm text-studio-slate">{t("recommend")}</p>
              <p className="mt-1 font-display text-5xl font-bold text-studio-charcoal">
                {recommended}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-studio-slate">
                {t("recommendBody", { usual, recommended })}
              </p>
            </div>
          </div>

          <div className="space-y-6 self-center">
            <div>
              <h3 className="font-display text-lg font-semibold text-studio-charcoal">
                {t("tipsTitle")}
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-studio-slate">
                {[t("tip1"), t("tip2"), t("tip3")].map((tip) => (
                  <li key={tip} className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-soft" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-sm leading-relaxed text-studio-slate">
              {t("footer")}
            </p>
          </div>
        </div>
      </div>

      {chartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-studio-charcoal/55 p-4"
          role="presentation"
          onClick={() => setChartOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("chartTitle")}
            className="relative max-h-[90vh] w-fit max-w-[calc(100vw-2rem)] overflow-auto bg-studio-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex justify-end bg-studio-white/95 px-2 pt-2">
              <button
                type="button"
                onClick={() => setChartOpen(false)}
                aria-label={t("closeGuide")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-studio-slate transition hover:bg-studio-mist hover:text-studio-charcoal"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="px-[50px] pb-[50px] pt-2">
              <Image
                key={chartSrc}
                src={chartSrc}
                alt={t("chartAlt")}
                width={1536}
                height={1024}
                className="mx-auto h-auto max-h-[calc(90vh-7rem)] w-auto max-w-full object-contain"
                sizes="(max-width: 900px) 90vw, 800px"
                priority
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
