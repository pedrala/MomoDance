"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import CornerAction from "./CornerAction";
import TutorialPlayer from "./TutorialPlayer";
import { createGroupPost, deleteGroupPost, getGroupPosts } from "@/lib/api";
import type { CommunityBoardPost } from "@/lib/types";

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

function formatWhen(iso: string, locale: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function GroupBoard({
  groupId,
  canWrite,
  tutorial,
}: {
  groupId: number;
  canWrite: boolean;
  /** Most watched dance tutorial for the song, found automatically on the server. */
  tutorial?: { id: string; title: string | null; url: string | null } | null;
}) {
  const t = useTranslations("community");
  const locale = useLocale();
  const [posts, setPosts] = useState<CommunityBoardPost[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    return getGroupPosts(groupId)
      .then(setPosts)
      .catch(() => setPosts([]));
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!title.trim() || !body.trim()) {
      setError(t("required"));
      return;
    }
    setBusy(true);
    try {
      const created = await createGroupPost(groupId, { title: title.trim(), body: body.trim() });
      setPosts((current) => [created, ...(current ?? [])]);
      setTitle("");
      setBody("");
      setWriting(false);
      setOpenId(created.id);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(postId: number) {
    if (!window.confirm(t("boardDeleteConfirm"))) return;
    setError("");
    try {
      await deleteGroupPost(groupId, postId);
      setPosts((current) => (current ?? []).filter((post) => post.id !== postId));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    }
  }

  return (
    <div className="mt-4">
      {tutorial && (
        <section className="mb-4 overflow-hidden rounded-lg border border-studio-lavender/70 bg-white">
          <h2 className="px-4 pt-4 text-sm font-bold text-studio-charcoal md:px-5">
            {t("boardTutorialHeading")}
          </h2>
          <TutorialPlayer
            videoId={tutorial.id}
            title={tutorial.title ?? t("boardTutorialHeading")}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 md:px-5">
            {tutorial.title && (
              <p className="min-w-0 flex-1 truncate text-sm text-studio-charcoal">{tutorial.title}</p>
            )}
            {tutorial.url && (
              <a
                href={tutorial.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
              >
                {t("boardTutorialOpen")}
              </a>
            )}
          </div>
        </section>
      )}
      {canWrite && writing && (
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-lg border border-studio-lavender/70 bg-white p-4 md:p-6"
        >
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">{t("boardFieldTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={t("boardTitlePlaceholder")}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">{t("boardFieldBody")}</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={5000}
              rows={5}
              placeholder={t("boardBodyPlaceholder")}
              className={inputClass}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-medium text-pink-deep">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? t("submitting") : t("boardSubmit")}
            </button>
            <button
              type="button"
              onClick={() => setWriting(false)}
              className="rounded-md border border-studio-lavender px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      )}
      {!canWrite && <p className="text-sm text-studio-slate">{t("boardMembersOnly")}</p>}

      <div className="mt-4">
        {posts === null ? (
          <p className="text-sm text-studio-slate">{t("loading")}</p>
        ) : posts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-studio-lavender bg-white/60 px-4 py-10 text-center text-sm text-studio-slate">
            {t("boardEmpty")}
          </p>
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => {
              const open = openId === post.id;
              return (
                <li
                  key={post.id}
                  className="rounded-lg border border-studio-lavender/70 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : post.id)}
                    className="block w-full px-4 py-4 text-left md:px-5"
                  >
                    <span className="block text-base font-semibold text-studio-charcoal">
                      {post.title}
                    </span>
                    <span className="mt-1 block text-xs text-studio-slate">
                      {post.author_name} · {formatWhen(post.created_at, locale)}
                    </span>
                  </button>
                  {open && (
                    <div className="border-t border-studio-lavender/60 px-4 py-4 md:px-5">
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-studio-charcoal">
                        {post.body}
                      </p>
                      {post.can_delete && (
                        <button
                          type="button"
                          onClick={() => onDelete(post.id)}
                          className="mt-3 text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
                        >
                          {t("boardDelete")}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {error && !writing && (
          <p role="alert" className="mt-3 text-sm font-medium text-pink-deep">
            {error}
          </p>
        )}
      </div>
      {canWrite && !writing && (
        <CornerAction>
          <button
            type="button"
            onClick={() => setWriting(true)}
            aria-label={t("boardWrite")}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-pink-deep text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:scale-105 hover:opacity-90"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </button>
        </CornerAction>
      )}
    </div>
  );
}
