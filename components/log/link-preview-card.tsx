import { HStack, Stack, Text } from "@chakra-ui/react";
import { STAGE_GLYPH } from "@/lib/content/schema";
import type { SearchRecord } from "@/lib/search/types";
import { displayDate } from "./archive";

/**
 * gwern-lite hover preview: state glyph + title · excerpt · state/updated.
 * The card chrome (bg, border) lives on HoverCardContent; this is the body.
 */
export function LinkPreviewCard({ post }: { post: SearchRecord }) {
  return (
    <Stack gap={1.5}>
      <HStack gap={2} align="baseline">
        {post.stage && (
          <Text as="span" color={`state.${post.stage}`} fontFamily="mono" fontSize="sm" aria-hidden="true">
            {STAGE_GLYPH[post.stage]}
          </Text>
        )}
        <Text fontFamily="heading" fontSize="sm" color="text.body" lineClamp={2}>
          {post.title}
        </Text>
      </HStack>

      <Text fontSize="xs" color="text.meta" lineHeight={1.5} lineClamp={3}>
        {post.subtitle}
      </Text>

      <HStack gap={2} color="text.meta" fontFamily="mono" fontSize="xs">
        <Text as="span" color={`state.${post.stage}`}>[{post.stage}]</Text>
        {post.tended && <Text as="span">· updated {displayDate(post.tended)}</Text>}
      </HStack>
    </Stack>
  );
}
