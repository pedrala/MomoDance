"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

// Official music videos trending on YouTube (Dec 2026). Thumbnails are served
// by YouTube, so the images are not copied into this repo.
const STAGES: { id: string; group: string; song: string }[] = [
  { id: "bMhDJ0S0OBA", group: "ILLIT", song: "It's Me" },
  { id: "_gyultVTesk", group: "BTS", song: "2.0" },
  { id: "x3eqqoZPV_E", group: "BABYMONSTER", song: "CHOOM" },
  { id: "m7k9UMcHbr0", group: "KATSEYE", song: "Animal" },
  { id: "F7sGJVUrkjQ", group: "Hearts2Hearts", song: "RUDE!" },
  { id: "BZ4UzthYTss", group: "Stray Kids", song: "This & That" },
  { id: "-q_S27LbNKU", group: "ATEEZ", song: "BAD" },
  { id: "83C3TZ4Zm_o", group: "aespa", song: "LEMONADE" },
  { id: "2GJfWMYCWY0", group: "BLACKPINK", song: "GO" },
  { id: "9qkpcLK422o", group: "IVE", song: "BANG BANG" },
];

function Arrow({ direction, label, disabled, onClick }: {
  direction: "prev" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/80 disabled:opacity-30 ${
        direction === "prev" ? "left-2" : "right-2"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
        {direction === "prev" ? <path d="M15 5 8 12l7 7" /> : <path d="m9 5 7 7-7 7" />}
      </svg>
    </button>
  );
}

const AUTO_MS = 4000;

function strideOf(el: HTMLElement) {
  const slide = el.firstElementChild as HTMLElement | null;
  if (!slide) return 0;
  const gap = parseFloat(getComputedStyle(el).columnGap || "0") || 0;
  return slide.offsetWidth + gap;
}

export default function StageCarousel() {
  const t = useTranslations("hero");
  const scroller = useRef<HTMLDivElement>(null);
  const hold = useRef({ hover: false, hidden: false, off: false });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  // Second copy lets autoplay keep moving right, then jump back without a blank gap.
  const slides = [...STAGES, ...STAGES];

  function updateEnds() {
    const el = scroller.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  function normalize(el: HTMLElement) {
    const stride = strideOf(el);
    if (!stride) return;
    const setWidth = stride * STAGES.length;
    if (el.scrollLeft < setWidth - 1) return;
    const previous = el.style.scrollBehavior;
    el.style.scrollBehavior = "auto";
    el.scrollLeft -= setWidth;
    el.style.scrollBehavior = previous;
  }

  function move(direction: 1 | -1) {
    const el = scroller.current;
    if (!el) return;
    const stride = strideOf(el);
    if (!stride) return;
    if (direction === 1) normalize(el);
    const index = Math.round(el.scrollLeft / stride);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Snap would pull a smooth scroll onto the following slide, so turn it off
    // until the scroll finishes.
    el.style.scrollSnapType = "none";
    el.scrollTo({ left: (index + direction) * stride, behavior: reduce ? "auto" : "smooth" });
  }

  useEffect(() => {
    const el = scroller.current;
    if (!el || el.dataset.autoplay === "1") return;
    el.dataset.autoplay = "1";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onScrollEnd = () => {
      el.style.scrollSnapType = "";
      normalize(el);
    };
    el.addEventListener("scrollend", onScrollEnd);

    const onVisibility = () => {
      hold.current.hidden = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);

    const observer = new IntersectionObserver(
      ([entry]) => {
        hold.current.off = !entry?.isIntersecting;
      },
      { threshold: 0.5 },
    );
    observer.observe(el);

    const timer = window.setInterval(() => {
      const paused = hold.current.hover || hold.current.hidden || hold.current.off;
      if (reduce || paused) return;
      move(1);
    }, AUTO_MS);

    return () => {
      window.clearInterval(timer);
      delete el.dataset.autoplay;
      el.removeEventListener("scrollend", onScrollEnd);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
    // move closes over the latest scroller ref; the effect runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      aria-label={t("stageLabel")}
      className="relative bg-studio-black pb-8 pt-2 lg:pb-6 lg:pt-4"
      onMouseEnter={() => {
        if (window.matchMedia("(hover: hover)").matches) hold.current.hover = true;
      }}
      onMouseLeave={() => {
        hold.current.hover = false;
      }}
    >
      <Arrow direction="prev" label={t("stagePrev")} disabled={!canPrev} onClick={() => move(-1)} />
      <Arrow direction="next" label={t("stageNext")} disabled={!canNext} onClick={() => move(1)} />
      <div
        ref={scroller}
        onScroll={updateEnds}
        className="flex gap-2 overflow-x-auto scroll-smooth snap-x snap-mandatory px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((stage, index) => {
          const clone = index >= STAGES.length;
          return (
            <a
              key={`${stage.id}-${index}`}
              href={`https://www.youtube.com/watch?v=${stage.id}`}
              target="_blank"
              rel="noreferrer"
              aria-hidden={clone || undefined}
              tabIndex={clone ? -1 : undefined}
              className="group relative aspect-video w-full shrink-0 snap-start overflow-hidden lg:w-[30%]"
            >
              {/* YouTube-hosted thumbnail; plain img avoids the image optimizer allow-list. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${stage.id}/maxresdefault.jpg`}
                alt={clone ? "" : `${stage.group} ${stage.song}`}
                loading={index < 2 ? "eager" : "lazy"}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-8 text-xs font-semibold text-white sm:text-sm">
                {stage.group}
                <span className="ml-1.5 font-normal text-white/75">{stage.song}</span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
