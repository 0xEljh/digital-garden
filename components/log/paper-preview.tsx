import type { ReactNode } from "react";
import { Stack, Text } from "@chakra-ui/react";
import type { PaperPreviewData } from "@/pages/api/preview/paper";
import { PreviewLink, usePreview } from "./preview-link";

export function PaperPreview({ arxivId, children }: { arxivId: string; children: ReactNode }) {
  const data = usePreview<PaperPreviewData>(`/api/preview/paper?arxivId=${encodeURIComponent(arxivId)}`);
  return (
    <PreviewLink href={`https://arxiv.org/abs/${arxivId}`} content={
      <Stack gap={1} maxW="320px" p={1}>
        <Text fontWeight="bold" fontSize="sm" color="gray.100" lineHeight="short">
          {data?.title ?? arxivId}
        </Text>
        {data?.authors && (
          <Text fontSize="xs" color="gray.400">
            {data.authors}{data.year && ` (${data.year})`}
          </Text>
        )}
        {data?.abstract && (
          <Text fontSize="xs" color="gray.300" lineHeight="tall" lineClamp={5}>{data.abstract}</Text>
        )}
        <Text fontSize="xs" color="accent">arXiv:{arxivId}</Text>
      </Stack>
    }>
      {children}
    </PreviewLink>
  );
}
