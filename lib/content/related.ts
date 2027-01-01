/**
 * Graph-derived "Related / Nearby" ranking — the policy half of C6. The
 * generator emits raw graph facts (outgoing edges); this pure function decides
 * what's *near* a post by unioning those edges with shared-category proximity,
 * so a neighbor reachable only through a shared topic still surfaces. Kept out
 * of the build script so the weighting can be tuned and unit-tested in isolation.
 */
import type { GraphEdge } from "./link-graph";

export interface RelatedTarget {
  slug: string;
  categories: string[];
  /** manual relatedPosts + inline mentions, merged by the link graph */
  outgoing: GraphEdge[];
}

export interface RelatedCandidate {
  slug: string;
  title: string;
  categories: string[];
  date: string;
}

export type RelatedReason = "related" | "linked" | "shared";

export interface RelatedPick {
  slug: string;
  title: string;
  reason: RelatedReason;
  /** Set only when the dominant signal is a shared category. */
  sharedCategory: string | null;
}

const WEIGHT = { related: 3, inline: 2, category: 1 } as const;

/** Shared categories in the target's order, so the first is deterministic. */
function sharedCategories(a: string[], b: string[]): string[] {
  const set = new Set(b);
  return a.filter((c) => set.has(c));
}

export function deriveRelated(
  target: RelatedTarget,
  candidates: RelatedCandidate[],
  limit = 3
): RelatedPick[] {
  const edgeKind = new Map(target.outgoing.map((e) => [e.to, e.kind]));

  const picks: { pick: RelatedPick; score: number; date: string }[] = [];
  for (const { slug, title, categories, date } of candidates) {
    if (slug === target.slug) continue; // never relate to self

    const kind = edgeKind.get(slug);
    const shared = sharedCategories(target.categories, categories);
    if (!kind && shared.length === 0) continue; // not a neighbor

    picks.push({
      pick: {
        slug,
        title,
        reason: kind === "related" ? "related" : kind ? "linked" : "shared",
        sharedCategory: kind ? null : shared[0],
      },
      score: shared.length * WEIGHT.category + (kind ? WEIGHT[kind] : 0),
      date,
    });
  }

  // Highest score first; ties broken by recency, then slug — fully deterministic.
  picks.sort((a, b) =>
    b.score - a.score || b.date.localeCompare(a.date) || a.pick.slug.localeCompare(b.pick.slug)
  );
  return picks.slice(0, limit).map(({ pick }) => pick);
}
