import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CityGroups from "@/components/CityGroups";
import { findCommunityCity, isCustomCitySlug } from "@/lib/communityCities";

type Props = { params: { locale: string; city: string } };

export default function CommunityCityPage({ params }: Props) {
  setRequestLocale(params.locale);
  // Member-added cities are checked against the API by the page itself.
  if (!findCommunityCity(params.city) && !isCustomCitySlug(params.city)) notFound();

  return (
    // On desktop the footer sits at the bottom of the window even when the list is short.
    <main className="lg:flex lg:min-h-screen lg:flex-col">
      <Header />
      <CityGroups slug={params.city} />
      <Footer />
    </main>
  );
}
