export interface SparsityEvidence {
  filterEps: number;
  nonZeroElementFractionUpperBound: number;
  thresholdRankApprox: number;
  gradientMs: {
    cce: number;
    noVocabularySort: number;
    noGradientFilter: number;
  };
}

export const CCE_SPARSITY_EVIDENCE = {
  filterEps: 2 ** -12,
  nonZeroElementFractionUpperBound: 0.0002,
  thresholdRankApprox: 50,
  gradientMs: {
    cce: 100,
    noVocabularySort: 115,
    noGradientFilter: 314,
  },
} as const satisfies SparsityEvidence;

export const CCE_MEMORY_EVIDENCE = {
  baselineLossGradientBytes: 28e9,
  baselineLossBytes: 24e9,
  cceLossBytes: 1e6,
} as const;

export function logitTensorBytes(
  tokens: number,
  vocabulary: number,
  bytesPerElement: number,
): number {
  return tokens * vocabulary * bytesPerElement;
}
