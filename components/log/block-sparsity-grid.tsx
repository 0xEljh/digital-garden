import { useId, useState } from "react";
import { Box, Button, Flex, Grid, Stack, Text } from "@chakra-ui/react";
import { ElasticSlider } from "./elastic-slider";
import { CCE_SPARSITY_EVIDENCE } from "@/lib/viz/cce-evidence";
import {
  CCE_SPARSITY_FIXTURE,
  countSkippableBlocks,
  isBlockSkippable,
} from "@/lib/viz/sparsity";

const PAPER_EXPONENT = -12;

export function BlockSparsityGrid() {
  const titleId = useId();
  const [filterExponent, setFilterExponent] = useState(PAPER_EXPONENT);
  const [sorted, setSorted] = useState(true);
  const threshold = 2 ** filterExponent;
  const columnOrder = sorted
    ? CCE_SPARSITY_FIXTURE.vocabularyPermutation
    : CCE_SPARSITY_FIXTURE.blockMaxima[0].map((_, index) => index);
  const ordered = CCE_SPARSITY_FIXTURE.blockMaxima.map((row) =>
    columnOrder.map((column) => row[column]),
  );
  const skipped = countSkippableBlocks(ordered, threshold);
  const total = ordered.length * ordered[0].length;

  return (
    <Box
      as="figure"
      data-viz="block-sparsity-grid"
      data-filter-exponent={filterExponent}
      data-vocabulary-order={sorted ? "sorted" : "original"}
      my={8}
      p={{ base: 4, md: 5 }}
      rounded="lg"
      border="1px solid"
      borderColor="edge.default"
      bg="surface.panel"
      color="text.body"
      aria-labelledby={titleId}
    >
      <Flex justify="space-between" align="start" gap={4} wrap="wrap">
        <Box>
          <Text id={titleId} as="h4" fontFamily="heading" fontSize="lg">
            When can CCE skip a block?
          </Text>
          <Text color="text.muted" fontSize="sm" maxW="42rem">
            Every square represents the maximum magnitude in one illustrative 128 x 128
            token-by-vocabulary block.
          </Text>
        </Box>
        <Button
          size="sm"
          variant="outline"
          minH="44px"
          onClick={() => setSorted((value) => !value)}
          aria-pressed={sorted}
        >
          Vocabulary: {sorted ? "sorted" : "original"}
        </Button>
      </Flex>

      <Grid templateColumns={{ base: "1fr", md: "minmax(0, 1.4fr) minmax(15rem, 0.8fr)" }} gap={6} mt={6}>
        <Stack gap={4} minW={0}>
          <Box
            role="img"
            aria-label={`${skipped} of ${total} blocks are skipped in this illustration at threshold 2 to the ${filterExponent}. Vocabulary order is ${sorted ? "sorted" : "original"}.`}
          >
            <Grid templateColumns={`repeat(${ordered[0].length}, minmax(0, 1fr))`} gap={1.5}>
              {ordered.flatMap((row, rowIndex) =>
                row.map((maximum, columnIndex) => {
                  const skippable = isBlockSkippable(maximum, threshold);
                  return (
                    <Box
                      key={`${rowIndex}-${columnOrder[columnIndex]}`}
                      data-block-id={`${rowIndex}-${columnOrder[columnIndex]}`}
                      data-block-state={skippable ? "skipped" : "retained"}
                      aspectRatio="1"
                      minW={0}
                      display="grid"
                      placeItems="center"
                      rounded="sm"
                      border="1px solid"
                      borderColor={skippable ? "edge.muted" : "accent.border"}
                      bg={skippable ? "surface.raised" : "accent.subtle"}
                      color={skippable ? "text.meta" : "accent.emphasized"}
                      fontFamily="mono"
                      fontWeight="bold"
                      fontSize={{ base: "xs", md: "sm" }}
                      title={`Block maximum ${maximum}; ${skippable ? "skipped" : "retained"}`}
                      aria-hidden="true"
                    >
                      {skippable ? "x" : "+"}
                    </Box>
                  );
                }),
              )}
            </Grid>
          </Box>

          <Flex justify="space-between" gap={3} wrap="wrap" fontFamily="mono" fontSize="xs">
            <Text color="text.muted">x below threshold: skipped</Text>
            <Text color="accent.emphasized">+ retained for matmul</Text>
          </Flex>

          <ElasticSlider
            value={filterExponent}
            min={-16}
            max={-4}
            step={1}
            label="Filtering threshold exponent"
            onValueChange={setFilterExponent}
            formatValue={(value) =>
              `2^${value} = ${(2 ** value).toExponential(3)}`
            }
            width="100%"
          />
          <Flex justify="space-between" gap={3} wrap="wrap" fontFamily="mono" fontSize="xs">
            <Text color={filterExponent === PAPER_EXPONENT ? "accent.emphasized" : "text.meta"}>
              Paper setting: 2^-12
            </Text>
            <Text data-skip-readout color="text.body" fontWeight="bold">
              {skipped}/{total} blocks skipped in this illustration
            </Text>
          </Flex>
        </Stack>

        <Stack gap={3}>
          <EvidenceStat value="<0.02%" label="nonzero softmax elements" />
          <EvidenceStat value="~50" label="rank where probability falls below threshold" />
          <Box p={3} rounded="md" border="1px solid" borderColor="edge.muted" bg="surface.raised">
            <Text fontFamily="mono" fontSize="xs" color="text.meta" mb={2}>
              GEMMA 2 2B GRADIENT TIME
            </Text>
            <Timing label="CCE" value={CCE_SPARSITY_EVIDENCE.gradientMs.cce} />
            <Timing label="No vocabulary sort" value={CCE_SPARSITY_EVIDENCE.gradientMs.noVocabularySort} />
            <Timing label="No gradient filter" value={CCE_SPARSITY_EVIDENCE.gradientMs.noGradientFilter} />
          </Box>
        </Stack>
      </Grid>

      <Text as="figcaption" mt={5} color="text.meta" fontSize="xs" lineHeight="1.6">
        Paper facts are shown at right. The grid is a deterministic teaching fixture, not a
        measured CCE block mask; the paper reports element density, approximate rank, and timing,
        but no skipped-block percentage. Autotuning may also choose block sizes other than 128 x 128.
      </Text>
    </Box>
  );
}

function EvidenceStat({ value, label }: { value: string; label: string }) {
  return (
    <Box p={3} rounded="md" border="1px solid" borderColor="edge.muted" bg="surface.raised">
      <Text fontFamily="mono" fontSize="xl" color="accent.emphasized" fontWeight="bold">
        {value}
      </Text>
      <Text color="text.muted" fontSize="sm">
        {label}
      </Text>
    </Box>
  );
}

function Timing({ label, value }: { label: string; value: number }) {
  return (
    <Flex justify="space-between" gap={4} fontFamily="mono" fontSize="sm" py={0.5}>
      <Text color="text.muted">{label}</Text>
      <Text color="text.body" fontWeight="bold">{value} ms</Text>
    </Flex>
  );
}
