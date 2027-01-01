import { parse, type DefaultTreeAdapterMap } from "parse5";
import { decodeUtf8, MAX_PAGE, type Receipt } from "./protocol";

type Address = Pick<Receipt, "slug" | "revision">;

// Only report locally generated diagnostics, never response content or fetch errors.
export class VerificationError extends Error {}

// Inspect the actual server-rendered elements, not strings inside scripts,
// prose or other entries. The same check runs before switching generations.
export function addresses(html: string, tag: "garden-entry" | "a") {
  const found = new Map<string, string>();
  function visit(node: DefaultTreeAdapterMap["node"]) {
    if ("tagName" in node && node.tagName === tag) {
      const attr = (name: string) => node.attrs.find(a => a.name === name)?.value;
      const slug = attr("data-slug");
      if (slug) {
        const revision = attr("data-revision");
        if (!revision || found.has(slug) || (tag === "a" && attr("href") !== `/learning/${slug}`)) {
          throw new VerificationError("Invalid Learning log revision marker.");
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
  // Accept parameters, but not a second media type folded into the header.
  const type = response.headers.get("Content-Type") ?? "";
  if (response.status !== 200 || !/^text\/html[ \t]*(?:;[^,]*)?$/i.test(type)) {
    await response.body?.cancel();
    if (response.status !== 200) throw new VerificationError(`Expected HTTP 200, got ${response.status}.`);
    throw new VerificationError("Expected Content-Type: text/html.");
  }
  if (!response.body) throw new VerificationError("Empty response.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PAGE) {
      await reader.cancel();
      throw new VerificationError("Page too large.");
    }
    chunks.push(value);
  }
  return decodeUtf8(Buffer.concat(chunks));
}

export async function verify(origin: string, { slug, revision }: Address) {
  const index = `${origin}/learning`;
  async function check(view: "detail" | "index") {
    const detail = view === "detail";
    try {
      const page = await readPage(detail ? `${index}/${slug}` : index);
      const markers = addresses(page, detail ? "garden-entry" : "a");
      if ((detail && markers.size !== 1) || markers.get(slug) !== revision) {
        return `${view}: Missing or different revision.`;
      }
    } catch (error) {
      const reason = error instanceof VerificationError ? error.message
        : "Could not read the page. Check connectivity, redirects and UTF-8 encoding.";
      return `${view}: ${reason}`;
    }
  }
  const failures = (await Promise.all([check("detail"), check("index")])).filter(Boolean);
  if (failures.length) throw new VerificationError(failures.join(" "));
}
