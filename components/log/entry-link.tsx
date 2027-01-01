import { ClientOnly, Text, type LinkProps } from "@chakra-ui/react";
import { createContext, useContext } from "react";
import { Link } from "@/components/ui/link";
import { classifyHref } from "@/lib/links/classify";
import { STAGE_GLYPH } from "@/lib/content/schema";
import { SITE } from "@/lib/site";
import type { SearchRecord } from "@/lib/search/types";
import searchIndex from "@/lib/generated/search-index.json";
import { postHref, type View } from "./archive";
import { LinkPreviewCard } from "@/components/log/link-preview-card";
import {
  HoverCardContent,
  HoverCardRoot,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

/** Only the post reader supplies an origin; other prose keeps its authored links. */
export const ReaderOrigin = createContext<{ view: View; topic: string } | null>(null);

const POSTS = new Map(
  (searchIndex.records as SearchRecord[])
    .filter((record) => record.type === "post")
    .map((record) => [record.url, record]),
);

/** Shared prose-link look: accent, never underlined (underlines fight the
 *  display faces); hover brightens the color instead of decorating the text. */
export const proseLink = {
  color: "accent",
  fontWeight: "medium",
  textDecoration: "none",
  transition: "color 0.15s ease",
  _hover: { color: "accent.emphasized", textDecoration: "none" },
} as const;

/**
 * The MDX `a` renderer. Internal post links carry the target's stage glyph and
 * a hover preview; its absence is the external cue, so external links need no
 * marker and just open in a new tab.
 */
export function EntryLink({ href, children, ...rest }: LinkProps) {
  const origin = useContext(ReaderOrigin);
  const link = classifyHref(href, SITE.url);
  const post = link.kind === "post" ? POSTS.get(`/posts/${link.slug}`) : undefined;
  if (link.kind !== "post" || !post?.stage) {
    return <Link href={href} {...proseLink} {...rest}>{children}</Link>;
  }

  const destination = origin && href && (origin.view === "observatory" || origin.topic)
    ? postHref(link.slug, origin.view, origin.topic, new URL(href, SITE.url))
    : href;
  return (
    <HoverCardRoot openDelay={180} closeDelay={120} positioning={{ placement: "top", gutter: 6 }}>
      <HoverCardTrigger asChild>
        <Link href={destination} {...proseLink} {...rest}>
          <Text as="span" color={`state.${post.stage}`} fontFamily="mono" mr="0.2em" aria-hidden="true">
            {STAGE_GLYPH[post.stage]}
          </Text>
          {children}
        </Link>
      </HoverCardTrigger>
      {/* A portal renders inline on the server, where a div would split the MDX paragraph. */}
      <ClientOnly>
        <HoverCardContent
          bg="surface.panel"
          borderWidth="1px"
          borderColor="accent.subtle"
          borderRadius="md"
          boxShadow="lg"
          maxW="320px"
          p={3}
        >
          <LinkPreviewCard post={post} />
        </HoverCardContent>
      </ClientOnly>
    </HoverCardRoot>
  );
}
