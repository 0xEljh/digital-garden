import { createElement, useState, useSyncExternalStore, type ReactNode } from "react";
import { NavigationBar } from "../../navigation/bar";
import type { Entry, Figure, Prose } from "../compile";
import { Illustration } from "./figures";
import { Sketch } from "./sketch";

export type Listing = Pick<Entry, "slug" | "date" | "title" | "topic"> & {
  revision: string;
  // An HTML article has no built-in figure to echo in the index.
  figure?: Figure;
};

export type Page = { entry: Entry; revision: string } | { entries: Listing[] };

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function Byline({ topic, date }: Pick<Entry, "date" | "topic">) {
  return (
    <span className="wr-meta">
      {topic} · <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
    </span>
  );
}

function subscribeToHistory(restore: () => void) {
  window.addEventListener("pageshow", restore);
  return () => window.removeEventListener("pageshow", restore);
}

function useSavedFilter(): string {
  return useSyncExternalStore(subscribeToHistory, () => history.state?.filter ?? "", () => "");
}

function filterFragment(query: string) {
  return query ? `#${new URLSearchParams({ filter: query })}` : "";
}

function LearningIndex({ entries }: { entries: Listing[] }) {
  const saved = useSavedFilter();
  const [edit, setEdit] = useState<string>();
  const query = edit ?? saved;
  const fragment = filterFragment(query);
  const term = query.trim().toLowerCase();
  const matches = entries.filter(entry => `${entry.title} ${entry.topic}`.toLowerCase().includes(term));
  return (
    <div className="wr-log">
      <div className="wr-pair">
        <h1>Learning log</h1>
        {entries.length > 0 && (
          <input type="search" value={query} aria-label="Filter explanations by title or topic"
            placeholder="Filter by title or topic" onChange={event => setEdit(event.currentTarget.value)} />
        )}
      </div>
      <p role="status" className={matches.length ? "visually-hidden" : "wr-empty"}>
        {entries.length === 0 ? "No explanations yet." : matches.length === 0 ? "No matching explanations."
          : `${matches.length} ${matches.length === 1 ? "explanation" : "explanations"}`}
      </p>
      <ol className="wr-list">
        {matches.map(({ slug, title, topic, date, revision, figure }) => (
          <li key={slug}>
            <a href={`/learning/${slug}${figure ? fragment : ""}`} data-slug={slug} data-revision={revision} className="wr-concept"
              onClick={() => history.replaceState({ filter: query }, "")}>
              <Sketch figure={figure} />
              <div>
                <Byline topic={topic} date={date} />
                <h2>{title}</h2>
              </div>
              <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function prose(node: Prose, key: number): ReactNode {
  if (typeof node === "string") return node;
  if (node.tag === "br") return <br key={key} />;
  const children = node.children.map(prose);
  if (node.tag === "a") return <a key={key} href={node.href}>{children}</a>;
  if (node.tag === "ol") return <ol key={key} start={node.start}>{children}</ol>;
  return createElement(node.tag, { key }, children);
}

function LearningDetail({ entry, preview }: { entry: Entry; preview: boolean }) {
  const back = `/learning${filterFragment(useSavedFilter())}`;
  return (
    <article className="wr-reader">
      <div className="wr-pair wr-byline">
        {!preview && <a href={back} className="wr-back">← Learning log</a>}
        <Byline topic={entry.topic} date={entry.date} />
      </div>
      <h1>{entry.title}</h1>
      <div className="wr-prose">
        {entry.blocks.map((block, key) =>
          typeof block !== "string" && "figure" in block
            ? <Illustration key={key} data={block.figure} />
            : prose(block, key)
        )}
      </div>
      {!preview && <a href={back} className="wr-back">← All explanations</a>}
    </article>
  );
}

export function Reader(page: Page) {
  const preview = "entry" in page && page.revision === "preview";
  return (
    <>
      <a className="garden-skip" href="#main">Skip to content</a>
      {!preview && (
        <NavigationBar
          link={({ href, label }) => (
            <a href={href} aria-current={href === "/learning" ? ("entries" in page ? "page" : "location") : undefined}>
              {label}
            </a>
          )}
          search={() => location.assign("/#search")}
        />
      )}
      <main id="main" tabIndex={-1}>
        {"entry" in page ? <LearningDetail entry={page.entry} preview={preview} /> : <LearningIndex {...page} />}
      </main>
    </>
  );
}
