import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AdminInquiries from "@/components/AdminInquiries";

type Props = {
  params: { locale: string };
};

export const metadata: Metadata = {
  title: "Admin",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AdminPage({ params }: Props) {
  setRequestLocale(params.locale);

  return (
    <main className="min-h-[100svh] bg-studio-mist px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <AdminInquiries />
      </div>
    </main>
  );
}
