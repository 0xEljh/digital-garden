import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("garden-cat keeps a committed receipt and both addresses when verification fails", async () => {
  const receipt = { result: "created", slug: "wheel", revision: crypto.randomUUID() };
  const attrs = `data-slug="wheel" data-revision="${receipt.revision}"`;
  let badView = "index";
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    fetch(request) {
      const index = new URL(request.url).pathname === "/learning";
      const body = index ? `<a href="/learning/wheel" ${attrs}>Wheel</a>` : `<garden-entry ${attrs}></garden-entry>`;
      const bad = (index ? "index" : "detail") === badView;
      return new Response(body, { headers: { "Content-Type": bad ? "text/plain; private-header" : "text/html" } });
    },
  });
  const dir = await mkdtemp(join(tmpdir(), "garden-cat-"));
  const indexUrl = `${server.url.origin}/learning`;
  const url = `${indexUrl}/wheel`;
  async function publish(...args: string[]) {
    const proc = Bun.spawn([process.execPath, "scripts/garden-cat.ts", "-", "--publish", "--target", "staging", ...args], {
      env: { PATH: dir, GARDEN_STAGING_ORIGIN: server.url.origin },
      stdin: Buffer.from("---\nslug: wheel\ndate: 2026-01-01\ntopic: Test\n---\n# Wheel\n\nPrivate prose.\n\n```garden\nkind: softmax\n```"),
      stdout: "pipe", stderr: "pipe",
    });
    const [status, output, errors] = await Promise.all([
      proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text(),
    ]);
    expect(errors).toBe("");
    expect(output).not.toMatch(/Private prose|private-header|<garden-entry|<a href/);
    return { status, output };
  }
  try {
    // The child's entire PATH is this directory. No SSH client or account is used.
    await writeFile(join(dir, "ssh"), `#!/bin/sh\nread -r request\necho '${JSON.stringify(receipt)}'\n`, { mode: 0o700 });
    const json = await publish("--json");
    expect(json.status).toBe(1);
    expect(JSON.parse(json.output)).toMatchObject({
      ...receipt, verified: false, url, indexUrl, message: expect.stringMatching(/index.*text\/html/i),
    });
    badView = "detail";
    const text = await publish();
    expect(text.status).toBe(1);
    expect(text.output).toMatch(/detail.*text\/html/i);
    expect(text.output.split("\n")).toEqual(expect.arrayContaining([url, indexUrl, JSON.stringify(receipt)]));
    badView = "";
    const retry = await publish("--json");
    expect(retry.status).toBe(0);
    expect(JSON.parse(retry.output)).toEqual({ ...receipt, verified: true, url });
  } finally {
    server.stop(true);
    await rm(dir, { recursive: true, force: true });
  }
});
