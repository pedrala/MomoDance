"use client";

import { mediaUrl } from "@/lib/api";
import type { User } from "@/lib/types";

const FALLBACK_COLOR = "#E5758C";
/** Widest a single line of the name may be, in em */
const MAX_LINE_EM = 3.2;

/** Rough text width in em: full-width (Korean/Japanese) letters ~1em, latin ~0.6em. */
function widthEm(chars: string[]): number {
  return chars.reduce((sum, ch) => sum + (ch.charCodeAt(0) < 0x2e80 ? 0.6 : 1), 0);
}

/** Keep the first characters that fit in one line; add "…" when something was cut. */
function clip(chars: string[], cut: boolean): string {
  const kept: string[] = [];
  for (const ch of chars) {
    if (widthEm([...kept, ch]) > MAX_LINE_EM) {
      cut = true;
      break;
    }
    kept.push(ch);
  }
  return kept.join("") + (cut ? "…" : "");
}

/** One line for short names, two lines (split in the middle) for longer ones. */
function nameLines(name: string): string[] {
  const chars = Array.from(name.trim());
  if (widthEm(chars) <= MAX_LINE_EM) return [chars.join("")];
  const half = Math.ceil(chars.length / 2);
  return [clip(chars.slice(0, half), false), clip(chars.slice(half), false)];
}

type Props = {
  user: Pick<User, "name" | "profile_photo_url" | "avatar_color">;
  /** Diameter in px */
  size: number;
  className?: string;
};

/**
 * Round profile picture. Shows the member's profile photo cropped to a circle; when no
 * photo is set it shows one of five background colors with the member's name centered.
 */
export default function Avatar({ user, size, className = "" }: Props) {
  const photo = user.profile_photo_url ? mediaUrl(user.profile_photo_url) : null;

  if (photo) {
    return (
      <img
        src={photo}
        alt={user.name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full object-cover ring-2 ring-pink-soft ${className}`}
      />
    );
  }

  const lines = nameLines(user.name || "");
  const longest = Math.max(...lines.map((line) => widthEm(Array.from(line))), 1);
  const fontSize =
    lines.length === 1
      ? Math.min(size * 0.4, (size * 0.78) / longest)
      : Math.min(size * 0.3, (size * 0.62) / longest);

  return (
    <span
      role="img"
      aria-label={user.name}
      style={{
        width: size,
        height: size,
        fontSize,
        backgroundColor: user.avatar_color || FALLBACK_COLOR,
      }}
      className={`flex shrink-0 select-none flex-col items-center justify-center whitespace-nowrap rounded-full font-bold leading-[1.1] text-white ${className}`}
    >
      {lines.map((line, index) => (
        <span key={index}>{line}</span>
      ))}
    </span>
  );
}
