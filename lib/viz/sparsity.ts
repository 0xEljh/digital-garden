export const CCE_SPARSITY_FIXTURE = {
  blockMaxima: [
    [8e-4, 1e-5, 6e-4, 2e-5, 5e-4, 3e-5, 4e-4, 4e-5],
    [7e-4, 4e-5, 5e-4, 1e-5, 3e-4, 2e-5, 9e-4, 3e-5],
    [4e-4, 3e-5, 8e-4, 2e-5, 6e-4, 4e-5, 5e-4, 1e-5],
    [9e-4, 2e-5, 7e-4, 3e-5, 4e-4, 1e-5, 6e-4, 4e-5],
  ],
  vocabularyPermutation: [0, 2, 4, 6, 1, 3, 5, 7],
} as const;

export function isBlockSkippable(maximum: number, threshold: number): boolean {
  return maximum < threshold;
}

export function countSkippableBlocks(
  blockMaxima: readonly (readonly number[])[],
  threshold: number,
): number {
  return blockMaxima.reduce(
    (total, row) =>
      total + row.filter((maximum) => isBlockSkippable(maximum, threshold)).length,
    0,
  );
}
