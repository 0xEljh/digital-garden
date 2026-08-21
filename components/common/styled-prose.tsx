import type { BoxProps, ContainerProps } from "@chakra-ui/react";
import { Container } from "@chakra-ui/react";
import type { MDXComponents } from "mdx/types";
import { EntryLink } from "@/components/log/entry-link";
import { AnimatedHeading } from "@/components/animations/animated-heading";
import {
  CodeBlock,
  CaptionedImage,
  CaptionedVideo,
  Callout,
  Timeline,
  TimelineEntry,
  ElasticSlider,
  PaperPreview,
  GithubPreview,
  VariableEquation,
  LayerDiagram,
  Layer,
  LayerRow,
  InlineLatex,
  VarTooltip,
  MemoryComparison,
  BlockSparsityGrid,
  KernelWalkthrough,
  TiledMatmul,
} from "@/components/log/post-blocks";

interface StyledProseProps extends ContainerProps {
  children: React.ReactNode;
}

export const mdxComponents: MDXComponents = {
  h1: (p: Record<string, unknown>) => <AnimatedHeading level={1} {...p} />,
  h2: (p: Record<string, unknown>) => <AnimatedHeading level={2} {...p} />,
  h3: (p: Record<string, unknown>) => <AnimatedHeading level={3} {...p} />,
  pre: CodeBlock as React.ComponentType<BoxProps>,
  Callout: Callout as React.ComponentType<BoxProps>,
  CaptionedImage: CaptionedImage as React.ComponentType<BoxProps>,
  CaptionedVideo: CaptionedVideo as React.ComponentType<BoxProps>,
  Timeline: Timeline as React.ComponentType<BoxProps>,
  TimelineEntry: TimelineEntry as React.ComponentType<BoxProps>,
  ElasticSlider: ElasticSlider as React.ComponentType<BoxProps>,
  PaperPreview: PaperPreview as React.ComponentType<BoxProps>,
  GithubPreview: GithubPreview as React.ComponentType<BoxProps>,
  VariableEquation: VariableEquation as React.ComponentType<BoxProps>,
  LayerDiagram: LayerDiagram as React.ComponentType<BoxProps>,
  Layer: Layer as React.ComponentType<BoxProps>,
  LayerRow: LayerRow as React.ComponentType<BoxProps>,
  InlineLatex: InlineLatex as React.ComponentType<BoxProps>,
  VarTooltip: VarTooltip as React.ComponentType<BoxProps>,
  MemoryComparison: MemoryComparison as React.ComponentType<BoxProps>,
  BlockSparsityGrid: BlockSparsityGrid as React.ComponentType<BoxProps>,
  KernelWalkthrough: KernelWalkthrough as React.ComponentType<BoxProps>,
  TiledMatmul: TiledMatmul as React.ComponentType<BoxProps>,
  EntryLink: EntryLink as React.ComponentType<BoxProps>,
  a: (p: Record<string, unknown>) => <EntryLink {...p} />,
};

export function StyledProse({ children, ...props }: StyledProseProps) {

  return (
    <Container
      mx="auto"
      // Both consumers (post page, portfolio panel) already pad horizontally;
      // Container's default px would double-indent the prose relative to the
      // title/meta block above it.
      px="0"
      css={{
        /* headings */
        "& h1": {
          fontFamily: "var(--chakra-fonts-heading)",
          fontSize: "clamp(2rem, 6vw, 2.75rem)",
          marginTop: "3rem",
          marginBottom: "1rem",
          color: "gray.50",
        },
        "& h2": {
          fontFamily: "var(--chakra-fonts-heading)",
          fontSize: "clamp(1.5rem, 4.5vw, 2.25rem)",
          marginTop: "2.5rem",
          marginBottom: "1rem",
          color: "gray.50",
        },
        "& h3": {
          fontFamily: "var(--chakra-fonts-heading)",
          fontSize: "clamp(1.25rem, 3.5vw, 1.625rem)",
          marginTop: "2rem",
          marginBottom: "0.75rem",
          color: "gray.50",
        },
        /* body text */
        "& p, & li": {
          fontSize: "clamp(1rem, 2.5vw, 1.125rem)",
          lineHeight: 1.75,
          // fontWeight: "50",
        },
        "& ul, & ol": {
          paddingInlineStart: "2rem",
          marginY: "1rem",
        },
        /* list styling */
        "& ul": {
          listStyleType: "disc",
          "& ul": {
            listStyleType: "circle",
            "& ul": {
              listStyleType: "square",
            },
          },
        },
        "& ol": {
          listStyleType: "decimal",
          "& ol": {
            listStyleType: "lower-alpha",
            "& ol": {
              listStyleType: "lower-roman",
            },
          },
        },
        "& table": {
          width: "100%",
          borderCollapse: "collapse",
          marginTop: "1.5rem",
          marginBottom: "1.5rem",
          fontSize: "clamp(0.95rem, 2.3vw, 1.05rem)",
        },
        "& th, & td": {
          border: "1px solid var(--chakra-colors-gray-700)",
          padding: "0.5rem 0.75rem",
          verticalAlign: "top",
        },
        "& thead th": {
          background: "rgba(255, 255, 255, 0.05)",
          color: "var(--chakra-colors-gray-100)",
          fontFamily: "var(--chakra-fonts-mono)",
          letterSpacing: "0.02em",
          textAlign: "left",
        },
        "& tbody tr:nth-of-type(odd)": {
          background: "rgba(255, 255, 255, 0.02)",
        },
        "& table code": {
          fontSize: "0.95em",
        },
        "& blockquote": {
          borderLeft: "4px solid",
          borderColor: "accent",
          paddingInlineStart: "1rem",
          color: "text.muted",
          fontStyle: "italic",
          marginY: "1.5rem",
        },
        /* KaTeX block fix: tall glyphs overflow the line box by a few px, and
           overflow-x:auto forces overflow-y to auto too — so without the
           padding + hidden-y, every equation becomes a vertical scroll
           container (stray scrollbars, trackpad wiggle). */
        "& .katex-display": {
          overflowX: "auto",
          overflowY: "hidden",
          paddingBlock: "0.5em",
          marginY: "1rem",
        },
      }}
      {...props}
      color="gray.300"
      fontFamily="body"
      fontWeight="400"
    >
      {children}
    </Container>
  );
}
