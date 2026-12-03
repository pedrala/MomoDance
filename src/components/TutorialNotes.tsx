"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { createTutorialNote, deleteTutorialNote, getTutorialNotes } from "@/lib/api";
import type { CommunityTutorialNote } from "@/lib/types";
import Avatar from "./Avatar";

/** 83 -> "1:23", 3725 -> "1:02:05" */
function formatClock(total: number) {
  const whole = Math.max(0, Math.floor(total));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${ss}` : `${minutes}:${ss}`;
}

/** "1:23", "1:02:05" or plain seconds ("45") -> seconds, or null when it is not a time. */
function parseClock(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d{1,5}$/.test(part))) return null;
  const numbers = parts.map(Number);
  if (numbers.length > 1 && numbers.slice(1).some((value) => value > 59)) return null;
  return numbers.reduce((sum, value) => sum * 60 + value, 0);
}

const REFRESH_MS = 10000;

/**
 * Move explanations under the tutorial video, shown like a chat. While the video plays,
 * each note appears when playback reaches its time; "all" lists every note at once.
 */
export default function TutorialNotes({
  groupId,
  canWrite,
  time,
  onSeek,
}: {
  groupId: number;
  canWrite: boolean;
  /** Current playback time in whole seconds */
  time: number;
  onSeek: (seconds: number) => void;
}) {
  const t = useTranslations("community");
  const [notes, setNotes] = useState<CommunityTutorialNote[] | null>(null);
  const [follow, setFollow] = useState(true);
  const [draft, setDraft] = useState("");
  const [timeText, setTimeText] = useState("");
  const [timeTouched, setTimeTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    return getTutorialNotes(groupId)
      .then(setNotes)
      .catch(() => setNotes((current) => current ?? []));
  }, [groupId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const visible = notes === null ? [] : follow ? notes.filter((note) => note.seconds <= time) : notes;

  // New messages show at the bottom, like a chat.
  useEffect(() => {
    const list = listRef.current;
    if (list && follow) list.scrollTop = list.scrollHeight;
  }, [visible.length, follow]);

  // The time box follows the video until the member types a time of their own.
  const shownTime = timeTouched ? timeText : formatClock(time);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const body = draft.trim();
    if (!body) return;
    const seconds = parseClock(shownTime);
    if (seconds === null) {
      setError(t("tutorialNotesBadTime"));
      return;
    }
    setBusy(true);
    try {
      const created = await createTutorialNote(groupId, { seconds, body });
      setNotes((current) =>
        [...(current ?? []), created].sort((a, b) => a.seconds - b.seconds || a.id - b.id),
      );
      setDraft("");
      setTimeTouched(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(noteId: number) {
    if (!window.confirm(t("tutorialNotesDeleteConfirm"))) return;
    setError("");
    try {
      await deleteTutorialNote(groupId, noteId);
      setNotes((current) => (current ?? []).filter((note) => note.id !== noteId));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    }
  }

  const modeClass = (active: boolean) =>
    `rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
      active
        ? "border-pink-deep bg-pink-deep text-white"
        : "border-studio-lavender bg-white text-studio-charcoal hover:bg-studio-mist"
    }`;

  return (
    <div className="border-t border-studio-lavender/50">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 md:px-5">
        <h3 className="text-sm font-bold text-studio-charcoal">{t("tutorialNotesTitle")}</h3>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setFollow(true)} aria-pressed={follow} className={modeClass(follow)}>
            {t("tutorialNotesFollow")}
          </button>
          <button type="button" onClick={() => setFollow(false)} aria-pressed={!follow} className={modeClass(!follow)}>
            {t("tutorialNotesAll")}
          </button>
        </div>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="h-60 space-y-3 overflow-y-auto bg-studio-mist px-3 py-3"
      >
        {notes === null ? (
          <p className="text-sm text-studio-slate">{t("loading")}</p>
        ) : visible.length === 0 ? (
          <p className="text-sm text-studio-slate">
            {notes.length === 0
              ? canWrite
                ? t("tutorialNotesEmptyWrite")
                : t("tutorialNotesEmpty")
              : t("tutorialNotesWaiting")}
          </p>
        ) : (
          visible.map((note) => (
            <div
              key={note.id}
              className={`flex items-start gap-2 ${note.is_mine ? "flex-row-reverse text-right" : "text-left"}`}
            >
              <Avatar
                user={{
                  name: note.author_name,
                  profile_photo_url: note.profile_photo_url,
                  avatar_color: note.avatar_color,
                }}
                size={36}
              />
              <div className="min-w-0 max-w-[80%]">
                <p className="flex items-center gap-2 text-xs text-studio-slate">
                  <span className={note.is_mine ? "ml-auto" : undefined}>{note.author_name}</span>
                  <button
                    type="button"
                    onClick={() => onSeek(note.seconds)}
                    title={t("tutorialNotesSeek")}
                    className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-studio-charcoal transition hover:bg-pink-soft"
                  >
                    {formatClock(note.seconds)}
                  </button>
                  {note.can_delete && (
                    <button
                      type="button"
                      onClick={() => onDelete(note.id)}
                      className="underline transition hover:text-pink-deep"
                    >
                      {t("tutorialNotesDelete")}
                    </button>
                  )}
                </p>
                <p
                  className={`mt-1 inline-block max-w-full whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-left text-sm ${
                    note.is_mine ? "bg-pink-deep text-white" : "bg-white text-studio-charcoal"
                  }`}
                >
                  {note.body}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {canWrite ? (
        <form onSubmit={onSubmit} className="space-y-2 border-t border-studio-lavender/50 px-3 py-2">
          <div className="flex gap-2">
            <input
              value={shownTime}
              onChange={(e) => {
                setTimeText(e.target.value);
                setTimeTouched(true);
              }}
              inputMode="numeric"
              maxLength={8}
              aria-label={t("tutorialNotesTime")}
              className="w-16 shrink-0 rounded-md border border-studio-lavender/70 px-2 py-2.5 text-center font-mono text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={200}
              placeholder={t("tutorialNotesPlaceholder")}
              className="min-w-0 flex-1 rounded-md border border-studio-lavender/70 px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              className="shrink-0 rounded-md bg-pink-deep px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {t("tutorialNotesSend")}
            </button>
          </div>
          {timeTouched && (
            <button
              type="button"
              onClick={() => setTimeTouched(false)}
              className="text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
            >
              {t("tutorialNotesNow")}
            </button>
          )}
        </form>
      ) : (
        <p className="border-t border-studio-lavender/50 px-4 py-3 text-xs text-studio-slate">
          {t("tutorialNotesMembersOnly")}
        </p>
      )}

      {error && (
        <p role="alert" className="px-4 pb-3 text-xs font-medium text-pink-deep">
          {error}
        </p>
      )}
    </div>
  );
}
