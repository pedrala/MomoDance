import Image from "next/image";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/routing";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/api";
import WishlistHeart from "@/components/WishlistHeart";

type Props = {
  product: Product;
  showWish?: boolean;
};

export default function ProductCard({ product, showWish = false }: Props) {
  const locale = useLocale();
  return (
    <article className="group">
      <div className="relative aspect-[4/5] overflow-hidden bg-studio-mist">
        <Link href={`/products/${product.id}`} className="absolute inset-0 block">
          <Image
            src={product.image}
            alt={product.name}
            fill
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
            sizes="(max-width: 1024px) 50vw, 33vw"
          />
        </Link>
        {showWish && <WishlistHeart productId={product.id} />}
      </div>
      <Link href={`/products/${product.id}`} className="mt-3 block sm:mt-4">
        <p className="text-[11px] font-medium text-studio-slate sm:text-xs">
          {product.category}
        </p>
        <h3 className="mt-1 font-display text-base font-semibold leading-snug text-studio-charcoal transition group-hover:text-pink-deep sm:text-lg">
          {product.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-xs text-studio-slate sm:text-sm">
          {product.summary}
        </p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <p className="text-sm font-semibold text-studio-charcoal">
            {formatPrice(product.price, locale)}
          </p>
          <p className="text-[11px] font-medium text-pink-deep sm:text-xs">
            {product.size_tip}
          </p>
        </div>
      </Link>
    </article>
  );
}
