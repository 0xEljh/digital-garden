#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { parseSource } from "../lib/learning/html";
import {
  FORMAT, MAX_SOURCE, publication, readLimited, Rejection, REVISION,
  type Publication, type Receipt, type Target,
} from "../lib/learning/protocol";
import { registry } from "../lib/learning/registry";
import { VerificationError, verify } from "../lib/learning/verify";

const usage = `garden-cat --figures
garden-cat FILE --dry-run
garden-cat FILE --preview FILE.html
garden-cat FILE --publish [--target staging|public] [--replace REVISION]

Use - for stdin. Add --json for machine-readable results.
Only --publish contacts a host. The default target is public (https://0xeljh.com).
Configure SSH aliases garden-learning and garden-learning-staging separately.
Staging requires GARDEN_STAGING_ORIGIN=http://127.0.0.1:PORT.

FILE is a complete HTML article or a Markdown manuscript.

HTML: publish any page as written, with its own styles, scripts and
interactive figures. Start with <!doctype html>. Add a <title> and
  <meta name="garden-slug" content="lowercase-words">
  <meta name="garden-date" content="YYYY-MM-DD">
  <meta name="garden-topic" content="Short label">
to <head>. Embed local images, styles and data. The limit is 4 MiB.
The log adds only a return link above the article.

To use the site's theme, add this after <meta charset>, before your styles:
  <meta name="garden-theme" content="site">
It supplies colors, fonts, headings, links and code in the reader's theme.
Your own rules override it. Lay out the page and style controls with
  --page --panel --text --muted --edge --rule --accent --warm
  --body --heading --mono (font-weight 36 is regular, 52 is strong)
Use var(--accent) and var(--warm) for data: only that pair stays distinct in
every theme. Separate further series by label, dash or shape, and name marks
by label, not color. Write labels in --text or --muted. SVG fills and strokes
take var() too, so figures follow the theme without a redraw.
Check --preview; the source file alone has no theme. Try
<html data-theme="flexoki">, "nier" and "phosphor" too, then remove it.

Markdown: start with slug, date and topic between --- lines. Write one
# Title, a paragraph and at least one built-in figure from --figures.

See examples/learning/ for one of each.`;

function origin(target: Target) {
  if (target === "public") return "https://0xeljh.com";
  const value = process.env.GARDEN_STAGING_ORIGIN ?? "";
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(value) || !URL.canParse(value)) {
    throw new Rejection("configuration", "Set GARDEN_STAGING_ORIGIN=http://127.0.0.1:PORT.");
  }
  return new URL(value).origin;
}

function send(request: Publication, slug: string): Receipt {
  const alias = request.target === "public" ? "garden-learning" : "garden-learning-staging";
  const result = spawnSync("ssh", [
    "-T", "-oBatchMode=yes", "-oStrictHostKeyChecking=yes", "-oClearAllForwardings=yes",
    "-oConnectTimeout=10", alias,
  ], {
    input: JSON.stringify(request), encoding: "utf8", timeout: 120_000, maxBuffer: 16_384,
  });
  const unknown = new Rejection("unknown", "No valid receipt. Check SSH and retry the same request.");
  if (result.error || result.signal) throw unknown;
  let reply;
  try {
    reply = JSON.parse(result.stdout);
  } catch {
    throw unknown;
  }
  if (result.status !== 0) {
    if (typeof reply?.error !== "string" || typeof reply.message !== "string") throw unknown;
    throw new Rejection(reply.error, reply.message, reply.revision);
  }
  if (reply?.slug !== slug || typeof reply.revision !== "string" || !REVISION.test(reply.revision) ||
      !["created", "replaced", "unchanged"].includes(reply.result)) throw unknown;
  return { result: reply.result, slug, revision: reply.revision };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" }, figures: { type: "boolean" },
      "dry-run": { type: "boolean" }, preview: { type: "string" },
      publish: { type: "boolean" }, target: { type: "string" },
      replace: { type: "string" }, json: { type: "boolean" },
    },
  });
  const print = (text: string, data: unknown) => console.log(values.json ? JSON.stringify(data) : text);
  if (values.help) return print(usage, { usage });
  const actions = [values.figures, values["dry-run"], values.preview !== undefined, values.publish];
  if (actions.filter(Boolean).length !== 1 || positionals.length !== (values.figures ? 0 : 1) ||
      (!values.publish && (values.target !== undefined || values.replace !== undefined))) {
    throw new Rejection("usage", "Choose exactly one operation. See garden-cat --help.");
  }
  if (values.figures) {
    const figures = Object.entries(registry).map(([kind, { example, description }]) =>
      ({ kind, description, example }));
    return print(figures.map(f => `${f.kind}: ${f.description}\n${f.example}`).join("\n\n"), figures);
  }
  const target = values.target ?? "public";
  if (target !== "public" && target !== "staging") throw new Rejection("usage", "Choose public or staging.");
  const file = positionals[0];
  const source = await readLimited(file === "-" ? process.stdin : createReadStream(file), MAX_SOURCE);
  const entry = parseSource(source);
  const route = `/learning/${entry.slug}`;
  const contents = "html" in entry ? { type: "html" } : {
    type: "markdown",
    figures: entry.blocks.flatMap(b => typeof b !== "string" && "figure" in b ? [b.figure.kind] : []),
  };
  if (values["dry-run"]) {
    return print(`${route} · ${contents.type} · ${contents.figures?.join(", ") ?? entry.title}`, { route, format: FORMAT, ...contents });
  }
  if (values.preview !== undefined) {
    const { createRenderer } = await import("../lib/learning/render");
    const renderer = await createRenderer();
    await writeFile(values.preview, renderer.detail(entry, "preview"), { flag: "wx", mode: 0o600 });
    const url = pathToFileURL(values.preview).href;
    return print(url, { url, route, ...contents });
  }
  if (!values.publish) throw new Rejection("usage", "Use --publish to send an explanation.");
  const base = origin(target);
  const receipt = send(publication({
    format: FORMAT, operation: "publish", target, source, replace: values.replace,
  }, target), entry.slug);
  const url = `${base}${route}`;
  try {
    await verify(base, receipt);
  } catch (error) {
    process.exitCode = 1;
    const indexUrl = `${base}/learning`;
    const reason = error instanceof VerificationError ? error.message : "Check both pages.";
    const message = `Committed but not verified. ${reason}`;
    return print(`${message}\n${url}\n${indexUrl}\n${JSON.stringify(receipt)}`,
      { ...receipt, verified: false, message, url, indexUrl });
  }
  print(`${url}\n${receipt.result} · ${receipt.revision}`, { ...receipt, url, verified: true });
}

main().catch(error => {
  const { code = "invalid", message, revision } = error;
  if (process.argv.includes("--json")) console.log(JSON.stringify({ error: code, message, revision }));
  else console.error(`garden-cat: ${message}${revision ? ` Current revision: ${revision}` : ""}`);
  process.exitCode = 1;
});
