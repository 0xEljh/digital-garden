import type { NextApiResponse } from "next";

const DAY = 24 * 60 * 60 * 1000;
const cache = new Map<string, { data: unknown; expires: number }>();

/** Fetch third-party metadata, caching successes for a day here and downstream. */
export async function sendPreview<T>(
  res: NextApiResponse,
  url: string,
  headers: Record<string, string>,
  parse: (response: Response) => Promise<T | null>,
) {
  let hit = cache.get(url);
  if (!hit || hit.expires < Date.now()) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "expedition-log/1.0", ...headers } });
      const data = response.ok ? await parse(response) : null;
      if (!data) {
        console.error(`Preview failed: ${response.status} ${url}`);
        return res.status(response.ok || response.status === 404 ? 404 : 502).json({ error: "Preview unavailable" });
      }
      hit = { data, expires: Date.now() + DAY };
      cache.set(url, hit);
    } catch (error) {
      console.error(`Preview failed: ${url}`, error);
      return res.status(502).json({ error: "Preview unavailable" });
    }
  }
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return res.status(200).json(hit.data);
}
