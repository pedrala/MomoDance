import { getTranslations } from "next-intl/server";
import HeroVideo from "./HeroVideo";

export default async function Hero() {
  const t = await getTranslations("hero");

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-studio-black lg:flex lg:flex-1 lg:flex-col lg:justify-center"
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

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-8 md:gap-6 md:px-8 lg:flex-row lg:items-center lg:gap-10 lg:py-14 xl:gap-14">
        <div className="relative z-20 w-full min-w-0 lg:max-w-[min(100%,28rem)] lg:shrink-0 xl:max-w-[32rem]">
          <p className="animate-fade-up font-display text-[clamp(1.75rem,5.5vw,3.75rem)] font-bold leading-none tracking-tight text-white">
            MomoDance
          </p>
          <h1 className="animate-fade-up-delay mt-3 text-balance text-lg font-semibold leading-snug text-white/90 sm:text-2xl md:mt-4 md:text-3xl">
            {t("headline")}
            <br className="hidden sm:block" /> {t("headlineLine2")}
          </h1>
          <p className="animate-fade-up-delay-2 mt-3 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
            {t("sub")}
          </p>
          <div className="animate-fade-up-delay-2 mt-4 flex flex-wrap items-center gap-3 md:mt-6">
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

        <HeroVideo label={t("videoLabel")} title={t("videoTitle")} />
      </div>
    </section>
  );
}
