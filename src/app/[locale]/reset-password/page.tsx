import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ResetPasswordForm from "@/components/ResetPasswordForm";

type Props = { params: { locale: string } };

export default async function ResetPasswordPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations("auth");
  return (
    <main>
      <Header />
      <section className="min-h-[100svh] bg-studio-mist px-5 pb-16 pt-28 md:px-8 md:pt-32">
        <Suspense
          fallback={
            <p className="text-center text-sm text-studio-slate">
              {t("processing")}
            </p>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </section>
      <Footer />
    </main>
  );
}
