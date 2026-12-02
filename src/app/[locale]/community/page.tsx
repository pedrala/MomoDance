import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CommunityOverview from "@/components/CommunityOverview";

type Props = { params: { locale: string } };

export default function CommunityPage({ params }: Props) {
  setRequestLocale(params.locale);

  return (
    <main>
      <Header />
      <CommunityOverview />
      <Footer />
    </main>
  );
}
