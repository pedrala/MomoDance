import { Suspense } from "react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import OrderDetail from "@/components/OrderDetail";

type Props = {
  params: { locale: string; id: string };
};

export default async function OrderDetailPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations("orders");
  const orderId = Number(params.id);

  return (
    <main>
      <Header />
      <section className="min-h-[100svh] bg-studio-white px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto max-w-6xl">
          {Number.isNaN(orderId) ? (
            <p className="text-sm">{t("invalid")}</p>
          ) : (
            <Suspense
              fallback={
                <p className="text-sm text-studio-slate">{t("detailLoading")}</p>
              }
            >
              <OrderDetail orderId={orderId} />
            </Suspense>
          )}
        </div>
      </section>
      <Footer />
    </main>
  );
}
