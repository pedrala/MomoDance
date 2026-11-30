"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/context/AuthContext";
import { mediaUrl } from "@/lib/api";

const MAX_PHOTOS = 3;

export default function ProfilePhotos() {
  const t = useTranslations("profile");
  const { user, uploadPhoto, deletePhoto, setAsProfilePhoto } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  const photos = user.photos ?? [];
  const canUpload = photos.length < MAX_PHOTOS;

  async function onFileChange(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      await uploadPhoto(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("photoError"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onSelectProfile(photoId: number) {
    setError("");
    setBusy(true);
    try {
      await setAsProfilePhoto(photoId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("photoError"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(photoId: number) {
    setError("");
    setBusy(true);
    try {
      await deletePhoto(photoId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("photoError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-md border border-studio-lavender/50 bg-studio-mist/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-studio-charcoal">
            {t("photosTitle")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-studio-slate">
            {t("photosHint")}
          </p>
        </div>
        {user.profile_photo_url ? (
          <img
            src={mediaUrl(user.profile_photo_url) ?? undefined}
            alt=""
            className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-pink-soft"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-studio-lavender/40 text-xs text-studio-slate">
            {t("noProfilePhoto")}
          </div>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-3 gap-3">
        {Array.from({ length: MAX_PHOTOS }).map((_, index) => {
          const photo = photos[index];
          if (!photo) {
            return (
              <li
                key={`empty-${index}`}
                className="aspect-[3/4] rounded-md border border-dashed border-studio-lavender/70 bg-white/50"
              />
            );
          }
          const src = mediaUrl(photo.url) ?? "";
          return (
            <li key={photo.id} className="group relative aspect-[3/4] overflow-hidden rounded-md bg-studio-mist">
              <img src={src} alt="" className="h-full w-full object-cover" />
              {photo.is_profile && (
                <span className="absolute left-1.5 top-1.5 rounded bg-studio-charcoal/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {t("profileBadge")}
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 pt-8">
                {!photo.is_profile && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSelectProfile(photo.id)}
                    className="rounded bg-white/95 px-2 py-1 text-[11px] font-semibold text-studio-charcoal disabled:opacity-50"
                  >
                    {t("setProfile")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(photo.id)}
                  className="rounded bg-white/20 px-2 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                >
                  {t("deletePhoto")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={!canUpload || busy}
          onChange={(e) => onFileChange(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={!canUpload || busy}
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-md border border-studio-charcoal/20 bg-white px-3 py-2.5 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy
            ? t("photoBusy")
            : canUpload
              ? t("uploadPhoto", { remaining: MAX_PHOTOS - photos.length })
              : t("photoLimit")}
        </button>
      </div>

      {error && (
        <p className="mt-3 text-sm text-pink-deep" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
