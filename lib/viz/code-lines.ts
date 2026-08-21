export interface LineRange {
  from: number;
  to: number;
}

export function canonicalizeCode(rawCode: string | string[]): string {
  return (Array.isArray(rawCode) ? rawCode.join("") : rawCode).trim();
}

export function splitCanonicalCode(code: string): string[] {
  return code.split("\n");
}

export function validateLineRanges(
  ranges: readonly LineRange[],
  lineCount: number,
): void {
  let previousEnd = 0;

  for (const { from, to } of ranges) {
    if (from < 1 || to < 1) {
      throw new Error("Code ranges are one-indexed");
    }
    if (from > to) {
      throw new Error(`Code range ${from}-${to} is reversed`);
    }
    if (to > lineCount) {
      throw new Error(`Code range ${from}-${to} exceeds ${lineCount} lines`);
    }
    if (from <= previousEnd) {
      throw new Error(`Code range ${from}-${to} is unordered or overlapping`);
    }
    previousEnd = to;
  }
}

export function isLineActive(
  line: number,
  ranges: readonly LineRange[],
): boolean {
  return ranges.some(({ from, to }) => line >= from && line <= to);
}
