import { useRouter } from "next/router";
import { useEffect, useState, type KeyboardEvent } from "react";
import type { PostMetaData } from "@/types/posts";

export type View = "logbook" | "observatory";
export type IndexEntry = Pick<PostMetaData, "slug" | "title" | "categories" | "outgoing">;

export function usePostView(): View {
  const { view } = useRouter().query;
  return view === "observatory" || view === "chart" ? "observatory" : "logbook";
}

export function archiveHref(view: View, topic = "", page = 1) {
  const path = topic ? `/posts/topics/${topic}` : "/posts";
  if (view === "logbook") return path;
  return `${path}?view=observatory${page > 1 ? `&page=${page}` : ""}`;
}

/** Preserve fragments and explicitly authored parameters on inline post links. */
export function postHref(slug: string, view: View, topic: string, authored?: URL) {
  const query = authored?.searchParams ?? new URLSearchParams();
  if (view === "observatory" && !query.has("view")) query.set("view", view);
  if (topic && !query.has("topic")) query.set("topic", topic);
  return `/posts/${slug}${query.size ? `?${query}` : ""}${authored?.hash ?? ""}`;
}

const date = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
});

export const displayDate = (value: string) => date.format(new Date(value));
export const isNote = (post: PostMetaData) => post.readTime <= 5;

// Next's Pages Router assigns a key per history entry, even for identical
// URLs. Keep the return target for Back/Forward separate from the next visit.
type Bookmark = { slug: string; expanded: string[]; keyboard: boolean };
const visits = new Map<string, Bookmark>();
let departure: Bookmark | undefined;

function saveVisit(mark: Bookmark) {
  const key = window.history.state?.key;
  if (key) visits.set(key, mark);
}

export function remember(slug: string, keyboard: boolean, expanded = departure?.expanded ?? []) {
  departure = { slug, expanded, keyboard };
  saveVisit(departure);
}

export function useBookmark() {
  const [mark] = useState(() => {
    if (typeof window === "undefined") return;
    return visits.get(window.history.state?.key) ?? departure;
  });
  return mark;
}

export function useDeparture(prefix: "logbook" | "star") {
  const mark = useBookmark();
  useEffect(() => {
    if (!mark) return;
    // A reader's return link creates a fresh archive visit. It may end in
    // a view switch without another article click to record its focus.
    saveVisit(mark);
    departure = { ...mark, keyboard: false };
    if (!mark.keyboard) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`${prefix}-${mark.slug}`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [mark, prefix]);
  return mark;
}

export function browse(event: KeyboardEvent<HTMLOListElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const links = Array.from(event.currentTarget.querySelectorAll("a"));
  const index = links.findIndex(link => link === event.target);
  if (index < 0) return;
  let next;
  switch (event.key) {
    case "Home": next = 0; break;
    case "End": next = links.length - 1; break;
    case "ArrowDown": next = (index + 1) % links.length; break;
    case "ArrowUp": next = (index + links.length - 1) % links.length; break;
    default: return;
  }
  event.preventDefault();
  links[next].focus();
}
