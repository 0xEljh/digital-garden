/** Site-level identity: metadata, feeds, sitemap and JSON-LD all read it from here. */
export const SITE = {
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://0xeljh.com").replace(
    /\/$/,
    ""
  ),
  title: "Elijah's Expedition Log",
  description:
    "Notes, derivations, and projects — an expedition log, kept in the open.",
  author: "Elijah",
  email: "elijah@0xeljh.com",
} as const;

export const SITE_URL = SITE.url;
