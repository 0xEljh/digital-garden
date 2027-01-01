import type { ReactNode } from "react";
import { Stack, Text } from "@chakra-ui/react";
import type { GithubPreviewData } from "@/pages/api/preview/github";
import { PreviewLink, usePreview } from "./preview-link";

const stars = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n);

export function GithubPreview({ repo, children }: { repo: string; children: ReactNode }) {
  const data = usePreview<GithubPreviewData>(`/api/preview/github?repo=${encodeURIComponent(repo)}`);
  return (
    <PreviewLink href={`https://github.com/${repo}`} content={
      <Stack gap={1} maxW="280px" p={1}>
        <Text fontWeight="bold" fontSize="sm" color="gray.100">{repo}</Text>
        {data?.description && (
          <Text fontSize="xs" color="gray.300" lineHeight="tall">{data.description}</Text>
        )}
        {data?.stars !== undefined && (
          <Text fontSize="xs" color="gray.400">★ {stars(data.stars)}</Text>
        )}
      </Stack>
    }>
      {children}
    </PreviewLink>
  );
}
