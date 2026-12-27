import { Fragment, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useAnalytics } from "@/components/common/analytics-provider";
import { entryNumber, matchesTopic } from "@/lib/chart/layout";
import type { PostMetaData } from "@/types/posts";
import { browse, displayDate, isNote, postHref, remember, useDeparture } from "./archive";
import { Plate, Specimen } from "./logbook-plates";
import styles from "./logbook.module.css";

type Entry = { post: PostMetaData; number: string };

function Preview({ post, number }: Entry) {
  return (
    <div className={styles.preview}>
      <div className={styles.landscape}><Plate slug={post.slug} /></div>
      <div className={styles.caption}>
        <div className={styles.legend}>
          <span>entry {number}</span>
          <span>[{post.stage}]</span>
        </div>
        <p>{post.excerpt}</p>
        <span className={styles.tags}>{post.categories.join(" · ")}</span>
      </div>
    </div>
  );
}

const inlineMedia = "(width < 54rem), (any-pointer: coarse)";
function subscribe(change: () => void) {
  const media = matchMedia(inlineMedia);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

interface PostListProps {
  posts: PostMetaData[];
  topic: string;
  source: string;
}

export function PostList({ posts, topic, source }: PostListProps) {
  const posthog = useAnalytics();
  const inline = useSyncExternalStore(subscribe, () => matchMedia(inlineMedia).matches, () => false);
  const entries = posts.flatMap((post, i) =>
    matchesTopic(post, topic) ? [{ post, number: entryNumber(posts.length, i) }] : []
  );
  const mark = useDeparture("logbook");
  const [slug, select] = useState(mark?.slug);
  const [expanded, setExpanded] = useState(mark?.expanded ?? []);
  const selected = entries.find(entry => entry.post.slug === slug) ?? entries[0];

  return (
    <div className={inline ? styles.inline : styles.spread}>
      <ol aria-label="Posts" onKeyDown={browse}>
        {entries.map(({ post, number }) => {
          const { slug, title } = post;
          const id = `logbook-${slug}`;
          const open = expanded.includes(slug);
          return (
            <li key={slug} className={styles.entry} data-selected={inline ? open : selected.post === post}>
              <div className={styles.row} onPointerMove={event => {
                if (!inline && event.pointerType !== "touch") select(slug);
              }}>
                {inline ? (
                  <button type="button" className={styles.peek}
                    aria-expanded={open} aria-label={`Preview ${title}`} aria-controls={`${id}-preview`}
                    onClick={event => {
                      const row = event.currentTarget.closest("li");
                      const next = open ? expanded.filter(s => s !== slug) : [...expanded, slug];
                      setExpanded(next);
                      remember(slug, false, next);
                      if (!open) requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
                    }}>
                    <Specimen slug={slug} />
                  </button>
                ) : <Specimen slug={slug} />}
                <h2>
                  <Link id={id} href={postHref(slug, "logbook", topic)} prefetch={false}
                    aria-labelledby={`${id}-title`} aria-describedby={`${id}-meta ${id}-summary`}
                    onFocus={() => select(slug)}
                    onClick={event => {
                      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                      remember(slug, event.detail === 0, expanded);
                      posthog?.capture("post_click", {
                        post_title: title, post_slug: slug, categories: post.categories, location: source,
                      });
                    }}>
                    <span id={`${id}-title`} className={styles.title}>
                      {title.split(" ").map((word, i) => (
                        <Fragment key={i}>
                          {i ? " " : ""}<span style={{ animationDelay: `${i * 21}ms` }}>{word}</span>
                        </Fragment>
                      ))}
                    </span>
                    <span id={`${id}-meta`} className={styles.meta}>
                      <time dateTime={post.date}>{displayDate(post.date)}</time>
                      <span>{isNote(post) ? "note" : `deep dive · ${post.readTime} min`}</span>
                    </span>
                    <span id={`${id}-summary`} hidden>
                      Entry {number}, {post.stage}. {post.excerpt} {post.categories.join(" · ")}
                    </span>
                  </Link>
                </h2>
              </div>
              {inline && (
                <div id={`${id}-preview`} hidden={!open}>{open && <Preview post={post} number={number} />}</div>
              )}
            </li>
          );
        })}
      </ol>
      {!inline && <div aria-hidden="true"><Preview key={selected.post.slug} {...selected} /></div>}
    </div>
  );
}
