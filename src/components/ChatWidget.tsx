"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/routing";

type ChatMessage = {
  id: string;
  role: "user" | "agent";
  text: string;
};

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ChatWidget() {
  const t = useTranslations("chat");
  const pathname = usePathname();
  // Pages with a fixed bottom action bar on mobile: lift the chat button above it.
  const hasBottomBar =
    /^\/(products\/|cart|checkout|orders\/\d+\/pay)/.test(pathname || "");
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [showToTop, setShowToTop] = useState(false);
  const toTopDismissed = useRef(false);
  const lastScrollY = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= 48) {
        toTopDismissed.current = false;
        setShowToTop(false);
      } else if (toTopDismissed.current && y > lastScrollY.current + 8) {
        toTopDismissed.current = false;
        setShowToTop(true);
      } else if (!toTopDismissed.current) {
        setShowToTop(true);
      }
      lastScrollY.current = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (messages.length === 0) {
      setMessages([
        {
          id: uid(),
          role: "agent",
          text: t("welcome"),
        },
      ]);
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [open, messages.length, t]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, typing, open]);

  function replyFor(text: string): string {
    const q = text.toLowerCase();
    if (/배송|delivery|shipping|配送/.test(q)) return t("replyShipping");
    if (/반품|교환|return|exchange|返品|交換/.test(q)) return t("replyReturn");
    if (/주문|order|注文/.test(q)) return t("replyOrder");
    if (/결제|pay|payment|決済/.test(q)) return t("replyPayment");
    return t("replyDefault");
  }

  function send(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || typing) return;

    const userMsg: ChatMessage = { id: uid(), role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);

    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "agent", text: replyFor(text) },
      ]);
      setTyping(false);
    }, 700 + Math.random() * 500);
  }

  return (
    <div
      className={`fixed right-4 z-[80] flex flex-col items-end gap-3 lg:bottom-5 lg:right-5 ${
        hasBottomBar ? "bottom-[10.25rem]" : "bottom-[6.25rem]"
      }`}
    >
      {open && (
        <div
          className="flex h-[min(520px,70vh)] w-[min(360px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-studio-lavender/40 bg-white shadow-[0_18px_50px_rgba(14,14,14,0.18)]"
          role="dialog"
          aria-label={t("title")}
        >
          <div className="flex items-center justify-between bg-studio-charcoal px-4 py-3 text-white">
            <div>
              <p className="text-sm font-semibold tracking-wide">{t("title")}</p>
              <p className="text-[11px] text-white/70">{t("subtitle")}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              aria-label={t("close")}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-studio-mist px-3 py-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "rounded-br-md bg-studio-charcoal text-white"
                      : "rounded-bl-md border border-studio-lavender/50 bg-white text-studio-charcoal"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md border border-studio-lavender/50 bg-white px-3.5 py-2 text-sm text-studio-slate">
                  {t("typing")}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={send} className="flex items-center gap-2 border-t border-studio-lavender/40 bg-white p-3">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("placeholder")}
              className="min-w-0 flex-1 rounded-full border border-studio-lavender/60 bg-studio-white px-3.5 py-2 text-sm outline-none transition focus:border-pink-soft"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="rounded-full bg-pink-deep px-3.5 py-2 text-sm font-medium text-white transition hover:bg-pink-soft disabled:opacity-40"
            >
              {t("send")}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-studio-charcoal text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:scale-105 hover:bg-studio-black"
        aria-label={open ? t("close") : t("open")}
        aria-expanded={open}
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
            <path d="M4 5.5A2.5 2.5 0 016.5 3h11A2.5 2.5 0 0120 5.5v8A2.5 2.5 0 0117.5 16H13l-3.8 3.2a.8.8 0 01-1.3-.6V16H6.5A2.5 2.5 0 014 13.5v-8z" />
          </svg>
        )}
      </button>
      {showToTop && (
        <button
          type="button"
          onClick={() => {
            toTopDismissed.current = true;
            setShowToTop(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-studio-charcoal text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:bg-studio-black lg:hidden"
          aria-label={t("toTop")}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 14l6-6 6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
