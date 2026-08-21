export interface SparsityFixture {
  blockMaxima: readonly (readonly number[])[];
  vocabularyPermutation: readonly number[];
}

export const CCE_SPARSITY_FIXTURE = {
  blockMaxima: [
    [8e-4, 1e-5, 6e-4, 2e-5, 5e-4, 3e-5, 4e-4, 4e-5],
    [7e-4, 4e-5, 5e-4, 1e-5, 3e-4, 2e-5, 9e-4, 3e-5],
    [4e-4, 3e-5, 8e-4, 2e-5, 6e-4, 4e-5, 5e-4, 1e-5],
    [9e-4, 2e-5, 7e-4, 3e-5, 4e-4, 1e-5, 6e-4, 4e-5],
  ],
  vocabularyPermutation: [0, 2, 4, 6, 1, 3, 5, 7],
} as const satisfies SparsityFixture;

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

export function applyVocabularyPermutation(
  blockMaxima: readonly (readonly number[])[],
  permutation: readonly number[],
): number[][] {
  const columnCount = blockMaxima[0]?.length ?? 0;
  if (
    permutation.length !== columnCount ||
    new Set(permutation).size !== columnCount ||
    permutation.some((index) => index < 0 || index >= columnCount)
  ) {
    throw new Error("Vocabulary permutation must be a complete column bijection");
  }
  if (blockMaxima.some((row) => row.length !== columnCount)) {
    throw new Error("Sparsity rows must have equal lengths");
  }

  return blockMaxima.map((row) => permutation.map((index) => row[index]));
}

export function invertPermutation(permutation: readonly number[]): number[] {
  const inverse = Array<number>(permutation.length);
  for (let sortedIndex = 0; sortedIndex < permutation.length; sortedIndex += 1) {
    inverse[permutation[sortedIndex]] = sortedIndex;
  }
  return inverse;
}

export function longestSkippableRun(
  blockMaxima: readonly (readonly number[])[],
  threshold: number,
): number {
  let longest = 0;

  for (const row of blockMaxima) {
    let current = 0;
    for (const maximum of row) {
      current = isBlockSkippable(maximum, threshold) ? current + 1 : 0;
      longest = Math.max(longest, current);
    }
  }

  return longest;
}
