import { useCallback, useEffect, useState } from "react";
import { Box } from "@chakra-ui/react";
import { FlickeringAsciiImage } from "./ascii-image";
import { ScrambleText } from "./scramble-text";
import { usePrefersReducedMotion } from "@/components/animations/use-prefers-reduced-motion";

/**
 * ASCII art that scrambles once after hydration, then flickers. The server
 * sends plain text, because the flicker markup adds a quarter to the page.
 */
export const HydratedFlickeringAsciiImage = ({ ascii, fontSize }: { ascii: string; fontSize: string }) => {
  const [stage, setStage] = useState<"plain" | "scramble" | "flicker">("plain");
  const prefersReducedMotion = usePrefersReducedMotion();
  const finish = useCallback(() => setStage("flicker"), []);

  useEffect(() => {
    const id = requestAnimationFrame(() => setStage(prefersReducedMotion ? "flicker" : "scramble"));
    return () => cancelAnimationFrame(id);
  }, [prefersReducedMotion]);

  const text = {
    as: "pre", "aria-hidden": true, fontFamily: "mono", whiteSpace: "pre", p: 4, color: "fg.muted", fontSize,
  } as const;
  const scrambling = stage === "scramble";

  return (
    <Box position="relative" width="fit-content">
      {stage === "plain" ? <Box {...text} overflow="auto">{ascii}</Box> : (
        <Box opacity={scrambling ? 0 : 1} transition="opacity 0.25s ease-out">
          <FlickeringAsciiImage ascii={ascii} fontSize={fontSize} ambientEnabled={!scrambling} />
        </Box>
      )}
      {scrambling && (
        <Box {...text} position="absolute" inset={0} pointerEvents="none" overflow="hidden">
          <ScrambleText text={ascii} onComplete={finish} />
        </Box>
      )}
    </Box>
  );
};
