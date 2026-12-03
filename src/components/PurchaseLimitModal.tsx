"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

/** Shown when a purchase would reach 5 or more units for the same customer. */
export default function PurchaseLimitModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations("purchaseLimit");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="purchase-limit-title"
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 id="purchase-limit-title" className="text-lg font-bold text-studio-charcoal">
          {t("title")}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-studio-charcoal">{t("message")}</p>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}
