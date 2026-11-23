"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { createOrder, formatPrice } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function CheckoutForm() {
  const t = useTranslations("checkout");
  const tp = useTranslations("products");
  const router = useRouter();
  const { user, cart, loading, refreshCart } = useAuth();
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (user?.name && !recipientName) setRecipientName(user.name);
  }, [user, recipientName]);

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  if (loading || !user) {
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

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const order = await createOrder({
        recipient_name: recipientName,
        phone,
        address,
        address_detail: addressDetail,
        memo,
      });
      await refreshCart();
      router.push(`/orders/${order.id}/pay`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">{t("sub")}</p>

      <form
        onSubmit={onSubmit}
        className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]"
      >
        <div className="space-y-4">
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
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t("phonePlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              {t("address")}
            </span>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t("addressPlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              {t("addressDetail")}
            </span>
            <input
              value={addressDetail}
              onChange={(e) => setAddressDetail(e.target.value)}
              placeholder={t("detailPlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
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
            {cart.items.map((item) => (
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
                    {item.color} · {item.size} · {item.quantity}
                  </p>
                  <p className="font-semibold">{formatPrice(item.line_total)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-studio-lavender/50 pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-studio-slate">{t("totalDue")}</span>
              <span className="font-display text-xl font-bold">
                {formatPrice(cart.total_price)}
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-4 w-full rounded-md bg-studio-charcoal px-4 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60"
            >
              {submitting ? t("creating") : t("pay")}
            </button>
            <Link
              href="/cart"
              className="mt-3 block text-center text-sm text-studio-slate underline-offset-2 hover:underline"
            >
              {t("backToCart")}
            </Link>
          </div>
        </aside>
      </form>
    </div>
  );
}
