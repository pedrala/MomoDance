"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Header() {
  const t = useTranslations("nav");
  const { user, cart, loading, logout } = useAuth();
  const cartCount = cart?.total_quantity ?? 0;

  const links = [
    { href: "/#products" as const, label: t("products") },
    { href: "/#shop" as const, label: t("categories") },
    { href: "/#size" as const, label: t("size") },
  ];

  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5 md:px-8">
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-studio-charcoal md:text-xl"
        >
          MomoStation
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-studio-slate lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-studio-charcoal"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          {user && (
            <Link
              href="/orders"
              className="hidden rounded-md px-2 py-2 text-xs font-semibold text-studio-charcoal transition hover:text-pink-deep sm:inline sm:text-sm"
            >
              {t("orders")}
            </Link>
          )}
          <Link
            href="/cart"
            className="rounded-md border border-studio-charcoal/15 bg-white/70 px-3 py-2 text-xs font-semibold text-studio-charcoal backdrop-blur-sm transition hover:border-studio-charcoal/30 sm:text-sm"
          >
            {t("cart")}
            {!loading && cartCount > 0 ? ` (${cartCount})` : ""}
          </Link>
          {loading ? (
            <span className="px-2 text-xs text-studio-slate">…</span>
          ) : user ? (
            <>
              <span className="hidden max-w-[7rem] truncate text-xs text-studio-slate md:inline md:max-w-[10rem]">
                {user.name}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-md bg-studio-charcoal px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-studio-black sm:text-sm"
              >
                {t("logout")}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-2 py-2 text-xs font-semibold text-studio-charcoal transition hover:text-pink-deep sm:text-sm"
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-pink-soft px-3.5 py-2 text-xs font-semibold text-studio-charcoal transition hover:bg-pink-deep sm:text-sm"
              >
                {t("signup")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
