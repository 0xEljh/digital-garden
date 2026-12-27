import { slugifyCategory } from "@/lib/content/categories";
import type { PostMetaData } from "@/types/posts";

// In the dial's 480-unit viewBox, each column has three label positions.
const slots = [
  [161, 117], [94, 259], [171, 372],
  [310, 152], [378, 254], [274, 335],
] as const;

type ChartPost = Pick<PostMetaData, "slug" | "categories" | "outgoing">;

export interface Star<T extends ChartPost = PostMetaData> {
  post: T;
  x: number;
  y: number;
  index: number;
  number: string;
}

export function matchesTopic(post: Pick<ChartPost, "categories">, topic: string) {
  return !topic || post.categories.some(c => slugifyCategory(c) === topic);
}

export const entryNumber = (total: number, index: number) => String(total - index).padStart(2, "0");

/** Position first, then mask non-matches so a filter never moves a star. */
export function chartPlates<T extends ChartPost>(posts: T[], topic = "") {
  const plates: Star<T>[][] = [];
  for (let start = 0; start < posts.length; start += slots.length) {
    const plate = posts.slice(start, start + slots.length).flatMap((post, index) => {
      if (!matchesTopic(post, topic)) return [];
      const [x, y] = slots[index];
      const number = entryNumber(posts.length, start + index);
      return [{ post, x, y, index, number }];
    });
    if (plate.length) plates.push(plate);
  }
  return plates;
}

/** A single line represents both directions of a reciprocal link. */
export function connections<T extends ChartPost>(stars: Star<T>[]) {
  const links = (a: Star<T>, b: Star<T>) =>
    a.post.outgoing.some(edge => edge.to === b.post.slug);
  return stars.flatMap((a, i) => stars.slice(i + 1)
    .filter(b => links(a, b) || links(b, a))
    .map(b => ({ a, b })));
}
