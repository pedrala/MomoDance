"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import ProductCard from "@/components/ProductCard";
import type { Product } from "@/lib/types";

type TabId = "info" | "reviews" | "related" | "inquiry";

type Props = {
  productName: string;
  detailImages: string[];
  description: string;
  fabric: string;
  related: Product[];
};

type DemoReview = {
  id: string;
  author: string;
  rating: number;
  body: string;
  date: string;
};

type DemoInquiry = {
  id: string;
  author: string;
  question: string;
  answer?: string;
  date: string;
};

const TABS: TabId[] = ["info", "reviews", "related", "inquiry"];

export default function ProductDetailTabs({
  productName,
  detailImages,
  description,
  fabric,
  related,
}: Props) {
  const t = useTranslations("products");
  const [active, setActive] = useState<TabId>("info");
  const [inquiryText, setInquiryText] = useState("");
  const [inquiries, setInquiries] = useState<DemoInquiry[]>([
    {
      id: "q1",
      author: "mina",
      question: t("inquirySampleQ"),
      answer: t("inquirySampleA"),
      date: "2026.11.18",
    },
  ]);
  const scrollingTo = useRef<TabId | null>(null);
  const sectionRefs = useRef<Record<TabId, HTMLElement | null>>({
    info: null,
    reviews: null,
    related: null,
    inquiry: null,
  });

  const reviews = useMemo<DemoReview[]>(
    () => [
      {
        id: "r1",
        author: "soyeon",
        rating: 5,
        body: t("reviewSample1"),
        date: "2026.11.22",
      },
      {
        id: "r2",
        author: "jay",
        rating: 4,
        body: t("reviewSample2"),
        date: "2026.11.10",
      },
    ],
    [t],
  );

  const labels: Record<TabId, string> = {
    info: t("tabInfo"),
    reviews: t("tabReviews", { count: reviews.length }),
    related: t("tabRelated"),
    inquiry: t("tabInquiry", { count: inquiries.length }),
  };

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const ratios = new Map<TabId, number>();

    TABS.forEach((id) => {
      const el = sectionRefs.current[id];
      if (!el) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          ratios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
          if (scrollingTo.current) return;
          let best: TabId = "info";
          let bestRatio = -1;
          for (const tab of TABS) {
            const r = ratios.get(tab) ?? 0;
            if (r > bestRatio) {
              bestRatio = r;
              best = tab;
            }
          }
          if (bestRatio > 0) setActive(best);
        },
        {
          root: null,
          // Account for fixed header + sticky tabs
          rootMargin: "-140px 0px -45% 0px",
          threshold: [0, 0.15, 0.35, 0.55, 0.75, 1],
        },
      );
      observer.observe(el);
      observers.push(observer);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, []);

  function scrollToTab(id: TabId) {
    const el = sectionRefs.current[id];
    if (!el) return;
    setActive(id);
    scrollingTo.current = id;
    const top =
      el.getBoundingClientRect().top + window.scrollY - 132;
    window.scrollTo({ top, behavior: "smooth" });
    window.setTimeout(() => {
      scrollingTo.current = null;
    }, 700);
  }

  function onSubmitInquiry(e: FormEvent) {
    e.preventDefault();
    const text = inquiryText.trim();
    if (!text) return;
    const now = new Date();
    const date = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;
    setInquiries((prev) => [
      {
        id: `q-${Date.now()}`,
        author: t("inquiryGuest"),
        question: text,
        date,
      },
      ...prev,
    ]);
    setInquiryText("");
  }

  return (
    <div className="mt-14">
      <div className="sticky top-[4.75rem] z-30 border-y border-studio-lavender/50 bg-studio-white/95 backdrop-blur-sm md:top-[5.25rem]">
        <div
          role="tablist"
          aria-label={t("tabsLabel")}
          className="mx-auto flex max-w-6xl"
        >
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              onClick={() => scrollToTab(id)}
              className={`relative flex-1 px-2 py-3.5 text-center text-xs font-semibold transition sm:text-sm ${
                active === id
                  ? "text-studio-charcoal"
                  : "text-studio-slate hover:text-studio-charcoal"
              }`}
            >
              {labels[id]}
              <span
                className={`absolute inset-x-0 bottom-0 h-0.5 transition ${
                  active === id ? "bg-studio-charcoal" : "bg-transparent"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <section
        id="product-info"
        ref={(el) => {
          sectionRefs.current.info = el;
        }}
        className="scroll-mt-36 border-b border-studio-lavender/40 py-12 md:py-16"
      >
        <h2 className="font-display text-xl font-bold text-studio-charcoal md:text-2xl">
          {t("tabInfo")}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-studio-slate md:text-base">
          {description}
        </p>
        <p className="mt-4 text-sm text-studio-slate">
          <span className="font-medium text-studio-charcoal">{t("fabric")}</span>{" "}
          {fabric}
        </p>

        {detailImages.length > 0 ? (
          <div className="mt-10 space-y-6">
            {detailImages.map((src) => (
              <div key={src} className="overflow-hidden bg-studio-mist/30">
                <Image
                  src={src}
                  alt={`${productName} ${t("tabInfo")}`}
                  width={1200}
                  height={2400}
                  className="h-auto w-full object-contain"
                  sizes="(max-width: 1152px) 100vw, 1152px"
                />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-studio-slate">{t("infoEmpty")}</p>
        )}
      </section>

      <section
        id="product-reviews"
        ref={(el) => {
          sectionRefs.current.reviews = el;
        }}
        className="scroll-mt-36 border-b border-studio-lavender/40 py-12 md:py-16"
      >
        <h2 className="font-display text-xl font-bold text-studio-charcoal md:text-2xl">
          {t("tabReviews", { count: reviews.length })}
        </h2>
        <ul className="mt-8 space-y-5">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="border border-studio-lavender/50 bg-white px-5 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-studio-charcoal">
                  {review.author}
                </p>
                <p className="text-xs text-studio-slate">{review.date}</p>
              </div>
              <p className="mt-1 text-xs tracking-wide text-pink-deep">
                {"★".repeat(review.rating)}
                <span className="text-studio-lavender">
                  {"★".repeat(5 - review.rating)}
                </span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-studio-slate">
                {review.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="product-related"
        ref={(el) => {
          sectionRefs.current.related = el;
        }}
        className="scroll-mt-36 border-b border-studio-lavender/40 py-12 md:py-16"
      >
        <h2 className="font-display text-xl font-bold text-studio-charcoal md:text-2xl">
          {t("related")}
        </h2>
        {related.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        ) : (
          <p className="mt-6 text-sm text-studio-slate">{t("relatedEmpty")}</p>
        )}
      </section>

      <section
        id="product-inquiry"
        ref={(el) => {
          sectionRefs.current.inquiry = el;
        }}
        className="scroll-mt-36 py-12 md:py-16"
      >
        <h2 className="font-display text-xl font-bold text-studio-charcoal md:text-2xl">
          {t("tabInquiry", { count: inquiries.length })}
        </h2>
        <p className="mt-2 text-sm text-studio-slate">{t("inquiryHint")}</p>

        <form onSubmit={onSubmitInquiry} className="mt-6 space-y-3">
          <textarea
            value={inquiryText}
            onChange={(e) => setInquiryText(e.target.value)}
            rows={3}
            placeholder={t("inquiryPlaceholder")}
            className="w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
          />
          <button
            type="submit"
            className="rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
          >
            {t("inquirySubmit")}
          </button>
        </form>

        <ul className="mt-8 space-y-4">
          {inquiries.map((item) => (
            <li
              key={item.id}
              className="border border-studio-lavender/50 bg-white px-5 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-studio-charcoal">
                  Q. {item.author}
                </p>
                <p className="text-xs text-studio-slate">{item.date}</p>
              </div>
              <p className="mt-2 text-sm text-studio-slate">{item.question}</p>
              {item.answer ? (
                <p className="mt-3 border-t border-studio-lavender/40 pt-3 text-sm text-studio-charcoal">
                  <span className="font-semibold text-pink-deep">A. </span>
                  {item.answer}
                </p>
              ) : (
                <p className="mt-3 text-xs text-studio-slate">
                  {t("inquiryPending")}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
