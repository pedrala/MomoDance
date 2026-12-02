"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { getProductWishCount } from "@/lib/api";

type Props = {
  productId: number;
  variant?: "overlay" | "count";
};

const HEART_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

export default function WishlistHeart({ productId, variant = "overlay" }: Props) {
  const t = useTranslations("wishlist");
  const { user, loading, wishlist, toggleWishlist } = useAuth();
  const [busy, setBusy] = useState(false);
  const [loginModal, setLoginModal] = useState(false);
  const [errorModal, setErrorModal] = useState("");
  const [mounted, setMounted] = useState(false);
  const [wishCount, setWishCount] = useState(0);
  const wished = Boolean(wishlist?.product_ids.includes(productId));

  useEffect(() => {
    if (variant !== "count") return;
    let cancelled = false;
    getProductWishCount(productId)
      .then((res) => {
        if (!cancelled) setWishCount(res.count);
      })
      .catch(() => {
        if (!cancelled) setWishCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, variant]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!loginModal && !errorModal) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLoginModal(false);
        setErrorModal("");
      }
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [loginModal, errorModal]);

  async function onClick() {
    if (loading || busy) return;
    if (!user) {
      setLoginModal(true);
      return;
    }
    setBusy(true);
    try {
      const result = await toggleWishlist(productId);
      if (variant === "count") setWishCount(result.wishCount);
    } catch (err) {
      setErrorModal(err instanceof Error ? err.message : t("toggleFail"));
    } finally {
      setBusy(false);
    }
  }

  const modal =
    mounted &&
    (loginModal || errorModal) &&
    createPortal(
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-studio-charcoal/45 px-5"
        role="presentation"
        onClick={() => {
          setLoginModal(false);
          setErrorModal("");
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-modal-title"
          className="flex aspect-square w-[min(100%,18rem)] flex-col justify-between rounded-md border border-studio-lavender/50 bg-white p-6 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <p
              id="wishlist-modal-title"
              className="font-display text-lg font-bold text-studio-charcoal"
            >
              {loginModal ? t("loginRequiredTitle") : t("toggleFail")}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-studio-slate">
              {loginModal ? t("loginRequired") : errorModal}
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {loginModal ? (
              <>
                <Link
                  href="/login"
                  className="rounded-md bg-pink-soft px-4 py-2.5 text-center text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep"
                  onClick={() => setLoginModal(false)}
                >
                  {t("goLogin")}
                </Link>
                <button
                  type="button"
                  onClick={() => setLoginModal(false)}
                  className="rounded-md border border-studio-lavender/70 px-4 py-2.5 text-sm font-semibold text-studio-slate transition hover:bg-studio-mist"
                >
                  {t("close")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setErrorModal("")}
                className="rounded-md bg-studio-charcoal px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-studio-black"
              >
                {t("close")}
              </button>
            )}
          </div>
        </div>
      </div>,
      document.body,
    );

  const heart = (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={variant === "count" ? "h-5 w-5" : "h-6 w-6"}
      style={{ color: "#d45a78" }}
    >
      <path
        d={HEART_PATH}
        fill={wished ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={wished ? 0 : 1.75}
        strokeLinejoin="round"
      />
    </svg>
  );

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void onClick();
        }}
        disabled={busy}
        aria-pressed={wished}
        aria-label={
          variant === "count"
            ? `${wished ? t("remove") : t("add")}, ${t("count", { count: wishCount })}`
            : wished
              ? t("remove")
              : t("add")
        }
        className={
          variant === "count"
            ? "flex h-12 shrink-0 items-center gap-1.5 rounded-md border border-studio-charcoal/15 bg-white px-3 transition hover:border-pink-deep disabled:opacity-60"
            : "absolute bottom-3 left-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition hover:bg-white disabled:opacity-60 sm:h-11 sm:w-11"
        }
      >
        {heart}
        {variant === "count" && (
          <span className="min-w-[1ch] text-sm font-semibold tabular-nums text-studio-charcoal">
            {wishCount.toLocaleString()}
          </span>
        )}
      </button>
      {modal}
    </>
  );
}
