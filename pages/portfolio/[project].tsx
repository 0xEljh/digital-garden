import type { GetStaticPaths, GetStaticProps } from "next";
import NextLink from "next/link";
import { MDXRemote, type MDXRemoteSerializeResult } from "next-mdx-remote";
import { serialize } from "next-mdx-remote/serialize";
import { mdxComponents } from "@/components/common/styled-prose";
import { PaperComparison, PaperLinks } from "@/components/portfolio/paper-comparison";
import { ProjectFigure } from "@/components/portfolio/project-figure";
import styles from "@/components/portfolio/project.module.css";
import { projectReadings, type Readings } from "@/lib/project-readings";
import { loadPortfolioEntriesMetadata, loadPortfolioEntry } from "@/lib/utils/portfolio";
import type { HeadMetaProps } from "@/types/head-meta";
import type { PortfolioEntry } from "@/types/portfolio";

interface ProjectPageProps {
  entry: PortfolioEntry;
  content: MDXRemoteSerializeResult;
  readings: Readings | null;
  headMeta: HeadMetaProps;
}

export const getStaticPaths: GetStaticPaths = async () => {
  const entries = await loadPortfolioEntriesMetadata();
  return {
    paths: entries.map(({ slug }) => ({ params: { project: slug } })),
    fallback: false,
  };
};

export const getStaticProps: GetStaticProps<ProjectPageProps> = async ({ params }) => {
  const project = await loadPortfolioEntry(params?.project as string);
  if (!project) return { notFound: true };

  const { longDescription, ...entry } = project;
  return {
    props: {
      entry,
      content: await serialize(longDescription ?? ""),
      readings: projectReadings[entry.slug] ?? null,
      headMeta: { title: entry.title, description: entry.shortDescription },
    },
  };
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function ProjectLinks({ entry }: { entry: PortfolioEntry }) {
  const isSource = entry.link?.startsWith("https://github.com/");
  const source = isSource ? entry.link : entry.github;
  return (
    <>
      {entry.link && !isSource && (
        <a href={entry.link} target="_blank" rel="noopener noreferrer">Visit Project ↗</a>
      )}
      {source && (
        <a href={source} target="_blank" rel="noopener noreferrer">View Source ↗</a>
      )}
    </>
  );
}

export default function ProjectPage({ entry, content, readings }: ProjectPageProps) {
  const paper = entry.slug === "success-can-still-fail";
  const [title, subtitle] = paper ? entry.title.split(": ") : [entry.title];
  const date = <time dateTime={entry.date}>{dateFormat.format(new Date(entry.date))}</time>;

  return (
    <main>
      <article key={entry.slug} className={`${styles.detail} ${paper ? styles.paper : styles.project}`}>
        <div className={styles.links}>
          <NextLink href="/portfolio">← Back to portfolio</NextLink>
          {paper ? <PaperLinks abstract={entry.link} /> : <ProjectLinks entry={entry} />}
        </div>
        <header>
          <div className={styles.meta}>
            {paper && <>Eigenform · Preprint · </>}
            {entry.categories.length > 0 && !paper && (
              <>
                <p>Category</p> {entry.categories.join(" / ")} ·{" "}
              </>
            )}
            {date}
          </div>
          <h1>
            {title}
            {subtitle && <>: <span className={styles.subtitle}>{subtitle}</span></>}
          </h1>
          {paper ? (
            <p className={styles.meta}>Elijah Ng &amp; Jennifer Dodgson</p>
          ) : (
            <p className={styles.subtitle}>{entry.shortDescription}</p>
          )}
        </header>
        {paper ? (
          <PaperComparison />
        ) : (
          <ProjectFigure icon={entry.icon} readings={readings} />
        )}
        <div className={styles.note}>
          <MDXRemote {...content} components={mdxComponents} />
          {!!entry.techStack?.length && (
            <p className={styles.stack}>Tech Stack · {entry.techStack.join(" · ")}</p>
          )}
        </div>
      </article>
    </main>
  );
}
