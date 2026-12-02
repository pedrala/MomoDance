// Cities shown on the community globe. The slugs must match
// backend/data/community.py; the translated names live in messages/*.json
// under community.cities.<slug>.

export type CommunityRegion = "us" | "eu";

export type CommunityCity = {
  slug: string;
  lat: number;
  lng: number;
  region: CommunityRegion;
  /** Which side of the dot the globe label sits on, so close cities do not overlap. */
  labelSide: "left" | "right" | "top" | "bottom";
};

export const COMMUNITY_CITIES: CommunityCity[] = [
  // United States
  { slug: "newyork", lat: 40.7128, lng: -74.006, region: "us", labelSide: "right" },
  { slug: "losangeles", lat: 34.0522, lng: -118.2437, region: "us", labelSide: "right" },
  { slug: "chicago", lat: 41.8781, lng: -87.6298, region: "us", labelSide: "left" },
  { slug: "sanfrancisco", lat: 37.7749, lng: -122.4194, region: "us", labelSide: "left" },
  { slug: "houston", lat: 29.7604, lng: -95.3698, region: "us", labelSide: "left" },
  // Europe
  { slug: "london", lat: 51.5074, lng: -0.1278, region: "eu", labelSide: "left" },
  { slug: "paris", lat: 48.8566, lng: 2.3522, region: "eu", labelSide: "bottom" },
  { slug: "berlin", lat: 52.52, lng: 13.405, region: "eu", labelSide: "right" },
  { slug: "madrid", lat: 40.4168, lng: -3.7038, region: "eu", labelSide: "left" },
  { slug: "rome", lat: 41.9028, lng: 12.4964, region: "eu", labelSide: "right" },
];

export function findCommunityCity(slug: string): CommunityCity | undefined {
  return COMMUNITY_CITIES.find((city) => city.slug === slug);
}

/** "2026-12-20" -> localized long date, independent of the viewer's timezone. */
export function formatEventDate(iso: string, locale: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(date);
}
