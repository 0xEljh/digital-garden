import { Text } from "@chakra-ui/react";

const FILLED_CHAR = "█";
const PARTIAL_CHARS = [" ", "░", "▒", "▓", "█"];
const EMPTY_CHAR = "░";

interface AsciiBarProps {
  /** Value between 0 and 100 (percentage) */
  value: number;
  /** Total character width of the bar */
  width?: number;
  /** Color of the filled portion */
  color?: string;
  /** Color of the empty portion */
  emptyColor?: string;
}

/**
 * Renders a single ASCII progress bar using block characters.
 * Uses partial-fill characters (░▒▓█) for sub-character precision.
 */
export const AsciiBar = ({
  value,
  width = 16,
  color = "data.dev",
  emptyColor = "data.rail",
}: AsciiBarProps) => {
  const clamped = Math.max(0, Math.min(100, value));
  const filledExact = (clamped / 100) * width;
  const filledFull = Math.floor(filledExact);
  const remainder = filledExact - filledFull;
  const partialIndex = Math.round(remainder * (PARTIAL_CHARS.length - 1));
  const emptyCount = width - filledFull - (partialIndex > 0 ? 1 : 0);

  const filledStr = FILLED_CHAR.repeat(filledFull);
  const partialStr = partialIndex > 0 ? PARTIAL_CHARS[partialIndex] : "";
  const emptyStr = EMPTY_CHAR.repeat(Math.max(0, emptyCount));

  return (
    <Text fontFamily="monospace" fontSize="xs" letterSpacing="0" lineHeight="1" whiteSpace="pre">
      <Text as="span" color={color}>{filledStr}{partialStr}</Text>
      <Text as="span" color={emptyColor}>{emptyStr}</Text>
    </Text>
  );
};
