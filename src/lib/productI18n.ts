import type { Product } from "./types";

type TranslateFn = {
  (key: string): string;
  has: (key: string) => boolean;
};

export function localizeProduct(product: Product, t: TranslateFn): Product {
  const base = `items.${product.id}`;
  // Products the admin wrote or edited carry their own text, so the translation files
  // (written for the original catalog) must not replace it.
  const pick = (field: string, fallback: string) =>
    !product.managed && t.has(`${base}.${field}`) ? t(`${base}.${field}`) : fallback;

  return {
    ...product,
    name: pick("name", product.name),
    summary: pick("summary", product.summary),
    description: pick("description", product.description),
    size_tip: pick("size_tip", product.size_tip),
    fabric: pick("fabric", product.fabric),
    category: t.has(`categories.${product.category}`)
      ? t(`categories.${product.category}`)
      : product.category,
  };
}
