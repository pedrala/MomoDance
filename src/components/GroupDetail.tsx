"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import {
  deleteCommunityGroup,
  getCommunityCity,
  getCommunityGroup,
  joinCommunityGroup,
  leaveCommunityGroup,
  updateCommunityGroup,
} from "@/lib/api";
import { findCommunityCity, formatEventDate, isCustomCitySlug } from "@/lib/communityCities";
import type { CommunityGroupDetail } from "@/lib/types";
import Avatar from "./Avatar";
import GroupBoard from "./GroupBoard";
import GroupChat from "./GroupChat";
import GroupPhotos from "./GroupPhotos";

type GroupTab = "about" | "board" | "photos" | "chat";

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function GroupDetail({ groupId }: { groupId: number }) {
  const t = useTranslations("community");
  const locale = useLocale();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [group, setGroup] = useState<CommunityGroupDetail | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<GroupTab>("about");
  const [editing, setEditing] = useState(false);
  const [song, setSong] = useState("");
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [place, setPlace] = useState("");
  const [body, setBody] = useState("");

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

  function startEdit() {
    if (!group) return;
    setSong(group.song ?? "");
    setTitle(group.title);
    setEventDate(group.event_date);
    setPlace(group.place);
    setBody(group.body);
    setError("");
    setEditing(true);
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!song.trim() || !title.trim() || !eventDate || !place.trim() || !body.trim()) {
      setError(t("required"));
      return;
    }
    setBusy(true);
    try {
      const updated = await updateCommunityGroup(groupId, {
        song: song.trim(),
        title: title.trim(),
        event_date: eventDate,
        place: place.trim(),
        body: body.trim(),
      });
      setGroup(updated);
      setEditing(false);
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

  const builtInCity = group ? Boolean(findCommunityCity(group.city)) : false;
  const customSlug = group && isCustomCitySlug(group.city) ? group.city : null;
  const [customCityName, setCustomCityName] = useState<string | null>(null);
  useEffect(() => {
    if (!customSlug) return;
    let cancelled = false;
    getCommunityCity(customSlug)
      .then((row) => {
        if (!cancelled) setCustomCityName(row.name ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [customSlug]);
  const cityKnown = builtInCity || Boolean(customSlug);
  const cityName = builtInCity && group ? t(`cities.${group.city}`) : (customCityName ?? "");
  const backHref = group && cityKnown ? `/community/${group.city}` : "/community";
  const chatFill = status === "ready" && tab === "chat" && Boolean(group?.joined);
  // Photos tab: white page that fills the viewport so the empty state sits centered.
  const photosFill = status === "ready" && tab === "photos";

  useEffect(() => {
    // Only lock page scroll on small screens. On desktop the footer sits below the chat, and
    // a short window may need to scroll to show all of it.
    if (!chatFill || window.matchMedia("(min-width: 1024px)").matches) return;
    const html = document.documentElement;
    const previousHtml = html.style.overflow;
    const previousBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
    };
  }, [chatFill]);

  return (
    <section
      data-chat-fill={chatFill ? "" : undefined}
      className={
        chatFill
          ? "flex h-[calc(100dvh-5.25rem)] flex-col overflow-hidden bg-white pt-20 lg:h-auto lg:min-h-[28rem] lg:flex-1"
          : photosFill
            ? "flex min-h-[100dvh] flex-col bg-white pb-24 pt-20 lg:flex-1"
            : "bg-studio-mist pb-24 pt-20 lg:flex-1"
      }
    >
        {status === "loading" && <p className="px-5 pt-6 text-sm text-studio-slate">{t("loading")}</p>}
        {status === "error" && <p className="px-5 pt-6 text-sm text-studio-slate">{t("loadFail")}</p>}
        {status === "missing" && (
          <div className="px-5 pt-6">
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
            <div
              className={
                chatFill
                  ? "z-40 shrink-0 border-b border-studio-lavender/60 bg-white"
                  : "sticky top-20 z-40 border-b border-studio-lavender/60 bg-white lg:top-[5.3125rem]"
              }
            >
              <div className="mx-auto grid max-w-3xl grid-cols-5">
                {(
                  [
                    ["about", "tabAbout"],
                    ["board", "tabBoard"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    aria-current={tab === key ? "page" : undefined}
                    className={`px-1 py-3 text-center text-sm font-semibold transition md:px-3 md:text-base ${
                      tab === key
                        ? "border-b-2 border-studio-charcoal text-studio-charcoal"
                        : "border-b-2 border-transparent text-studio-slate hover:text-studio-charcoal"
                    }`}
                  >
                    {t(label)}
                  </button>
                ))}
                <Link
                  href={backHref}
                  className="border-b-2 border-transparent px-1 py-3 text-center text-sm font-semibold leading-tight text-studio-slate transition hover:text-studio-charcoal md:px-3 md:text-base"
                >
                  {t("tabCityHome", { city: cityName })}
                </Link>
                {(
                  [
                    ["photos", "tabPhotos"],
                    ["chat", "tabChat"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    aria-current={tab === key ? "page" : undefined}
                    className={`px-1 py-3 text-center text-sm font-semibold transition md:px-3 md:text-base ${
                      tab === key
                        ? "border-b-2 border-studio-charcoal text-studio-charcoal"
                        : "border-b-2 border-transparent text-studio-slate hover:text-studio-charcoal"
                    }`}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            </div>
            {chatFill ? (
              // Same column width as the other tabs on desktop; full width on mobile.
              <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col md:px-8">
                <GroupChat groupId={groupId} />
              </div>
            ) : (
            <div className={`mx-auto max-w-3xl px-5 md:px-8 ${photosFill ? "flex min-h-0 flex-1 flex-col" : ""}`}>
            {tab === "about" && (
            <>
            {editing ? (
              <form
                onSubmit={onSave}
                className="mt-4 space-y-4 rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7"
              >
                <h2 className="text-base font-bold text-studio-charcoal">{t("editTitle")}</h2>
                <label className="block text-sm">
                  <span className="font-medium text-studio-charcoal">
                    {t("fieldSong")} <span className="text-pink-deep">*</span>
                  </span>
                  <input
                    value={song}
                    onChange={(e) => setSong(e.target.value)}
                    maxLength={120}
                    required
                    placeholder={t("songPlaceholder")}
                    className={inputClass}
                  />
                  <span className="mt-1 block text-xs text-studio-slate">{t("songHint")}</span>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-studio-charcoal">{t("fieldTitle")}</span>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="font-medium text-studio-charcoal">{t("fieldDate")}</span>
                    <input
                      type="date"
                      value={eventDate}
                      min={eventDate < localToday() ? eventDate : localToday()}
                      onChange={(e) => setEventDate(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium text-studio-charcoal">{t("fieldPlace")}</span>
                    <input
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                      maxLength={200}
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block text-sm">
                  <span className="font-medium text-studio-charcoal">{t("fieldBody")}</span>
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    maxLength={5000}
                    rows={6}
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
                    {busy ? t("saving") : t("save")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setError("");
                    }}
                    className="rounded-md border border-studio-lavender px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist disabled:opacity-60"
                  >
                    {t("cancel")}
                  </button>
                </div>
              </form>
            ) : (
            <article className="mt-4 overflow-hidden rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7">
              {group.image_url && (
                <figure className="-mx-5 -mt-5 mb-5 bg-studio-mist md:-mx-7 md:-mt-7">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={group.image_url}
                    alt={group.song ?? group.title}
                    className="aspect-video w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.parentElement?.classList.add("hidden");
                    }}
                  />
                </figure>
              )}
              {group.song && (
                <p className="mb-1.5 flex flex-wrap items-center gap-x-3 text-sm font-semibold text-pink-deep">
                  <span>♪ {group.song}</span>
                  {group.video_url && (
                    <a
                      href={group.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
                    >
                      {t("watchMv")}
                    </a>
                  )}
                </p>
              )}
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
              <div className="mt-6 border-t border-studio-lavender/60 pt-6">
                <h2 className="text-base font-bold text-studio-charcoal">
                  {t("membersTitle", { count: group.member_count })}
                </h2>
                <ul className="mt-3 divide-y divide-studio-lavender/50">
                  {group.members.map((member, index) => (
                    <li
                      key={`${member.name}-${index}`}
                      className="flex items-center gap-2.5 py-2.5 text-sm text-studio-charcoal"
                    >
                      <Avatar user={member} size={40} />
                      <span className={member.is_me ? "font-semibold" : undefined}>{member.name}</span>
                      {member.is_me && (
                        <span className="rounded-full bg-pink-soft/70 px-2 py-0.5 text-xs font-semibold">
                          {t("meLabel")}
                        </span>
                      )}
                      {member.is_host && (
                        <span className="text-xs font-semibold text-studio-slate">{t("hostLabel")}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
            )}

            <div className="mt-4 rounded-lg border border-studio-lavender/70 bg-white p-5 md:p-7">
              <div className="flex flex-wrap items-center justify-end gap-3">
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

              {error && !editing && (
                <p role="alert" className="mt-3 text-sm font-medium text-pink-deep">
                  {error}
                </p>
              )}
            </div>

            {group.is_mine && !editing && (
              <div className="mt-4 flex justify-end gap-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={startEdit}
                  className="text-sm font-semibold text-studio-charcoal underline transition hover:text-pink-deep disabled:opacity-60"
                >
                  {t("editGroup")}
                </button>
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
            {tab === "board" && (
              <GroupBoard
                groupId={groupId}
                canWrite={group.joined}
                tutorial={
                  group.tutorial_video_id
                    ? {
                        id: group.tutorial_video_id,
                        title: group.tutorial_video_title,
                        url: group.tutorial_video_url,
                      }
                    : null
                }
              />
            )}
            {tab === "photos" && <GroupPhotos groupId={groupId} canUpload={Boolean(user)} />}
            {tab === "chat" && (
              <p className="mt-4 text-sm text-studio-slate">{t("chatMembersOnly")}</p>
            )}
            </div>
            )}
          </>
        )}
    </section>
  );
}
