import { describe, expect, test } from "bun:test";
import { chartPlates, connections } from "./layout";

const posts = Array.from({ length: 14 }, (_, i) => ({
  slug: `post-${i}`,
  categories: [2, 12, 13].includes(i) ? ["deep learning"] : [],
  outgoing: [],
}));

describe("Observatory plates", () => {
  test("every post gets a distinct target, including a partial last plate", () => {
    const plates = chartPlates(posts);
    expect(plates.map(page => page.length)).toEqual([6, 6, 2]);
    expect(plates.flat().map(star => star.post)).toEqual(posts);
    for (const plate of plates) {
      for (const star of plate) {
        expect(Math.hypot(star.x - 240, star.y - 240)).toBeLessThan(215);
        for (const other of plate) {
          if (star !== other) {
            // Two 46px tap targets on a 288px-wide chart must not overlap.
            expect(Math.hypot(star.x - other.x, star.y - other.y) * 288 / 480).toBeGreaterThan(46);
          }
        }
      }
    }
  });

  test("filtering hides empty plates without renumbering or moving stars", () => {
    const all = chartPlates(posts);
    expect(chartPlates(posts, "deep-learning")).toEqual([[all[0][2]], all[2]]);
    expect(chartPlates(posts, "absent")).toEqual([]);
    expect(chartPlates([])).toEqual([]);
  });

  test("only real links between visible stars appear, once per pair", () => {
    const [plate] = chartPlates([
      { ...posts[0], outgoing: [{ to: "post-1", kind: "inline" as const }] },
      { ...posts[1], outgoing: [{ to: "post-0", kind: "related" as const }] },
      { ...posts[2], outgoing: [{ to: "post-7", kind: "inline" as const }] },
    ]);
    expect(connections(plate)).toEqual([{ a: plate[0], b: plate[1] }]);
    expect(connections(plate.slice(1))).toEqual([]);
  });
});
