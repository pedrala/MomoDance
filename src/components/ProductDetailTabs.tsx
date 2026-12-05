"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { Link } from "@/i18n/routing";
import {
  createProductInquiry,
  createProductReview,
  deleteProductInquiry,
  deleteProductReview,
  getProductInquiries,
  getProductReviews,
  getReviewEligibility,
  mediaUrl,
} from "@/lib/api";
import type { Product, ProductInquiry, ProductReview } from "@/lib/types";

type TabId = "info" | "reviews" | "related" | "recommend" | "inquiry";

type Props = {
  productId: number;
  productName: string;
  detailImages: string[];
  description: string;
  fabric: string;
  related: Product[];
  /** Whole catalog, so one product can be picked from the viewer's saved styles. */
  catalog: Product[];
};

const TABS: TabId[] = ["info", "reviews", "related", "recommend", "inquiry"];

const REVIEW_PHOTO_MAX = 3;
const REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const REVIEW_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ProductDetailTabs({
  productId,
  productName,
  detailImages,
  description,
  fabric,
  related,
  catalog,
}: Props) {
  const t = useTranslations("products");
  const { user, loading: authLoading } = useAuth();
  const [active, setActive] = useState<TabId>("info");
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [inquiries, setInquiries] = useState<ProductInquiry[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFiles, setReviewFiles] = useState<File[]>([]);
  // null = unknown yet (not logged in or still loading); server re-checks anyway.
  const [canReview, setCanReview] = useState<boolean | null>(null);
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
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
    recommend: null,
    inquiry: null,
  });

  useEffect(() => {
    setCanReview(null);
    if (!user) return;
    let cancelled = false;
    getReviewEligibility(productId)
      .then((ok) => {
        if (!cancelled) setCanReview(ok);
      })
      .catch(() => {
        /* keep unknown; the server rejects ineligible submissions */
      });
    return () => {
      cancelled = true;
    };
  }, [user, productId]);

  const reviewPreviews = useMemo(
    () => reviewFiles.map((file) => URL.createObjectURL(file)),
    [reviewFiles],
  );
  useEffect(() => {
    return () => reviewPreviews.forEach((url) => URL.revokeObjectURL(url));
  }, [reviewPreviews]);

  useEffect(() => {
    if (!zoomSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomSrc(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomSrc]);

  function onPickReviewPhotos(list: FileList | null) {
    if (!list || list.length === 0) return;
    const next = [...reviewFiles];
    let error = "";
    for (const file of Array.from(list)) {
      if (!REVIEW_PHOTO_TYPES.includes(file.type)) {
        error = t("reviewPhotoType");
      } else if (file.size > REVIEW_PHOTO_MAX_BYTES) {
        error = t("reviewPhotoTooBig");
      } else if (next.length >= REVIEW_PHOTO_MAX) {
        error = t("reviewPhotoLimit");
      } else {
        next.push(file);
      }
    }
    setReviewFiles(next);
    setReviewError(error);
  }

  const ratingStats = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[star] += 1;
      sum += star;
    }
    const total = reviews.length;
    const max = Math.max(...Object.values(counts));
    return {
      counts,
      total,
      average: total > 0 ? sum / total : 0,
      // The most-chosen rating is highlighted, like the reference page.
      topStar: total > 0 ? [5, 4, 3, 2, 1].find((n) => counts[n] === max) : undefined,
    };
  }, [reviews]);

  const labels: Record<TabId, string> = {
    info: t("tabInfo"),
    reviews: t("tabReviews", { count: reviews.length }),
    related: t("tabRelated"),
    recommend: t("tabRecommend"),
    inquiry: t("tabInquiry", { count: inquiries.length }),
  };

  // One product that shares a saved style tag, preferring the closest match.
  const recommendation = useMemo(() => {
    const saved = user?.style_tags ?? [];
    if (saved.length === 0) return null;
    const mine = new Set(saved);
    const ranked = catalog
      .map((item) => ({
        item,
        score: (item.style_tags ?? []).filter((tag) => mine.has(tag)).length,
      }))
      .filter((entry) => entry.item.id !== productId && entry.score > 0)
      .sort((a, b) => b.score - a.score || a.item.id - b.item.id);
    return ranked[0]?.item ?? null;
  }, [catalog, productId, user?.style_tags]);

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
        photos: reviewFiles,
      });
      setReviews((prev) => [created, ...prev]);
      setReviewBody("");
      setReviewRating(5);
      setReviewFiles([]);
    } catch (err) {
      if ((err as { status?: number })?.status === 403) {
        setCanReview(false);
        window.alert(t("reviewNotPurchased"));
      } else {
        setReviewError(err instanceof Error ? err.message : "Error");
      }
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

  // Only accounts the admin allowed see the delete buttons (the server checks again).
  const canModerate = Boolean(user?.can_moderate);

  async function onDeleteReview(id: number) {
    if (!window.confirm(t("moderatorDeleteReviewConfirm"))) return;
    try {
      await deleteProductReview(productId, id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("moderatorDeleteFail"));
    }
  }

  async function onDeleteInquiry(id: number) {
    if (!window.confirm(t("moderatorDeleteInquiryConfirm"))) return;
    try {
      await deleteProductInquiry(productId, id);
      setInquiries((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("moderatorDeleteFail"));
    }
  }

  const alreadyReviewed = Boolean(user) && reviews.some((r) => r.is_mine);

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
            {detailImages.map((src) => {
              // Size-chart shots are usually wider tables; keep them smaller than look photos.
              const sizeChart = /size/i.test(src);
              return (
                <div
                  key={src}
                  className={`overflow-hidden bg-studio-mist/30 ${
                    sizeChart ? "mx-auto w-[70%]" : ""
                  }`}
                >
                  <Image
                    src={src}
                    alt={`${productName} ${t("tabInfo")}`}
                    width={1200}
                    height={2400}
                    className="h-auto w-full object-contain"
                    sizes={
                      sizeChart
                        ? "(max-width: 1152px) 70vw, 806px"
                        : "(max-width: 1152px) 100vw, 1152px"
                    }
                  />
                </div>
              );
            })}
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

        {!listLoading && (
          <div className="mt-6 flex items-stretch border-y border-studio-lavender/50 py-6">
            <div className="flex w-[7.5rem] shrink-0 flex-col items-center justify-center text-center sm:w-56">
              <p className="flex items-center gap-1.5 text-4xl font-bold leading-none text-studio-charcoal sm:text-5xl">
                <span className="text-3xl text-pink-deep sm:text-4xl" aria-hidden>
                  ★
                </span>
                {ratingStats.average.toFixed(1)}
              </p>
              <p className="mt-3 text-xs text-studio-slate sm:text-sm">
                {t("reviewCount", { count: ratingStats.total })}
              </p>
            </div>
            <ul className="ml-3 flex flex-1 flex-col justify-center gap-2.5 border-l border-studio-lavender/50 pl-3 sm:ml-6 sm:pl-8">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingStats.counts[star];
                const pct = ratingStats.total > 0 ? (count / ratingStats.total) * 100 : 0;
                const top = ratingStats.topStar === star;
                return (
                  <li key={star} className="flex items-center gap-2 sm:gap-3">
                    <span
                      className={`w-[6.75rem] shrink-0 whitespace-nowrap text-[11px] sm:w-40 sm:text-sm ${
                        top
                          ? "font-bold text-studio-charcoal"
                          : "text-studio-slate"
                      }`}
                    >
                      {t(`reviewStar${star}`)}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-studio-lavender/40">
                      <span
                        className={`block h-full rounded-full ${
                          top ? "bg-pink-deep" : "bg-studio-slate/40"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="w-6 shrink-0 text-right text-[11px] tabular-nums text-studio-slate sm:w-8 sm:text-sm">
                      {count}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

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
            <div>
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-studio-lavender/70 bg-white px-3 py-2 text-sm font-medium text-studio-charcoal transition hover:bg-studio-mist">
                  <span aria-hidden>📷</span>
                  {t("reviewPhotoAdd")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      onPickReviewPhotos(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={reviewBusy}
                  onClick={(e) => {
                    // Runs before form validation, so the notice shows even with an empty form.
                    if (canReview === false) {
                      e.preventDefault();
                      window.alert(t("reviewNotPurchased"));
                    }
                  }}
                  className="shrink-0 rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
                >
                  {reviewBusy ? t("reviewSubmitting") : t("reviewSubmit")}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-studio-slate">
                {t("reviewPhotoHint")}
              </p>
              {reviewPreviews.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {reviewPreviews.map((src, i) => (
                    <li key={src} className="relative h-20 w-20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={t("reviewPhotoAlt", { n: i + 1 })}
                        className="h-full w-full rounded-md border border-studio-lavender/60 object-cover"
                      />
                      <button
                        type="button"
                        aria-label={t("reviewPhotoRemove")}
                        onClick={() =>
                          setReviewFiles((prev) =>
                            prev.filter((_, idx) => idx !== i),
                          )
                        }
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-studio-charcoal text-xs leading-none text-white"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {reviewError && (
              <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                {reviewError}
              </p>
            )}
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
                  <p className="text-xs text-studio-slate">
                    {review.created_at}
                  </p>
                  {canModerate && (
                    <button
                      type="button"
                      onClick={() => void onDeleteReview(review.id)}
                      className="text-xs font-semibold text-red-600 underline"
                    >
                      {t("moderatorDelete")}
                    </button>
                  )}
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
                {review.photo_urls?.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {review.photo_urls.map((url, i) => {
                      const src = mediaUrl(url) ?? url;
                      return (
                        <li key={url}>
                          <button
                            type="button"
                            onClick={() => setZoomSrc(src)}
                            className="block overflow-hidden rounded-md border border-studio-lavender/60"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt={t("reviewPhotoAlt", { n: i + 1 })}
                              loading="lazy"
                              className="h-24 w-24 object-cover sm:h-28 sm:w-28"
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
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
        id="product-recommend"
        ref={(el) => {
          sectionRefs.current.recommend = el;
        }}
        className="scroll-mt-36 border-b border-studio-lavender/40 py-12 md:py-16"
      >
        <h2 className="font-display text-xl font-bold text-studio-charcoal md:text-2xl">
          {t("tabRecommend")}
        </h2>
        {authLoading ? null : !user ? (
          <p className="mt-6 text-sm text-studio-slate">
            {t("recommendLogin")}{" "}
            <Link href="/login" className="font-semibold underline">
              {t("loginLink")}
            </Link>
          </p>
        ) : (user.style_tags ?? []).length === 0 ? (
          <p className="mt-6 text-sm text-studio-slate">
            {t("recommendNoTags")}{" "}
            <Link href="/profile" className="font-semibold underline">
              {t("recommendProfile")}
            </Link>
          </p>
        ) : recommendation ? (
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-6 lg:grid-cols-3">
            <ProductCard product={recommendation} />
          </div>
        ) : (
          <p className="mt-6 text-sm text-studio-slate">{t("recommendEmpty")}</p>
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
            <div className="flex flex-wrap items-end justify-between gap-3">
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
              <button
                type="submit"
                disabled={inquiryBusy}
                className="ml-auto rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {inquiryBusy ? t("inquirySubmitting") : t("inquirySubmit")}
              </button>
            </div>
            {inquiryError && (
              <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                {inquiryError}
              </p>
            )}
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
                    <p className="text-xs text-studio-slate">
                      {item.created_at}
                      {canModerate && (
                        <button
                          type="button"
                          onClick={() => void onDeleteInquiry(item.id)}
                          className="ml-3 font-semibold text-red-600 underline"
                        >
                          {t("moderatorDelete")}
                        </button>
                      )}
                    </p>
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
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => void onDeleteInquiry(item.id)}
                            className="ml-3 font-semibold text-red-600 underline"
                          >
                            {t("moderatorDelete")}
                          </button>
                        )}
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
      {zoomSrc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomSrc(null)}
        >
          <button
            type="button"
            aria-label={t("reviewPhotoClose")}
            onClick={() => setZoomSrc(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl text-white"
          >
            ×
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomSrc}
            alt=""
            className="max-h-full max-w-full rounded-md object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
