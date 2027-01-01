import type { NextApiRequest, NextApiResponse } from "next";
import { sendPreview } from "@/lib/utils/preview";

export interface GithubPreviewData {
  description: string | null;
  stars: number;
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const { repo } = req.query;
  if (typeof repo !== "string" || !/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(repo)) {
    return res.status(400).json({ error: "repo must be owner/name" });
  }
  const token = process.env.GITHUB_TOKEN;
  return sendPreview<GithubPreviewData>(
    res,
    `https://api.github.com/repos/${repo}`,
    token ? { Authorization: `Bearer ${token}` } : {},
    async (response) => {
      const { description, stargazers_count } = await response.json();
      return { description, stars: stargazers_count };
    },
  );
}
