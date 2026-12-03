import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import StageCarousel from "@/components/StageCarousel";
import CategoryShop from "@/components/CategoryShop";
import SizeGuide from "@/components/SizeGuide";
import Footer from "@/components/Footer";
import HomeFooter from "@/components/HomeFooter";
import { getProducts } from "@/lib/api";
import type { Product } from "@/lib/types";

type Props = {
  params: { locale: string };
};

export default async function Home({ params }: Props) {
  setRequestLocale(params.locale);

  let products: Product[] = [];
  try {
    products = await getProducts();
  } catch {
    products = [];
  }

  return (
    <main>
      <Header />
      <div className="flex min-h-[100svh] flex-col bg-studio-black max-lg:justify-center lg:flex-col">
        <Hero />
        <StageCarousel />
      </div>
      <CategoryShop id="products" products={products} />
      <SizeGuide />
      <HomeFooter>
        <Footer className="" />
      </HomeFooter>
    </main>
  );
}
