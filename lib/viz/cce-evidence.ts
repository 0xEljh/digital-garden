export const CCE_SPARSITY_EVIDENCE = {
  gradientMs: {
    cce: 100,
    noVocabularySort: 115,
    noGradientFilter: 314,
  },
} as const;

export const CCE_MEMORY_EVIDENCE = {
  baselineLossGradientBytes: 28e9,
  baselineLossBytes: 24e9,
  cceLossBytes: 1e6,
} as const;
