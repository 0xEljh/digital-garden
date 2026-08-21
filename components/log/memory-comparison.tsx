import { useId } from "react";
import { Box, Flex, Grid, Stack, Text } from "@chakra-ui/react";
import { CCE_MEMORY_EVIDENCE } from "@/lib/viz/cce-evidence";

const ROWS = [
  {
    label: "Baseline loss + gradient",
    value: CCE_MEMORY_EVIDENCE.baselineLossGradientBytes,
    display: "28 GB",
    tone: "edge.default",
  },
  {
    label: "Baseline loss",
    value: CCE_MEMORY_EVIDENCE.baselineLossBytes,
    display: "24 GB",
    tone: "spike",
  },
  {
    label: "Cut Cross Entropy",
    value: CCE_MEMORY_EVIDENCE.cceLossBytes,
    display: "1 MB",
    tone: "accent.emphasized",
  },
] as const;

const MIN_VALUE = CCE_MEMORY_EVIDENCE.cceLossBytes;
const MAX_VALUE = CCE_MEMORY_EVIDENCE.baselineLossGradientBytes;

function logScaleWidth(value: number): number {
  const range = Math.log10(MAX_VALUE) - Math.log10(MIN_VALUE);
  return 8 + ((Math.log10(value) - Math.log10(MIN_VALUE)) / range) * 92;
}

export function MemoryComparison() {
  const titleId = useId();

  return (
    <Box
      as="figure"
      data-viz="memory-comparison"
      my={6}
      p={{ base: 4, md: 5 }}
      rounded="lg"
      border="1px solid"
      borderColor="edge.default"
      bg="surface.panel"
      color="text.body"
      aria-labelledby={titleId}
    >
      <Flex justify="space-between" align="baseline" gap={4} wrap="wrap" mb={5}>
        <Box>
          <Text id={titleId} as="h4" fontFamily="heading" fontSize="lg">
            Loss-memory footprint
          </Text>
          <Text color="text.muted" fontSize="sm">
            Gemma 2 (2B), paper-reported training setting
          </Text>
        </Box>
        <Text fontFamily="mono" fontSize="xs" color="text.meta">
          LOG SCALE
        </Text>
      </Flex>

      <Stack gap={4}>
        {ROWS.map((row) => (
          <Grid
            key={row.label}
            templateColumns={{ base: "minmax(0, 1fr) auto", sm: "9rem minmax(0, 1fr) 4rem" }}
            gap={{ base: 1, sm: 3 }}
            alignItems="center"
          >
            <Text
              fontFamily="mono"
              fontSize="sm"
              color="text.muted"
              gridColumn={{ base: "1 / -1", sm: "auto" }}
            >
              {row.label}
            </Text>
            <Box h="0.8rem" rounded="full" bg="surface.raised" overflow="hidden">
              <Box
                h="full"
                width={`${logScaleWidth(row.value)}%`}
                bg={row.tone}
                rounded="full"
              />
            </Box>
            <Text fontFamily="mono" fontSize="sm" fontWeight="bold" textAlign={{ sm: "right" }}>
              {row.display}
            </Text>
          </Grid>
        ))}
      </Stack>

      <Text as="figcaption" mt={4} color="text.meta" fontSize="xs" lineHeight="1.6">
        Bar lengths use a logarithmic scale so the 1 MB CCE allocation remains visible beside
        gigabyte-scale baselines. Values are measured peak allocations from Table 1 of the CCE
        paper; &quot;loss + gradient&quot; can reuse intermediate buffers and is not the sum of both peaks.
      </Text>
    </Box>
  );
}
