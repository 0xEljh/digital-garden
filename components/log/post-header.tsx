import Link from "next/link";
import { Constellation } from "@/components/chart/constellation";
import { chartPlates, entryNumber, matchesTopic } from "@/lib/chart/layout";
import { slugifyCategory } from "@/lib/content/categories";
import type { PostMetaData } from "@/types/posts";
import {
  archiveHref, browse, displayDate, isNote, postHref, remember, useBookmark,
  type IndexEntry, type View,
} from "./archive";
import { Specimen } from "./logbook-plates";
import { StageNote } from "./stage-badge";
import logbook from "./logbook.module.css";
import chart from "@/components/chart/observatory.module.css";
import styles from "./post-archive.module.css";

interface NavigationProps {
  post: PostMetaData;
  entries: IndexEntry[];
  topic: string;
}

function useReturnSlug({ post, entries, topic }: NavigationProps) {
  const mark = useBookmark();
  if (matchesTopic(post, topic)) return post.slug;
  const visible = entries.filter(p => matchesTopic(p, topic));
  return visible.find(p => p.slug === mark?.slug)?.slug ?? visible[0].slug;
}

function Wayfinder({ post, entries, topic }: NavigationProps) {
  const slug = useReturnSlug({ post, entries, topic });
  const number = entryNumber(entries.length, entries.findIndex(p => p.slug === post.slug));
  return (
    <nav className={`${logbook.reading} ${logbook.wayfinder}`} aria-label="Post navigation">
      <Link href={archiveHref("logbook", topic)} onClick={e => remember(slug, e.detail === 0)}>
        ← Logbook
      </Link>
      <details onKeyDown={event => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}>
        <summary aria-label={`Entry ${number}, browse posts`}>
          <Specimen slug={post.slug} />
          entry {number}
        </summary>
        <ol onKeyDown={browse}>
          {entries.map(other => (
            <li key={other.slug}>
              <Link href={postHref(other.slug, "logbook", topic)} prefetch={false}
                aria-current={other.slug === post.slug ? "page" : undefined}
                onClick={event => {
                  const menu = event.currentTarget.closest("details");
                  if (menu && other.slug === post.slug) {
                    event.preventDefault();
                    menu.open = false;
                    menu.querySelector("summary")?.focus();
                  }
                }}>
                <Specimen slug={other.slug} />{other.title}
              </Link>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  );
}

function Waypoint({ post, entries, topic }: NavigationProps) {
  const slug = useReturnSlug({ post, entries, topic });
  const plates = chartPlates(entries, topic);
  const page = plates.findIndex(plate => plate.some(s => s.post.slug === slug));
  const stars = plates[page];
  const star = stars.find(s => s.post.slug === slug)!;
  return (
    <nav aria-label="Post navigation" className={chart.waypoint}>
      <Link href={archiveHref("observatory", topic, page + 1)} onClick={e => remember(slug, e.detail === 0)}>
        ← Star chart
        <svg viewBox="32 57 408 366" width="58" height="52" aria-hidden="true">
          <g className={chart.links}><Constellation visible={stars} target={star} /></g>
          {stars.map(s => <circle key={s.number} cx={s.x} cy={s.y} r={s === star ? 21 : 14}
            fill={s === star ? "var(--chakra-colors-spike)" : "currentColor"} />)}
          <path className={chart.fix} transform={`translate(${star.x} ${star.y})`}
            d="M-41-16v-25h25m32 0h25v25m0 32v25H16m-32 0h-25V16"
            fill="none" stroke="var(--chakra-colors-spike)" strokeWidth="9" />
        </svg>
      </Link>
      <div>{post.categories.map(category => (
        <Link key={category} href={archiveHref("observatory", slugifyCategory(category))}
          onClick={e => remember(post.slug, e.detail === 0)}>
          {category}
        </Link>
      ))}</div>
    </nav>
  );
}

export function PostHeader({ view, ...props }: NavigationProps & { view: View }) {
  const { post } = props;
  const note = isNote(post);
  return (
    <header className={styles.header}>
      {view === "observatory" ? <Waypoint {...props} /> : <Wayfinder {...props} />}
      <div className={styles.details}>
        <span className={styles.format}>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="currentColor">
            {note
              ? <path fillRule="evenodd" d="M10 1 19 10 10 19 1 10ZM10 5 5 10 10 15 15 10Z" />
              : <path d="M10 0 12.5 7.5 20 10 12.5 12.5 10 20 7.5 12.5 0 10 7.5 7.5Z" />}
          </svg>
          {note ? "Note" : "Deep dive"}
        </span>
        <time dateTime={post.date}>logged {displayDate(post.date)}</time>
        <span>{post.readTime} min read</span>
        <span>[{post.stage}]</span>
      </div>
      <h1>{post.title}</h1>
      {!note && <p className={styles.lead}>{post.excerpt}</p>}
      <div className={styles.details}>
        {displayDate(post.tended) !== displayDate(post.date) &&
          <time dateTime={post.tended}>updated {displayDate(post.tended)}</time>}
        {post.confidence && <span>confidence: {post.confidence}</span>}
        {view === "logbook" && post.categories.map(category => (
          <Link key={category} href={archiveHref(view, slugifyCategory(category))}>{category}</Link>
        ))}
      </div>
      <StageNote stage={post.stage} />
    </header>
  );
}
