import type { NextApiRequest, NextApiResponse } from "next";
import { parseArxivAtom } from "@/lib/utils/arxiv";
import { sendPreview } from "@/lib/utils/preview";

export interface PaperPreviewData {
  title: string;
  authors: string;
  year: number | null;
  abstract: string;
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const { arxivId } = req.query;
  if (typeof arxivId !== "string" || !arxivId) {
    return res.status(400).json({ error: "arxivId is required" });
  }
  // arXiv's own export API — the Semantic Scholar unauthenticated pool 429s on
  // the burst of parallel preview fetches a single page load produces.
  return sendPreview<PaperPreviewData>(
    res,
    `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}&max_results=1`,
    {},
    async (response) => {
      const paper = parseArxivAtom(await response.text());
      return paper && {
        ...paper,
        authors: paper.authors.slice(0, 3).join(", ") + (paper.authors.length > 3 ? " et al." : ""),
      };
    },
  );
}
