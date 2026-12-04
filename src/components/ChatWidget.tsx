"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/routing";

export default function ChatWidget() {
  const t = useTranslations("chat");
  const pathname = usePathname();
  // Pages with a fixed bottom action bar on mobile: lift the button above it.
  const hasBottomBar =
    /^\/(products\/|cart|checkout|orders\/\d+\/pay)/.test(pathname || "");
  // The product page hides the menu bar, so its add-to-cart bar sits at the very bottom.
  const onProduct = /^\/products\//.test(pathname || "");
  // Group write/upload buttons sit in the same corner. Keep the to-top control above them.
  const aboveGroupFab = /^\/community\/groups\/\d+/.test(pathname || "");
  const [showToTop, setShowToTop] = useState(false);
  const toTopDismissed = useRef(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= 48) {
        toTopDismissed.current = false;
        setShowToTop(false);
      } else if (toTopDismissed.current && y > lastScrollY.current + 8) {
        toTopDismissed.current = false;
        setShowToTop(true);
      } else if (!toTopDismissed.current) {
        setShowToTop(true);
      }
      lastScrollY.current = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!showToTop) return null;

  return (
    <div
      className={`fixed right-4 z-[80] lg:hidden ${
        onProduct
          ? "bottom-[5rem]"
          : hasBottomBar
            ? "bottom-[10.25rem]"
            : aboveGroupFab
              ? "bottom-[10.5rem]"
              : "bottom-[6.25rem]"
      }`}
    >
      <button
        type="button"
        onClick={() => {
          toTopDismissed.current = true;
          setShowToTop(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-studio-charcoal text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:bg-studio-black"
        aria-label={t("toTop")}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 14l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}
