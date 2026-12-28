import { parse, type DefaultTreeAdapterMap } from "parse5";
import { decodeUtf8, MAX_PAGE, type Receipt } from "./protocol";

type Address = Pick<Receipt, "slug" | "revision">;

// Inspect the actual server-rendered elements, not strings inside scripts,
// prose or other entries. The same check runs before switching generations.
export function addresses(html: string, tag: "article" | "a") {
  const found = new Map<string, string>();
  function visit(node: DefaultTreeAdapterMap["node"]) {
    if ("tagName" in node && node.tagName === tag) {
      const attr = (name: string) => node.attrs.find(a => a.name === name)?.value;
      const slug = attr("data-slug");
      if (slug) {
        const revision = attr("data-revision");
        if (!revision || found.has(slug) || (tag === "a" && attr("href") !== `/learning/${slug}`)) {
          throw Error("Invalid Learning log revision marker.");
        }
        found.set(slug, revision);
      }
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return found;
}

async function readPage(url: string) {
  const response = await fetch(url, {
    redirect: "error", cache: "no-store", headers: { "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status !== 200 || !response.body) throw Error("Page unavailable.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PAGE) {
      await reader.cancel();
      throw Error("Page too large.");
    }
    chunks.push(value);
  }
  return decodeUtf8(Buffer.concat(chunks));
}

export async function verify(origin: string, { slug, revision }: Address) {
  const index = `${origin}/learning`;
  const [page, list] = await Promise.all([readPage(`${index}/${slug}`), readPage(index)]);
  const detail = addresses(page, "article");
  if (detail.size !== 1 || detail.get(slug) !== revision || addresses(list, "a").get(slug) !== revision) {
    throw Error("The index and detail do not both show this revision.");
  }
}
