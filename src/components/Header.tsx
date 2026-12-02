"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { mediaUrl } from "@/lib/api";
import BrandLogo from "./BrandLogo";
import LanguageSwitcher from "./LanguageSwitcher";

function menuFromPath(pathname: string, hash: string) {
  if (pathname === "/") return hash === "#products" ? "categories" : "home";
  if (pathname.startsWith("/magazine")) return "magazine";
  if (pathname.startsWith("/wishlist")) return "wishlist";
  if (pathname.startsWith("/profile")) return "profile";
  if (pathname.startsWith("/order-lookup")) return "orderLookup";
  if (pathname.startsWith("/login")) return "login";
  if (pathname.startsWith("/signup")) return "signup";
  return null;
}

function HeartIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.65-7 9-7 9z" />
    </svg>
  );
}

function MenuIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

function MagazineIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 6.5C10.2 5.2 7.8 4.8 4.5 5.2V18c3.3-.4 5.7 0 7.5 1.3" />
      <path d="M12 6.5c1.8-1.3 4.2-1.7 7.5-1.3V18c-3.3-.4-5.7 0-7.5 1.3" />
      <path d="M12 6.5V19.3" />
    </svg>
  );
}

function PersonIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19.5v-1.2A4.3 4.3 0 0 1 9.8 14h4.4a4.3 4.3 0 0 1 4.3 4.3v1.2" />
    </svg>
  );
}

function HomeIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6.5 10.2V20h11V10.2" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12H6" />
      <path d="M12 6l-6 6 6 6" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 4h2l2.2 11h10.4L20 8H6.2" />
      <circle cx="9" cy="19" r="1.3" />
      <circle cx="17" cy="19" r="1.3" />
    </svg>
  );
}

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 min-w-[1.1rem] rounded-full bg-pink-soft px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-studio-charcoal">
      {count}
    </span>
  );
}

export default function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const { user, cart, wishlist, loading } = useAuth();
  const cartCount = cart?.total_quantity ?? 0;
  const wishCount = wishlist?.total_count ?? 0;
  const [hash, setHash] = useState("");
  const matchedMenu = menuFromPath(pathname, hash);
  const [menuKey, setMenuKey] = useState(
    () => menuFromPath(pathname, "") ?? "home",
  );

  useEffect(() => {
    const readHash = () => setHash(window.location.hash);
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, [pathname]);

  useEffect(() => {
    if (matchedMenu) setMenuKey(matchedMenu);
  }, [matchedMenu]);

  const mobileIconClass = "h-[1.7rem] w-[1.7rem]";
  const mobileItemClass =
    "flex flex-col items-center justify-center gap-1 rounded-md px-1 py-1 text-center text-[10px] font-medium leading-none text-white/90";
  const onHome = pathname === "/" && hash !== "#products";

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-studio-black">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-5 md:px-8 lg:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-1 lg:hidden">
          {onHome ? (
            <Link href="/" className="shrink-0 pl-2 transition-opacity hover:opacity-90">
              <BrandLogo variant="header" priority />
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={() => router.back()}
                aria-label={t("back")}
                className="shrink-0 rounded-md p-2 text-white transition hover:bg-white/10"
              >
                <BackIcon />
              </button>
              <p className="truncate text-base font-semibold text-white">
                {t(menuKey)}
              </p>
            </>
          )}
        </div>
        <Link
          href="/"
          className="hidden shrink-0 transition-opacity hover:opacity-90 lg:block"
        >
          <BrandLogo variant="header" priority />
        </Link>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-6 lg:flex">
          <Link
            href="/#products"
            className="rounded-md px-2 py-2 text-sm font-semibold text-studio-lavender transition hover:text-white"
          >
            {t("categories")}
          </Link>
          <Link
            href="/magazine"
            className="rounded-md px-2 py-2 text-sm font-semibold text-studio-lavender transition hover:text-white"
          >
            {t("magazine")}
          </Link>
        </nav>
        <div className="flex items-center gap-1 lg:hidden">
          <LanguageSwitcher variant="dark" />
          <Link
            href="/cart"
            aria-label={t("cart")}
            className="rounded-md p-2 text-white transition hover:bg-white/10"
          >
            <span className="relative block">
              <CartIcon />
              {!loading && <CountBadge count={cartCount} />}
            </span>
          </Link>
        </div>
        <div className="hidden items-center gap-2 sm:gap-3 lg:flex">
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
            aria-label={t("wishlist")}
            className="rounded-md p-2 text-studio-lavender transition hover:text-white"
          >
            <span className="relative block">
              <HeartIcon />
              {!loading && <CountBadge count={user ? wishCount : 0} />}
            </span>
          </Link>
          <Link
            href="/cart"
            aria-label={t("cart")}
            className="rounded-md p-2 text-studio-lavender transition hover:text-white"
          >
            <span className="relative block">
              <CartIcon />
              {!loading && <CountBadge count={cartCount} />}
            </span>
          </Link>
          {loading ? (
            <span className="px-2 text-xs text-studio-lavender">…</span>
          ) : user ? (
            <Link
              href="/profile"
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
            </Link>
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

      <nav
        aria-label={t("menu")}
        className="fixed inset-x-0 bottom-0 z-50 grid h-[5.25rem] grid-cols-5 content-center gap-1 border-t border-white/10 bg-studio-black px-1 lg:hidden"
      >
        <Link
          href="/#products"
          onClick={() => setMenuKey("categories")}
          className={mobileItemClass}
        >
          <MenuIcon className={mobileIconClass} />
          <span>{t("categories")}</span>
        </Link>
        <Link
          href="/magazine"
          onClick={() => setMenuKey("magazine")}
          className={mobileItemClass}
        >
          <MagazineIcon className={mobileIconClass} />
          <span>{t("magazine")}</span>
        </Link>
        <Link
          href="/"
          onClick={() => setMenuKey("home")}
          className={mobileItemClass}
        >
          <HomeIcon className={mobileIconClass} />
          <span>{t("home")}</span>
        </Link>
        <Link
          href="/wishlist"
          onClick={() => setMenuKey("wishlist")}
          className={mobileItemClass}
        >
          <span className="relative">
            <HeartIcon className={mobileIconClass} />
            {!loading && <CountBadge count={user ? wishCount : 0} />}
          </span>
          <span>{t("wishlist")}</span>
        </Link>
        {!loading && !user && (
          <Link
            href="/order-lookup"
            onClick={() => setMenuKey("orderLookup")}
            className={mobileItemClass}
          >
            {t("orderLookup")}
          </Link>
        )}
        {user && (
          <Link
            href="/profile"
            onClick={() => setMenuKey("profile")}
            className={mobileItemClass}
          >
            <PersonIcon className={mobileIconClass} />
            <span>{t("profile")}</span>
          </Link>
        )}
        {loading ? (
          <span className={mobileItemClass}>…</span>
        ) : user ? null : (
          <>
            <Link
              href="/login"
              onClick={() => setMenuKey("login")}
              className={mobileItemClass}
            >
              {t("login")}
            </Link>
            <Link
              href="/signup"
              onClick={() => setMenuKey("signup")}
              className={`${mobileItemClass} text-pink-soft`}
            >
              {t("signup")}
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
