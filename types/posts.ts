import { MDXRemoteSerializeResult } from "next-mdx-remote";
import type { Stage } from "@/lib/content/schema";
import type { GraphEdge } from "@/lib/content/link-graph";

export type MathTooltipDefinition = {
  tex: string;
  tooltip: string;
};

export type PostMetaData = {
  title: string;
  slug: string;
  excerpt: string;
  categories: string[];
  /** Logged date — when the entry entered the public log (authorial). */
  date: string;
  /** Authorial discovery state. Defaults to "sighted" when absent. */
  stage: Stage;
  /** Last-updated date, derived from git history by the content pipeline. */
  tended: string;
  /** Slugs of posts that link here (derived from the link graph). */
  backlinks: string[];
  /** Outbound edges — manual relatedPosts + inline mentions — from the link graph. */
  outgoing: GraphEdge[];
  readTime: number; // estimated read time in minutes
};

export interface Post extends PostMetaData {
  content: MDXRemoteSerializeResult;
}
