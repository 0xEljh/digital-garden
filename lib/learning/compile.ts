import type { Link, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { isMap, isScalar, isSeq, parseDocument } from "yaml";
import { MAX_MARKDOWN, SLUG } from "./protocol";
import { validateFigure } from "./registry";

export type Figure =
  | { kind: "waves"; frequency: number; samples: number }
  | { kind: "temperature"; words: string[]; scores: number[]; initial: number }
  | { kind: "checkpoints"; layers: number; segment: number }
  | { kind: "pages"; capacity: number; size: number; tokens: number }
  | { kind: "softmax" };

type Tag = "p" | "h2" | "h3" | "strong" | "em" | "code" | "ul" | "ol" | "li" | "blockquote" | "br" | "a";
export type Prose = string | { tag: Tag; children: Prose[]; href?: string; start?: number };
export type Listed = { slug: string; title: string; date: string; topic: string };
export type Entry = Listed & { blocks: (Prose | { figure: Figure })[] };

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

// CommonMark leaves MDX expressions, module statements and some JSX as text.
// Reject those after Markdown or YAML decoding. Inline code stays literal.
function plain(line: string) {
  return !/[\p{Cc}\p{Cs}\u2028\u2029{}]|<(?:[!?/>]|[a-zA-Z][^<>]*>)/u.test(line)
    && !/^\s*(?:import|export)(?=[\s"'*(/])/.test(line)
    && !/\]\(|\bfile:\/\//i.test(line);
}

function fields(source: string, line: number): Record<string, unknown> {
  check(source.length <= 4096, `line ${line}: shorten the YAML to at most 4096 characters`);
  const advice = "use one flat YAML mapping with unique keys, no anchors, aliases or tags";
  let doc;
  try {
    doc = parseDocument(source, { prettyErrors: false, resolveKnownTags: false });
  } catch {
    throw new Error(`line ${line}: ${advice}`);
  }
  const issue = doc.errors[0] ?? doc.warnings[0];
  if (issue) {
    const at = line + source.slice(0, issue.pos[0]).split("\n").length - 1;
    throw new Error(`line ${at}: ${advice}`);
  }

  // Copy only scalars and flat sequences from the syntax tree. Never resolve aliases.
  const map = doc.contents;
  const invalid = `line ${line}: ${advice}`;
  check(isMap(map) && !map.anchor && !map.tag && !doc.directives.docStart && !doc.directives.docEnd, invalid);
  function scalar(node: unknown) {
    check(isScalar(node) && !node.anchor && !node.tag, invalid);
    check(typeof node.value !== "string" || plain(node.value), `line ${line}: use plain single-line YAML values`);
    return node.value;
  }
  const data: Record<string, unknown> = Object.create(null);
  for (const { key, value } of map.items) {
    const name = scalar(key);
    check(typeof name === "string", invalid);
    if (isSeq(value)) {
      check(!value.anchor && !value.tag, invalid);
      data[name] = value.items.map(scalar);
    } else {
      data[name] = scalar(value);
    }
  }
  return data;
}

function link({ url, title }: Link, line: number) {
  const advice = `line ${line}: use an absolute https:// link without credentials or a title`;
  check(url.length <= 2048, `line ${line}: shorten the link to at most 2048 characters`);
  check(title == null && /^https:\/\/[^/]/i.test(url) &&
    !/[\s\\<>\p{Cc}]/u.test(url) && URL.canParse(url), advice);
  const parsed = new URL(url);
  check(!parsed.username && !parsed.password, advice);
  return parsed.href;
}

function prose(node: RootContent, offset: number, depth = 0): Prose {
  const line = offset + (node.position?.start.line ?? 1);
  check(depth <= 16, `line ${line}: reduce Markdown nesting to 16 levels`);
  const child = (part: RootContent) => prose(part, offset, depth + 1);
  switch (node.type) {
    case "text":
      for (const [i, text] of node.value.split("\n").entries()) {
        check(plain(text.replaceAll("\t", " ")), `line ${line + i}: use plain text or inline code`);
      }
      return node.value;
    case "inlineCode": return { tag: "code", children: [node.value] };
    case "break": return { tag: "br", children: [] };
    case "link": return { tag: "a", href: link(node, line), children: node.children.map(child) };
    case "strong": return { tag: "strong", children: node.children.map(child) };
    case "emphasis": return { tag: "em", children: node.children.map(child) };
    case "paragraph": return { tag: "p", children: node.children.map(child) };
    case "blockquote": return { tag: "blockquote", children: node.children.map(child) };
    case "list": return node.ordered
      ? { tag: "ol", start: node.start ?? 1, children: node.children.map(child) }
      : { tag: "ul", children: node.children.map(child) };
    case "listItem": return { tag: "li", children: node.children.map(child) };
    case "heading":
      check(node.depth === 2 || node.depth === 3, `line ${line}: use ## or ### headings after the title`);
      return { tag: node.depth === 2 ? "h2" : "h3", children: node.children.map(child) };
    default:
      throw new Error(`line ${line}: use simple Markdown or a top-level \`\`\`garden figure`);
  }
}

export function listing({ slug, date, topic }: Record<string, unknown>): Omit<Listed, "title"> {
  check(typeof slug === "string" && slug.length <= 80 && SLUG.test(slug),
    "slug: use 1–80 lowercase letters, digits and single internal hyphens");
  check(typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date), "date: use a real day in YYYY-MM-DD format");
  check(typeof topic === "string" && topic.trim() && topic.length <= 80, "topic: use a label of 1–80 characters");
  return { slug, date, topic: topic.trim() };
}

export function compile(markdown: string): Entry {
  check(Buffer.byteLength(markdown) <= MAX_MARKDOWN, "manuscript: shorten the file to 64 KiB or less");
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const long = lines.findIndex(line => line.length > 4096);
  check(long < 0, `line ${long + 1}: wrap lines longer than 4096 characters`);
  const end = lines.indexOf("---", 1);
  check(lines[0] === "---" && end > 1, "line 1: start with slug, date and topic between --- lines");
  const meta = fields(lines.slice(1, end).join("\n"), 2);
  check(Object.keys(meta).every(key => ["slug", "date", "topic"].includes(key)),
    "front matter: use only slug, date and topic");
  const listed = listing(meta);

  const offset = end + 1;
  let tree;
  try {
    tree = fromMarkdown(lines.slice(offset).join("\n"));
  } catch {
    throw new Error("body: simplify the Markdown and check for excessive nesting");
  }
  const [heading, ...nodes] = tree.children;
  const title = heading?.type === "heading" && heading.depth === 1 &&
    heading.position?.start.line === heading.position?.end.line &&
    heading.children.length === 1 && heading.children[0].type === "text" && heading.children[0].value.trim();
  check(title && title.length <= 200 && plain(title), "title: start the body with a plain # Title of 1–200 characters");

  let figures = 0;
  const blocks = nodes.map(node => {
    if (node.type !== "code") return prose(node, offset);
    const line = offset + (node.position?.start.line ?? 1);
    const last = offset + (node.position?.end.line ?? 1);
    check(lines[line - 1]?.trim() === "```garden" && lines[last - 1]?.trim() === "```",
      `line ${line}: open a figure with \`\`\`garden and close it with \`\`\` on a separate line`);
    check(++figures <= 16, `line ${line}: use at most 16 figures`);
    const data = fields(node.value, line + 1);
    try {
      return { figure: validateFigure(data) };
    } catch (error) {
      throw new Error(`line ${line}: ${error instanceof Error ? error.message : "check the figure fields"}`);
    }
  });
  check(nodes.some(node => node.type === "paragraph"), "body: include a paragraph explaining the figure");
  check(figures, "body: include at least one ```garden figure (see --figures)");
  return { ...listed, title, blocks };
}
