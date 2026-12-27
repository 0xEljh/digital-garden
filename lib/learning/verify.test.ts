import { expect, test } from "bun:test";
import { verify } from "./verify";

const revision = crypto.randomUUID();
const attrs = `data-slug="wheel" data-revision="${revision}"`;
const article = `<article ${attrs}></article>`;
const link = `<a href="/learning/wheel" ${attrs}>Wheel</a>`;

test("only matching detail and index revisions verify, even with a successful HTTP response", async () => {
  let index = link;
  let detail = article;
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/learning") return new Response(index);
      if (path === "/learning/wheel") {
        return detail ? new Response(detail) : Response.redirect("/other");
      }
      return new Response(article);
    },
  });
  const check = () => verify(server.url.origin, { slug: "wheel", revision });
  try {
    await check();
    for (index of [
      `<script>${link}</script>`, link.replace("/wheel", "/other"),
      link.replace(revision, "old") + link.replaceAll("wheel", "other"), link + link,
    ]) await expect(check()).rejects.toThrow();
    index = link;
    for (detail of [article.replace("wheel", "another"), article.replace(revision, "new"), ""]) {
      await expect(check()).rejects.toThrow();
    }
  } finally {
    server.stop(true);
  }
});
