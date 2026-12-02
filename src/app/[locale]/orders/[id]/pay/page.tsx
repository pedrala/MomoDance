import { Suspense } from "react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PaymentForm from "@/components/PaymentForm";

type Props = {
  params: { locale: string; id: string };
};

export default async function OrderPayPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations("orders");
  const tPay = await getTranslations("payment");
  const orderId = Number(params.id);

  return (
    <main className="pb-24 lg:pb-0">
      <Header />
      <section className="min-h-[100svh] bg-studio-mist px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto max-w-6xl">
          {Number.isNaN(orderId) ? (
            <p className="text-sm">{t("invalid")}</p>
          ) : (
            <Suspense
              fallback={
                <p className="text-sm text-studio-slate">{tPay("loading")}</p>
              }
            >
              <PaymentForm orderId={orderId} />
            </Suspense>
          )}
        </div>
      </section>
      <Footer />
    </main>
  );
}
