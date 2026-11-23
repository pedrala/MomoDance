"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/context/AuthContext";

type Props = {
  productId: number;
};

export default function WishlistHeart({ productId }: Props) {
  const t = useTranslations("wishlist");
  const { user, loading, wishlist, toggleWishlist } = useAuth();
  const [busy, setBusy] = useState(false);
  const wished = Boolean(wishlist?.product_ids.includes(productId));

  async function onClick() {
    if (loading || busy) return;
    if (!user) {
      window.alert(t("loginRequired"));
      return;
    }
    setBusy(true);
    try {
      await toggleWishlist(productId);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("toggleFail"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={busy}
      aria-pressed={wished}
      aria-label={wished ? t("remove") : t("add")}
      className="absolute bottom-3 left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-studio-charcoal shadow-sm backdrop-blur-sm transition hover:bg-white disabled:opacity-60"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-5 w-5 transition ${
          wished ? "fill-pink-deep text-pink-deep" : "fill-none text-studio-charcoal"
        }`}
      >
        <path
          d="M12 21s-6.7-4.35-9.33-8.1C.9 10.1 1.4 6.7 4.2 5.2c1.9-1 4.2-.45 5.5 1.15C11 5.75 13.3 5.2 15.2 5.2c2.8 1.5 3.3 4.9 1.53 7.7C18.7 16.65 12 21 12 21z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
