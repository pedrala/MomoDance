import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AddToCart from "@/components/AddToCart";
import ProductDetailTabs from "@/components/ProductDetailTabs";
import VirtualTryOn from "@/components/VirtualTryOn";
import { Link } from "@/i18n/routing";
import { formatPrice, getProduct, getProducts } from "@/lib/api";
import { localizeProduct } from "@/lib/productI18n";
import type { Product } from "@/lib/types";

type Props = {
  params: { locale: string; id: string };
};

export default async function ProductDetailPage({ params }: Props) {
  setRequestLocale(params.locale);
  const t = await getTranslations("products");
  const id = Number(params.id);
  if (Number.isNaN(id)) notFound();

  let product: Product;
  try {
    product = await getProduct(id);
  } catch {
    notFound();
  }

  const categoryKey = product.category;
  let related: Product[] = [];
  let catalog: Product[] = [];
  try {
    const [inCategory, all] = await Promise.all([
      getProducts(categoryKey),
      getProducts(),
    ]);
    related = inCategory.filter((p) => p.id !== product.id).slice(0, 6);
    catalog = all;
  } catch {
    related = [];
    catalog = [];
  }

  const localized = localizeProduct(product, t);
  const relatedLocalized = related.map((p) => localizeProduct(p, t));
  const catalogLocalized = catalog.map((p) => localizeProduct(p, t));
  const detailImages = localized.gallery.filter((src) => src !== localized.image);

  return (
    <main className="pb-20 lg:pb-0">
      <Header />
      <div className="bg-studio-white pt-24 md:pt-28">
        <div className="mx-auto max-w-6xl px-5 pb-16 md:px-8 md:pb-24">
          <nav className="mb-8 text-sm text-studio-slate">
            <Link href="/" className="transition hover:text-studio-charcoal">
              {t("home")}
            </Link>
            <span className="mx-2">/</span>
            <Link
              href="/#products"
              className="transition hover:text-studio-charcoal"
            >
              {t("title")}
            </Link>
            <span className="mx-2">/</span>
            <Link
              href={`/?category=${encodeURIComponent(categoryKey)}#products`}
              className="transition hover:text-studio-charcoal"
            >
              {localized.category}
            </Link>
            <span className="mx-2">/</span>
            <span className="text-studio-charcoal">{localized.name}</span>
          </nav>

          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-3">
              <div className="relative aspect-[4/5] overflow-hidden bg-studio-mist">
                <Image
                  src={localized.image}
                  alt={localized.name}
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
            </div>

            <div className="lg:pt-4">
              <p className="flex items-center gap-2 text-sm font-medium text-studio-slate">
                {localized.category}
                {localized.gender && (
                  <span className="rounded-full border border-studio-lavender/70 bg-white px-2.5 py-0.5 text-xs font-semibold text-studio-charcoal">
                    {t(`gender.${localized.gender}`)}
                  </span>
                )}
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl">
                {localized.name}
              </h1>
              <p className="mt-3 text-lg font-semibold text-studio-charcoal">
                {formatPrice(localized.price, params.locale)}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-studio-slate md:text-base">
                {localized.summary}
              </p>

              <div className="mt-6 border-l-2 border-pink-soft pl-4">
                <p className="text-xs font-medium text-studio-slate">
                  {t("sizeTip")}
                </p>
                <p className="mt-1 text-sm font-semibold text-studio-charcoal">
                  {localized.size_tip}
                </p>
              </div>

              <div className="mt-8">
                <AddToCart product={product} />
                <VirtualTryOn product={product} />
              </div>
            </div>
          </div>

          <ProductDetailTabs
            productId={product.id}
            productName={localized.name}
            detailImages={detailImages}
            description={localized.description}
            fabric={localized.fabric}
            related={relatedLocalized}
            catalog={catalogLocalized}
          />
        </div>
      </div>
      <Footer />
    </main>
  );
}
