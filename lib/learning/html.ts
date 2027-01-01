import { parse, type DefaultTreeAdapterMap } from "parse5";
import { compile, listing, type Entry, type Listed } from "./compile";

// The author's document, split where the log's return link goes. `theme` is the
// offset in `before` where an article asked for the site's styles. The publisher
// never rewrites the article's own markup, styles or scripts.
export type HtmlEntry = Listed & { html: [before: string, after: string]; theme?: number };

const ASSETS = ["src", "href", "poster"];
// Only the file itself is published, so a path relative to it leads nowhere.
const REACHABLE = /^(?:#|(?!file:)[a-z][a-z0-9+.-]*:)/i;

function compileHtml(source: string): HtmlEntry {
  const meta: Record<string, string> = {};
  let title: string | undefined;
  let split: number | undefined;
  let theme: number | undefined;
  function visit(node: DefaultTreeAdapterMap["node"]) {
    if ("tagName" in node) {
      const attr = (name: string) => node.attrs.find(a => a.name === name)?.value;
      const line = node.sourceCodeLocation?.startLine;
      for (const name of ASSETS) {
        const value = attr(name)?.trim();
        if (value !== undefined && !REACHABLE.test(value)) {
          throw new Error(`line ${line}: embed ${name}="${value.slice(0, 200)}" in the file or use an absolute https:// URL`);
        }
      }
      if (node.tagName === "meta") {
        const field = attr("name")?.match(/^garden-(slug|date|topic)$/)?.[1];
        if (field) meta[field] = attr("content") ?? "";
        if (attr("name") === "garden-theme") {
          if (attr("content") !== "site" || split !== undefined) {
            throw new Error(`line ${line}: use <meta name="garden-theme" content="site"> in <head>, or remove it`);
          }
          theme = node.sourceCodeLocation?.endOffset;
        }
      }
      // An SVG may have its own <title>.
      if (node.tagName === "title" && node.parentNode && "tagName" in node.parentNode &&
          node.parentNode.tagName === "head") {
        title = node.childNodes.map(child => "value" in child ? child.value : "").join("").trim();
      }
      if (node.tagName === "body") split = node.sourceCodeLocation?.startTag?.endOffset;
    }
    if ("content" in node) visit(node.content);
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parse(source, { sourceCodeLocationInfo: true }));
  for (const field of ["slug", "date", "topic"]) {
    if (!meta[field]) throw new Error(`head: add <meta name="garden-${field}" content="…">`);
  }
  if (!title || title.length > 200) throw new Error("title: add a <title> of 1–200 characters to <head>");
  if (split === undefined) throw new Error("body: start the article with a <body> tag");
  return { ...listing(meta), title, html: [source.slice(0, split), source.slice(split)], theme };
}

// A manuscript always opens with front matter and an HTML document with its
// doctype, so the source identifies its own format, even on stdin.
export function parseSource(source: string): Entry | HtmlEntry {
  return /^\s*<!doctype html/i.test(source) ? compileHtml(source) : compile(source);
}
