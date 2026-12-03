// Where on Earth the visitor roughly is, used to open the community globe facing them.
//
// The browser's timezone (an IANA name such as "Asia/Seoul") is used instead of GPS or an
// IP lookup: it needs no permission prompt, makes no network request and sends nothing
// anywhere. A known city zone centres the globe on that city; any other zone falls back
// to the middle of its continent, so someone in Mumbai still sees Asia.

export type GeoPoint = { lat: number; lng: number };

/** [lat, lng] of the city a timezone is named after (or of the country it covers). */
const ZONES: Record<string, [number, number]> = {
  // Cities that are on the community globe
  "Asia/Seoul": [37.5665, 126.978],
  "Asia/Tokyo": [35.6762, 139.6503],
  "Asia/Shanghai": [31.2304, 121.4737],
  "Asia/Chongqing": [31.2304, 121.4737],
  "Asia/Harbin": [31.2304, 121.4737],
  "Asia/Singapore": [1.3521, 103.8198],
  "Asia/Manila": [14.5995, 120.9842],
  "Asia/Bangkok": [13.7563, 100.5018],
  // Bali is on the Central Indonesia zone.
  "Asia/Makassar": [-8.6705, 115.2126],
  "Asia/Ujung_Pandang": [-8.6705, 115.2126],
  "Australia/Sydney": [-33.8688, 151.2093],
  "Australia/Melbourne": [-37.8136, 144.9631],
  "America/New_York": [40.7128, -74.006],
  "America/Chicago": [41.8781, -87.6298],
  "America/Los_Angeles": [34.0522, -118.2437],
  "Europe/London": [51.5074, -0.1278],
  "Europe/Paris": [48.8566, 2.3522],
  "Europe/Berlin": [52.52, 13.405],
  "Europe/Madrid": [40.4168, -3.7038],
  "Europe/Rome": [41.9028, 12.4964],

  // Other places worth centring on
  "Asia/Hong_Kong": [22.3193, 114.1694],
  "Asia/Macau": [22.1987, 113.5439],
  "Asia/Taipei": [25.033, 121.5654],
  "Asia/Kuala_Lumpur": [3.139, 101.6869],
  "Asia/Jakarta": [-6.2088, 106.8456],
  "Asia/Ho_Chi_Minh": [10.8231, 106.6297],
  "Asia/Saigon": [10.8231, 106.6297],
  "Asia/Phnom_Penh": [11.5564, 104.9282],
  "Asia/Yangon": [16.8409, 96.1735],
  "Asia/Rangoon": [16.8409, 96.1735],
  "Asia/Kolkata": [22.5, 79],
  "Asia/Calcutta": [22.5, 79],
  "Asia/Dhaka": [23.8103, 90.4125],
  "Asia/Karachi": [30.3753, 69.3451],
  "Asia/Dubai": [25.2048, 55.2708],
  "Asia/Ulaanbaatar": [47.8864, 106.9057],
  "Australia/Brisbane": [-27.4698, 153.0251],
  "Australia/Perth": [-31.9505, 115.8605],
  "Australia/Adelaide": [-34.9285, 138.6007],
  "Australia/Hobart": [-42.8821, 147.3272],
  "Pacific/Auckland": [-36.8485, 174.7633],
  "Pacific/Honolulu": [21.3069, -157.8583],
  "America/Toronto": [43.6532, -79.3832],
  "America/Detroit": [42.3314, -83.0458],
  "America/Denver": [39.7392, -104.9903],
  "America/Phoenix": [33.4484, -112.074],
  "America/Vancouver": [49.2827, -123.1207],
  "America/Anchorage": [61.2181, -149.9003],
  "America/Mexico_City": [19.4326, -99.1332],
  "America/Sao_Paulo": [-23.5505, -46.6333],
  "America/Argentina/Buenos_Aires": [-34.6037, -58.3816],
  "Europe/Amsterdam": [52.3676, 4.9041],
  "Europe/Brussels": [50.8503, 4.3517],
  "Europe/Vienna": [48.2082, 16.3738],
  "Europe/Zurich": [47.3769, 8.5417],
  "Europe/Stockholm": [59.3293, 18.0686],
  "Europe/Lisbon": [38.7223, -9.1393],
  "Europe/Dublin": [53.3498, -6.2603],
  "Europe/Warsaw": [52.2297, 21.0122],
  "Europe/Athens": [37.9838, 23.7275],
  "Europe/Istanbul": [41.0082, 28.9784],
  "Europe/Moscow": [55.7558, 37.6173],
  "Europe/Kyiv": [50.4501, 30.5234],
  "Europe/Kiev": [50.4501, 30.5234],
  "Africa/Cairo": [30.0444, 31.2357],
  "Africa/Johannesburg": [-26.2041, 28.0473],
  "Africa/Lagos": [6.5244, 3.3792],
  "Africa/Nairobi": [-1.2921, 36.8219],
};

/** Middle of each continent, for timezones that are not listed above. */
const CONTINENTS: [prefix: string, point: [number, number]][] = [
  ["Asia/", [28, 102]],
  ["Europe/", [50, 12]],
  ["Australia/", [-28, 140]],
  ["Pacific/", [-18, 175]],
  ["America/", [38, -98]],
  ["Africa/", [4, 20]],
  ["Atlantic/", [38, -30]],
  ["Indian/", [-12, 72]],
];

export function pointForTimezone(timeZone: string): GeoPoint | null {
  const zone = ZONES[timeZone];
  if (zone) return { lat: zone[0], lng: zone[1] };
  const continent = CONTINENTS.find(([prefix]) => timeZone.startsWith(prefix));
  return continent ? { lat: continent[1][0], lng: continent[1][1] } : null;
}

/** Timezones that name a city already on the globe. Value is community.cities.<slug>. */
const COMMUNITY_ZONE: Record<string, string> = {
  "Asia/Seoul": "seoul",
  "Asia/Tokyo": "tokyo",
  "Asia/Shanghai": "shanghai",
  "Asia/Singapore": "singapore",
  "Asia/Manila": "manila",
  "Asia/Bangkok": "bangkok",
  "Asia/Makassar": "bali",
  "Asia/Ujung_Pandang": "bali",
  "Australia/Sydney": "sydney",
  "Australia/Melbourne": "melbourne",
  "America/New_York": "newyork",
  "America/Chicago": "chicago",
  "America/Los_Angeles": "losangeles",
  "Europe/London": "london",
  "Europe/Paris": "paris",
  "Europe/Berlin": "berlin",
  "Europe/Madrid": "madrid",
  "Europe/Rome": "rome",
};

/** Other named timezones. Value is community.viewerCities.<id>. */
const OTHER_ZONE: Record<string, string> = {
  "Asia/Hong_Kong": "hongkong",
  "Asia/Macau": "macau",
  "Asia/Taipei": "taipei",
  "Asia/Chongqing": "chongqing",
  "Asia/Harbin": "harbin",
  "Asia/Kuala_Lumpur": "kualalumpur",
  "Asia/Jakarta": "jakarta",
  "Asia/Ho_Chi_Minh": "hochiminh",
  "Asia/Saigon": "hochiminh",
  "Asia/Phnom_Penh": "phnompenh",
  "Asia/Yangon": "yangon",
  "Asia/Rangoon": "yangon",
  "Asia/Kolkata": "kolkata",
  "Asia/Calcutta": "kolkata",
  "Asia/Dhaka": "dhaka",
  "Asia/Karachi": "karachi",
  "Asia/Dubai": "dubai",
  "Asia/Ulaanbaatar": "ulaanbaatar",
  "Australia/Brisbane": "brisbane",
  "Australia/Perth": "perth",
  "Australia/Adelaide": "adelaide",
  "Australia/Hobart": "hobart",
  "Pacific/Auckland": "auckland",
  "Pacific/Honolulu": "honolulu",
  "America/Toronto": "toronto",
  "America/Detroit": "detroit",
  "America/Denver": "denver",
  "America/Phoenix": "phoenix",
  "America/Vancouver": "vancouver",
  "America/Anchorage": "anchorage",
  "America/Mexico_City": "mexicocity",
  "America/Sao_Paulo": "saopaulo",
  "America/Argentina/Buenos_Aires": "buenosaires",
  "Europe/Amsterdam": "amsterdam",
  "Europe/Brussels": "brussels",
  "Europe/Vienna": "vienna",
  "Europe/Zurich": "zurich",
  "Europe/Stockholm": "stockholm",
  "Europe/Lisbon": "lisbon",
  "Europe/Dublin": "dublin",
  "Europe/Warsaw": "warsaw",
  "Europe/Athens": "athens",
  "Europe/Istanbul": "istanbul",
  "Europe/Moscow": "moscow",
  "Europe/Kyiv": "kyiv",
  "Europe/Kiev": "kyiv",
  "Africa/Cairo": "cairo",
  "Africa/Johannesburg": "johannesburg",
  "Africa/Lagos": "lagos",
  "Africa/Nairobi": "nairobi",
};

export type ViewerCity =
  | { kind: "community"; slug: string }
  | { kind: "other"; id: string };

/** The city the visitor's timezone is named after, or null for a continent-only zone. */
export function cityForTimezone(timeZone: string): ViewerCity | null {
  const slug = COMMUNITY_ZONE[timeZone];
  if (slug) return { kind: "community", slug };
  const id = OTHER_ZONE[timeZone];
  return id ? { kind: "other", id } : null;
}

/** The visitor's rough position, or null when the timezone gives no hint. Browser only. */
export function detectViewerPoint(): GeoPoint | null {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone ? pointForTimezone(timeZone) : null;
  } catch {
    return null;
  }
}

/** The visitor's city from the device timezone, or null when it names no city. Browser only. */
export function detectViewerCity(): ViewerCity | null {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone ? cityForTimezone(timeZone) : null;
  } catch {
    return null;
  }
}
