/** URL-safe slug: lowercase, non-alphanumerics collapsed to single hyphens. */
export function slugifyCategory(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Canonical display label: lowercase words, matching the terminal register. */
export function labelForCategory(raw: string): string {
  return slugifyCategory(raw).replace(/-/g, " ");
}
