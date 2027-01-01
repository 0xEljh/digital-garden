import { expect, test } from "bun:test";
import { createServer } from "node:http";
import { MAX_PAGE } from "./protocol";
import { verify } from "./verify";

const revision = crypto.randomUUID();
const attrs = `data-slug="wheel" data-revision="${revision}"`;
const article = `<garden-entry ${attrs}></garden-entry>`;
const link = `<a href="/learning/wheel" ${attrs}>Wheel</a>`;

test("both views must serve HTML before their revision markers count", async () => {
  const html = "Text/HTML; charset=utf-8";
  const types: Record<string, string | undefined> = { index: html, detail: html };
  // Bun.serve adds a default Content-Type even for a byte response.
  const server = createServer((req, res) => {
    const view = req.url === "/learning" ? "index" : "detail";
    const type = types[view];
    if (type) res.setHeader("Content-Type", type);
    res.end(view === "index" ? link : article);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing test port");
    const check = () => verify(`http://127.0.0.1:${address.port}`, { slug: "wheel", revision });
    await check();
    for (const view of ["index", "detail"]) {
      for (const type of ["text/plain", "text/htmlish", "application/xhtml+xml", `${html}, text/plain`, undefined]) {
        types[view] = type;
        await expect(check()).rejects.toThrow(new RegExp(`${view}.*text/html`, "i"));
      }
      types[view] = html;
    }
  } finally {
    server.close();
  }
});

test("only matching detail and index revisions verify, even with a successful HTTP response", async () => {
  let index = link;
  let detail = article;
  const page = (body: string) => new Response(body, { headers: { "Content-Type": "text/html" } });
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/learning") return page(index);
      if (path === "/learning/wheel") {
        return detail ? page(detail) : Response.redirect("/other");
      }
      return page(article);
    },
  });
  const check = () => verify(server.url.origin, { slug: "wheel", revision });
  try {
    await check();
    for (index of [
      `<script>${link}</script>`, link.replace("/wheel", "/other"),
      link.replace(revision, "old") + link.replaceAll("wheel", "other"), link + link,
    ]) await expect(check()).rejects.toThrow(/index.*revision/i);
    index = link;
    for (detail of [article.replace("wheel", "another"), article.replace(revision, "new")]) {
      await expect(check()).rejects.toThrow(/detail.*revision/i);
    }
    detail = "";
    await expect(check()).rejects.toThrow(/detail/i);
    detail = article.padEnd(MAX_PAGE + 1);
    await expect(check()).rejects.toThrow(/detail.*too large/i);
  } finally {
    server.stop(true);
  }
});
