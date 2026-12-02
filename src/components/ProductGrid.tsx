"use client";

import { useTranslations } from "next-intl";
import type { Product } from "@/lib/types";
import { localizeProduct } from "@/lib/productI18n";
import ProductCard from "./ProductCard";

type Props = {
  products: Product[];
  id?: string;
};

export default function ProductGrid({ products, id = "products" }: Props) {
  const t = useTranslations("products");

  return (
    <section id={id} className="bg-studio-white px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl">
          {t("title")}
        </h2>
        <p className="mt-3 max-w-lg text-sm text-studio-slate md:text-base">
          {t("description")}
        </p>

        <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-6 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={localizeProduct(product, t)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
