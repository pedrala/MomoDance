import { getTranslations } from "next-intl/server";

const keys = ["오버핏", "K팝 댄스웨어", "상의", "하의", "세트", "잡화", "트레이닝룩", "남성"] as const;

export default async function Shop() {
  const t = await getTranslations("shop");

  return (
    <section id="shop" className="bg-studio-mist px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-bold tracking-tight text-studio-charcoal md:text-4xl">
          {t("title")}
        </h2>
        <p className="mt-3 max-w-lg text-sm text-studio-slate md:text-base">
          {t("description")}
        </p>

        <ul className="mt-10 divide-y divide-studio-lavender/60 border-y border-studio-lavender/60">
          {keys.map((key) => (
            <li key={key}>
              <a
                href="#products"
                className="flex items-baseline justify-between gap-4 py-5 transition hover:text-pink-deep md:py-6"
              >
                <span className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                  {t(key)}
                </span>
                <span className="text-sm text-studio-slate">
                  {t(`${key}Desc`)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
