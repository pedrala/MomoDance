import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import GroupDetail from "@/components/GroupDetail";

type Props = { params: { locale: string; id: string } };

export default function CommunityGroupPage({ params }: Props) {
  setRequestLocale(params.locale);
  const groupId = Number(params.id);
  if (!Number.isInteger(groupId) || groupId < 1) notFound();

  return (
    <main className="lg:flex lg:min-h-screen lg:flex-col">
      <Header />
      <GroupDetail groupId={groupId} />
      <Footer />
    </main>
  );
}
