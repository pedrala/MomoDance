import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

type Props = { params: { locale: string } };

export default function FindPasswordPage({ params }: Props) {
  setRequestLocale(params.locale);
  return (
    <main>
      <Header />
      <section className="min-h-[100svh] bg-studio-mist px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <ForgotPasswordForm />
      </section>
      <Footer />
    </main>
  );
}
