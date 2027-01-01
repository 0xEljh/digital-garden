import fs from "fs/promises";
import path from "path";
import matter from "gray-matter";
import type { PortfolioEntry } from "@/types/portfolio";

const PORTFOLIO_DIR = path.join(process.cwd(), "content/portfolio");

export async function loadPortfolioEntry(slug: string) {
  const { content, data } = matter(
    await fs.readFile(path.join(PORTFOLIO_DIR, `${slug}.mdx`), "utf8")
  );
  return { entry: { ...data, slug } as PortfolioEntry, content };
}

/** All projects' frontmatter, newest first. */
export async function loadPortfolioEntriesMetadata(): Promise<PortfolioEntry[]> {
  const files = (await fs.readdir(PORTFOLIO_DIR)).filter((f) => f.endsWith(".mdx"));
  const projects = await Promise.all(files.map((f) => loadPortfolioEntry(f.replace(/\.mdx$/, ""))));
  return projects.map(({ entry }) => entry).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
