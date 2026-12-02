"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import {
  deleteCommunityGroup,
  getCommunityGroup,
  joinCommunityGroup,
  leaveCommunityGroup,
} from "@/lib/api";
import { findCommunityCity, formatEventDate } from "@/lib/communityCities";
import type { CommunityGroupDetail } from "@/lib/types";

export default function GroupDetail({ groupId }: { groupId: number }) {
  const t = useTranslations("community");
  const locale = useLocale();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [group, setGroup] = useState<CommunityGroupDetail | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signedIn = Boolean(user);

  const load = useCallback(() => {
    return getCommunityGroup(groupId)
      .then((detail) => {
        setGroup(detail);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "";
        setStatus(/찾을 수 없|not found/i.test(message) ? "missing" : "error");
      });
  }, [groupId]);

  // Reload once auth is known (and when it changes) so "joined" reflects the viewer.
  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, signedIn, load]);

  async function run(action: () => Promise<CommunityGroupDetail | void>) {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (result) setGroup(result);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      await deleteCommunityGroup(groupId);
      router.push(`/community/${group?.city ?? ""}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("actionFail"));
      setBusy(false);
    }
  }

  const cityKnown = group ? Boolean(findCommunityCity(group.city)) : false;
  const backHref = group && cityKnown ? `/community/${group.city}` : "/community";

  return (
    <section className="bg-studio-mist px-5 pb-20 pt-28 md:px-8 md:pb-28 md:pt-32">
      <div className="mx-auto max-w-3xl">
        {status === "loading" && <p className="text-sm text-studio-slate">{t("loading")}</p>}
        {status === "error" && <p className="text-sm text-studio-slate">{t("loadFail")}</p>}
        {status === "missing" && (
          <div>
            <p className="text-sm text-studio-charcoal">{t("notFound")}</p>
            <Link
              href="/community"
              className="mt-3 inline-block text-sm font-medium text-studio-slate underline"
            >
              {t("back")}
            </Link>
          </div>
        )}

        {status === "ready" && group && (
          <>
            <Link
              href={backHref}
              className="text-sm font-medium text-studio-slate transition hover:text-studio-charcoal"
            >
              {t("groupBack", { city: cityKnown ? t(`cities.${group.city}`) : "" })}
            </Link>

            <article className="mt-4 rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7">
              <h1 className="text-xl font-bold leading-snug text-studio-charcoal md:text-2xl">
                {group.title}
              </h1>
              <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold text-studio-slate">{t("dateLabel")}</dt>
                <dd className="text-studio-charcoal">{formatEventDate(group.event_date, locale)}</dd>
                <dt className="font-semibold text-studio-slate">{t("placeLabel")}</dt>
                <dd className="text-studio-charcoal">{group.place}</dd>
                <dt className="font-semibold text-studio-slate">{t("hostLabel")}</dt>
                <dd className="text-studio-charcoal">{group.author_name}</dd>
              </dl>
              <p className="mt-6 whitespace-pre-wrap break-words border-t border-studio-lavender/60 pt-6 text-sm leading-relaxed text-studio-charcoal md:text-base">
                {group.body}
              </p>
            </article>

            <div className="mt-4 rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-studio-charcoal">
                  {t("membersTitle", { count: group.member_count })}
                </h2>

                {authLoading ? null : group.is_past ? (
                  <p className="text-sm text-studio-slate">{t("joinPast")}</p>
                ) : !user ? null : group.is_mine ? (
                  <p className="text-sm font-medium text-studio-slate">{t("youHost")}</p>
                ) : group.joined ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => leaveCommunityGroup(groupId))}
                    className="rounded-md border border-studio-lavender px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:opacity-60"
                  >
                    {busy ? t("working") : t("leave")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => joinCommunityGroup(groupId))}
                    className="rounded-md bg-pink-deep px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                  >
                    {busy ? t("working") : t("join")}
                  </button>
                )}
              </div>

              {!authLoading && !user && !group.is_past && (
                <div className="mt-4 rounded-md bg-studio-mist px-4 py-3 text-sm">
                  <p className="text-studio-charcoal">{t("joinNeedLogin")}</p>
                  <div className="mt-3 flex gap-2">
                    <Link
                      href="/login"
                      className="rounded-md bg-studio-charcoal px-4 py-2 font-semibold text-white transition hover:bg-studio-black"
                    >
                      {t("login")}
                    </Link>
                    <Link
                      href="/signup"
                      className="rounded-md border border-studio-lavender bg-white px-4 py-2 font-semibold text-studio-charcoal transition hover:bg-studio-mist"
                    >
                      {t("signup")}
                    </Link>
                  </div>
                </div>
              )}

              {group.joined && !group.is_mine && (
                <p className="mt-3 text-sm font-medium text-pink-deep">{t("joinedState")}</p>
              )}

              {error && (
                <p role="alert" className="mt-3 text-sm font-medium text-pink-deep">
                  {error}
                </p>
              )}

              <ul className="mt-4 flex flex-wrap gap-2">
                {group.members.map((name, index) => (
                  <li
                    key={`${name}-${index}`}
                    className="rounded-full bg-studio-mist px-3 py-1.5 text-sm text-studio-charcoal"
                  >
                    {name}
                    {index === 0 && (
                      <span className="ml-1.5 text-xs font-semibold text-studio-slate">
                        · {t("hostLabel")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {group.is_mine && (
              <div className="mt-4 text-right">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onDelete}
                  className="text-sm font-medium text-studio-slate underline transition hover:text-pink-deep disabled:opacity-60"
                >
                  {t("deleteGroup")}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
