import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import { serialize } from "next-mdx-remote/serialize";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { StrictFunction, TrustContext } from "katex";
import { Post, PostMetaData, MathTooltipDefinition } from "@/types/posts";
import { remarkMathTooltips } from "@/lib/remark/remark-math-tooltips";
import { rehypeMathTooltips } from "@/lib/rehype/rehype-math-tooltips";
import { coerceStage, deriveExcerpt } from "@/lib/content/schema";
import { labelForCategory } from "@/lib/content/categories";
import generated from "@/lib/generated/content-meta.json";

const katexTrust = (context: TrustContext) => context.command === "\\htmlClass";
const katexStrict: StrictFunction = (code) =>
  code === "htmlExtension" ? "ignore" : "warn";

const POSTS_DIR = path.join(process.cwd(), "content/posts");
// Written by scripts/generate-content-meta.ts before every dev run and build.
const contentMeta = generated.posts as Record<
  string,
  Pick<PostMetaData, "tended" | "backlinks" | "outgoing"> | undefined
>;

/**
 * Estimates reading time for a post based on content length and categories
 */
function estimateReadTime(content: string, categories: string[]): number {
  const wordsPerMinute = 200;
  const wordCount = content.trim().split(/\s+/).length;
  let readTime = wordCount / wordsPerMinute;

  // Math content typically takes longer to read and understand
  if (categories.includes("math")) {
    readTime *= 1.5;
  }

  return Math.max(1, Math.round(readTime));
}

/** Read a post's frontmatter and body. A draft needs only a title. */
async function readPost(filename: string) {
  const { content, data } = matter(
    await fs.readFile(path.join(POSTS_DIR, filename), "utf8")
  );
  const slug = filename.replace(/\.mdx$/, "");
  const categories = ((data.categories ?? []) as string[]).map((category) => labelForCategory(category));
  const date: string = data.date ?? new Date().toISOString().slice(0, 10);

  const metadata: PostMetaData = {
    title: data.title ?? slug,
    slug,
    excerpt: data.excerpt ?? deriveExcerpt(content),
    categories,
    date,
    stage: coerceStage(data.stage).stage,
    readTime: estimateReadTime(content, categories),
    ...(contentMeta[slug] ?? { tended: date, backlinks: [], outgoing: [] }),
  };
  const tooltips = (data.mathTooltips ?? []) as MathTooltipDefinition[];
  return { metadata, content, tooltips };
}

/** Activity order for the recent log, archive and reader navigation. */
export function sortByTendedDesc<T extends Pick<PostMetaData, "tended" | "date">>(
  posts: T[]
): T[] {
  return posts.sort((a, b) =>
    Date.parse(b.tended) - Date.parse(a.tended) || Date.parse(b.date) - Date.parse(a.date)
  );
}

/** Load all posts' metadata, most recently updated first. */
export async function loadPostsMetadata(): Promise<PostMetaData[]> {
  const files = (await fs.readdir(POSTS_DIR)).filter((file) => file.endsWith(".mdx"));
  const posts = await Promise.all(files.map(readPost));
  return sortByTendedDesc(posts.map((post) => post.metadata));
}

/** Load one post with its compiled MDX. */
export async function loadPost(slug: string): Promise<Post> {
  const { metadata, content, tooltips } = await readPost(`${slug}.mdx`);
  return {
    ...metadata,
    content: await serialize(content, {
      mdxOptions: {
        remarkPlugins: [remarkGfm, remarkMath, [remarkMathTooltips, { tooltips }]],
        rehypePlugins: [
          [rehypeKatex, { throwOnError: false, trust: katexTrust, strict: katexStrict }],
          [rehypeMathTooltips, { tooltips }],
        ],
      },
    }),
  };
}
