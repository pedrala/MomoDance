import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import ChatWidget from "@/components/ChatWidget";
import { AuthProvider } from "@/context/AuthContext";
import { routing, type Locale } from "@/i18n/routing";

type Props = {
  children: ReactNode;
  params: { locale: string };
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations({ locale: params.locale, namespace: "meta" });
  return {
    title: t("title"),
    description: t("description"),
    icons: {
      icon: [
        { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/brand/momodance-mark.png", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = params;
  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  const fontClass = locale === "ja" ? "font-jp" : "font-kr";

  return (
    <div lang={locale} className={`font-sans ${fontClass} min-h-screen pb-[5.25rem] lg:pb-0`}>
      <NextIntlClientProvider messages={messages}>
        <AuthProvider>
          {children}
          <ChatWidget />
        </AuthProvider>
      </NextIntlClientProvider>
    </div>
  );
}
