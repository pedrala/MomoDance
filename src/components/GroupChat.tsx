"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { enterGroupChat, getGroupChat, sendGroupChatMessage } from "@/lib/api";
import type { CommunityChat } from "@/lib/types";
import Avatar from "./Avatar";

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

  // Opening the chat tab is entering the room, so messages show without another tap.
  useEffect(() => {
    let cancelled = false;
    enterGroupChat(groupId)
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
    <section className="flex min-h-0 flex-1 flex-col bg-white">
      {chat === null ? (
        !error && <p className="px-4 py-4 text-sm text-studio-slate">{t("loading")}</p>
      ) : (
        <>
          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-studio-mist px-3 py-3"
          >
            {chat && chat.present.length > 0 && (
              // Pinned to the top of the message box so it stays visible while scrolling.
              <p className="sticky top-0 z-10 -mx-3 -mt-3 bg-studio-mist/95 px-3 pb-2 pt-3 text-xs text-studio-slate backdrop-blur-sm">
                {t("chatPresent")}: {chat.present.join(", ")}
              </p>
            )}
            {chat && chat.messages.length === 0 && (
              <p className="text-sm text-studio-slate">{t("chatEmpty")}</p>
            )}
            {chat?.messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start gap-2 ${message.is_mine ? "flex-row-reverse text-right" : "text-left"}`}
              >
                <Avatar
                  user={{
                    name: message.author_name,
                    profile_photo_url: message.profile_photo_url,
                    avatar_color: message.avatar_color,
                  }}
                  size={40}
                />
                <div className="min-w-0 max-w-[78%]">
                  <p className="text-xs text-studio-slate">
                    {message.author_name}
                    <span className="ml-2">{formatTime(message.created_at, locale)}</span>
                  </p>
                  <p
                    className={`mt-1 inline-block max-w-full whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-left text-sm ${
                      message.is_mine
                        ? "bg-pink-deep text-white"
                        : "bg-white text-studio-charcoal"
                    }`}
                  >
                    {message.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={onSend} className="flex shrink-0 gap-2 border-t border-studio-lavender/50 px-3 py-2">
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
