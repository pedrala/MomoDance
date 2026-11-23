import { setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import ProductGrid from "@/components/ProductGrid";
import Shop from "@/components/Shop";
import SizeGuide from "@/components/SizeGuide";
import Footer from "@/components/Footer";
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
      <Hero />
      <ProductGrid id="products" products={products} />
      <Shop />
      <SizeGuide />
      <Footer />
    </main>
  );
}
