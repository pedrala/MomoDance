"use client";

import { useRef, useState } from "react";
import {
  composeKakaoAddress,
  openKakaoPostcode,
} from "@/lib/kakaoPostcode";

type Props = {
  address: string;
  addressDetail: string;
  onAddressChange: (value: string) => void;
  onAddressDetailChange: (value: string) => void;
  labels: {
    address: string;
    addressDetail: string;
    addressPlaceholder: string;
    detailPlaceholder: string;
    findAddress: string;
    findAddressError: string;
  };
  addressRequired?: boolean;
};

export default function AddressSearchFields({
  address,
  addressDetail,
  onAddressChange,
  onAddressDetailChange,
  labels,
  addressRequired = false,
}: Props) {
  const detailRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFindAddress() {
    setError("");
    setBusy(true);
    try {
      await openKakaoPostcode((data) => {
        onAddressChange(composeKakaoAddress(data));
        window.setTimeout(() => detailRef.current?.focus(), 0);
      });
    } catch {
      setError(labels.findAddressError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="block text-sm">
        <span className="font-medium text-studio-charcoal">{labels.address}</span>
        <div className="mt-1.5 flex gap-2">
          <input
            required={addressRequired}
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            placeholder={labels.addressPlaceholder}
            className="min-w-0 flex-1 rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
          />
          <button
            type="button"
            onClick={() => void onFindAddress()}
            disabled={busy}
            className="shrink-0 rounded-md bg-studio-charcoal px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-studio-charcoal/90 disabled:opacity-60"
          >
            {labels.findAddress}
          </button>
        </div>
      </div>
      <label className="block text-sm">
        <span className="font-medium text-studio-charcoal">
          {labels.addressDetail}
        </span>
        <input
          ref={detailRef}
          value={addressDetail}
          onChange={(e) => onAddressDetailChange(e.target.value)}
          placeholder={labels.detailPlaceholder}
          className="mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
        />
      </label>
      {error ? (
        <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">{error}</p>
      ) : null}
    </div>
  );
}
