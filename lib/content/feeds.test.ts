import { test, expect, describe } from "bun:test";
import { buildFeeds, buildSitemap } from "./feeds";

const site = {
  url: "https://0xeljh.com",
  title: "Expedition Log",
  description: "desc",
  author: "Elijah",
};

const posts = [
  {
    slug: "mapped",
    title: "Mapped Post",
    excerpt: "e",
    date: "2025-01-01",
    tended: "2025-06-01",
    categories: ["math"],
    stage: "mapped" as const,
  },
  {
    slug: "charted",
    title: "Charted Post",
    excerpt: "b",
    date: "2025-02-01",
    tended: "2025-05-01",
    categories: [],
    stage: "charted" as const,
  },
  {
    slug: "sighted",
    title: "Sighted Post",
    excerpt: "s",
    date: "2025-03-01",
    tended: "2025-04-01",
    categories: [],
    stage: "sighted" as const,
  },
];

test("RSS and Atom link charted and mapped posts absolutely and leave out sighted ones", () => {
  const { rss, atom } = buildFeeds(posts, site);
  for (const feed of [rss, atom]) {
    expect(feed).toContain("https://0xeljh.com/posts/mapped");
    expect(feed).toContain("Charted Post");
    expect(feed).not.toContain("Sighted Post");
  }
});

describe("buildSitemap", () => {
  const xml = buildSitemap(["/", "/posts/ever"], "https://0xeljh.com");
  test("wraps locations in a urlset", () => {
    expect(xml).toContain("<urlset");
    expect(xml).toContain("<loc>https://0xeljh.com/</loc>");
    expect(xml).toContain("<loc>https://0xeljh.com/posts/ever</loc>");
  });
});
