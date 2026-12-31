import { expect, test } from "bun:test";
import { compile } from "./compile";
import { registry } from "./registry";

const header = `---
slug: wheel-1
date: 2024-02-29
topic: Sampling
---

# Is the wheel still?`;

function manuscript(fields: string, prose = "Compare the two readings.") {
  return `${header}\n\n${prose}\n\n\`\`\`garden\n${fields}\n\`\`\``;
}

test("keeps decoded prose, links and independent figures in reading order", () => {
  const source = manuscript(
    "kind: waves\nfrequency: 7\nsamples: 10",
    "See [**A &amp; B**](https://example.org/?a=1&amp;b=2).",
  ) + "\n\n## Now change the rate\n\n```garden\nkind: waves\nfrequency: 7\nsamples: 7\n```";
  expect(compile(source.replaceAll("\n", "\r\n"))).toEqual({
    slug: "wheel-1", date: "2024-02-29", topic: "Sampling", title: "Is the wheel still?",
    blocks: [
      { tag: "p", children: [
        "See ",
        { tag: "a", href: "https://example.org/?a=1&b=2", children: [{ tag: "strong", children: ["A & B"] }] },
        ".",
      ] },
      { figure: { kind: "waves", frequency: 7, samples: 10 } },
      { tag: "h2", children: ["Now change the rate"] },
      { figure: { kind: "waves", frequency: 7, samples: 7 } },
    ],
  });
});

test("every --figures example can be pasted into a manuscript", () => {
  for (const [kind, { example }] of Object.entries(registry)) {
    const entry = compile(`${header}\n\nExplore the figure.\n\n${example}`);
    expect(entry.blocks[1]).toMatchObject({ figure: { kind } });
  }
});

test("accepts plain labels, hyphenated slugs and literal code without treating them as module statements", () => {
  const source = manuscript(
    "kind: temperature\nwords: [import, export]\nscores: [1, 2]\ninitial: 1",
    "Compare `import { x }` with the other category.",
  ).replace("wheel-1", "import-cost");
  const { slug, blocks } = compile(source);
  expect(slug).toBe("import-cost");
  expect(blocks[0]).toMatchObject({ tag: "p", children: [
    "Compare ", { tag: "code", children: ["import { x }"] }, " with the other category.",
  ] });
  expect(blocks[1]).toMatchObject({ figure: { words: ["import", "export"] } });
});

test("requires a real date, a stable address, one plain title, prose and a closed garden fence", () => {
  const source = manuscript("kind: softmax");
  for (const [before, after, error] of [
    ["2024-02-29", "2023-02-29", /date/],
    ["wheel-1", "wheel--1", /slug/],
    ["wheel-1", "../file", /slug/],
    ["Sampling", '""', /topic/],
    ["# Is", "# *Is*", /title/i],
    ["Compare", "# Duplicate\n\nCompare", /title|heading/i],
    ["Compare the two readings.", "", /paragraph/i],
    ["```garden", "```garden caption", /garden/],
    ["```garden\nkind: softmax\n```", "```garden\nkind: softmax", /garden/],
    ["```garden\nkind: softmax\n```", "", /garden/],
  ] as const) {
    expect(() => compile(source.replace(before, after))).toThrow(error);
  }
});

test("locates the invalid figure's opening fence and preserves precise YAML errors", () => {
  const first = manuscript("kind: waves\nfrequency: 7\nsamples: 10");
  const both = first + "\n\nTry again.\n\n```garden\nkind: waves\nfrequency: 7\nsamples: 25\n```";
  expect(() => compile(both.replaceAll("\n", "\r\n")))
    .toThrow(/^line 19: waves\.samples: use an integer from 2 to 24$/);
  expect(() => compile(both.replace("samples: 25", "frequency: 8")))
    .toThrow(/^line 22: use one flat YAML mapping/);
  expect(() => compile(manuscript("kind: missing"))).toThrow(/^line 11: figure\.kind:/);
});

test("reports the field for invalid figure parameters, including dependent ranges", () => {
  const temperature = "kind: temperature\nwords: [a, b]\nscores: [-10, 10]\ninitial: 0.25";
  for (const [fields, error] of [
    ["kind: missing", /kind/],
    ["kind: constructor", /kind/],
    ["kind: softmax\ninitial: 2", /softmax/],
    ["kind: waves\nfrequency: 1.5\nsamples: 8", /waves\.frequency/],
    ["kind: waves\nfrequency: 11\nsamples: 25", /waves\.samples/],
    ["kind: checkpoints\nlayers: 8\nsegment: 3", /checkpoints\.segment/],
    ["kind: pages\ncapacity: 16\nsize: 3\ntokens: 3", /pages\.size/],
    ["kind: pages\ncapacity: 8\nsize: 4\ntokens: 9", /pages\.tokens/],
    [temperature.replace("[a, b]", "[a, a]"), /temperature\.words/],
    [temperature.replace("[-10, 10]", "[1]"), /temperature\.scores/],
    [temperature.replace("[-10, 10]", "[.nan, 1]"), /temperature\.scores/],
    [temperature.replace("0.25", "0.27"), /temperature\.initial/],
  ] as const) {
    expect(() => compile(manuscript(fields))).toThrow(error);
  }
});

test("rejects markup and executable syntax even when CommonMark treats it as prose", () => {
  for (const prose of [
    "<script>example()</script>", "<style>body {color:red}</style>",
    "<Chart onClick={() => example()} />", "{example()}", "import X from './example'",
    "export const value = 3", "&lt;iframe src=x&gt;", "![image](https://example.org/img)",
    "---", "#### Unsupported", "```js\nexample()\n```", "> ```garden\n> kind: softmax\n> ```",
  ]) {
    expect(() => compile(manuscript("kind: softmax", `Text.\n\n${prose}`))).toThrow(/line 11/i);
  }
});

test("bounds figure count and nesting before the manuscript reaches the renderer", () => {
  const source = manuscript("kind: softmax");
  expect(() => compile(source + "\n\n```garden\nkind: softmax\n```".repeat(16))).toThrow(/16 figures/);
  expect(() => compile(source + "\n\n" + "> ".repeat(17) + "Deep")).toThrow(/nesting/);
});

test("checks destinations after Markdown decoding, including inside quotes", () => {
  for (const url of [
    "javascript&colon;example()", "ja&#118;ascript:example()", "javascript\\:example()",
    "data:text/plain,example", "file:///tmp/file", "../file", "/file", "//example.org",
    "https://example.org&Tab;/", "https://user:password@example.org", "https://",
  ]) {
    expect(() => compile(manuscript("kind: softmax", `Text.\n\n> [link](${url})`))).toThrow(/https/i);
  }
});

test("rejects ambiguous YAML and keeps source and library diagnostics private", () => {
  for (const fields of [
    "kind: softmax\nprivate-source: value", "kind: softmax\nkind: private-source",
    "kind: [private-source", "kind: !!str softmax", "kind: &private-source softmax",
    "kind: waves\nfrequency: &private-source 2\nsamples: *private-source",
    "kind: softmax\n---\nkind: private-source",
  ]) {
    expect(() => compile(manuscript(fields))).toThrow(/^(?![\s\S]*private-source)(?:line \d+|softmax).*use/i);
  }
});
