"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import { getTryOnJob, mediaUrl, startTryOn } from "@/lib/api";
import type { Product, TryOnJob } from "@/lib/types";

type Props = {
  product: Product;
};

/** Set to true when an external try-on API key is available. */
const TRYON_ENABLED = false;

const POLL_MS = 2000;
const MAX_POLLS = 60;

export default function VirtualTryOn({ product }: Props) {
  const t = useTranslations("products");
  const { user } = useAuth();
  const photos = user?.photos ?? [];

  const [open, setOpen] = useState(false);
  const [photoId, setPhotoId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [job, setJob] = useState<TryOnJob | null>(null);

  useEffect(() => {
    setPhotoId(user?.profile_photo_id ?? user?.photos?.[0]?.id ?? null);
  }, [user?.profile_photo_id, user?.photos]);

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === photoId) ?? null,
    [photos, photoId],
  );

  useEffect(() => {
    if (!TRYON_ENABLED) return;
    if (!job || job.status === "done" || job.status === "failed") return;

    let cancelled = false;
    let polls = 0;
    const timer = window.setInterval(async () => {
      polls += 1;
      if (polls > MAX_POLLS) {
        window.clearInterval(timer);
        if (!cancelled) {
          setBusy(false);
          setError(t("tryonTimeout"));
        }
        return;
      }
      try {
        const next = await getTryOnJob(job.id);
        if (cancelled) return;
        setJob(next);
        if (next.status === "done" || next.status === "failed") {
          window.clearInterval(timer);
          setBusy(false);
          if (next.status === "failed") {
            setError(next.error || t("tryonError"));
          }
        }
      } catch (err) {
        if (cancelled) return;
        window.clearInterval(timer);
        setBusy(false);
        setError(err instanceof Error ? err.message : t("tryonError"));
      }
    }, POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [job, t]);

  async function onStart() {
    if (!TRYON_ENABLED) return;
    setError("");
    setJob(null);
    if (!user) return;
    if (!photoId) {
      setError(t("tryonNeedPhoto"));
      return;
    }
    setBusy(true);
    try {
      const created = await startTryOn({
        product_id: product.id,
        photo_id: photoId,
      });
      setJob(created);
      if (created.status === "done" || created.status === "failed") {
        setBusy(false);
        if (created.status === "failed") {
          setError(created.error || t("tryonError"));
        }
      }
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : t("tryonError"));
    }
  }

  function openPanel() {
    if (!TRYON_ENABLED) return;
    setOpen(true);
    setError("");
    setJob(null);
  }

  if (!TRYON_ENABLED) {
    return (
      <div className="mt-4">
        <button
          type="button"
          disabled
          aria-disabled="true"
          title={t("tryonDisabledHint")}
          className="w-full cursor-not-allowed rounded-md border border-studio-charcoal/10 bg-studio-mist/60 px-4 py-3 text-sm font-semibold text-studio-slate/70"
        >
          {t("tryonDisabled")}
        </button>
        <p className="mt-2 text-center text-xs text-studio-slate">
          {t("tryonDisabledHint")}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mt-4">
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-md border border-studio-charcoal/20 bg-white px-4 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist"
        >
          {t("tryonLogin")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={openPanel}
        className="w-full rounded-md border border-studio-charcoal/20 bg-white px-4 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist"
      >
        {t("tryonCta")}
      </button>

      {open && (
        <div className="mt-4 rounded-md border border-studio-lavender/60 bg-studio-mist/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-studio-charcoal">
                {t("tryonTitle")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-studio-slate">
                {t("tryonHint")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-studio-slate hover:text-studio-charcoal"
            >
              {t("tryonClose")}
            </button>
          </div>

          {photos.length === 0 ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-studio-slate">{t("tryonNeedPhoto")}</p>
              <Link
                href="/profile"
                className="inline-flex rounded-md bg-studio-charcoal px-3 py-2 text-sm font-semibold text-white"
              >
                {t("tryonGoProfile")}
              </Link>
            </div>
          ) : (
            <>
              <ul className="mt-4 grid grid-cols-3 gap-2">
                {photos.map((photo) => {
                  const selected = photo.id === photoId;
                  return (
                    <li key={photo.id}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setPhotoId(photo.id)}
                        className={`relative aspect-[3/4] w-full overflow-hidden rounded-md ring-2 transition ${
                          selected
                            ? "ring-pink-deep"
                            : "ring-transparent hover:ring-studio-lavender"
                        }`}
                      >
                        <img
                          src={mediaUrl(photo.url) ?? undefined}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        {photo.is_profile && (
                          <span className="absolute left-1 top-1 rounded bg-studio-charcoal/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {t("tryonProfileBadge")}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                disabled={busy || !photoId}
                onClick={onStart}
                className="mt-4 w-full rounded-md bg-studio-charcoal px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-studio-charcoal/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? t("tryonBusy") : t("tryonStart")}
              </button>
            </>
          )}

          {error && (
            <p className="mt-3 text-sm text-pink-deep" role="alert">
              {error}
            </p>
          )}

          {job?.status === "processing" && (
            <p className="mt-3 text-sm text-studio-slate">{t("tryonProcessing")}</p>
          )}

          {job?.status === "done" && job.result_url && (
            <div className="mt-4 overflow-hidden rounded-md bg-white">
              <img
                src={mediaUrl(job.result_url) ?? undefined}
                alt={t("tryonResultAlt", { name: product.name })}
                className="w-full object-contain"
              />
              {selectedPhoto && (
                <p className="px-3 py-2 text-xs text-studio-slate">
                  {t("tryonResultNote")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
