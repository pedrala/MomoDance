"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { formatPrice } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { Wishlist } from "@/lib/types";

export default function WishlistView() {
  const locale = useLocale();
  const t = useTranslations("wishlist");
  const tp = useTranslations("products");
  const router = useRouter();
  const { user, loading, wishlist, removeFromWishlist } = useAuth();
  const [local, setLocal] = useState<Wishlist | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    setLocal(wishlist);
  }, [wishlist]);

  if (loading || !user) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  const view = local ?? { items: [], total_count: 0, product_ids: [] };

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  async function remove(productId: number) {
    setError("");
    setBusyId(productId);
    try {
      await removeFromWishlist(productId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("removeFail"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {t("subtitle", { name: user.name, count: view.total_count })}
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
      )}

      {view.items.length === 0 ? (
        <div className="mt-10">
          <p className="text-sm text-studio-slate">{t("empty")}</p>
          <Link
            href="/#products"
            className="mt-4 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep"
          >
            {t("shop")}
          </Link>
        </div>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {view.items.map((item) => (
            <li
              key={item.id}
              className="overflow-hidden border border-studio-lavender/50 bg-white"
            >
              <Link href={`/products/${item.product_id}`} className="block">
                <div className="relative aspect-[4/5] bg-studio-mist">
                  <Image
                    src={item.image}
                    alt={itemName(item.product_id, item.name)}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 50vw, 33vw"
                  />
                </div>
                <div className="space-y-1 p-3 sm:p-4">
                  <p className="text-xs text-studio-slate">{item.category}</p>
                  <p className="font-medium text-studio-charcoal">
                    {itemName(item.product_id, item.name)}
                  </p>
                  <p className="text-sm font-semibold text-studio-charcoal">
                    {formatPrice(item.price, locale)}
                  </p>
                </div>
              </Link>
              <div className="border-t border-studio-lavender/40 px-3 py-3 sm:px-4">
                <button
                  type="button"
                  disabled={busyId === item.product_id}
                  onClick={() => void remove(item.product_id)}
                  className="text-sm font-semibold text-studio-slate underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {busyId === item.product_id ? t("removing") : t("remove")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
