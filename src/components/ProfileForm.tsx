"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { changePassword } from "@/lib/api";
import { formatPhoneInput } from "@/lib/phone";
import { USUAL_SIZES } from "@/lib/size";
import AddressSearchFields from "@/components/AddressSearchFields";
import PasswordField from "@/components/PasswordField";

export default function ProfileForm() {
  const t = useTranslations("profile");
  const ta = useTranslations("auth");
  const router = useRouter();
  const { user, loading, updateProfile } = useAuth();
  const [name, setName] = useState("");
  const [usualSize, setUsualSize] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressDetail, setAddressDetail] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const savedRef = useRef<HTMLParagraphElement>(null);
  const skipHydrate = useRef(false);
  const isEmailAccount = (user?.auth_provider || "email") === "email";

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    if (skipHydrate.current) {
      skipHydrate.current = false;
      return;
    }
    setName(user.name);
    setUsualSize(user.usual_size ?? "");
    setPhone(formatPhoneInput(user.phone ?? ""));
    setAddress(user.address ?? "");
    setAddressDetail(user.address_detail ?? "");
    setCardNumber(user.card_number ?? "");
    setCardExpiry(user.card_expiry ?? "");
  }, [user]);

  useEffect(() => {
    if (!saved) return;
    savedRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [saved]);

  if (loading || !user) {
    return <p className="text-sm text-studio-slate">{t("loading")}</p>;
  }

  function markDirty() {
    setSaved(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);

    const trimmed = name.trim();
    if (!trimmed) {
      setError(t("nameRequired"));
      return;
    }

    setSubmitting(true);
    try {
      skipHydrate.current = true;
      await updateProfile({
        name: trimmed,
        usual_size: usualSize || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
        address_detail: addressDetail.trim() || null,
        card_number: cardNumber.trim() || null,
        card_expiry: cardExpiry.trim() || null,
      });
      setSaved(true);
    } catch (err) {
      skipHydrate.current = false;
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError("");
    setPasswordSaved(false);
    if (newPassword !== confirmPassword) {
      setPasswordError(t("passwordMismatch"));
      return;
    }
    setPasswordSubmitting(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Error");
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="font-display text-3xl font-bold text-studio-charcoal md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-studio-slate">{t("sub")}</p>

      {saved && (
        <p
          ref={savedRef}
          role="status"
          aria-live="polite"
          className="mt-6 rounded-md border border-pink-deep/30 bg-pink-soft/40 px-4 py-3 text-sm font-semibold text-studio-charcoal"
        >
          {t("saved")}
        </p>
      )}

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("email")}</span>
          <input
            readOnly
            value={user.email}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/50 bg-studio-mist px-3 py-2.5 text-studio-slate outline-none"
          />
        </label>

        <p className="text-xs text-studio-slate">
          {t("loginMethod")}:{" "}
          <span className="font-medium text-studio-charcoal">
            {user.auth_provider === "google"
              ? "Google"
              : user.auth_provider === "apple"
                ? "Apple"
                : user.auth_provider === "kakao"
                  ? "Kakao"
                  : t("email")}
          </span>
        </p>

        <label className="block text-sm">
          <span className="font-medium text-studio-charcoal">{t("name")}</span>
          <input
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              markDirty();
            }}
            className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
          />
        </label>

        <div>
          <p className="text-sm font-medium text-studio-charcoal">
            {t("usualSize")}
          </p>
          <p className="mt-1 text-xs text-studio-slate">{t("usualSizeHint")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setUsualSize("");
                markDirty();
              }}
              className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                !usualSize
                  ? "bg-studio-mist text-studio-charcoal ring-1 ring-studio-charcoal/20"
                  : "bg-studio-mist/60 text-studio-slate"
              }`}
            >
              {t("usualSizeUnset")}
            </button>
            {USUAL_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setUsualSize(size);
                  markDirty();
                }}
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

        <div className="space-y-4 border-t border-studio-lavender/50 pt-5">
          <div>
            <p className="text-sm font-semibold text-studio-charcoal">
              {t("shippingTitle")}
            </p>
            <p className="mt-1 text-xs text-studio-slate">{t("shippingHint")}</p>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">{t("phone")}</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(formatPhoneInput(e.target.value));
                markDirty();
              }}
              placeholder={t("phonePlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <AddressSearchFields
            address={address}
            addressDetail={addressDetail}
            onAddressChange={(value) => {
              setAddress(value);
              markDirty();
            }}
            onAddressDetailChange={(value) => {
              setAddressDetail(value);
              markDirty();
            }}
            labels={{
              address: t("address"),
              addressDetail: t("addressDetail"),
              addressPlaceholder: t("addressPlaceholder"),
              detailPlaceholder: t("detailPlaceholder"),
              findAddress: t("findAddress"),
              findAddressError: t("findAddressError"),
            }}
          />
        </div>

        <div className="space-y-4 border-t border-studio-lavender/50 pt-5">
          <div>
            <p className="text-sm font-semibold text-studio-charcoal">
              {t("cardTitle")}
            </p>
            <p className="mt-1 text-xs text-studio-slate">{t("cardHint")}</p>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              {t("cardNumber")}
            </span>
            <input
              value={cardNumber}
              onChange={(e) => {
                setCardNumber(e.target.value);
                markDirty();
              }}
              placeholder={t("cardNumberPlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">
              {t("cardExpiry")}
            </span>
            <input
              value={cardExpiry}
              onChange={(e) => {
                setCardExpiry(e.target.value);
                markDirty();
              }}
              placeholder={t("cardExpiryPlaceholder")}
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
        </div>

        {error && (
          <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
        )}

        {saved && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-md border border-pink-deep/30 bg-pink-soft/40 px-4 py-3 text-sm font-semibold text-studio-charcoal"
          >
            {t("saved")}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-studio-charcoal px-4 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60"
        >
          {submitting ? t("saving") : saved ? t("saved") : t("save")}
        </button>

        <Link
          href="/orders"
          className="block text-center text-sm text-studio-slate underline-offset-2 hover:underline"
        >
          {t("viewOrders")}
        </Link>
      </form>

      <div className="mt-10 space-y-4 border-t border-studio-lavender/50 pt-8">
        <div>
          <h2 className="text-lg font-semibold text-studio-charcoal">
            {t("passwordTitle")}
          </h2>
          <p className="mt-1 text-xs text-studio-slate">{t("passwordHint")}</p>
        </div>

        {!isEmailAccount ? (
          <p className="rounded-md bg-studio-mist px-3 py-2 text-sm text-studio-slate">
            {t("passwordSocialOnly")}
          </p>
        ) : (
          <form onSubmit={onChangePassword} className="space-y-4">
            <PasswordField
              label={t("currentPassword")}
              value={currentPassword}
              onChange={setCurrentPassword}
              required
              autoComplete="current-password"
              placeholder={ta("passwordHint")}
              clearLabel={ta("clearPassword")}
              showLabel={ta("showPassword")}
              hideLabel={ta("hidePassword")}
            />
            <PasswordField
              label={t("newPassword")}
              value={newPassword}
              onChange={setNewPassword}
              required
              autoComplete="new-password"
              placeholder={ta("passwordHint")}
              clearLabel={ta("clearPassword")}
              showLabel={ta("showPassword")}
              hideLabel={ta("hidePassword")}
            />
            <PasswordField
              label={t("confirmPassword")}
              value={confirmPassword}
              onChange={setConfirmPassword}
              required
              autoComplete="new-password"
              placeholder={ta("passwordHint")}
              clearLabel={ta("clearPassword")}
              showLabel={ta("showPassword")}
              hideLabel={ta("hidePassword")}
            />

            {passwordError && (
              <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                {passwordError}
              </p>
            )}
            {passwordSaved && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-md border border-pink-deep/30 bg-pink-soft/40 px-4 py-3 text-sm font-semibold text-studio-charcoal"
              >
                {t("passwordSaved")}
              </p>
            )}

            <button
              type="submit"
              disabled={passwordSubmitting}
              className="w-full rounded-md border border-studio-charcoal/20 bg-white px-4 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:opacity-60"
            >
              {passwordSubmitting ? t("passwordSaving") : t("passwordChange")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
