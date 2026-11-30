import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AddToCart from "@/components/AddToCart";
import ProductCard from "@/components/ProductCard";
import VirtualTryOn from "@/components/VirtualTryOn";
import WishlistHeart from "@/components/WishlistHeart";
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
  try {
    const all = await getProducts(categoryKey);
    related = all.filter((p) => p.id !== product.id).slice(0, 3);
  } catch {
    related = [];
  }

  const localized = localizeProduct(product, t);
  const relatedLocalized = related.map((p) => localizeProduct(p, t));
  const detailImages = localized.gallery.filter((src) => src !== localized.image);

  return (
    <main>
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
                <WishlistHeart productId={product.id} />
              </div>
            </div>

            <div className="lg:pt-4">
              <p className="text-sm font-medium text-studio-slate">
                {localized.category}
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl">
                {localized.name}
              </h1>
              <p className="mt-3 text-lg font-semibold text-studio-charcoal">
                {formatPrice(localized.price)}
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

              <div className="mt-8 space-y-3 text-sm leading-relaxed text-studio-slate">
                <p>{localized.description}</p>
                <p>
                  <span className="font-medium text-studio-charcoal">
                    {t("fabric")}
                  </span>{" "}
                  {localized.fabric}
                </p>
              </div>
            </div>
          </div>

          {detailImages.length > 0 && (
            <section className="mt-14 space-y-6">
              {detailImages.map((src) => (
                <div
                  key={src}
                  className="overflow-hidden bg-studio-mist/30"
                >
                  <Image
                    src={src}
                    alt={`${localized.name} detail`}
                    width={1200}
                    height={2400}
                    className="h-auto w-full object-contain"
                    sizes="(max-width: 1152px) 100vw, 1152px"
                  />
                </div>
              ))}
            </section>
          )}

          {relatedLocalized.length > 0 && (
            <section className="mt-20 border-t border-studio-lavender/50 pt-16">
              <h2 className="font-display text-2xl font-bold text-studio-charcoal">
                {t("related")}
              </h2>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {relatedLocalized.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}
