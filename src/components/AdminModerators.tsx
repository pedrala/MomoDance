"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  getAdminUsers,
  setAdminModerator,
  setAdminToken,
} from "@/lib/api";
import type { AdminUser } from "@/lib/types";

type Props = {
  /** Called when the admin session is no longer valid, so the page can show the login form. */
  onSessionExpired: () => void;
};

export default function AdminModerators({ onSessionExpired }: Props) {
  const [moderators, setModerators] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);

  const handleError = useCallback(
    (err: unknown) => {
      const message = err instanceof Error ? err.message : "Error";
      setError(message);
      if (message.includes("401") || message.includes("토큰")) {
        setAdminToken(null);
        onSessionExpired();
      }
    },
    [onSessionExpired],
  );

  const loadModerators = useCallback(async () => {
    try {
      setModerators(await getAdminUsers({ moderatorsOnly: true }));
    } catch (err) {
      handleError(err);
    }
  }, [handleError]);

  useEffect(() => {
    void loadModerators();
  }, [loadModerators]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    try {
      setResults(await getAdminUsers({ q: query.trim() }));
    } catch (err) {
      handleError(err);
    } finally {
      setSearching(false);
    }
  }

  async function toggle(user: AdminUser, next: boolean) {
    setBusyId(user.id);
    setError("");
    try {
      const updated = await setAdminModerator(user.id, next);
      setResults((prev) =>
        prev ? prev.map((u) => (u.id === updated.id ? updated : u)) : prev,
      );
      await loadModerators();
    } catch (err) {
      handleError(err);
    } finally {
      setBusyId(null);
    }
  }

  function row(user: AdminUser) {
    return (
      <li
        key={user.id}
        className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-lavender/30 px-4 py-3 last:border-b-0"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-studio-charcoal">
            {user.name}
            <span className="ml-2 text-xs font-normal text-studio-slate">
              #{user.id} · {user.auth_provider}
            </span>
          </p>
          <p className="truncate text-xs text-studio-slate">{user.email}</p>
        </div>
        <button
          type="button"
          disabled={busyId === user.id}
          onClick={() => void toggle(user, !user.can_moderate)}
          className={`rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-60 ${
            user.can_moderate
              ? "bg-studio-mist text-studio-charcoal"
              : "bg-studio-charcoal text-white"
          }`}
        >
          {user.can_moderate ? "권한 해제" : "권한 부여"}
        </button>
      </li>
    );
  }

  return (
    <div>
      <h1 className="font-display text-2xl font-bold text-studio-charcoal md:text-3xl">
        글 관리 권한
      </h1>
      <p className="mt-2 text-sm text-studio-slate">
        권한을 받은 계정은 상품 상세의 리뷰·문의에서 삭제 버튼이 보이고, 모든
        글을 지울 수 있습니다. 해제하면 바로 사라집니다.
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-pink-soft/25 px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="border border-studio-lavender/50 bg-white">
          <p className="border-b border-studio-lavender/40 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-studio-slate">
            권한이 있는 계정 {moderators.length}명
          </p>
          {moderators.length === 0 ? (
            <p className="px-4 py-6 text-sm text-studio-slate">
              아직 없습니다. 오른쪽에서 계정을 검색해 권한을 부여하세요.
            </p>
          ) : (
            <ul>{moderators.map(row)}</ul>
          )}
        </section>

        <section className="border border-studio-lavender/50 bg-white">
          <form
            onSubmit={onSearch}
            className="flex gap-2 border-b border-studio-lavender/40 p-3"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이메일 또는 이름으로 검색"
              className="min-w-0 flex-1 rounded-md border border-studio-lavender/70 px-3 py-2 text-sm outline-none ring-pink-soft/40 focus:ring-2"
            />
            <button
              type="submit"
              disabled={searching || !query.trim()}
              className="rounded-md bg-studio-charcoal px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {searching ? "검색 중…" : "검색"}
            </button>
          </form>
          {results === null ? (
            <p className="px-4 py-6 text-sm text-studio-slate">
              계정을 검색해 주세요.
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-6 text-sm text-studio-slate">
              검색 결과가 없습니다.
            </p>
          ) : (
            <ul>{results.map(row)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
