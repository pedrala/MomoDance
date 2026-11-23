import Image from "next/image";
import { getTranslations } from "next-intl/server";

export default async function Hero() {
  const t = await getTranslations("hero");

  return (
    <section
      id="top"
      className="relative min-h-[100svh] overflow-hidden bg-studio-black"
    >
      <div className="absolute inset-0 animate-fade-in">
        <Image
          src="https://images.unsplash.com/photo-1547153760-18fc86324424?auto=format&fit=crop&w=2400&q=80"
          alt=""
          fill
          priority
          className="object-cover object-[center_30%]"
          sizes="100vw"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `
              linear-gradient(105deg, rgba(247,245,246,0.94) 0%, rgba(247,245,246,0.82) 38%, rgba(244,167,185,0.28) 62%, rgba(14,14,14,0.35) 100%),
              linear-gradient(to top, rgba(247,245,246,0.55) 0%, transparent 42%)
            `,
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[28%] animate-drift opacity-50"
          style={{
            background:
              "linear-gradient(to top, rgba(244,167,185,0.25), transparent)",
          }}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-end px-5 pb-16 pt-28 md:justify-center md:px-8 md:pb-24 md:pt-20">
        <div className="max-w-xl">
          <p className="animate-fade-up font-display text-4xl font-bold tracking-tight text-studio-charcoal sm:text-5xl md:text-6xl lg:text-7xl">
            MomoStation
          </p>
          <h1 className="animate-fade-up-delay mt-5 text-balance text-xl font-semibold leading-snug text-studio-charcoal sm:text-2xl md:text-3xl">
            {t("headline")}
            <br className="hidden sm:block" /> {t("headlineLine2")}
          </h1>
          <p className="animate-fade-up-delay-2 mt-4 max-w-md text-sm leading-relaxed text-studio-slate sm:text-base">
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
              className="rounded-md border border-studio-charcoal/25 bg-white/70 px-5 py-3 text-sm font-semibold text-studio-charcoal backdrop-blur-sm transition hover:border-studio-charcoal/45 hover:bg-white"
            >
              {t("ctaSize")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
