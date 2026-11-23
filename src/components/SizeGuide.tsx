"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

const sizes = ["XS", "S", "M", "L", "XL"] as const;
type Size = (typeof sizes)[number];

const nextSize: Record<Size, Size> = {
  XS: "S",
  S: "M",
  M: "L",
  L: "XL",
  XL: "XL",
};

export default function SizeGuide() {
  const t = useTranslations("sizeGuide");
  const [usual, setUsual] = useState<Size>("M");
  const recommended = nextSize[usual];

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
            <div className="mt-3 flex flex-wrap gap-2">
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
    </section>
  );
}
