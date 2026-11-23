export const USUAL_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export type UsualSize = (typeof USUAL_SIZES)[number];

export function recommendProductSize(
  usualSize: string | null | undefined,
  options: { sizeUp: boolean; available: string[] },
): string {
  const { sizeUp, available } = options;
  if (!available.length) return "";
  if (available.includes("FREE")) return "FREE";
  if (!usualSize) return available[0];

  const order = USUAL_SIZES as readonly string[];
  let pick = usualSize.toUpperCase();
  if (sizeUp && order.includes(pick)) {
    const idx = order.indexOf(pick);
    pick = order[Math.min(idx + 1, order.length - 1)];
  }

  if (available.includes(pick)) return pick;

  if (order.includes(pick)) {
    const pickIdx = order.indexOf(pick);
    const ranked = available
      .filter((s) => order.includes(s))
      .sort(
        (a, b) =>
          Math.abs(order.indexOf(a) - pickIdx) -
          Math.abs(order.indexOf(b) - pickIdx),
      );
    if (ranked[0]) return ranked[0];
  }

  return available[0];
}
