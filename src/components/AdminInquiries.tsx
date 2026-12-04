"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  adminLogin,
  answerAdminInquiry,
  getAdminInquiries,
  getAdminToken,
  setAdminToken,
} from "@/lib/api";
import AdminModerators from "@/components/AdminModerators";
import AdminProducts from "@/components/AdminProducts";
import type { AdminInquiry } from "@/lib/types";

export default function AdminInquiries() {
  const [tokenReady, setTokenReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [tab, setTab] = useState<"inquiries" | "products" | "moderators">("inquiries");
  const [items, setItems] = useState<AdminInquiry[]>([]);
  const [listError, setListError] = useState("");
  const [listLoading, setListLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);

  const selected = items.find((item) => item.id === selectedId) || null;

  const loadInquiries = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const data = await getAdminInquiries(true);
      setItems(data.items);
      setSelectedId((prev) => {
        if (prev && data.items.some((item) => item.id === prev)) return prev;
        return data.items[0]?.id ?? null;
      });
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Error");
      setItems([]);
      setSelectedId(null);
      if (String(err).includes("401") || String(err).includes("토큰")) {
        setAdminToken(null);
        setAuthed(false);
      }
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAdminToken();
    setAuthed(Boolean(token));
    setTokenReady(true);
  }, []);

  useEffect(() => {
    if (!tokenReady || !authed) return;
    void loadInquiries();
  }, [tokenReady, authed, loadInquiries]);

  useEffect(() => {
    setAnswer("");
    setSaveError("");
  }, [selectedId]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await adminLogin(username.trim(), password);
      setAdminToken(res.token);
      setAuthed(true);
      setPassword("");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoginBusy(false);
    }
  }

  function onLogout() {
    setAdminToken(null);
    setAuthed(false);
    setItems([]);
    setSelectedId(null);
  }

  async function onSaveAnswer(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaveBusy(true);
    setSaveError("");
    try {
      await answerAdminInquiry(selected.id, answer.trim());
      await loadInquiries();
      setAnswer("");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Error");
    } finally {
      setSaveBusy(false);
    }
  }

  if (!tokenReady) {
    return <p className="text-sm text-studio-slate">…</p>;
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-sm">
        <h1 className="font-display text-2xl font-bold text-studio-charcoal">
          관리자 로그인
        </h1>
        <p className="mt-2 text-sm text-studio-slate">
          관리자 계정으로 로그인해 주세요.
        </p>
        <form onSubmit={onLogin} className="mt-8 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">아이디</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-studio-charcoal">비밀번호</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 outline-none ring-pink-soft/40 focus:ring-2"
            />
          </label>
          {loginError && (
            <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
              {loginError}
            </p>
          )}
          <button
            type="submit"
            disabled={loginBusy}
            className="w-full rounded-md bg-studio-charcoal px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loginBusy ? "확인 중…" : "로그인"}
          </button>
        </form>
      </div>
    );
  }

  const tabClass = (on: boolean) =>
    `px-4 py-2.5 text-sm font-semibold transition ${
      on
        ? "border-b-2 border-studio-charcoal text-studio-charcoal"
        : "text-studio-slate hover:text-studio-charcoal"
    }`;

  const tabs = (
    <div className="mb-8 flex items-center justify-between gap-3 border-b border-studio-lavender/40">
      <div className="flex">
        <button
          type="button"
          onClick={() => setTab("inquiries")}
          className={tabClass(tab === "inquiries")}
        >
          문의 답변
        </button>
        <button
          type="button"
          onClick={() => setTab("products")}
          className={tabClass(tab === "products")}
        >
          상품 관리
        </button>
        <button
          type="button"
          onClick={() => setTab("moderators")}
          className={tabClass(tab === "moderators")}
        >
          글 관리 권한
        </button>
      </div>
      {tab !== "inquiries" && (
        <button
          type="button"
          onClick={onLogout}
          className="px-2 py-2 text-sm font-semibold text-studio-slate underline"
        >
          로그아웃
        </button>
      )}
    </div>
  );

  const onSessionExpired = () => {
    setAuthed(false);
    setTab("inquiries");
  };

  if (tab === "products") {
    return (
      <div>
        {tabs}
        <AdminProducts onSessionExpired={onSessionExpired} />
      </div>
    );
  }

  if (tab === "moderators") {
    return (
      <div>
        {tabs}
        <AdminModerators onSessionExpired={onSessionExpired} />
      </div>
    );
  }

  return (
    <div>
      {tabs}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-studio-charcoal md:text-3xl">
            문의 관리
          </h1>
          <p className="mt-2 text-sm text-studio-slate">
            미답변 문의만 표시됩니다. 선택 후 답변을 저장하세요.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadInquiries()}
            className="rounded-md bg-studio-mist px-4 py-2 text-sm font-semibold text-studio-charcoal"
          >
            새로고침
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md px-4 py-2 text-sm font-semibold text-studio-slate underline"
          >
            로그아웃
          </button>
        </div>
      </div>

      {listError && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
          {listError}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="border border-studio-lavender/50 bg-white">
          <p className="border-b border-studio-lavender/40 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-studio-slate">
            미답변 {items.length}건
          </p>
          {listLoading ? (
            <p className="px-4 py-6 text-sm text-studio-slate">불러오는 중…</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-studio-slate">
              미답변 문의가 없습니다.
            </p>
          ) : (
            <ul className="max-h-[70vh] overflow-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full border-b border-studio-lavender/30 px-4 py-3 text-left transition ${
                      selectedId === item.id
                        ? "bg-pink-soft/25"
                        : "hover:bg-studio-mist"
                    }`}
                  >
                    <p className="truncate text-sm font-semibold text-studio-charcoal">
                      {item.product_name}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-studio-slate">
                      {item.question}
                    </p>
                    <p className="mt-1 text-[11px] text-studio-slate/80">
                      {item.author_name} · {item.created_at}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="border border-studio-lavender/50 bg-white p-5">
          {!selected ? (
            <p className="text-sm text-studio-slate">문의를 선택하세요.</p>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-studio-slate">
                #{selected.id} · {selected.product_name}
              </p>
              <p className="mt-2 text-sm font-semibold text-studio-charcoal">
                {selected.author_name}
                <span className="ml-2 font-normal text-studio-slate">
                  {selected.created_at}
                </span>
                <span className="ml-2 text-xs font-medium text-studio-slate">
                  {selected.is_public ? "공개" : "비공개"}
                </span>
              </p>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-studio-charcoal">
                {selected.question}
              </p>

              <form onSubmit={onSaveAnswer} className="mt-8 space-y-3">
                <label className="block text-sm">
                  <span className="font-medium text-studio-charcoal">답변</span>
                  <textarea
                    required
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={6}
                    placeholder="고객에게 보여줄 답변을 입력하세요"
                    className="mt-1.5 w-full rounded-md border border-studio-lavender/70 px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2"
                  />
                </label>
                {saveError && (
                  <p className="rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
                    {saveError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={saveBusy}
                  className="rounded-md bg-studio-charcoal px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saveBusy ? "저장 중…" : "답변 저장"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
