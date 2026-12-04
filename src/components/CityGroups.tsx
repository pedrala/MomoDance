"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { useAuth } from "@/context/AuthContext";
import CornerAction from "./CornerAction";
import { createCityGroup, getCityGroups, getCommunityCity } from "@/lib/api";
import { formatEventDate, isCustomCitySlug } from "@/lib/communityCities";
import type { CommunityGroupSummary } from "@/lib/types";

const inputClass =
  "mt-1.5 w-full rounded-md border border-studio-lavender/70 bg-white px-3 py-2.5 text-sm outline-none ring-pink-soft/40 focus:ring-2";

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function GroupCard({ group }: { group: CommunityGroupSummary }) {
  const t = useTranslations("community");
  const locale = useLocale();
  return (
    <li>
      <Link
        href={`/community/groups/${group.id}`}
        className={`block rounded-lg border bg-white px-4 py-4 transition hover:border-pink-deep/50 md:px-5 ${
          group.is_past ? "border-studio-lavender/50 opacity-70" : "border-studio-lavender/70"
        }`}
      >
        {group.image_url && (
          <div className="-mx-4 -mt-4 mb-3 overflow-hidden rounded-t-lg bg-studio-mist md:-mx-5 md:-mt-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={group.image_url}
              alt={group.song ?? group.title}
              loading="lazy"
              className="aspect-video w-full object-cover"
              onError={(e) => {
                e.currentTarget.parentElement?.classList.add("hidden");
              }}
            />
          </div>
        )}
        {group.song && (
          <p className="mb-1 text-xs font-semibold text-pink-deep">♪ {group.song}</p>
        )}
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-base font-semibold leading-snug text-studio-charcoal">
            {group.title}
          </h3>
          <span className="shrink-0 rounded-full bg-studio-mist px-2.5 py-1 text-xs font-semibold text-studio-charcoal">
            {t("memberCount", { count: group.member_count })}
          </span>
        </div>
        <p className="mt-2 text-sm text-studio-charcoal">
          {formatEventDate(group.event_date, locale)}
        </p>
        <p className="mt-0.5 text-sm text-studio-slate">{group.place}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-studio-slate">
          <span>{t("hostedBy", { name: group.author_name })}</span>
          {group.joined && (
            <span className="rounded-full bg-pink-soft/60 px-2 py-0.5 font-semibold text-studio-charcoal">
              {t("joinedBadge")}
            </span>
          )}
          {group.is_past && (
            <span className="rounded-full bg-studio-lavender/60 px-2 py-0.5 font-semibold">
              {t("pastBadge")}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}

export default function CityGroups({ slug }: { slug: string }) {
  const t = useTranslations("community");
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  // Built-in cities are named by the translations; member-added ones by the API.
  const custom = isCustomCitySlug(slug);
  const [customName, setCustomName] = useState<string | null>(null);
  const [cityMissing, setCityMissing] = useState(false);
  const city = custom ? (customName ?? "") : t(`cities.${slug}`);

  const [groups, setGroups] = useState<CommunityGroupSummary[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [song, setSong] = useState("");
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [place, setPlace] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const signedIn = Boolean(user);

  useEffect(() => {
    if (!custom) return;
    let cancelled = false;
    getCommunityCity(slug)
      .then((row) => {
        if (!cancelled) setCustomName(row.name ?? "");
      })
      .catch(() => {
        if (!cancelled) setCityMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [custom, slug]);

  const load = useCallback(() => {
    setLoadError(false);
    return getCityGroups(slug)
      .then(setGroups)
      .catch(() => setLoadError(true));
  }, [slug]);

  // Reload once auth is known (and when it changes) so "joined" reflects the viewer.
  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, signedIn, load]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!song.trim() || !title.trim() || !eventDate || !place.trim() || !body.trim()) {
      setError(t("required"));
      return;
    }
    setSubmitting(true);
    try {
      const created = await createCityGroup(slug, {
        song: song.trim(),
        title: title.trim(),
        event_date: eventDate,
        place: place.trim(),
        body: body.trim(),
      });
      router.push(`/community/groups/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("submitFail"));
      setSubmitting(false);
    }
  }

  if (cityMissing) {
    return (
      <section className="bg-studio-mist px-5 pb-20 pt-28 md:px-8 md:pb-28 md:pt-32 lg:flex-1">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/community"
            className="text-sm font-medium text-studio-slate transition hover:text-studio-charcoal"
          >
            {t("back")}
          </Link>
          <p className="mt-6 text-sm text-studio-slate">{t("cityNotFound")}</p>
        </div>
      </section>
    );
  }

  const upcoming = groups?.filter((g) => !g.is_past) ?? [];
  const past = groups?.filter((g) => g.is_past) ?? [];

  return (
    <section className="bg-studio-mist px-5 pb-20 pt-28 md:px-8 md:pb-28 md:pt-32 lg:flex-1">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold leading-tight text-studio-charcoal md:text-3xl">
          {t("cityHeading", { city })}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-studio-slate md:text-base">
          {t("cityIntro", { city })}
        </p>

        <div className="mt-6">
          {authLoading ? null : !user ? (
            <div className="rounded-lg border border-studio-lavender/70 bg-white px-4 py-4 text-sm md:px-5">
              <p className="text-studio-charcoal">{t("loginNeeded")}</p>
              <div className="mt-3 flex gap-2">
                <Link
                  href="/login"
                  className="rounded-md bg-studio-charcoal px-4 py-2 font-semibold text-white transition hover:bg-studio-black"
                >
                  {t("login")}
                </Link>
                <Link
                  href="/signup"
                  className="rounded-md border border-studio-lavender px-4 py-2 font-semibold text-studio-charcoal transition hover:bg-studio-mist"
                >
                  {t("signup")}
                </Link>
              </div>
            </div>
          ) : !open ? (
            // Wait for the group list so the button is placed once, against the final page height.
            groups !== null || loadError ? (
              <CornerAction>
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_rgba(14,14,14,0.28)] transition hover:opacity-90"
                >
                  {t("createButton")}
                </button>
              </CornerAction>
            ) : null
          ) : (
            <form
              onSubmit={onSubmit}
              className="space-y-4 rounded-lg border border-studio-lavender/70 bg-white p-4 md:p-6"
            >
              <h2 className="text-base font-bold text-studio-charcoal">{t("createTitle")}</h2>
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
                  placeholder={t("titlePlaceholder")}
                  className={inputClass}
                />
                <span className="mt-1 block text-xs text-studio-slate">{t("titleHint")}</span>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-studio-charcoal">{t("fieldDate")}</span>
                  <input
                    type="date"
                    value={eventDate}
                    min={localToday()}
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
                    placeholder={t("placePlaceholder")}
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
                  placeholder={t("bodyPlaceholder")}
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
                  disabled={submitting}
                  className="rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {submitting ? t("submitting") : t("submit")}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-studio-lavender px-5 py-3 text-sm font-semibold text-studio-charcoal transition hover:bg-studio-mist"
                >
                  {t("cancel")}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="mt-10">
          {loadError ? (
            <p className="text-sm text-studio-slate">{t("loadFail")}</p>
          ) : groups === null ? (
            <p className="text-sm text-studio-slate">{t("loading")}</p>
          ) : groups.length === 0 ? (
            <p className="rounded-lg border border-dashed border-studio-lavender bg-white/60 px-4 py-10 text-center text-sm text-studio-slate">
              {t("empty")}
            </p>
          ) : (
            <>
              <p className="mb-5 text-sm text-studio-slate">{t("listHint")}</p>
              <div className="space-y-8">
                {upcoming.length > 0 && (
                  <div>
                    <h2 className="text-base font-bold text-studio-charcoal">{t("upcoming")}</h2>
                    <ul className="mt-3 space-y-3">
                      {upcoming.map((group) => (
                        <GroupCard key={group.id} group={group} />
                      ))}
                    </ul>
                  </div>
                )}
                {past.length > 0 && (
                  <div>
                    <h2 className="text-base font-bold text-studio-slate">{t("past")}</h2>
                    <ul className="mt-3 space-y-3">
                      {past.map((group) => (
                        <GroupCard key={group.id} group={group} />
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
