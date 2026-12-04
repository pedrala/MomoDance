// The city the visitor picked as their own, kept in this browser (no account needed).
// A community city slug such as "seoul" or "custom-12"; null means "work it out from the
// device timezone". Browser only.

const KEY = "momodance_my_city";

export function readMyCity(): string | null {
  try {
    return window.localStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

export function writeMyCity(slug: string | null): void {
  try {
    if (slug) window.localStorage.setItem(KEY, slug);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked (private mode); the choice then lasts only for this visit.
  }
}
