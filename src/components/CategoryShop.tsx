"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Product } from "@/lib/types";
import { localizeProduct } from "@/lib/productI18n";
import ProductCard from "./ProductCard";

const CATEGORY_ORDER = [
  "오버핏",
  "K팝 댄스웨어",
  "상의",
  "하의",
  "세트",
  "잡화",
  "트레이닝룩",
  "남성",
] as const;

type CategoryKey = (typeof CATEGORY_ORDER)[number];

type Props = {
  products: Product[];
  id?: string;
};

export default function CategoryShop({ products, id = "products" }: Props) {
  const t = useTranslations("products");
  const tShop = useTranslations("shop");
  const searchParams = useSearchParams();
  const categoryFromUrl = searchParams.get("category");

  const categories = useMemo(() => {
    const present = new Set(products.map((p) => p.category));
    return CATEGORY_ORDER.filter((key) => present.has(key));
  }, [products]);

  const [active, setActive] = useState<string>(categories[0] ?? "");

  // Breadcrumb links use ?category=…#products — open that tab instead of the first one.
  useEffect(() => {
    if (
      categoryFromUrl &&
      categories.includes(categoryFromUrl as CategoryKey)
    ) {
      setActive(categoryFromUrl);
    }
  }, [categoryFromUrl, categories]);

  const selected = categories.includes(active as CategoryKey)
    ? active
    : categories[0] ?? "";

  const visible = useMemo(() => {
    return products
      .filter((p) => p.category === selected)
      .slice()
      .sort((a, b) => b.id - a.id)
      .map((p) => localizeProduct(p, t));
  }, [products, selected, t]);

  if (categories.length === 0) {
    return (
      <section id={id} className="bg-studio-white px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm text-studio-slate">{t("empty")}</p>
        </div>
      </section>
    );
  }

  return (
    <section id={id} className="scroll-mt-20 bg-studio-white px-5 pb-20 pt-0 md:px-8 md:pb-28 lg:scroll-mt-[5.3125rem]">
      <div className="sticky top-20 z-30 -mx-5 border-b border-studio-lavender/60 bg-studio-white/95 backdrop-blur-sm md:-mx-8 lg:top-[5.3125rem]">
        <div
          role="tablist"
          aria-label={tShop("title")}
          className="flex w-full overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((key) => {
            const isActive = key === selected;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(key)}
                className={`min-w-max flex-1 whitespace-nowrap px-2 py-3 text-center text-sm font-semibold transition md:px-3 md:text-base ${
                  isActive
                    ? "border-b-2 border-studio-charcoal text-studio-charcoal"
                    : "border-b-2 border-transparent text-studio-slate hover:text-studio-charcoal"
                }`}
              >
                {tShop(key)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mx-auto max-w-6xl">
        <div role="tabpanel" className="mt-10">
          {visible.length === 0 ? (
            <p className="text-sm text-studio-slate">{t("empty")}</p>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-6 lg:grid-cols-3">
              {visible.map((product) => (
                <ProductCard key={product.id} product={product} showWish />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
