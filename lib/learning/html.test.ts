import { expect, test } from "bun:test";
import { parseSource } from "./html";

const page = (body: string, head = "") => `<!doctype html>
<html lang="en"><head>
<title>Graph or Bag?</title>
<meta name="garden-slug" content="graph-or-bag">
<meta name="garden-date" content="2027-01-01">
<meta name="garden-topic" content="Graphs &amp; agents">
${head}</head><body class="x">${body}</body></html>`;

test("an HTML article supplies its own address and listing without changing its source", () => {
  const source = page(`<script>const x = "<body>"; f({ a: 1 })</script>
    <a href="#act1">Act I</a><svg><use href="#dot"/></svg>
    <img src="data:image/gif;base64,AA=="><a href="https://example.org/">source</a>`);
  const entry = parseSource(source);
  if (!("html" in entry)) throw Error("Expected an HTML entry.");
  const { html, ...listing } = entry;
  expect(listing).toEqual({
    slug: "graph-or-bag", date: "2027-01-01", topic: "Graphs & agents", title: "Graph or Bag?",
  });
  expect(html.join("")).toBe(source);
  expect(html[0]).toEndWith('<body class="x">');
});

test("an HTML article names the metadata or local file that would break once published", () => {
  for (const [source, error] of [
    [page("").replace('name="garden-topic"', 'name="topic"'), /garden-topic/],
    [page("").replace("2027-01-01", "2027-02-30"), /date/],
    [page("").replace("Graph or Bag?", " "), /title/],
    [page("").replace('<body class="x">', ""), /<body>/],
    [page("", '<meta name="garden-theme" content="dark">'), /garden-theme/],
    [page('<meta name="garden-theme" content="site">'), /garden-theme/],
    [page('\n<img src="figures/one.png">'), /line 8: .*figures\/one\.png/],
    [page("", '<link rel="stylesheet" href="/home/me/style.css">'), /style\.css/],
    [page('<a href="file:///home/me/notes.md">notes</a>'), /notes\.md/],
  ] as const) expect(() => parseSource(source)).toThrow(error);
});
