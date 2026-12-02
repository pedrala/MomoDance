import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CheckoutForm from "@/components/CheckoutForm";

type Props = { params: { locale: string } };

export default function CheckoutPage({ params }: Props) {
  setRequestLocale(params.locale);
  return (
    <main className="pb-24 lg:pb-0">
      <Header />
      <section className="min-h-[100svh] bg-studio-white px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto max-w-6xl">
          <CheckoutForm />
        </div>
      </section>
      <Footer />
    </main>
  );
}
