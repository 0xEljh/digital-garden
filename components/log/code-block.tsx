import { Box, HStack, Card, Clipboard, Button } from "@chakra-ui/react";
import { MermaidDiagram } from "./mermaid-diagram";
import { useCodeHighlight } from "./code-highlight-context";
import {
  canonicalizeCode,
  isLineActive,
  splitCanonicalCode,
  validateLineRanges,
} from "@/lib/viz/code-lines";

interface CodeBlockProps {
  children: React.ReactElement<{ children: string | string[]; className?: string }>;
}

export const CodeBlock = ({ children }: CodeBlockProps) => {
  const rawCode = children.props.children;
  const codeString = canonicalizeCode(rawCode);
  const language = children.props.className?.match(/language-([A-Za-z0-9_-]+)/)?.[1] || "";
  const normalizedLanguage = language.toLowerCase();
  const activeRanges = useCodeHighlight();
  const linkedRanges = activeRanges ?? [];

  if (normalizedLanguage === "mermaid") {
    return <MermaidDiagram chart={codeString} />;
  }

  const linkedLines = activeRanges ? splitCanonicalCode(codeString) : null;
  if (activeRanges && linkedLines) {
    validateLineRanges(activeRanges, linkedLines.length);
  }

  return (
    <Card.Root
      overflow="hidden"
      variant="outline"
      my={4}
      bg="surface.panel"
      borderColor="edge.default"
      color="text.body"
    >
      <Card.Header py={2} px={4} bg="surface.raised" borderBottom="1px solid" borderColor="edge.muted">
        <HStack justifyContent="space-between">
          <Card.Title as="h4" fontFamily="heading" color="text.body">
            {language}
          </Card.Title>
          <ClipboardEntry value={codeString} />
        </HStack>
      </Card.Header>
      <Card.Body
        p={0}
        css={{
          code: {
            fontFamily: "var(--chakra-fonts-mono)",
            whiteSpace: "pre",
            fontSize: "0.875em",
          },
        }}
      >
        <Box
          as="pre"
          overflowX="auto"
          p={4}
          m={0}
          fontFamily="mono"
          bg="surface.page"
          color="text.body"
          css={{
            "&::-webkit-scrollbar": {
              height: "8px",
              borderRadius: "4px",
            },
            "&::-webkit-scrollbar-thumb": {
              backgroundColor: "var(--chakra-colors-edge-default)",
              borderRadius: "4px",
            },
          }}
        >
          <code>
            {linkedLines
              ? linkedLines.map((line, index) => {
                  const lineNumber = index + 1;
                  const active = isLineActive(lineNumber, linkedRanges);
                  return (
                    <Box
                      as="span"
                      key={lineNumber}
                      data-code-line={lineNumber}
                      data-active={active ? "true" : undefined}
                      display="block"
                      minH="1.5em"
                      mx={-4}
                      px={4}
                      borderLeft="3px solid"
                      borderColor={active ? "accent.emphasized" : "transparent"}
                      bg={active ? "accent.subtle" : "transparent"}
                      color={active ? "text.body" : "text.muted"}
                    >
                      {line || "\u00a0"}
                    </Box>
                  );
                })
              : children.props.children}
          </code>
        </Box>
      </Card.Body>
    </Card.Root>
  );
};

const ClipboardEntry = (props: { value: string }) => {
  return (
    <Clipboard.Root colorPalette="brand" value={props.value} timeout={1000}>
      <Clipboard.Trigger asChild>
        <Button variant="surface" size="sm">
          <Clipboard.Indicator />
          <Clipboard.CopyText />
        </Button>
      </Clipboard.Trigger>
    </Clipboard.Root>
  );
};
