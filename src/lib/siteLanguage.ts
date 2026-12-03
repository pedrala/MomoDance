/** True when every letter of `text` is written in the site language.

Korean is Hangul only, English is Latin only, Japanese is kana or kanji.
Digits and punctuation are ignored, and a mix such as "서울 Seoul" matches none. */
export function matchesSiteLanguage(text: string, locale: string): boolean {
  const scripts = new Set<string>();
  for (const ch of Array.from(text.normalize("NFKC"))) {
    if (/[\s\d]/.test(ch)) continue;
    const code = ch.charCodeAt(0);
    // Punctuation and symbols people put in a name: . , ' " ( ) - / & · ・
    if (/[.,'"“”‘’()[\]{}\-&/\\:;·・~!?+]/.test(ch)) continue;
    if (
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0x1100 && code <= 0x11ff) ||
      (code >= 0x3130 && code <= 0x318f)
    ) {
      scripts.add("hangul");
    } else if ((code >= 0x3040 && code <= 0x30ff) || (code >= 0x31f0 && code <= 0x31ff)) {
      scripts.add("kana");
    } else if ((code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf)) {
      scripts.add("han");
    } else if (
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a) ||
      (code >= 0xc0 && code <= 0x24f) ||
      (code >= 0x1e00 && code <= 0x1eff)
    ) {
      scripts.add("latin");
    } else {
      scripts.add("other");
    }
  }
  if (scripts.has("other") || scripts.size === 0) return false;
  if (locale === "ko") return scripts.size === 1 && scripts.has("hangul");
  if (locale === "en") return scripts.size === 1 && scripts.has("latin");
  if (locale === "ja") return !scripts.has("hangul") && !scripts.has("latin");
  return false;
}
