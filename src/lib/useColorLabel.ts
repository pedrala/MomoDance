"use client";

import { useTranslations } from "next-intl";

/**
 * Product colors are stored in Korean (that is what carts and orders keep), so this
 * only changes how a color is shown. A color without a translation shows as written.
 */
export function useColorLabel(): (color: string) => string {
  const t = useTranslations("colors");
  return (color: string) => (t.has(color) ? t(color) : color);
}
