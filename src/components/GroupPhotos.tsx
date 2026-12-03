"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import CornerAction from "./CornerAction";
import { deleteGroupPhoto, getGroupPhotos, mediaUrl, uploadGroupPhoto } from "@/lib/api";
import type { CommunityPhoto } from "@/lib/types";

export default function GroupPhotos({
  groupId,
  canUpload,
}: {
  groupId: number;
  /** Any signed-in visitor may upload, even before joining. */
  canUpload: boolean;
}) {
  const t = useTranslations("community");
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<CommunityPhoto[] | null>(null);
  const [viewing, setViewing] = useState<CommunityPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    return getGroupPhotos(groupId)
      .then(setPhotos)
      .catch(() => setPhotos([]));
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const added: CommunityPhoto[] = [];
      for (const file of Array.from(files)) {
        added.push(await uploadGroupPhoto(groupId, file));
      }
      setPhotos((current) => [...added.reverse(), ...(current ?? [])]);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onDelete(photo: CommunityPhoto) {
    if (!window.confirm(t("photoDeleteConfirm"))) return;
    setError("");
    try {
      await deleteGroupPhoto(groupId, photo.id);
      setPhotos((current) => (current ?? []).filter((item) => item.id !== photo.id));
      if (viewing?.id === photo.id) setViewing(null);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    }
  }

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col">
      {!canUpload && <p className="text-sm text-studio-slate">{t("photoNeedLogin")}</p>}

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-pink-deep">
          {error}
        </p>
      )}

      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        {photos === null ? (
          <p className="text-sm text-studio-slate">{t("loading")}</p>
        ) : photos.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="w-full rounded-lg border border-dashed border-studio-lavender bg-white/60 px-4 py-10 text-center text-sm text-studio-slate">
              {t("photoEmpty")}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-3 gap-1.5">
            {photos.map((photo) => {
              const src = mediaUrl(photo.url) ?? "";
              return (
                <li key={photo.id}>
                  <button
                    type="button"
                    onClick={() => setViewing(photo)}
                    className="block w-full overflow-hidden bg-studio-lavender/40"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={photo.author_name} className="aspect-square w-full object-cover" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {canUpload && (
        <CornerAction>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => onFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            aria-label={busy ? t("photoUploading") : t("photoUpload")}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-pink-deep text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:scale-105 hover:opacity-90 disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </button>
        </CornerAction>
      )}

      {viewing && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setViewing(null)}
        >
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaUrl(viewing.url) ?? ""}
              alt={viewing.author_name}
              className="max-h-[70vh] w-full object-contain"
            />
            <div className="mt-3 flex items-center justify-between text-sm text-white">
              <span>{viewing.author_name}</span>
              <div className="flex gap-4">
                {viewing.can_delete && (
                  <button
                    type="button"
                    onClick={() => onDelete(viewing)}
                    className="underline"
                  >
                    {t("photoDelete")}
                  </button>
                )}
                <button type="button" onClick={() => setViewing(null)} className="underline">
                  {t("cancel")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
