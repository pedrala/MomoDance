"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { mediaUrl } from "@/lib/api";
import BrandLogo from "./BrandLogo";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Header() {
  const t = useTranslations("nav");
  const { user, cart, wishlist, loading, logout } = useAuth();
  const cartCount = cart?.total_quantity ?? 0;
  const wishCount = wishlist?.total_count ?? 0;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const links = [
    { href: "/#products" as const, label: t("categories") },
    { href: "/#size" as const, label: t("size") },
  ];

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [user]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-studio-black">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5 md:px-8">
        <Link href="/" className="shrink-0 transition-opacity hover:opacity-90">
          <BrandLogo variant="header" priority />
        </Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-studio-lavender lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher variant="dark" />
          {!loading && !user && (
            <Link
              href="/order-lookup"
              className="rounded-md px-2 py-2 text-xs font-semibold text-studio-lavender transition hover:text-white sm:text-sm"
            >
              {t("orderLookup")}
            </Link>
          )}
          <Link
            href="/wishlist"
            className="rounded-md px-2 py-2 text-xs font-semibold text-studio-lavender transition hover:text-white sm:text-sm"
          >
            {t("wishlist")}
            {!loading && user && wishCount > 0 ? ` (${wishCount})` : ""}
          </Link>
          <Link
            href="/cart"
            className="rounded-md px-2 py-2 text-xs font-semibold text-studio-lavender transition hover:text-white sm:text-sm"
          >
            {t("cart")}
            {!loading && cartCount > 0 ? ` (${cartCount})` : ""}
          </Link>
          {loading ? (
            <span className="px-2 text-xs text-studio-lavender">…</span>
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex max-w-[10rem] items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-studio-charcoal transition hover:bg-studio-mist sm:max-w-[13rem] sm:px-3 sm:py-2 sm:text-sm"
              >
                {user.profile_photo_url ? (
                  <img
                    src={mediaUrl(user.profile_photo_url) ?? undefined}
                    alt=""
                    className="h-6 w-6 shrink-0 rounded-full object-cover sm:h-7 sm:w-7"
                  />
                ) : null}
                <span className="truncate">{user.name}</span>
                <span aria-hidden className="text-[0.65rem] opacity-80">
                  ▾
                </span>
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-44 overflow-hidden rounded-md border border-studio-lavender/60 bg-white py-1 shadow-sm"
                >
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-studio-charcoal transition hover:bg-studio-mist"
                  >
                    {t("profile")}
                  </Link>
                  <Link
                    href="/wishlist"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-studio-charcoal transition hover:bg-studio-mist"
                  >
                    {t("wishlist")}
                  </Link>
                  <Link
                    href="/orders"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-studio-charcoal transition hover:bg-studio-mist"
                  >
                    {t("orders")}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm text-studio-slate transition hover:bg-studio-mist"
                  >
                    {t("logout")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-2 py-2 text-xs font-semibold text-studio-lavender transition hover:text-white sm:text-sm"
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
