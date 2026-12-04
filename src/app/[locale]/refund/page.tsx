import { getTranslations, setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Link } from "@/i18n/routing";
import { getRefund } from "@/content/refund";

type Props = { params: { locale: string } };

export default async function RefundPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations("refund");
  const doc = getRefund(params.locale);

  return (
    <main>
      <Header />
      <section className="min-h-[100svh] bg-studio-white px-5 pb-20 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto max-w-3xl text-center">
          <Link
            href="/"
            className="inline-block text-sm text-studio-slate transition hover:text-studio-charcoal"
          >
            ← {t("back")}
          </Link>

          <h1 className="mt-8 font-display text-2xl font-bold tracking-tight text-studio-charcoal md:text-3xl">
            {t("pageTitle")}
          </h1>
          <p className="mt-4 text-base font-semibold text-studio-charcoal">
            {doc.title}
          </p>
          <p className="mt-2 whitespace-pre-line text-sm text-studio-slate">
            {doc.meta}
          </p>

          <div className="mt-12 space-y-10 text-left text-sm leading-relaxed text-studio-charcoal md:text-[15px]">
            {doc.sections.map((section, index) => (
              <article key={index} className="space-y-3">
                {section.heading ? (
                  <h2 className="font-semibold text-studio-charcoal">
                    {section.heading}
                  </h2>
                ) : null}
                <p className="whitespace-pre-line">{section.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
