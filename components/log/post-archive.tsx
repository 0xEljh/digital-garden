import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAnalytics } from "@/components/common/analytics-provider";
import { StarChart } from "@/components/chart/star-chart";
import { chartPlates, matchesTopic } from "@/lib/chart/layout";
import { slugifyCategory } from "@/lib/content/categories";
import type { PostMetaData } from "@/types/posts";
import { archiveHref, usePostView } from "./archive";
import { PostList } from "./post-list";
import styles from "./post-archive.module.css";
import logbook from "./logbook.module.css";
import observatory from "@/components/chart/observatory.module.css";

export function PostArchive({ posts, topic }: { posts: PostMetaData[]; topic?: string }) {
  const posthog = useAnalytics();
  const { query } = useRouter();
  const view = usePostView();
  const chart = view === "observatory";
  const theme = chart ? observatory : logbook;
  const topics = new Map(posts.flatMap(p => p.categories.map(c => [slugifyCategory(c), c] as const)));
  const filter = topic ?? (typeof query.topic === "string" && topics.has(query.topic) ? query.topic : "");
  const label = topics.get(filter);
  const count = posts.filter(p => matchesTopic(p, filter)).length;
  const plates = chart ? chartPlates(posts, filter) : [];
  const current = Number(query.page);
  const page = Number.isInteger(current) && current > 0 && current <= plates.length ? current : 1;

  useEffect(() => {
    if (label) posthog?.capture("view_topic", { topic: label, count });
    else posthog?.capture("view_blog_index");
  }, [posthog, label, count]);

  return (
    <main className={`${styles.archive} ${theme.index}`}>
      <header className={theme.head}>
        <h1>{chart ? "Posts" : "logbook"}</h1>
        <nav aria-label="Posts view" className={styles.views}>
          {(["logbook", "observatory"] as const).map(option => (
            <Link key={option} href={archiveHref(option, filter)}
              aria-current={option === view ? "page" : undefined}
              onNavigate={() => posthog?.capture("chart_view_toggle", {
                view: option === "logbook" ? "list" : "chart",
              })}>
              {option === "logbook" ? "Logbook" : "Observatory"}
            </Link>
          ))}
        </nav>
      </header>
      <nav aria-label="Filter posts by topic" className={theme.topics}>
        {[["", "all"], ...topics].map(([key, name]) => (
          <Link key={key} href={archiveHref(view, key)} aria-label={name}
            aria-current={key === filter ? "page" : undefined}>
            {name}
          </Link>
        ))}
      </nav>
      <span aria-live="polite" className={styles.status}>
        {count} {count === 1 ? "post" : "posts"}{label && ` in ${label}`}
      </span>
      {!count ? <p>No posts yet.</p> : chart ? (
        <>
          {plates.length > 1 && (
            <nav className={styles.pages} aria-label="Chart plates">
              {page > 1 && <Link href={archiveHref(view, filter, page - 1)}>← Previous</Link>}
              <span>Plate {page} of {plates.length}</span>
              {page < plates.length && <Link href={archiveHref(view, filter, page + 1)}>Next →</Link>}
            </nav>
          )}
          <StarChart key={`${filter}:${page}`} visible={plates[page - 1]} topic={filter} />
        </>
      ) : (
        <PostList key={filter} posts={posts} topic={filter} source={label ? `topic:${label}` : "posts/"} />
      )}
    </main>
  );
}
