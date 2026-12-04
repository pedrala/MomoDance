"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import {
  createGuestPayPalOrder,
  createGuestTossPayOrder,
  createPayPalOrder,
  createTossPayOrder,
  formatPrice,
  getGuestOrder,
  getOrder,
  getOrders,
  payGuestOrder,
  payOrder,
  readyGuestKakaoPay,
  readyKakaoPay,
  reserveGuestNaverPayOrder,
  reserveNaverPayOrder,
} from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import PurchaseLimitModal from "./PurchaseLimitModal";
import {
  isPurchaseLimitError,
  orderedUnits,
  PURCHASE_UNIT_LIMIT,
} from "@/lib/purchaseLimit";
import { getGuestOrderToken, saveGuestOrderToken } from "@/lib/guestCart";
import type { Order } from "@/lib/types";
import { useColorLabel } from "@/lib/useColorLabel";

type Props = {
  orderId: number;
};

export default function PaymentForm({ orderId }: Props) {
  const colorLabel = useColorLabel();
  const locale = useLocale();
  const t = useTranslations("payment");
  const to = useTranslations("orders");
  const tp = useTranslations("products");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, refreshUser } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [method, setMethod] = useState<
    "card" | "transfer" | "kakaopay" | "paypal" | "tosspay" | "naverpay"
  >("kakaopay");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bootError, setBootError] = useState("");
  const [cardPrefillDone, setCardPrefillDone] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);

  const guestFromQuery = searchParams.get("guest");
  const guestToken = useMemo(() => {
    if (guestFromQuery) return guestFromQuery;
    return getGuestOrderToken(orderId);
  }, [guestFromQuery, orderId]);

  useEffect(() => {
    if (guestFromQuery) {
      saveGuestOrderToken(orderId, guestFromQuery);
    }
  }, [guestFromQuery, orderId]);

  const isGuestCheckout = Boolean(guestToken) && !user;

  function statusLabel(status: string) {
    if (status === "pending_payment") return to("statusPending");
    if (status === "paid") return to("statusPaid");
    if (status === "cancelled") return to("statusCancelled");
    return status;
  }

  function itemName(productId: number, fallback: string) {
    const key = `items.${productId}.name`;
    return tp.has(key) ? tp(key) : fallback;
  }

  useEffect(() => {
    if (loading) return;
    if (!user && !guestToken) {
      router.replace("/login");
    }
  }, [loading, user, guestToken, router]);

  useEffect(() => {
    if (cardPrefillDone) return;
    if (user) {
      setCardNumber(user.card_number || "4111111111111111");
      setCardExpiry(user.card_expiry || "12/30");
      setCardCvc(user.card_number ? "" : "123");
    } else if (guestToken) {
      setCardNumber("4111111111111111");
      setCardExpiry("12/30");
      setCardCvc("123");
    } else {
      return;
    }
    setCardPrefillDone(true);
  }, [user, guestToken, cardPrefillDone]);

  useEffect(() => {
    if (loading) return;
    if (!user && !guestToken) return;
    let cancelled = false;
    (async () => {
      try {
        const next = guestToken
          ? await getGuestOrder(orderId, guestToken)
          : await getOrder(orderId);
        if (!cancelled) setOrder(next);
      } catch (err) {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : "Error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, guestToken, orderId, loading]);

  if (loading || (!user && !guestToken)) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }
  if (bootError) return <p className="text-sm">{bootError}</p>;
  if (!order) {
    return <p className="text-sm text-studio-slate">{t("orderLoading")}</p>;
  }

  if (order.status === "paid") {
    return (
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("alreadyPaidTitle")}
        </h1>
        <p className="mt-3 text-sm text-studio-slate">
          {t("alreadyPaidBody", {
            id: order.id,
            price: formatPrice(order.total_price, locale),
          })}
        </p>
        <Link
          href={
            guestToken
              ? `/orders/${order.id}?paid=1&guest=${encodeURIComponent(guestToken)}`
              : `/orders/${order.id}`
          }
          className="mt-6 inline-block rounded-md bg-pink-soft px-5 py-3 text-sm font-semibold"
        >
          {t("viewOrder")}
        </Link>
      </div>
    );
  }

  if (order.status !== "pending_payment") {
    return (
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("cannotPayTitle")}
        </h1>
        <p className="mt-3 text-sm text-studio-slate">
          {t("status", { status: statusLabel(order.status) })}
        </p>
        <Link href={user ? "/orders" : "/"} className="mt-6 inline-block text-sm underline">
          {user ? t("orderList") : t("home")}
        </Link>
      </div>
    );
  }

  function payLocalePrefix() {
    return window.location.pathname.match(/^\/(en|ja)(?=\/|$)/)?.[0] || "";
  }

  function kakaoReturnUrls() {
    const origin = window.location.origin;
    const localePrefix = payLocalePrefix();
    const guestQ = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}`
      : "";
    const base = `${origin}${localePrefix}/orders/${orderId}`;
    const approval = `${base}/pay/kakao${guestQ}`;
    const cancel = `${base}/pay${guestQ}`;
    const failGuest = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}&kakao=fail`
      : "?kakao=fail";
    return {
      approval_url: approval,
      cancel_url: cancel,
      fail_url: `${base}/pay/kakao${failGuest}`,
    };
  }

  function paypalReturnUrls() {
    const origin = window.location.origin;
    const localePrefix = payLocalePrefix();
    const guestQ = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}`
      : "";
    const base = `${origin}${localePrefix}/orders/${orderId}`;
    const cancelGuest = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}&paypal=cancel`
      : "?paypal=cancel";
    return {
      return_url: `${base}/pay/paypal${guestQ}`,
      cancel_url: `${base}/pay/paypal${cancelGuest}`,
    };
  }

  function tossReturnUrls() {
    const origin = window.location.origin;
    const localePrefix = payLocalePrefix();
    const guestQ = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}`
      : "";
    const base = `${origin}${localePrefix}/orders/${orderId}`;
    const failGuest = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}&toss=fail`
      : "?toss=fail";
    return {
      success_url: `${base}/pay/toss${guestQ}`,
      fail_url: `${base}/pay/toss${failGuest}`,
    };
  }

  function naverReturnUrl() {
    const origin = window.location.origin;
    const localePrefix = payLocalePrefix();
    const guestQ = guestToken
      ? `?guest=${encodeURIComponent(guestToken)}`
      : "";
    return `${origin}${localePrefix}/orders/${orderId}/pay/naver${guestQ}`;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!order) return;
    const adding = order.items.reduce((sum, item) => sum + item.quantity, 0);
    if (!user && adding >= PURCHASE_UNIT_LIMIT) {
      setLimitOpen(true);
      return;
    }
    if (user) {
      try {
        const orders = await getOrders();
        if (orderedUnits(orders) >= PURCHASE_UNIT_LIMIT) {
          setLimitOpen(true);
          return;
        }
      } catch {
        // The payment request is refused by the server when the limit is passed.
      }
    }
    setBusy(true);
    try {
      if (method === "kakaopay") {
        const urls = kakaoReturnUrls();
        const ready =
          isGuestCheckout && guestToken
            ? await readyGuestKakaoPay(orderId, guestToken, urls)
            : await readyKakaoPay(orderId, urls);
        window.location.href = ready.redirect_url;
        return;
      }

      if (method === "paypal") {
        const urls = paypalReturnUrls();
        const created =
          isGuestCheckout && guestToken
            ? await createGuestPayPalOrder(orderId, guestToken, urls)
            : await createPayPalOrder(orderId, urls);
        window.location.href = created.redirect_url;
        return;
      }

      if (method === "tosspay") {
        const urls = tossReturnUrls();
        const created =
          isGuestCheckout && guestToken
            ? await createGuestTossPayOrder(orderId, guestToken, urls)
            : await createTossPayOrder(orderId, urls);
        window.location.href = created.redirect_url;
        return;
      }

      if (method === "naverpay") {
        const return_url = naverReturnUrl();
        const reserved =
          isGuestCheckout && guestToken
            ? await reserveGuestNaverPayOrder(orderId, guestToken, {
                return_url,
              })
            : await reserveNaverPayOrder(orderId, { return_url });
        window.location.href = reserved.redirect_url;
        return;
      }

      const payload = {
        method,
        card_number: method === "card" ? cardNumber : undefined,
        card_expiry: method === "card" ? cardExpiry : undefined,
        card_cvc: method === "card" ? cardCvc : undefined,
      };
      const paid =
        isGuestCheckout && guestToken
          ? await payGuestOrder(orderId, guestToken, payload)
          : await payOrder(orderId, payload);
      setOrder(paid);
      if (user) await refreshUser();
      router.push(
        guestToken
          ? `/orders/${paid.id}?paid=1&guest=${encodeURIComponent(guestToken)}`
          : `/orders/${paid.id}?paid=1`,
      );
    } catch (err) {
      if (isPurchaseLimitError(err)) setLimitOpen(true);
      else setError(err instanceof Error ? err.message : "Error");
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        {t("sub", { id: order.id })}
      </p>
      {isGuestCheckout && (
        <p className="mt-2 text-xs text-studio-slate">{t("guestPayHint")}</p>
      )}

      <form
        onSubmit={onSubmit}
        className="mt-10 grid gap-10 lg:grid-cols-[1fr_300px]"
      >
        <div className="space-y-6">
          <div>
            <p className="text-sm font-medium text-studio-charcoal">
              {t("method")}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ["kakaopay", t("kakaopay")],
                  ["tosspay", t("tosspay")],
                  ["naverpay", t("naverpay")],
                  ["paypal", t("paypal")],
                  ["card", t("card")],
                  ["transfer", t("transfer")],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMethod(value)}
                  className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
                    method === value
                      ? value === "kakaopay"
                        ? "bg-[#FEE500] text-studio-charcoal"
                        : value === "paypal"
                          ? "bg-[#003087] text-white"
                          : value === "tosspay"
                            ? "bg-[#0064FF] text-white"
                            : value === "naverpay"
                              ? "bg-[#03C75A] text-white"
                              : "bg-studio-charcoal text-white"
                      : "bg-studio-mist text-studio-slate"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {method === "kakaopay" && (
            <div className="rounded-md border border-[#FEE500]/80 bg-[#FEE500]/20 p-5 text-sm text-studio-slate">
              {t("kakaoHint")}
            </div>
          )}

          {method === "tosspay" && (
            <div className="rounded-md border border-[#0064FF]/30 bg-[#0064FF]/5 p-5 text-sm text-studio-slate">
              {t("tossHint")}
            </div>
          )}

          {method === "naverpay" && (
            <div className="rounded-md border border-[#03C75A]/35 bg-[#03C75A]/10 p-5 text-sm text-studio-slate">
              {t("naverHint")}
            </div>
          )}

          {method === "paypal" && (
            <div className="rounded-md border border-[#003087]/30 bg-[#003087]/5 p-5 text-sm text-studio-slate">
              {t("paypalHint")}
            </div>
          )}

          {method === "card" && (
            <div className="space-y-4 rounded-md border border-studio-lavender/60 bg-white p-5">
              {user?.card_number ? (
                <p className="text-xs text-pink-deep">{t("savedCardHint")}</p>
              ) : null}
              <label className="block text-sm">
                <span className="font-medium">{t("cardNumber")}</span>
                <input
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="font-medium">{t("expiry")}</span>
                  <input
                    required
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">{t("cvc")}</span>
                  <input
                    required
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    placeholder="123"
                    className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
                  />
                </label>
              </div>
              <p className="text-xs text-studio-slate">{t("demoHint")}</p>
            </div>
          )}

          {method === "transfer" && (
            <div className="rounded-md border border-studio-lavender/60 bg-white p-5 text-sm text-studio-slate">
              {t("transferHint")}
            </div>
          )}

          {error && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
          )}
        </div>

        <aside className="h-fit space-y-4 border border-studio-lavender/60 bg-white p-5">
          <p className="text-sm font-semibold">{t("summary")}</p>
          <ul className="space-y-3">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-3 text-sm">
                <div className="relative h-14 w-12 shrink-0 overflow-hidden bg-studio-mist">
                  <Image
                    src={item.image}
                    alt={itemName(item.product_id, item.name)}
                    fill
                    className="object-cover"
                    sizes="48px"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {itemName(item.product_id, item.name)}
                  </p>
                  <p className="text-studio-slate">
                    {colorLabel(item.color)} · {item.size} · {item.quantity}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="fixed inset-x-0 bottom-[5.25rem] z-40 flex items-center gap-3 border-t border-studio-lavender/60 bg-white px-4 py-3 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] lg:static lg:z-auto lg:block lg:border-studio-lavender/50 lg:bg-transparent lg:p-0 lg:pt-4 lg:shadow-none">
            <div className="flex shrink-0 flex-col text-sm lg:flex-row lg:justify-between">
              <span className="text-xs text-studio-slate lg:text-sm">
                {t("amount")}
              </span>
              <span className="font-display text-lg font-bold lg:text-xl">
                {formatPrice(order.total_price, locale)}
              </span>
            </div>
            <button
              type="submit"
              disabled={busy}
              className={`min-w-0 flex-1 rounded-md px-4 py-3 text-sm font-semibold transition disabled:opacity-60 lg:mt-4 lg:w-full lg:flex-none ${
                method === "kakaopay"
                  ? "bg-[#FEE500] text-studio-charcoal hover:brightness-95"
                  : method === "paypal"
                    ? "bg-[#003087] text-white hover:brightness-110"
                    : method === "tosspay"
                      ? "bg-[#0064FF] text-white hover:brightness-110"
                      : method === "naverpay"
                        ? "bg-[#03C75A] text-white hover:brightness-105"
                        : "bg-pink-soft text-studio-charcoal hover:bg-pink-deep"
              }`}
            >
              {busy
                ? t("processing")
                : method === "kakaopay"
                  ? t("kakaoPayAmount", {
                      price: formatPrice(order.total_price, locale),
                    })
                  : method === "paypal"
                    ? t("paypalPayAmount", {
                        price: formatPrice(order.total_price, locale),
                      })
                    : method === "tosspay"
                      ? t("tossPayAmount", {
                          price: formatPrice(order.total_price, locale),
                        })
                      : method === "naverpay"
                        ? t("naverPayAmount", {
                            price: formatPrice(order.total_price, locale),
                          })
                        : t("payAmount", { price: formatPrice(order.total_price, locale) })}
            </button>
          </div>
        </aside>
      </form>
      {limitOpen && <PurchaseLimitModal onClose={() => setLimitOpen(false)} />}
    </div>
  );
}
