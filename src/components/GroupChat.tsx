"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  enterGroupChat,
  getGroupChat,
  leaveGroupChat,
  sendGroupChatMessage,
} from "@/lib/api";
import type { CommunityChat } from "@/lib/types";

function formatTime(iso: string, locale: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
}

export default function GroupChat({ groupId }: { groupId: number }) {
  const t = useTranslations("community");
  const locale = useLocale();
  const [chat, setChat] = useState<CommunityChat | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inRoom = Boolean(chat?.in_room);

  useEffect(() => {
    let cancelled = false;
    getGroupChat(groupId)
      .then((next) => {
        if (!cancelled) setChat(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error && err.message ? err.message : t("actionFail"));
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, t]);

  useEffect(() => {
    if (!inRoom) return;
    const timer = window.setInterval(() => {
      getGroupChat(groupId)
        .then(setChat)
        .catch(() => {});
    }, 3000);
    return () => window.clearInterval(timer);
  }, [groupId, inRoom]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat?.messages]);

  async function run(action: () => Promise<CommunityChat>) {
    setBusy(true);
    setError("");
    try {
      setChat(await action());
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    setError("");
    try {
      setChat(await sendGroupChatMessage(groupId, body));
      setDraft("");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-studio-charcoal">{t("chatTitle")}</h2>
        {inRoom && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => leaveGroupChat(groupId))}
            className="rounded-md border border-studio-lavender px-4 py-2 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:opacity-60"
          >
            {t("chatLeave")}
          </button>
        )}
      </div>

      {!inRoom ? (
        <button
          type="button"
          disabled={busy || chat === null}
          onClick={() => run(() => enterGroupChat(groupId))}
          className="mt-4 rounded-md bg-studio-charcoal px-5 py-3 text-sm font-semibold text-white transition hover:bg-studio-black disabled:opacity-60"
        >
          {t("chatEnter")}
        </button>
      ) : (
        <>
          {chat && chat.present.length > 0 && (
            <p className="mt-2 text-xs text-studio-slate">
              {t("chatPresent")}: {chat.present.join(", ")}
            </p>
          )}
          <div
            ref={listRef}
            className="mt-4 h-72 space-y-3 overflow-y-auto rounded-md bg-studio-mist px-3 py-3"
          >
            {chat && chat.messages.length === 0 && (
              <p className="text-sm text-studio-slate">{t("chatEmpty")}</p>
            )}
            {chat?.messages.map((message) => (
              <div key={message.id} className={message.is_mine ? "text-right" : "text-left"}>
                <p className="text-xs text-studio-slate">
                  {message.author_name}
                  <span className="ml-2">{formatTime(message.created_at, locale)}</span>
                </p>
                <p
                  className={`mt-1 inline-block max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-left text-sm ${
                    message.is_mine
                      ? "bg-pink-deep text-white"
                      : "bg-white text-studio-charcoal"
                  }`}
                >
                  {message.body}
                </p>
              </div>
            ))}
          </div>
          <form onSubmit={onSend} className="mt-3 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1000}
              placeholder={t("chatPlaceholder")}
              className="min-w-0 flex-1 rounded-md border border-studio-lavender/70 px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              className="shrink-0 rounded-md bg-pink-deep px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {t("chatSend")}
            </button>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-pink-deep">
          {error}
        </p>
      )}
    </section>
  );
}
