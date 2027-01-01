import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { DEFAULT_DISPLAY_THEME, DISPLAY_THEMES } from "../display-theme";
import type { Entry } from "./compile";
import type { HtmlEntry } from "./html";
import { Reader, type Listing, type Page } from "./reader/page";

const source = (path: string) => join(import.meta.dir, path);

async function clientScript() {
  const bundle = await Bun.build({
    entrypoints: [source("reader/client.tsx")],
    target: "browser",
    format: "iife",
    minify: true,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  });
  if (!bundle.success || bundle.outputs.length !== 1) {
    throw new AggregateError(bundle.logs, "Expected one standalone learning reader script");
  }
  return (await bundle.outputs[0].text()).replaceAll(/<\/script/gi, "<\\/script");
}

async function font(name: string, weight: string, file: string, style = "normal") {
  const data = await readFile(file, "base64");
  return `@font-face{font-family:"${name}";font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${data}) format("woff2")}`;
}

function serif(weight: string, style = "normal") {
  const file = require.resolve(`@fontsource/ibm-plex-serif/files/ibm-plex-serif-latin-${weight}-${style}.woff2`);
  return font("IBM Plex Serif", weight, file, style);
}

async function license(name: string) {
  const file = join(require.resolve(`${name}/package.json`), "../LICENSE");
  return `${name}\n${await readFile(file, "utf8")}`;
}

// Apply next-themes' saved palette before first paint. Local previews can have
// storage disabled, in which case the default palette is already on <html>.
const themeScript = `try {
  const theme = localStorage.getItem("theme");
  if (${JSON.stringify(DISPLAY_THEMES)}.includes(theme)) document.documentElement.dataset.theme = theme;
} catch {}`;

// The publisher and the client both read this element to confirm a revision.
function marker(slug: string, revision: string, content = "") {
  return `<garden-entry data-slug="${slug}" data-revision="${revision}">${content}</garden-entry>`;
}

// The shadow root keeps the article's styles off this link, and this link's
// styles out of the article. !important on :host outranks the article's rules.
function returnLink({ topic, date, theme }: HtmlEntry, preview: boolean) {
  const [page, text, muted] = theme === undefined
    ? ["#1f1f28", "#dcd7ba", "#a6a69c"] : ["var(--page)", "var(--text)", "var(--muted)"];
  return `<template shadowrootmode="open"><style>
:host{all:initial!important;display:block!important;grid-column:1/-1!important;background:${page}!important}
div{display:flex;gap:1rem;padding:.25rem 1rem;color:${muted};font:.8125rem/1.25rem ui-monospace,monospace;white-space:nowrap}
a,span{padding-block:.625rem}a{color:${text};text-decoration:none}a:hover{text-decoration:underline}
span{overflow:hidden;text-overflow:ellipsis}
@media print{:host{display:none!important}}
</style>${renderToStaticMarkup(
    <div>{!preview && <a href="/learning">← Learning log</a>}<span>{topic} · <time>{date}</time></span></div>,
  )}</template>`;
}

export async function createRenderer() {
  const [script, fonts, theme, styles, notices] = await Promise.all([
    clientScript(),
    Promise.all([
      serif("400"), serif("400", "italic"), serif("600"),
      font("Tickerbit", "400", source("../../public/fonts/Tickerbit-regular.woff2")),
      font("Aeion Mono", "1 100", source("../../public/fonts/AeionMono-VariableVF.woff2")),
      license("@fontsource/ibm-plex-serif").then(text => `/* ${text} */`),
    ]),
    readFile(source("theme.css"), "utf8"),
    Promise.all([
      readFile(source("reader/reader.css"), "utf8"),
      readFile(source("../navigation/bar.css"), "utf8"),
    ]),
    Promise.all(["react", "react-dom", "scheduler"].map(license)),
  ]);

  function render(page: Page) {
    const title = "entry" in page ? page.entry.title : "Learning log";
    // JSON script elements are raw text in HTML. A literal '<' could close
    // the element even inside a quoted string.
    const data = JSON.stringify(page).replaceAll("<", "\\u003c");
    return `<!doctype html>
<html lang="en" data-theme="${DEFAULT_DISPLAY_THEME}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${renderToStaticMarkup(<title>{`${title} · Elijah Ng`}</title>)}
<script>${themeScript}</script>
<style>${[...fonts, theme, ...styles].join("\n")}</style>
</head>
<body>
${"entry" in page ? marker(page.entry.slug, page.revision) : ""}
<div id="learning">${renderToString(<Reader {...page} />)}</div>
<script type="application/json" id="learning-data">${data}</script>
<script>${script}</script>
<!-- ${notices.join("\n")} -->
</body>
</html>`;
  }

  // Rules outside a layer win, so these only reach what the article leaves unset.
  const siteTheme = `<script>${themeScript}</script><style>${fonts.join("\n")}
@layer garden{${theme}}</style>`;

  return {
    detail(entry: Entry | HtmlEntry, revision: string) {
      if (!("html" in entry)) return render({ entry, revision });
      const [before, after] = entry.html;
      const at = entry.theme ?? 0;
      return before.slice(0, at) + (at ? siteTheme : "") + before.slice(at) +
        marker(entry.slug, revision, returnLink(entry, revision === "preview")) + after;
    },
    index: (entries: Listing[]) => render({ entries }),
  };
}
