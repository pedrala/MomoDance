import Image from "next/image";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getMagazine } from "@/content/magazine";

type Props = { params: { locale: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getMagazine(params.locale);
  return { title: `${page.title} | momodance` };
}

export default function MagazinePage({ params }: Props) {
  setRequestLocale(params.locale);
  const page = getMagazine(params.locale);
  const article = page.article;

  return (
    <main>
      <Header />
      <section className="min-h-[100svh] bg-studio-white px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-pink-deep">
            {page.title}
          </p>
          <h1 className="mt-2 max-w-3xl font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl lg:text-5xl">
            {page.sub}
          </h1>

          <article className="mt-10">
            <div className="relative aspect-[4/5] overflow-hidden bg-studio-mist sm:aspect-[16/10] lg:mx-auto lg:aspect-[713/1024] lg:max-w-4xl">
              <Image
                src={article.image}
                alt={article.imageAlt}
                fill
                priority
                className="object-cover object-top lg:object-contain"
                sizes="(max-width: 1024px) 100vw, 896px"
              />
            </div>

            <div className="mt-6 text-left lg:mt-10">
              <p className="text-xs font-semibold text-pink-deep">
                {article.kicker}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-studio-charcoal md:text-3xl lg:text-4xl">
                {article.title}
              </h2>
              <p className="mt-2 text-sm text-studio-slate">{article.date}</p>
              <p className="mt-5 max-w-3xl text-base leading-relaxed text-studio-charcoal lg:text-lg">
                {article.lead}
              </p>
            </div>

            <ol className="mt-10 space-y-6 lg:mt-14 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0">
              {article.tips.map((tip, index) => (
                <li
                  key={tip.title}
                  className="border-t border-studio-lavender/60 pt-6 lg:border lg:border-studio-lavender/50 lg:bg-white lg:p-7"
                >
                  <p className="text-xs font-semibold text-pink-deep">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-studio-charcoal">
                    {tip.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-studio-slate lg:text-[15px]">
                    {tip.body}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-16 lg:mt-20">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-pink-deep">
                {article.genreKicker}
              </p>
              <h2 className="mt-2 max-w-3xl font-display text-2xl font-bold leading-snug text-studio-charcoal md:text-3xl">
                {article.genreTitle}
              </h2>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-studio-charcoal">
                {article.genreLead}
              </p>

              <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-10">
                {article.genres.map((genre) => (
                  <article key={genre.name} className="bg-white">
                    <div className="relative aspect-[16/10] overflow-hidden bg-studio-mist">
                      <Image
                        src={genre.image}
                        alt={genre.imageAlt}
                        fill
                        className="object-cover object-top"
                        sizes="(max-width: 1024px) 100vw, 40vw"
                      />
                    </div>
                    <div className="px-1 py-5 lg:px-2 lg:py-6">
                      <h3 className="font-display text-xl font-bold text-studio-charcoal">
                        {genre.name}
                      </h3>
                      <p className="mt-2 text-sm font-medium leading-relaxed text-studio-charcoal lg:text-base">
                        {genre.summary}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-studio-slate lg:text-[15px]">
                        {genre.pieces}
                      </p>
                    </div>
                  </article>
                ))}
              </div>

              <p className="mt-4 max-w-3xl border-t border-studio-lavender/60 pt-6 text-base leading-relaxed text-studio-charcoal lg:mt-6">
                {article.close}
              </p>
            </div>
          </article>
        </div>
      </section>
      <Footer />
    </main>
  );
}
