"use client";

import Image from "next/image";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { Link } from "@/i18n/routing";
import {
  createProductInquiry,
  createProductReview,
  getProductInquiries,
  getProductReviews,
} from "@/lib/api";
import type { Product, ProductInquiry, ProductReview } from "@/lib/types";

type TabId = "info" | "reviews" | "related" | "inquiry";

type Props = {
  productId: number;
  productName: string;
  detailImages: string[];
  description: string;
  fabric: string;
  related: Product[];
};

const TABS: TabId[] = ["info", "reviews", "related", "inquiry"];

export default function ProductDetailTabs({
  productId,
  productName,
  detailImages,
  description,
  fabric,
  related,
}: Props) {
  const t = useTranslations("products");
  const { user, loading: authLoading } = useAuth();
  const [active, setActive] = useState<TabId>("info");
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [inquiries, setInquiries] = useState<ProductInquiry[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [inquiryText, setInquiryText] = useState("");
  const [inquiryPublic, setInquiryPublic] = useState(true);
  const [reviewError, setReviewError] = useState("");
  const [inquiryError, setInquiryError] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const scrollingTo = useRef<TabId | null>(null);
  const sectionRefs = useRef<Record<TabId, HTMLElement | null>>({
    info: null,
    reviews: null,
    related: null,
    inquiry: null,
  });

  const labels: Record<TabId, string> = {
    info: t("tabInfo"),
    reviews: t("tabReviews", { count: reviews.length }),
    related: t("tabRelated"),
    inquiry: t("tabInquiry", { count: inquiries.length }),
  };

  useEffect(() => {
    let cancelled = false;
    // Drop cached list immediately on auth change so private content
    // cannot linger after logout before the refetch finishes.
    setInquiries([]);
    setListLoading(true);
    (async () => {
      try {
        const [reviewList, inquiryList] = await Promise.all([
          getProductReviews(productId),
          getProductInquiries(productId),
        ]);
        if (!cancelled) {
          setReviews(reviewList.items);
          setInquiries(inquiryList.items);
        }
      } catch {
        if (!cancelled) {
          setReviews([]);
          setInquiries([]);
        }
      } finally {
        if (!cancelled) setListLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [productId, user?.id]);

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
    const top = el.getBoundingClientRect().top + window.scrollY - 132;
    window.scrollTo({ top, behavior: "smooth" });
    window.setTimeout(() => {
      scrollingTo.current = null;
    }, 700);
  }

  async function onSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setReviewError("");
    setReviewBusy(true);
    try {
      const created = await createProductReview(productId, {
        rating: reviewRating,
        body: reviewBody.trim(),
      });
      setReviews((prev) => [created, ...prev]);
      setReviewBody("");
      setReviewRating(5);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Error");
    } finally {
      setReviewBusy(false);
    }
  }

  async function onSubmitInquiry(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setInquiryError("");
    setInquiryBusy(true);
    try {
      const created = await createProductInquiry(
        productId,
        inquiryText.trim(),
        inquiryPublic,
      );
      setInquiries((prev) => [created, ...prev]);
      setInquiryText("");
      setInquiryPublic(true);
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : "Error");
    } finally {
      setInquiryBusy(false);
    }
  }

  const alreadyReviewed =
    Boolean(user) && reviews.some((r) => r.user_id === user?.id);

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

        {!authLoading && !user && (
          <p className="mt-4 rounded-md bg-studio-mist px-4 py-3 text-sm text-studio-slate">
            {t("reviewLoginHint")}{" "}
            <Link href="/login" className="font-semibold underline">
              {t("loginLink")}
            </Link>
          </p>
        )}

        {user && !alreadyReviewed && (
          <form onSubmit={onSubmitReview} className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-studio-charcoal">
                {t("reviewRating")}
              </span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setReviewRating(n)}
                  className={`text-lg leading-none ${
                    n <= reviewRating ? "text-pink-deep" : "text-studio-lavender"
                  }`}
                  aria-label={`${n}`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              required
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              rows={3}
              placeholder={t("reviewPlaceholder")}
              className="w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            {reviewError && (
              <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                {reviewError}
              </p>
            )}
            <button
              type="submit"
              disabled={reviewBusy}
              className="rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
            >
              {reviewBusy ? t("reviewSubmitting") : t("reviewSubmit")}
            </button>
          </form>
        )}

        {user && alreadyReviewed && (
          <p className="mt-4 text-sm text-studio-slate">{t("reviewAlready")}</p>
        )}

        {listLoading ? (
          <p className="mt-8 text-sm text-studio-slate">{t("feedbackLoading")}</p>
        ) : reviews.length === 0 ? (
          <p className="mt-8 text-sm text-studio-slate">{t("reviewsEmpty")}</p>
        ) : (
          <ul className="mt-8 space-y-5">
            {reviews.map((review) => (
              <li
                key={review.id}
                className="border border-studio-lavender/50 bg-white px-5 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-studio-charcoal">
                    {review.author_name}
                  </p>
                  <p className="text-xs text-studio-slate">
                    {review.created_at}
                  </p>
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
        )}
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
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-6 lg:grid-cols-3">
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

        {!authLoading && !user && (
          <p className="mt-4 rounded-md bg-studio-mist px-4 py-3 text-sm text-studio-slate">
            {t("inquiryLoginHint")}{" "}
            <Link href="/login" className="font-semibold underline">
              {t("loginLink")}
            </Link>
          </p>
        )}

        {user && (
          <form onSubmit={onSubmitInquiry} className="mt-6 space-y-3">
            <textarea
              required
              value={inquiryText}
              onChange={(e) => setInquiryText(e.target.value)}
              rows={3}
              placeholder={t("inquiryPlaceholder")}
              className="w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-studio-charcoal">
                {t("inquiryVisibility")}
              </legend>
              <div className="flex flex-wrap gap-4 text-sm text-studio-slate">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="inquiry-visibility"
                    checked={inquiryPublic}
                    onChange={() => setInquiryPublic(true)}
                  />
                  {t("inquiryPublic")}
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="inquiry-visibility"
                    checked={!inquiryPublic}
                    onChange={() => setInquiryPublic(false)}
                  />
                  {t("inquiryPrivate")}
                </label>
              </div>
            </fieldset>
            {inquiryError && (
              <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                {inquiryError}
              </p>
            )}
            <button
              type="submit"
              disabled={inquiryBusy}
              className="rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
            >
              {inquiryBusy ? t("inquirySubmitting") : t("inquirySubmit")}
            </button>
          </form>
        )}

        {listLoading ? (
          <p className="mt-8 text-sm text-studio-slate">{t("feedbackLoading")}</p>
        ) : inquiries.length === 0 ? (
          <p className="mt-8 text-sm text-studio-slate">{t("inquiriesEmpty")}</p>
        ) : (
          <ul className="mt-8 space-y-4">
            {inquiries.map((item) => (
              <li
                key={item.id}
                className="border border-studio-lavender/50 bg-white px-5 py-4"
              >
                {item.is_secret === true ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-studio-charcoal">
                      {t("inquirySecretTitle")}
                    </p>
                    <p className="text-xs text-studio-slate">{item.created_at}</p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-studio-charcoal">
                        Q. {item.author_name}
                        {item.is_public === false && (
                          <span className="ml-2 text-xs font-medium text-studio-slate">
                            ({t("inquiryPrivate")})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-studio-slate">
                        {item.created_at}
                      </p>
                    </div>
                    <p className="mt-2 text-sm text-studio-slate">
                      {item.question}
                    </p>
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
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
