import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import BrandLogo from "./BrandLogo";

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 fill-current"
    >
      <path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9A5.5 5.5 0 0 1 16.5 22h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 1.75A3.75 3.75 0 0 0 3.75 7.5v9A3.75 3.75 0 0 0 7.5 20.25h9A3.75 3.75 0 0 0 20.25 16.5v-9A3.75 3.75 0 0 0 16.5 3.75h-9z" />
      <path d="M12 7.25A4.75 4.75 0 1 1 7.25 12 4.75 4.75 0 0 1 12 7.25zm0 1.5A3.25 3.25 0 1 0 15.25 12 3.25 3.25 0 0 0 12 8.75z" />
      <circle cx="17.35" cy="6.65" r="1.05" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 fill-current"
    >
      <path d="M14.2 3h2.05c.18 1.55 1.05 2.95 2.35 3.85.85.58 1.85.9 2.9.95v2.15a6.9 6.9 0 0 1-3.85-1.2v6.55A6.3 6.3 0 1 1 11.2 8.95v2.25a4.05 4.05 0 1 0 3 3.9V3z" />
    </svg>
  );
}

const CUSTOMER_SERVICE_PHONE = "010-9489-8114";

export default async function Footer({
  className = "hidden lg:block",
}: {
  className?: string;
}) {
  const t = await getTranslations("footer");

  const rows = [
    { label: t("company"), value: t("companyValue") },
    { label: t("ceo"), value: t("ceoValue") },
    { label: t("bizNo"), value: t("bizNoValue") },
    { label: t("mailOrder"), value: t("mailOrderValue") },
    { label: t("privacy"), value: t("privacyValue") },
    {
      label: t("emergencyContact"),
      value: CUSTOMER_SERVICE_PHONE,
      href: `tel:${CUSTOMER_SERVICE_PHONE.replace(/-/g, "")}`,
    },
    {
      label: t("partnerEmail"),
      value: t("partnerEmailValue"),
      href: `mailto:${t("partnerEmailValue")}`,
    },
    { label: t("bankAccount"), value: t("bankAccountValue") },
    { label: t("address"), value: t("addressValue") },
  ];

  const rowItems = rows.map((row) => (
    <div key={row.label} className="flex flex-wrap gap-x-2">
      <dt className="shrink-0 font-semibold text-white/90">{row.label}</dt>
      <dd className="min-w-0">
        {row.href ? (
          <a
            href={row.href}
            className="underline-offset-2 hover:text-white hover:underline"
          >
            {row.value}
          </a>
        ) : (
          row.value
        )}
      </dd>
    </div>
  ));

  return (
    <footer
      className={`bg-studio-slate px-5 py-7 text-white/80 md:px-8 md:py-8 ${className}`}
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <BrandLogo variant="footer" />

          <div className="sm:text-right">
            <p className="text-xs tracking-wide text-white/50">
              <span>© {new Date().getFullYear()} MomoDance</span>
              <span className="ml-2 uppercase">{t("allRights")}</span>
            </p>
            <div className="mt-2 flex gap-3 sm:justify-end">
              <a
                href="https://www.instagram.com/momodance.demo"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("instagram")}
                className="text-white/80 transition hover:text-white"
              >
                <InstagramIcon />
              </a>
              <a
                href="https://www.tiktok.com/@momodance.demo"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("tiktok")}
                className="text-white/80 transition hover:text-white"
              >
                <TikTokIcon />
              </a>
            </div>
          </div>
        </div>

        {/* Mobile: collapsed by default, tap to reveal everything incl. bank account */}
        <details className="group mt-5 border-t border-white/15 pt-3 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-xs font-semibold text-white/90 [&::-webkit-details-marker]:hidden">
            <span>{t("bizInfoToggle")}</span>
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <dl className="mt-3 grid gap-y-1.5 text-xs leading-relaxed text-white/70">
            {rowItems}
          </dl>
        </details>

        <dl className="mt-5 hidden gap-x-8 gap-y-1.5 border-t border-white/15 pt-4 text-xs leading-relaxed text-white/70 lg:grid lg:grid-cols-3">
          {rowItems}
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-white/15 pt-4 text-center">
          <Link
            href="/bulk-order"
            className="text-xs font-medium text-white/70 underline-offset-2 transition hover:text-white hover:underline"
          >
            {t("bulkOrder")}
          </Link>
          <span className="text-white/30" aria-hidden>
            |
          </span>
          <Link
            href="/terms"
            className="text-xs font-medium text-white/70 underline-offset-2 transition hover:text-white hover:underline"
          >
            {t("terms")}
          </Link>
          <span className="text-white/30" aria-hidden>
            |
          </span>
          <Link
            href="/refund"
            className="text-xs font-medium text-white/70 underline-offset-2 transition hover:text-white hover:underline"
          >
            {t("refund")}
          </Link>
          <span className="text-white/30" aria-hidden>
            |
          </span>
          <Link
            href="/privacy"
            className="text-xs font-medium text-white/70 underline-offset-2 transition hover:text-white hover:underline"
          >
            {t("privacyPolicy")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
