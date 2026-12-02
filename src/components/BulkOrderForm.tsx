"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { createBulkOrderRequest } from "@/lib/api";

const MESSAGE_MAX = 20000;

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-studio-lavender/60 pt-6">
      <h2 className="text-base font-bold text-studio-charcoal">{title}</h2>
      {children}
    </section>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-studio-charcoal">
        {label}
        {required && <span className="ml-0.5 text-pink-deep">*</span>}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs text-studio-slate">{hint}</span>
      )}
    </label>
  );
}

function YesNo({
  name,
  value,
  onChange,
  yes,
  no,
}: {
  name: string;
  value: boolean;
  onChange: (next: boolean) => void;
  yes: string;
  no: string;
}) {
  return (
    <div className="mt-2 flex gap-5 text-sm">
      {[
        { label: yes, checked: value, next: true },
        { label: no, checked: !value, next: false },
      ].map((option) => (
        <label key={option.label} className="flex items-center gap-2">
          <input
            type="radio"
            name={name}
            checked={option.checked}
            onChange={() => onChange(option.next)}
            className="h-4 w-4 accent-pink-deep"
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

export default function BulkOrderForm() {
  const t = useTranslations("bulkOrder");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [productNumbers, setProductNumbers] = useState("");
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [desiredDate, setDesiredDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [cashReceipt, setCashReceipt] = useState(false);
  const [taxInvoice, setTaxInvoice] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 11) {
      setError(t("invalidPhone"));
      return;
    }
    if (!message.trim()) {
      setError(t("messageRequired"));
      return;
    }
    if (!agreed) {
      setError(t("agreeRequired"));
      return;
    }

    setSubmitting(true);
    try {
      await createBulkOrderRequest({
        name: name.trim(),
        company: company.trim(),
        phone: digits,
        email: email.trim(),
        product_numbers: productNumbers.trim(),
        quantity: quantity ? Number(quantity) : null,
        message: message.trim(),
        desired_date: desiredDate,
        payment_method: paymentMethod,
        cash_receipt: cashReceipt,
        tax_invoice: taxInvoice,
        privacy_agreed: agreed,
        website,
      });
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("submitFail"));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5 text-center">
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("doneTitle")}
        </h1>
        <p className="whitespace-pre-line text-sm leading-relaxed text-studio-slate">
          {t("doneBody")}
        </p>
        <Link
          href="/"
          className="inline-block rounded-md bg-pink-soft px-6 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep"
        >
          {t("goHome")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-studio-charcoal">
          {t("title")}
        </h1>
        <ul className="mt-4 list-disc space-y-1.5 rounded-md bg-white px-5 py-4 pl-8 text-sm leading-relaxed text-studio-slate">
          <li>{t("notice1")}</li>
          <li>{t("notice2")}</li>
        </ul>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <Section title={t("sectionOrderer")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("name")} required>
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("name")}
                className={inputClass}
              />
            </Field>
            <Field label={t("company")} required>
              <input
                required
                maxLength={150}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder={t("company")}
                className={inputClass}
              />
            </Field>
            <Field label={t("phone")} required hint={t("phoneHint")}>
              <input
                required
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="01012345678"
                className={inputClass}
              />
            </Field>
            <Field label={t("email")} required>
              <input
                required
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <Section title={t("sectionProduct")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("productNumbers")} hint={t("productNumbersHint")}>
              <input
                maxLength={300}
                value={productNumbers}
                onChange={(e) => setProductNumbers(e.target.value)}
                placeholder={t("productNumbersPlaceholder")}
                className={inputClass}
              />
            </Field>
            <Field label={t("quantity")}>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={1000000}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder={t("quantityPlaceholder")}
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <Section title={t("sectionMessage")}>
          <Field label={t("message")} required>
            <textarea
              required
              rows={7}
              maxLength={MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("messagePlaceholder")}
              className={`${inputClass} resize-y leading-relaxed`}
            />
            <span className="mt-1 block text-right text-xs text-studio-slate">
              {message.length.toLocaleString()} / {MESSAGE_MAX.toLocaleString()}
            </span>
          </Field>
        </Section>

        <Section title={t("sectionDate")}>
          <Field label={t("desiredDate")}>
            <input
              type="date"
              min={today}
              value={desiredDate}
              onChange={(e) => setDesiredDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </Section>

        <Section title={t("sectionPayment")}>
          <Field label={t("paymentMethod")} hint={t("paymentHint")}>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className={inputClass}
            >
              <option value="">{t("paymentSelect")}</option>
              <option value="cash">{t("paymentCash")}</option>
              <option value="corporate_card">{t("paymentCorporate")}</option>
              <option value="personal_card">{t("paymentPersonal")}</option>
            </select>
          </Field>
          <div>
            <p className="text-sm font-medium text-studio-charcoal">
              {t("cashReceipt")}
            </p>
            <YesNo
              name="cashReceipt"
              value={cashReceipt}
              onChange={setCashReceipt}
              yes={t("yes")}
              no={t("no")}
            />
          </div>
          <div>
            <p className="text-sm font-medium text-studio-charcoal">
              {t("taxInvoice")}
            </p>
            <YesNo
              name="taxInvoice"
              value={taxInvoice}
              onChange={setTaxInvoice}
              yes={t("yes")}
              no={t("no")}
            />
          </div>
        </Section>

        <section className="space-y-3 border-t border-studio-lavender/60 pt-6">
          <label className="flex items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-pink-deep"
            />
            <span className="font-medium text-studio-charcoal">
              {t("agree")}
            </span>
          </label>
          <details className="rounded-md bg-white px-4 py-3 text-xs leading-relaxed text-studio-slate">
            <summary className="cursor-pointer font-semibold text-studio-charcoal">
              {t("agreeDetail")}
            </summary>
            <dl className="mt-2 space-y-1">
              <div>
                <dt className="inline font-semibold">{t("agreeItemsLabel")}</dt>{" "}
                <dd className="inline">{t("agreeItems")}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">
                  {t("agreePurposeLabel")}
                </dt>{" "}
                <dd className="inline">{t("agreePurpose")}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">
                  {t("agreeRetentionLabel")}
                </dt>{" "}
                <dd className="inline">{t("agreeRetention")}</dd>
              </div>
            </dl>
            <Link
              href="/privacy"
              className="mt-2 inline-block font-semibold text-studio-charcoal underline underline-offset-2"
            >
              {t("agreePolicy")}
            </Link>
          </details>
        </section>

        {/* Honeypot: hidden from people, filled in by bots. */}
        <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden>
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-pink-soft px-5 py-3.5 text-sm font-semibold text-studio-charcoal transition hover:bg-pink-deep disabled:opacity-60"
        >
          {submitting ? t("submitting") : t("submit")}
        </button>
      </form>
    </div>
  );
}
