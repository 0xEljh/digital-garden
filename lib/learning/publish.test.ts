import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtemp, readFile, readlink, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const manuscript = `---
slug: wheel
date: 2026-03-17
topic: Sampling
---
# When does the wheel stand still?

Observe the rim.

\`\`\`garden
kind: waves
frequency: 7
samples: 10
\`\`\`
`;
const request = (source = manuscript, replace?: string) => ({
  format: 1, operation: "publish", target: "staging", source, replace,
});

let root: string;
const current = (name: string) => join(root, "current", name);

async function host(input: unknown, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, "scripts/garden-publish.ts", ...args], {
    env: { ...process.env, GARDEN_LEARNING_ROOT: root, GARDEN_LEARNING_TARGET: "staging" },
    stdin: Buffer.from(JSON.stringify(input)), stdout: "pipe", stderr: "pipe",
  });
  const [status, stdout, stderr] = await Promise.all([
    proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text(),
  ]);
  expect(stdout + stderr).not.toContain("Observe the rim.");
  if (!stdout) throw Error(stderr);
  const result = JSON.parse(stdout);
  expect(status === 0).toBe(!result.error);
  return result;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "garden-test-"));
  expect(await host(null, "init")).toMatchObject({ result: "initialized" });
});
afterEach(() => rm(root, { recursive: true, force: true }));

test("only the current revision can be replaced, even after reverting the content", async () => {
  const first = await host(request());
  expect(first).toMatchObject({ result: "created", slug: "wheel" });
  const generation = await readlink(current(""));
  expect(await host(request())).toEqual({ ...first, result: "unchanged" });
  expect(await readlink(current(""))).toBe(generation);
  const edits = [7, 12].map(n => manuscript.replace("samples: 10", `samples: ${n}`));
  const race = await Promise.all(edits.map(edit => host(request(edit, first.revision))));
  const winner = race.find(r => r.result === "replaced");
  expect(winner).toBeDefined();
  expect(race.find(r => r.error === "conflict")?.revision).toBe(winner.revision);
  expect(await host(request(edits[race.indexOf(winner)], first.revision)))
    .toEqual({ ...winner, result: "unchanged" });
  const reverted = await host(request(manuscript, winner.revision));
  expect(reverted.result).toBe("replaced");
  expect(reverted.revision).not.toBe(first.revision);
  expect(await host(request(edits[0], first.revision))).toMatchObject({
    error: "conflict", revision: reverted.revision,
  });
}, 30_000);

test("publish renders both views; withdrawal preserves other entries and reserves the address", async () => {
  const first = await host(request());
  const second = await host(request(manuscript.replace("wheel", "another").replace("03-17", "03-18")));
  const index = await readFile(current("public/index.html"), "utf8");
  expect(index.indexOf(second.revision)).toBeLessThan(index.indexOf(first.revision));
  const detail = await readFile(current("public/entry/wheel.html"), "utf8");
  expect(detail).toContain(`data-revision="${first.revision}"`);
  expect(detail).toContain("Observe the rim.");
  expect((await stat(current("state.json"))).mode & 0o077).toBe(0);
  expect(await host(null, "withdraw", "wheel")).toMatchObject({ result: "withdrawn" });
  expect(await Bun.file(current("public/entry/wheel.html")).exists()).toBe(false);
  expect(await readFile(current("public/index.html"), "utf8")).not.toContain(first.revision);
  expect(await readFile(current("public/entry/another.html"), "utf8")).toContain(second.revision);
  expect(await host(request())).toMatchObject({ error: "reserved" });
}, 20_000);

test("an HTML article larger than a manuscript is served as written and listed beside Markdown", async () => {
  await host(request());
  const body = `<p>Observe the rim.</p><script>let gain = 0 < 1 && "${"é".repeat(100_000)}";</script></body></html>`;
  const source = `<!doctype html><html><head><title>Graph or Bag?</title>
<meta name="garden-slug" content="bag"><meta name="garden-date" content="2027-01-01">
<meta name="garden-topic" content="Graphs"></head><body>${body}`;
  const receipt = await host(request(source));
  expect(receipt).toMatchObject({ result: "created", slug: "bag" });
  expect(await host(request(source))).toEqual({ ...receipt, result: "unchanged" });
  const detail = await readFile(current("public/entry/bag.html"), "utf8");
  expect(detail).toEndWith(body);
  expect(detail).toContain(`data-revision="${receipt.revision}"`);
  const index = await readFile(current("public/index.html"), "utf8");
  expect(index).toContain("Graph or Bag?");
  expect(index).toContain("When does the wheel stand still?");
  expect(await host(null, "rebuild")).toMatchObject({ result: "rebuilt" });
  expect(await readFile(current("public/entry/bag.html"), "utf8")).toBe(detail);
}, 20_000);

test("numbered instructions can continue after a figure", async () => {
  const steps = manuscript.replace("Observe the rim.", "Observe the rim.\n\n1. Film it.\n2. Count frames.");
  await host(request(`${steps}\n3. Change the sampling rate.\n4. Compare.`));
  const detail = await readFile(current("public/entry/wheel.html"), "utf8");
  expect(detail).toContain('<ol start="3">');
});

test("a rebuild refuses malformed UTF-8 without replacing the last readable page", async () => {
  await host(request());
  const generation = await readlink(current(""));
  const state = await readFile(current("state.json"));
  state[state.indexOf("Observe")] = 0xff;
  await writeFile(current("state.json"), state);
  expect((await host(null, "rebuild")).error).toBeTruthy();
  expect(await readlink(current(""))).toBe(generation);
  expect(await readFile(current("public/entry/wheel.html"), "utf8")).toContain("Observe the rim.");
});

test("host rejects wrong targets, unsupported formats, unsafe input and stale operations before switching", async () => {
  const generation = await readlink(current(""));
  for (const invalid of [
    { ...request(), format: 2 }, { ...request(), target: "public" },
    { ...request(), operation: "withdraw" }, { ...request(), path: "/tmp/garden" },
    request(manuscript.replace("waves", "unknown")),
    request(manuscript + "\n[local](file:///tmp/local)"),
    request(manuscript, crypto.randomUUID()),
  ]) expect((await host(invalid)).error).toBeTruthy();
  await writeFile(join(root, "paused"), "");
  expect(await host(request())).toMatchObject({ error: "paused" });
  expect(await readlink(current(""))).toBe(generation);
}, 15_000);
