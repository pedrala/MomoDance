"use client";

import Image from "next/image";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { createGuestOrder, createOrder, formatPrice, getOrders } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import PurchaseLimitModal from "./PurchaseLimitModal";
import { isPurchaseLimitError, orderedUnits, overPurchaseLimit } from "@/lib/purchaseLimit";
import { saveGuestOrderToken } from "@/lib/guestCart";
import { formatPhoneInput } from "@/lib/phone";
import { USUAL_SIZES } from "@/lib/size";
import AddressSearchFields from "@/components/AddressSearchFields";
import { useColorLabel } from "@/lib/useColorLabel";

export default function CheckoutForm() {
  const colorLabel = useColorLabel();
  const locale = useLocale();
  const t = useTranslations("checkout");
  const tp = useTranslations("products");
  const router = useRouter();
  const { user, cart, loading, refreshCart, refreshUser, clearLocalGuestCart } =
    useAuth();
  const [guestEmail, setGuestEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [memo, setMemo] = useState("");
  const [usualSize, setUsualSize] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ordered, setOrdered] = useState(0);
  const [limitOpen, setLimitOpen] = useState(false);
  const prefilled = useRef(false);

  useEffect(() => {
    if (!user) {
      setOrdered(0);
      return;
    }
    let cancelled = false;
    getOrders()
      .then((orders) => {
        if (!cancelled) setOrdered(orderedUnits(orders));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || prefilled.current) return;
    setRecipientName(user.name || "");
    setPhone(formatPhoneInput(user.phone || ""));
    setAddress(user.address || "");
    setAddressDetail(user.address_detail || "");
    setUsualSize(user.usual_size || "");
    prefilled.current = true;
  }, [user]);

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  if (loading) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("title")}
        </h1>
        <p className="mt-4 text-sm text-studio-slate">{t("empty")}</p>
        <Link
          href="/#products"
          className="mt-4 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
        >
          {tp("title")}
        </Link>
      </div>
    );
  }

  // Capture after null-check so nested handlers keep a non-null Cart type.
  const activeCart = cart;
  const isGuest = !user;
  const needsUsualSize = isGuest || !user.usual_size;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!usualSize) {
      setError(t("usualSizeRequired"));
      return;
    }
    if (isGuest && !guestEmail.trim()) {
      setError(t("guestEmailRequired"));
      return;
    }
    if (overPurchaseLimit(ordered, activeCart.total_quantity)) {
      setLimitOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      if (isGuest) {
        const order = await createGuestOrder({
          guest_email: guestEmail.trim(),
          recipient_name: recipientName,
          phone,
          address,
          address_detail: addressDetail,
          memo,
          usual_size: usualSize,
          items: activeCart.items.map((item) => ({
            product_id: item.product_id,
            size: item.size,
            color: item.color,
            quantity: item.quantity,
          })),
        });
        if (order.guest_token) {
          saveGuestOrderToken(order.id, order.guest_token);
        }
        clearLocalGuestCart();
        router.push(
          `/orders/${order.id}/pay?guest=${encodeURIComponent(order.guest_token || "")}`,
        );
      } else {
        const order = await createOrder({
          recipient_name: recipientName,
          phone,
          address,
          address_detail: addressDetail,
          memo,
          usual_size: usualSize,
        });
        await refreshCart();
        await refreshUser();
        router.push(`/orders/${order.id}/pay`);
      }
    } catch (err) {
      if (isPurchaseLimitError(err)) setLimitOpen(true);
      else setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {isGuest ? t("guestSub") : t("sub")}
      </p>
      {isGuest && (
        <p className="mt-2 text-xs text-studio-slate">
          {t("guestLoginHint")}{" "}
          <Link
            href="/login"
            className="font-semibold text-studio-charcoal underline-offset-2 hover:underline"
          >
            {t("loginLink")}
          </Link>
          {" · "}
          <Link
            href="/order-lookup"
            className="underline-offset-2 hover:underline"
          >
            {t("lookupLink")}
          </Link>
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-studio-charcoal">
              {t("usualSize")}
              {needsUsualSize ? (
                <span className="ml-1 text-pink-deep">*</span>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-studio-slate">
              {needsUsualSize
                ? t("usualSizeRequiredHint")
                : t("usualSizeSavedHint")}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {USUAL_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setUsualSize(size)}
                  className={`min-w-[3rem] rounded-md px-3 py-2 text-sm font-semibold transition ${
                    usualSize === size
                      ? "bg-studio-charcoal text-white"
                      : "bg-studio-mist text-studio-slate hover:bg-studio-lavender/40"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {isGuest && (
            <label className="block text-sm">
              <span className="font-medium text-studio-charcoal">
                {t("guestEmail")}
                <span className="ml-1 text-pink-deep">*</span>
              </span>
              <input
                required
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="you@email.com"
                className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
              />
              <span className="mt-1 block text-xs text-studio-slate">
                {t("guestEmailHint")}
              </span>
            </label>
          )}

          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              {t("recipient")}
            </span>
            <input
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">{t("phone")}</span>
            <input
              required
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
              placeholder={t("phonePlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <AddressSearchFields
            address={address}
            addressDetail={addressDetail}
            onAddressChange={setAddress}
            onAddressDetailChange={setAddressDetail}
            addressRequired
            labels={{
              address: t("address"),
              addressDetail: t("addressDetail"),
              addressPlaceholder: t("addressPlaceholder"),
              detailPlaceholder: t("detailPlaceholder"),
              findAddress: t("findAddress"),
              findAddressError: t("findAddressError"),
            }}
          />
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">{t("memo")}</span>
            <input
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder={t("memoPlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          {error && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
          )}
        </div>

        <aside className="h-fit space-y-4 border border-studio-lavender/60 bg-white p-5">
          <p className="text-sm font-semibold text-studio-charcoal">
            {t("items")}
          </p>
          <ul className="space-y-3">
            {activeCart.items.map((item) => (
              <li key={item.id} className="flex gap-3">
                <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-studio-mist">
                  <Image
                    src={item.image}
                    alt={itemName(item.product_id, item.name)}
                    fill
                    className="object-cover"
                    sizes="56px"
                  />
                </div>
                <div className="min-w-0 text-sm">
                  <p className="truncate font-medium">
                    {itemName(item.product_id, item.name)}
                  </p>
                  <p className="text-studio-slate">
                    {colorLabel(item.color)} · {item.size} · {item.quantity}
                  </p>
                  <p className="font-semibold">{formatPrice(item.line_total, locale)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="fixed inset-x-0 bottom-[5.25rem] z-40 flex items-center gap-3 border-t border-studio-lavender/60 bg-white px-4 py-3 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] lg:static lg:z-auto lg:block lg:border-studio-lavender/50 lg:bg-transparent lg:p-0 lg:pt-4 lg:shadow-none">
            <div className="flex shrink-0 flex-col text-sm lg:flex-row lg:justify-between">
              <span className="text-xs text-studio-slate lg:text-sm">
                {t("totalDue")}
              </span>
              <span className="font-display text-lg font-bold lg:text-xl">
                {formatPrice(activeCart.total_price, locale)}
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-w-0 flex-1 rounded-md bg-studio-charcoal px-4 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60 lg:mt-4 lg:w-full lg:flex-none"
            >
              {submitting ? t("creating") : t("pay")}
            </button>
            <Link
              href="/cart"
              className="mt-3 hidden text-center text-sm text-studio-slate underline-offset-2 hover:underline lg:block"
            >
              {t("backToCart")}
            </Link>
          </div>
        </aside>
      </form>
      {limitOpen && <PurchaseLimitModal onClose={() => setLimitOpen(false)} />}
    </div>
  );
}
