"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { addCartItem } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { recommendProductSize } from "@/lib/size";
import type { Product } from "@/lib/types";

type Props = {
  product: Product;
};

export default function AddToCart({ product }: Props) {
  const t = useTranslations("products");
  const router = useRouter();
  const { user, refreshCart } = useAuth();
  const recommended = useMemo(
    () =>
      recommendProductSize(user?.usual_size, {
        sizeUp: product.size_up,
        available: product.sizes,
      }),
    [user?.usual_size, product.size_up, product.sizes],
  );

  const [size, setSize] = useState(recommended || product.sizes[0] || "");
  const [color, setColor] = useState(product.colors[0] ?? "");
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (recommended) setSize(recommended);
  }, [recommended]);

  const canSubmit = useMemo(
    () => Boolean(size && color && quantity >= 1),
    [size, color, quantity],
  );

  async function handleAdd() {
    setError("");
    setMessage("");

    if (!user) {
      router.push(`/login`);
      return;
    }
    if (!canSubmit) return;

    setPending(true);
    try {
      await addCartItem({
        product_id: product.id,
        size,
        color,
        quantity,
      });
      await refreshCart();
      setMessage(t("added"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-studio-charcoal">{t("color")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {product.colors.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                color === option
                  ? "bg-studio-charcoal text-white"
                  : "bg-studio-mist text-studio-slate hover:bg-studio-lavender/40"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-studio-charcoal">{t("size")}</p>
        {user?.usual_size && (
          <p className="mt-1 text-xs text-pink-deep">
            {t("autoSizeHint", {
              usual: user.usual_size,
              recommended: recommended || size,
            })}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {product.sizes.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSize(option)}
              className={`min-w-[2.75rem] rounded-md px-3 py-1.5 text-center text-sm font-medium transition ${
                size === option
                  ? "bg-studio-charcoal text-white"
                  : "border border-studio-charcoal/15 text-studio-charcoal hover:border-studio-charcoal/40"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-studio-charcoal">
          {t("quantity")}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="h-9 w-9 rounded-md border border-studio-charcoal/15 text-sm"
          >
            −
          </button>
          <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(20, q + 1))}
            className="h-9 w-9 rounded-md border border-studio-charcoal/15 text-sm"
          >
            +
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={handleAdd}
          disabled={pending || !canSubmit}
          className="rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {pending
            ? t("adding")
            : user
              ? t("addToCart")
              : t("loginToAdd")}
        </button>
        <a
          href="/#size"
          className="rounded-md border border-studio-charcoal/20 px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:border-studio-charcoal/40"
        >
          {t("sizeGuide")}
        </a>
      </div>

      {message && (
        <p className="text-sm font-medium text-pink-deep">
          {message}{" "}
          <Link href="/cart" className="underline">
            {t("viewCart")}
          </Link>
        </p>
      )}
      {error && <p className="text-sm text-studio-charcoal">{error}</p>}
    </div>
  );
}
