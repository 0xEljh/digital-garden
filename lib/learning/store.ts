import {
  chmodSync, closeSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync,
  readlinkSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { Entry } from "./compile";
import { parseSource, type HtmlEntry } from "./html";
import {
  decodeUtf8, FORMAT, MAX_SOURCE, MAX_PAGE, Rejection, REVISION, SLUG, type Publication, type Target,
} from "./protocol";
import { createRenderer } from "./render";
import { addresses } from "./verify";

type Stored = { slug: string; revision: string; source: string };
type State = { format: number; target: Target; entries: Stored[]; reserved: string[] };
export type Operation = Publication | { operation: "withdraw"; slug: string } |
  { operation: "init" } | { operation: "rebuild" };

function sync(path: string) {
  const fd = openSync(path, "r");
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function write(path: string, text: string, mode = 0o600) {
  writeFileSync(path, text, { flag: "wx", mode });
  chmodSync(path, mode);
  sync(path);
}

function validSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && SLUG.test(value);
}

function load(root: string, target: Target) {
  const active = readlinkSync(join(root, "current"));
  const [parent, id, extra] = active.split("/");
  if (parent !== "generations" || !REVISION.test(id) || extra !== undefined) {
    throw Error("Invalid current generation.");
  }
  const state: State = JSON.parse(decodeUtf8(readFileSync(join(root, active, "state.json"))));
  if (state.format !== FORMAT || state.target !== target || !Array.isArray(state.entries) ||
      !Array.isArray(state.reserved) || !state.reserved.every(validSlug)) {
    throw Error("Incompatible manifest.");
  }
  const seen = new Set(state.reserved);
  for (const entry of state.entries) {
    if (!validSlug(entry.slug) || seen.has(entry.slug) || typeof entry.revision !== "string" ||
        !REVISION.test(entry.revision) || typeof entry.source !== "string" ||
        !entry.source.isWellFormed() || Buffer.byteLength(entry.source) > MAX_SOURCE ||
        parseSource(entry.source).slug !== entry.slug) {
      throw Error("Inconsistent manifest.");
    }
    seen.add(entry.slug);
  }
  return { state, id };
}

function change(state: State, op: Operation) {
  if (op.operation === "init") return { result: "initialized" };
  if (op.operation === "rebuild") return { result: "rebuilt" };
  if (op.operation === "withdraw") {
    const { slug } = op;
    const old = state.entries.find(entry => entry.slug === slug);
    if (!old) {
      if (state.reserved.includes(slug)) return { result: "withdrawn", slug };
      throw new Rejection("missing", "No entry at that address.");
    }
    state.entries = state.entries.filter(entry => entry !== old);
    state.reserved.push(slug);
    return { result: "withdrawn", slug, revision: old.revision };
  }

  let entry: Entry | HtmlEntry;
  try {
    entry = parseSource(op.source);
  } catch (error) {
    throw new Rejection("invalid", error instanceof Error ? error.message : "Check the manuscript.");
  }
  const { slug } = entry;
  if (state.reserved.includes(slug)) throw new Rejection("reserved", "Choose a different slug.");
  const old = state.entries.find(item => item.slug === slug);
  if (old?.source === op.source) return { result: "unchanged", slug, revision: old.revision };
  if (old?.revision !== op.replace) {
    throw new Rejection("conflict", old
      ? "Inspect the current entry before using --replace."
      : "No current entry. Omit --replace to create it.", old?.revision);
  }
  const revision = crypto.randomUUID();
  state.entries = state.entries.filter(item => item !== old);
  state.entries.push({ slug, revision, source: op.source });
  return { result: old ? "replaced" : "created", slug, revision };
}

function writePage(path: string, html: string) {
  if (Buffer.byteLength(html) > MAX_PAGE) throw Error("Rendered page exceeds the verification limit.");
  write(path, html, 0o640);
  if (decodeUtf8(readFileSync(path)) !== html || (statSync(path).mode & 0o777) !== 0o640) {
    throw Error("Could not verify rendered page.");
  }
}

async function stage(dir: string, state: State) {
  const renderer = await createRenderer();
  const pages = join(dir, "public");
  const details = join(pages, "entry");
  for (const path of [dir, pages, details]) {
    mkdirSync(path, { mode: 0o750 });
    chmodSync(path, 0o750);
  }
  write(join(dir, "state.json"), JSON.stringify(state));
  const entries = state.entries.map(({ source, revision }) => {
    const entry = parseSource(source);
    const { slug, title, topic, date } = entry;
    const html = renderer.detail(entry, revision);
    const markers = addresses(html, "garden-entry");
    if (markers.size !== 1 || markers.get(slug) !== revision) throw Error("Invalid detail.");
    writePage(join(details, `${slug}.html`), html);
    const figure = "blocks" in entry
      ? entry.blocks.flatMap(block => typeof block !== "string" && "figure" in block ? [block.figure] : [])[0]
      : undefined;
    return { slug, revision, title, topic, date, figure };
  });
  entries.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug, "en"));
  const html = renderer.index(entries);
  const links = addresses(html, "a");
  if (links.size !== entries.length || entries.some(e => links.get(e.slug) !== e.revision) ||
      readdirSync(details).length !== entries.length) throw Error("Incomplete generation.");
  writePage(join(pages, "index.html"), html);
  [details, pages, dir].forEach(sync);
}

// The caller holds an exclusive flock on the root from read through fsync.
// Only current selects live data; a missing or unreadable pointer is never
// treated as an empty log. Only an operator can initialize a new directory.
export async function apply(root: string, target: Target, op: Operation) {
  const names = readdirSync(root);
  if (names.includes("paused") && op.operation !== "rebuild") {
    throw new Rejection("paused", "Writes are paused for maintenance.");
  }
  const generations = join(root, "generations");
  let state: State;
  let previous: string | undefined;
  if (op.operation === "init") {
    if (names.length) throw new Rejection("invalid", "Initialize an empty state directory.");
    mkdirSync(generations, { mode: 0o750 });
    chmodSync(generations, 0o750);
    state = { format: FORMAT, target, entries: [], reserved: [] };
  } else {
    ({ state, id: previous } = load(root, target));
    // Finish any interrupted switch before acknowledging an identical retry.
    sync(root);
  }
  const result = change(state, op);
  if (result.result === "unchanged") return result;

  const id = crypto.randomUUID();
  const next = join(root, ".next");
  const dir = join(generations, id);
  await stage(dir, state);
  sync(generations);
  rmSync(next, { force: true });
  symlinkSync(`generations/${id}`, next);
  renameSync(next, join(root, "current"));
  sync(root);

  // Keep a separate, body-free removal record for the operator's backup.
  // Repeating a withdrawal also completes an interrupted archive.
  if (op.operation === "withdraw") {
    const archive = join(root, ".withdrawn");
    rmSync(archive, { force: true });
    write(archive, JSON.stringify(state.reserved));
    renameSync(archive, join(root, "withdrawn.json"));
    sync(root);
  }
  // Retain the previous generation for readers already resolving a page.
  // Unfinished generations from interrupted writes are also collected here.
  for (const name of readdirSync(generations)) {
    if (REVISION.test(name) && name !== id && name !== previous) {
      rmSync(join(generations, name), { recursive: true, force: true });
    }
  }
  return result;
}
