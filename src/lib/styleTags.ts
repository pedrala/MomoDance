/** Style tag ids a member can save. Mirrors backend/style_tags.py; labels are in the
 *  "styleTags" message namespace. */
export const STYLE_TAGS = [
  "overfit",
  "street",
  "hiphop",
  "kpop",
  "girly",
  "cargo",
  "crop",
  "allblack",
  "lovely",
  "sporty",
  "y2k",
  "minimal",
] as const;

export type StyleTag = (typeof STYLE_TAGS)[number];
