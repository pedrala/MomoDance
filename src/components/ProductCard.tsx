import Image from "next/image";
import { Link } from "@/i18n/routing";
import type { Product } from "@/lib/types";
import { formatPrice } from "@/lib/api";

type Props = {
  product: Product;
};

export default function ProductCard({ product }: Props) {
  return (
    <Link href={`/products/${product.id}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-studio-mist">
        <Image
          src={product.image}
          alt={product.name}
          fill
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      </div>
      <div className="mt-4">
        <p className="text-xs font-medium text-studio-slate">{product.category}</p>
        <h3 className="mt-1 font-display text-lg font-semibold text-studio-charcoal transition group-hover:text-pink-deep">
          {product.name}
        </h3>
        <p className="mt-1 text-sm text-studio-slate">{product.summary}</p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-studio-charcoal">
            {formatPrice(product.price)}
          </p>
          <p className="text-xs font-medium text-pink-deep">{product.size_tip}</p>
        </div>
      </div>
    </Link>
  );
}
