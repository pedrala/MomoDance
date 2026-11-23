import { getTranslations } from "next-intl/server";

export default async function Footer() {
  const t = await getTranslations("footer");

  return (
    <footer className="bg-studio-black px-5 py-12 text-studio-lavender md:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-xl font-bold text-white">MomoStation</p>
          <p className="mt-2 max-w-sm text-sm text-studio-lavender/80">
            {t("tagline")}
          </p>
        </div>
        <p className="text-xs text-studio-lavender/50">
          © {new Date().getFullYear()} MomoStation
        </p>
      </div>
    </footer>
  );
}
