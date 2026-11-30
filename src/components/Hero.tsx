import { getTranslations } from "next-intl/server";

const NEON_MV_ID = "KGK2KZOFAPE";
// Chorus highlight (~0:57) — A2O LITE 'NEON' Official Video
const NEON_EMBED = `https://www.youtube.com/embed/${NEON_MV_ID}?start=57&autoplay=1&mute=1&loop=1&playlist=${NEON_MV_ID}&rel=0&modestbranding=1&playsinline=1`;

export default async function Hero() {
  const t = await getTranslations("hero");

  return (
    <section
      id="top"
      className="relative min-h-[100svh] overflow-hidden bg-studio-black"
    >
      <div
        className="absolute inset-0 animate-fade-in"
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 70% 40%, rgba(244,167,185,0.22), transparent 55%),
            linear-gradient(160deg, #1a1a1a 0%, #0e0e0e 45%, #2a2426 100%)
          `,
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[32%] animate-drift opacity-60"
        style={{
          background:
            "linear-gradient(to top, rgba(244,167,185,0.18), transparent)",
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-center gap-10 px-5 pb-16 pt-28 md:gap-12 md:px-8 md:pb-24 md:pt-20 lg:flex-row lg:items-center lg:gap-10 xl:gap-14">
        <div className="relative z-20 w-full min-w-0 lg:max-w-[min(100%,28rem)] lg:shrink-0 xl:max-w-[32rem]">
          <p className="animate-fade-up font-display text-[clamp(1.75rem,5.5vw,3.75rem)] font-bold leading-none tracking-tight text-white">
            MomoDance
          </p>
          <h1 className="animate-fade-up-delay mt-5 text-balance text-xl font-semibold leading-snug text-white/90 sm:text-2xl md:text-3xl">
            {t("headline")}
            <br className="hidden sm:block" /> {t("headlineLine2")}
          </h1>
          <p className="animate-fade-up-delay-2 mt-4 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
            {t("sub")}
          </p>
          <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#products"
              className="rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep"
            >
              {t("ctaProducts")}
            </a>
            <a
              href="#size"
              className="rounded-md border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white/50 hover:bg-white/15"
            >
              {t("ctaSize")}
            </a>
          </div>
        </div>

        <div className="relative z-10 w-full min-w-0 flex-1 lg:max-w-xl">
          <p className="mb-3 text-xs font-medium tracking-wide text-white/50">
            {t("videoLabel")}
          </p>
          <div className="relative aspect-video w-full overflow-hidden bg-studio-charcoal shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <iframe
              src={NEON_EMBED}
              title={t("videoTitle")}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
