import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CityGroups from "@/components/CityGroups";
import { findCommunityCity } from "@/lib/communityCities";

type Props = { params: { locale: string; city: string } };

export default function CommunityCityPage({ params }: Props) {
  setRequestLocale(params.locale);
  if (!findCommunityCity(params.city)) notFound();

  return (
    <main>
      <Header />
      <CityGroups slug={params.city} />
      <Footer />
    </main>
  );
}
