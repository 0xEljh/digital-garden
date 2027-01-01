import { createElement, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_DISPLAY_THEME, DISPLAY_THEME_LABEL, DISPLAY_THEMES, isDisplayTheme } from "../../display-theme";
import type { Entry, Figure, Prose } from "../compile";
import { Illustration } from "./figures";
import { Sketch } from "./sketch";

export type Listing = Pick<Entry, "slug" | "date" | "title" | "topic"> & {
  revision: string;
  // An HTML article has no built-in figure to echo in the index.
  figure?: Figure;
};

export type Page = { entry: Entry; revision: string } | { entries: Listing[] };

function ThemePicker() {
  const picker = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    function syncTheme() {
      let theme = document.documentElement.dataset.theme;
      try {
        theme = localStorage.getItem("theme") ?? DEFAULT_DISPLAY_THEME;
      } catch {
        // The current page's selection still works without persistent storage.
      }
      const selected = theme && isDisplayTheme(theme) ? theme : DEFAULT_DISPLAY_THEME;
      document.documentElement.dataset.theme = selected;
      if (picker.current) picker.current.value = selected;
    }
    syncTheme();
    window.addEventListener("storage", syncTheme);
    window.addEventListener("pageshow", syncTheme);
    return () => {
      window.removeEventListener("storage", syncTheme);
      window.removeEventListener("pageshow", syncTheme);
    };
  }, []);

  return (
    <label className="garden-theme">
      <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
        <path fill="var(--accent)" d="M1 4h5v12H1z" />
        <path fill="var(--text)" d="M8 4h5v12H8z" />
        <path fill="var(--warm)" d="M15 4h4v12h-4z" />
      </svg>
      <select ref={picker} aria-label="Change theme" defaultValue={DEFAULT_DISPLAY_THEME}
        onChange={({ currentTarget }) => {
          document.documentElement.dataset.theme = currentTarget.value;
          try {
            localStorage.setItem("theme", currentTarget.value);
          } catch {
            // Storage may be unavailable for a standalone file.
          }
        }}>
        {DISPLAY_THEMES.map(theme => (
          <option key={theme} value={theme}>{DISPLAY_THEME_LABEL[theme]}</option>
        ))}
      </select>
    </label>
  );
}

/* eslint-disable @next/next/no-html-link-for-pages -- Standalone pages have no Next router. */
function Header({ index, preview }: { index: boolean; preview: boolean }) {
  const Masthead = preview ? "span" : "a";
  return (
    <header className="garden-header">
      <div className="garden-bar">
        <Masthead className="garden-masthead" href={preview ? undefined : "/"}>
          <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <circle cx="20" cy="20" r="14" stroke="var(--rule)" />
            <path d="M8 8 32 32M8 32 32 8M1 20H39M20 1V39" stroke="var(--bright)" strokeDasharray="1 3" />
            <path d="m20 2 4 14 14 4-14 4-4 14-4-14-14-4 14-4z" fill="var(--page)" stroke="var(--bright)" />
            <path d="M20 20 20 2 16 16z" fill="var(--warm)" />
            <path d="M20 20 38 20 24 16zM20 20 20 38 24 24zM20 20 2 20 16 24z" fill="var(--bright)" />
          </svg>
          Elijah Ng
        </Masthead>
        {!preview && (
          <nav aria-label="Main">
            <a href="/">home</a>
            <a href="/portfolio">portfolio</a>
            <a href="/posts">log</a>
            <a href="/learning" aria-current={index ? "page" : "location"}>learning</a>
            <a href="/dashboard">stats</a>
          </nav>
        )}
        <ThemePicker />
      </div>
    </header>
  );
}
/* eslint-enable @next/next/no-html-link-for-pages */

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
      <Header index={"entries" in page} preview={preview} />
      <main id="main" tabIndex={-1}>
        {"entry" in page ? <LearningDetail entry={page.entry} preview={preview} /> : <LearningIndex {...page} />}
      </main>
    </>
  );
}
