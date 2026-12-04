"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { getCommunityCities } from "@/lib/api";
import { COMMUNITY_CITIES, findCommunityCity, type CommunityRegion } from "@/lib/communityCities";
import { readMyCity, writeMyCity } from "@/lib/myCity";
import { detectViewerCity, type ViewerCity } from "@/lib/viewerLocation";
import type { CommunityCityStat } from "@/lib/types";
import CityAddDialog from "./CityAddDialog";
import CommunityGlobe, { type GlobeCityStat } from "./CommunityGlobe";
// Display order of the city list: Asia first, then the rest.
const REGIONS: { region: CommunityRegion; labelKey: "regionUs" | "regionEu" | "regionAsia" | "regionOceania" }[] = [
  { region: "asia", labelKey: "regionAsia" },
  { region: "us", labelKey: "regionUs" },
  { region: "eu", labelKey: "regionEu" },
  { region: "oceania", labelKey: "regionOceania" },
];

type CityEntry = { slug: string; name: string; country?: string };
type Section = { key: string; label: string; cities: CityEntry[] };

export default function CommunityOverview() {
  const t = useTranslations("community");
  const [rows, setRows] = useState<CommunityCityStat[]>([]);
  const [countsReady, setCountsReady] = useState(false);
  const [viewer, setViewer] = useState<ViewerCity | null>(null);
  // The city the visitor chose themselves (kept in this browser); it wins over the timezone.
  const [myCity, setMyCity] = useState<string | null>(null);
  const [myCityNote, setMyCityNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<{ slug: string; name: string; onMap: boolean } | null>(null);

  useEffect(() => {
    setViewer(detectViewerCity());
    setMyCity(readMyCity());
  }, []);

  useEffect(() => {
    if (!myCityNote) return;
    const timer = window.setTimeout(() => setMyCityNote(""), 4000);
    return () => window.clearTimeout(timer);
  }, [myCityNote]);

  useEffect(() => {
    let cancelled = false;
    getCommunityCities()
      .then((data) => {
        if (!cancelled) {
          setRows(data);
          setCountsReady(true);
        }
      })
      // The globe and list still work without counts.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo<Record<string, GlobeCityStat>>(
    () =>
      Object.fromEntries(
        rows.map((row) => [
          row.city,
          { groupCount: row.group_count, memberCount: row.member_count },
        ]),
      ),
    [rows],
  );

  const customCities = useMemo(
    () =>
      rows.flatMap((row) =>
        row.name && row.lat != null && row.lng != null
          ? [{ slug: row.city, name: row.name, lat: row.lat, lng: row.lng }]
          : [],
      ),
    [rows],
  );

  // Built-in regions first, with member-added cities appended to the matching one. A
  // continent that is not built in becomes a new section after them, in the order it
  // was first added.
  const sections = useMemo<Section[]>(() => {
    const list: Section[] = REGIONS.map(({ region, labelKey }) => ({
      key: region,
      label: t(labelKey),
      cities: COMMUNITY_CITIES.filter((city) => city.region === region).map((city) => ({
        slug: city.slug,
        name: t(`cities.${city.slug}`),
      })),
    }));
    for (const row of rows) {
      if (!row.name) continue;
      const entry = { slug: row.city, name: row.name, country: row.country ?? undefined };
      const key = row.region ?? `continent:${row.continent ?? ""}`;
      let section = list.find((item) => item.key === key);
      if (!section) {
        section = { key, label: row.continent ?? "", cities: [] };
        list.push(section);
      }
      section.cities.push(entry);
    }
    return list;
  }, [rows, t]);

  const continents = useMemo(() => sections.map((section) => section.label), [sections]);

  const openedGroups = useMemo(() => {
    const cities = sections.flatMap((section) =>
      section.cities.flatMap((city) => {
        const count = stats[city.slug]?.groupCount ?? 0;
        return count > 0 ? [{ slug: city.slug, name: city.name, count }] : [];
      }),
    );
    return { cities, total: cities.reduce((sum, city) => sum + city.count, 0) };
  }, [sections, stats]);

  // Built-in cities always exist. A timezone city that is not on the globe counts only
  // when a member has added a city with the same name.
  const detectedSlug = useMemo(() => {
    if (!viewer) return null;
    if (viewer.kind === "community") return viewer.slug;
    const name = t(`viewerCities.${viewer.id}`);
    return rows.find((row) => row.name === name)?.city ?? null;
  }, [viewer, rows, t]);

  // The picked city, ignored when it no longer exists in the list.
  const chosenCity = useMemo(() => {
    if (!myCity) return null;
    for (const section of sections) {
      const found = section.cities.find((city) => city.slug === myCity);
      if (found) return found;
    }
    return null;
  }, [myCity, sections]);
  const viewerSlug = chosenCity?.slug ?? detectedSlug;

  const homePoint = useMemo(() => {
    if (!chosenCity) return null;
    const builtIn = findCommunityCity(chosenCity.slug);
    if (builtIn) return { lat: builtIn.lat, lng: builtIn.lng };
    const custom = customCities.find((city) => city.slug === chosenCity.slug);
    return custom ? { lat: custom.lat, lng: custom.lng } : null;
  }, [chosenCity, customCities]);

  function onMyCityChange(value: string) {
    const next = value || null;
    setMyCity(next);
    writeMyCity(next);
    const name = next
      ? (sections.flatMap((s) => s.cities).find((city) => city.slug === next)?.name ?? "")
      : "";
    setMyCityNote(next ? t("myCitySaved", { city: name }) : t("myCityReset"));
  }

  const onCreated = useCallback((city: CommunityCityStat) => {
    // Show it right away, no reload.
    setRows((prev) => [...prev.filter((row) => row.city !== city.city), city]);
    setAdding(false);
    setAdded({
      slug: city.city,
      name: city.name ?? "",
      onMap: city.lat != null && city.lng != null,
    });
  }, []);

  // Bring the new city into view and clear the highlight after a moment.
  useEffect(() => {
    if (!added) return;
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(`city-${added.slug}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    const timer = window.setTimeout(() => setAdded(null), 6000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [added]);

  return (
    <>
      <section className="bg-studio-black px-5 pb-10 pt-28 text-white md:px-8 md:pb-14 md:pt-32">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-2xl font-bold leading-tight md:text-4xl">{t("title")}</h1>
            <p className="mt-3 text-sm leading-relaxed text-white/70 md:text-base">
              {t("subtitle")}
            </p>
          </div>
          <div className="mt-6 md:mt-8">
            <CommunityGlobe
              stats={stats}
              customCities={customCities}
              selectedSlug={viewerSlug}
              viewerName={chosenCity?.name ?? null}
              homePoint={homePoint}
              viewerControl={
                <label className="flex items-center gap-2 text-xs text-white/70">
                  <span>{t("myCityLabel")}</span>
                  <select
                    value={chosenCity?.slug ?? ""}
                    onChange={(e) => onMyCityChange(e.target.value)}
                    className="max-w-[11rem] rounded-md border border-white/25 bg-studio-black px-2 py-1.5 text-xs text-white [color-scheme:dark]"
                  >
                    <option value="">{t("myCityAuto")}</option>
                    {sections.map(({ key, label, cities }) => (
                      <optgroup key={key} label={label}>
                        {cities.map((city) => (
                          <option key={city.slug} value={city.slug}>
                            {city.name}
                            {city.country ? ` · ${city.country}` : ""}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              }
            />
            {myCityNote && (
              <p role="status" className="mt-2 text-center text-xs text-pink-soft">
                {myCityNote}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="bg-studio-white px-5 pb-20 pt-10 md:px-8 md:pb-28 md:pt-14">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-lg font-bold text-studio-charcoal md:text-xl">
            {t("cityListTitle")}
          </h2>
          {added && (
            <p
              role="status"
              className="mt-4 rounded-md bg-pink-soft/40 px-4 py-3 text-sm font-medium text-studio-charcoal"
            >
              {t("cityAddDone", { city: added.name })}
              {!added.onMap && <span className="ml-1 text-studio-slate">{t("cityNoMap")}</span>}
            </p>
          )}
          <div className="mt-5 space-y-8">
            {sections.map(({ key, label, cities }) => (
              <div key={key}>
                <h3 className="text-sm font-semibold text-studio-slate">{label}</h3>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cities.map((city) => {
                    const stat = stats[city.slug];
                    const groupCount = stat?.groupCount ?? 0;
                    const memberCount = stat?.memberCount ?? 0;
                    const fresh = added?.slug === city.slug;
                    const selected = city.slug === viewerSlug;
                    return (
                      <li key={city.slug} id={`city-${city.slug}`}>
                        <Link
                          href={`/community/${city.slug}`}
                          aria-current={selected ? "true" : undefined}
                          className={`flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3.5 transition hover:border-pink-deep/50 hover:bg-studio-mist ${
                            fresh || selected
                              ? "border-pink-deep ring-2 ring-pink-soft"
                              : "border-studio-lavender/70"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-base font-semibold text-studio-charcoal">
                              {city.name}
                              {city.country && (
                                <span className="ml-1.5 text-xs font-medium text-studio-slate">
                                  {city.country}
                                </span>
                              )}
                            </span>
                            <span className="mt-1 block text-xs text-studio-slate">
                              {t("groupCount", { count: groupCount })}
                              <span aria-hidden="true"> · </span>
                              {t("memberCount", { count: memberCount })}
                            </span>
                          </span>
                          <span aria-hidden="true" className="shrink-0 text-studio-slate">
                            →
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-14 border-t border-studio-lavender/70 pt-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-studio-charcoal md:text-xl">
                {t("groupSummaryTitle")}
              </h2>
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="shrink-0 rounded-md bg-pink-deep px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                {t("cityAddButton")}
              </button>
            </div>
            {countsReady && (
              <>
                {openedGroups.cities.length > 0 && (
                  <ul className="mt-4 divide-y divide-studio-lavender/50 border-y border-studio-lavender/50">
                    {openedGroups.cities.map((city) => (
                      <li
                        key={city.slug}
                        className="flex items-center justify-between gap-4 py-2.5 text-sm"
                      >
                        <span className="font-medium text-studio-charcoal">{city.name}</span>
                        <span className="shrink-0 text-studio-slate">
                          {t("groupCount", { count: city.count })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-4 text-base font-bold text-studio-charcoal">
                  {t("groupSummaryTotal", { count: openedGroups.total })}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {adding && (
        <CityAddDialog
          continents={continents}
          onClose={() => setAdding(false)}
          onCreated={onCreated}
        />
      )}
    </>
  );
}
