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
    // While the chat is open (data-chat-fill) the page is exactly one window tall on desktop,
    // so the chat fills what the footer leaves and the footer stays visible below it.
    <main className="lg:flex lg:min-h-screen lg:flex-col lg:has-[[data-chat-fill]]:h-[100dvh]">
      <Header />
      <GroupDetail groupId={groupId} />
      <Footer />
    </main>
  );
}
