"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { getCommunityCities } from "@/lib/api";
import { COMMUNITY_CITIES, type CommunityRegion } from "@/lib/communityCities";
import CommunityGlobe, { type GlobeCityStat } from "./CommunityGlobe";

const REGIONS: { region: CommunityRegion; labelKey: "regionUs" | "regionEu" | "regionAsia" | "regionOceania" }[] = [
  { region: "us", labelKey: "regionUs" },
  { region: "eu", labelKey: "regionEu" },
  { region: "asia", labelKey: "regionAsia" },
  { region: "oceania", labelKey: "regionOceania" },
];

export default function CommunityOverview() {
  const t = useTranslations("community");
  const [stats, setStats] = useState<Record<string, GlobeCityStat>>({});

  useEffect(() => {
    let cancelled = false;
    getCommunityCities()
      .then((rows) => {
        if (cancelled) return;
        setStats(
          Object.fromEntries(
            rows.map((row) => [
              row.city,
              { groupCount: row.group_count, memberCount: row.member_count },
            ]),
          ),
        );
      })
      // The globe and list still work without counts.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const byRegion = useMemo(
    () =>
      REGIONS.map(({ region, labelKey }) => ({
        labelKey,
        cities: COMMUNITY_CITIES.filter((city) => city.region === region),
      })),
    [],
  );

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
            <CommunityGlobe stats={stats} />
          </div>
        </div>
      </section>

      <section className="bg-studio-white px-5 pb-20 pt-10 md:px-8 md:pb-28 md:pt-14">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-lg font-bold text-studio-charcoal md:text-xl">
            {t("cityListTitle")}
          </h2>
          <div className="mt-5 space-y-8">
            {byRegion.map(({ labelKey, cities }) => (
              <div key={labelKey}>
                <h3 className="text-sm font-semibold text-studio-slate">{t(labelKey)}</h3>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cities.map((city) => {
                    const stat = stats[city.slug];
                    const groupCount = stat?.groupCount ?? 0;
                    const memberCount = stat?.memberCount ?? 0;
                    return (
                      <li key={city.slug}>
                        <Link
                          href={`/community/${city.slug}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-studio-lavender/70 bg-white px-4 py-3.5 transition hover:border-pink-deep/50 hover:bg-studio-mist"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-base font-semibold text-studio-charcoal">
                              {t(`cities.${city.slug}`)}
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
        </div>
      </section>
    </>
  );
}
