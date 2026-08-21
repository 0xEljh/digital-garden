import { validateLineRanges, type LineRange } from "./code-lines";

export const CCE_KERNEL_PHASES = [
  "partial-lse",
  "acquire-lock",
  "merge-lse",
  "release-lock",
] as const;

export type KernelPhase = (typeof CCE_KERNEL_PHASES)[number];

export interface TiledMatmulFrame {
  tileIndex: number;
  phase: KernelPhase;
  partialLse: number;
  globalLse: number;
  caption: string;
  codeLines: readonly LineRange[];
}

export const CCE_PARTIAL_LSE_VALUES = [2.7, 3.1, 2.4] as const;

const PHASE_CODE_LINES: Record<KernelPhase, readonly LineRange[]> = {
  "partial-lse": [{ from: 1, to: 3 }],
  "acquire-lock": [{ from: 7, to: 9 }],
  "merge-lse": [{ from: 11, to: 13 }],
  "release-lock": [{ from: 15, to: 16 }],
};

export function logaddexp(left: number, right: number): number {
  if (left === Number.NEGATIVE_INFINITY) return right;
  if (right === Number.NEGATIVE_INFINITY) return left;

  const maximum = Math.max(left, right);
  return maximum + Math.log(Math.exp(left - maximum) + Math.exp(right - maximum));
}

function phaseCaption(
  phase: KernelPhase,
  tileIndex: number,
  partialLse: number,
  globalLse: number,
): string {
  const tile = `Tile ${tileIndex + 1}`;

  switch (phase) {
    case "partial-lse":
      return `${tile} reduces its transient logits to partial log-sum-exp ${partialLse.toFixed(2)}.`;
    case "acquire-lock":
      return `${tile} waits for exclusive access to the per-token global log-sum-exp.`;
    case "merge-lse":
      return `${tile} merges with logaddexp; the running global log-sum-exp becomes ${globalLse.toFixed(2)}.`;
    case "release-lock":
      return `${tile} releases the lock and discards its SRAM logit tile.`;
  }
}

export function buildTiledMatmulFrames(
  partialLses: readonly number[],
): TiledMatmulFrame[] {
  const frames: TiledMatmulFrame[] = [];
  let runningGlobal = Number.NEGATIVE_INFINITY;

  partialLses.forEach((partialLse, tileIndex) => {
    const mergedGlobal = logaddexp(runningGlobal, partialLse);

    for (const phase of CCE_KERNEL_PHASES) {
      const globalLse =
        phase === "merge-lse" || phase === "release-lock"
          ? mergedGlobal
          : runningGlobal;
      frames.push({
        tileIndex,
        phase,
        partialLse,
        globalLse,
        caption: phaseCaption(phase, tileIndex, partialLse, globalLse),
        codeLines: PHASE_CODE_LINES[phase],
      });
    }

    runningGlobal = mergedGlobal;
  });

  return frames;
}

export function validateFrameCodeRanges(
  frames: readonly TiledMatmulFrame[],
  lineCount: number,
): void {
  for (const frame of frames) {
    validateLineRanges(frame.codeLines, lineCount);
  }
}

export function advanceFrameIndex(index: number, frameCount: number): number {
  if (frameCount < 1) throw new Error("A walkthrough requires at least one frame");
  return (index + 1) % frameCount;
}

export const CCE_TILED_MATMUL_FRAMES = buildTiledMatmulFrames(
  CCE_PARTIAL_LSE_VALUES,
);
