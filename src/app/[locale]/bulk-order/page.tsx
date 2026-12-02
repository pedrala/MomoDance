import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BulkOrderForm from "@/components/BulkOrderForm";

type Props = { params: { locale: string } };

export default function BulkOrderPage({ params }: Props) {
  setRequestLocale(params.locale);

  return (
    <main>
      <Header />
      <section className="bg-studio-mist px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <BulkOrderForm />
      </section>
      <Footer />
    </main>
  );
}
