import Image from "next/image";

type Props = {
  variant?: "header" | "footer";
  className?: string;
  priority?: boolean;
};

export default function BrandLogo({
  variant = "header",
  className = "",
  priority = false,
}: Props) {
  const isHeader = variant === "header";

  return (
    <span
      className={`inline-flex items-center gap-2.5 ${className}`}
      aria-label="MomoDance"
    >
      <span
        className={`relative shrink-0 overflow-hidden rounded-md ${
          isHeader ? "h-9 w-9 md:h-10 md:w-10" : "h-10 w-10"
        }`}
      >
        <Image
          src="/brand/momodance-mark.png"
          alt=""
          fill
          sizes="40px"
          priority={priority}
          className="object-cover"
        />
      </span>
      <span
        className={`font-display font-bold tracking-tight ${
          isHeader
            ? "text-lg text-white md:text-xl"
            : "text-xl text-white"
        }`}
      >
        Momo
        <span className="text-pink-soft">Dance</span>
      </span>
    </span>
  );
}
