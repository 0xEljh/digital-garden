/**
 * Build-time search index for the command palette.
 *
 * Flattens posts + portfolio projects + top-level routes into one pre-lowercased
 * record array (lib/search/records.ts) and writes lib/generated/search-index.json
 * (gitignored). Run via `bun` AFTER generate-content-meta so per-post `tended`
 * dates are available.
 *
 * Uses the site's own loaders, so a record always matches the page it opens.
 */
import fs from "fs/promises";
import path from "path";

import { buildSearchRecords, type RouteLike } from "../lib/search/records";
import { loadPortfolioEntriesMetadata } from "../lib/utils/portfolio";
import { loadPostsMetadata } from "../lib/utils/posts";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "lib/generated/search-index.json");

/** Top-level destinations offered as `goto` targets, in nav order. */
const ROUTES: RouteLike[] = [
  { title: "home", url: "/", subtitle: "operator screen" },
  { title: "log", url: "/posts", subtitle: "all entries" },
  { title: "learning", url: "/learning", subtitle: "illustrated explanations" },
  { title: "portfolio", url: "/portfolio", subtitle: "projects & work" },
  { title: "stats", url: "/dashboard", subtitle: "time-accounting" },
  { title: "resume", url: "/resume", subtitle: "cv" },
];

const bySlug = (a: { slug: string }, b: { slug: string }) => (a.slug < b.slug ? -1 : 1);

async function main(): Promise<void> {
  const posts = (await loadPostsMetadata()).sort(bySlug);
  const projects = (await loadPortfolioEntriesMetadata()).sort(bySlug);
  const records = buildSearchRecords(posts, projects, ROUTES);
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, `${JSON.stringify({ records }, null, 2)}\n`);

  console.log(
    `[search-index] ${records.length} records · ${posts.length} posts · ${projects.length} projects · ${ROUTES.length} routes`,
  );
}

main().catch((err) => {
  console.error("[search-index] generation failed:", err);
  process.exit(1);
});
