import { test, expect, describe } from "bun:test";
import { loadPostsMetadata, sortByTendedDesc } from "./posts";

/**
 * Home and the archive order by last update, so an old post that gains a new
 * section returns to the top instead of sinking by its publication date.
 */
const entry = (slug: string, date: string, tended: string) => ({
  slug,
  date,
  tended,
});

describe("sortByTendedDesc (activity order)", () => {
  test("orders by tended descending, not by date", () => {
    const old = entry("old-but-tended", "2026-03-01", "2026-07-01");
    const fresh = entry("fresh-untouched", "2026-06-20", "2026-06-20");
    expect(sortByTendedDesc([fresh, old]).map((p) => p.slug)).toEqual([
      "old-but-tended",
      "fresh-untouched",
    ]);
  });

  test("ties on tended break by date descending", () => {
    const a = entry("logged-earlier", "2026-05-01", "2026-07-01");
    const b = entry("logged-later", "2026-06-01", "2026-07-01");
    expect(sortByTendedDesc([a, b]).map((p) => p.slug)).toEqual([
      "logged-later",
      "logged-earlier",
    ]);
  });
});

describe("loader activity order (real corpus)", () => {
  test("loadPostsMetadata returns non-increasing tended", async () => {
    const posts = await loadPostsMetadata();
    expect(posts.length).toBeGreaterThan(0);
    for (let i = 1; i < posts.length; i++) {
      expect(
        new Date(posts[i - 1].tended).getTime()
      ).toBeGreaterThanOrEqual(new Date(posts[i].tended).getTime());
    }
  });
});
