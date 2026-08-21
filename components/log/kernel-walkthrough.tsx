import { useEffect, useId, useState } from "react";
import { Box, Button, Flex, Grid, HStack, Stack, Text } from "@chakra-ui/react";
import { useAmbientMotion } from "@/components/animations/use-ambient-motion";
import { CodeHighlightProvider } from "./code-highlight-context";
import {
  advanceFrameIndex,
  CCE_KERNEL_PHASES,
  CCE_TILED_MATMUL_FRAMES,
  type KernelPhase,
  type TiledMatmulFrame,
} from "@/lib/viz/tiling";

const cvar = (name: string) => `var(--chakra-colors-${name})`;
const SVG_WIDTH = 720;
const SVG_HEIGHT = 390;

interface TiledMatmulProps {
  rows: number;
  columns: number;
  frame: TiledMatmulFrame;
}

interface KernelWalkthroughProps {
  rows?: number;
  columns?: number;
  frames?: readonly TiledMatmulFrame[];
  autoplay?: boolean;
  intervalMs?: number;
  children: React.ReactNode;
}

export function KernelWalkthrough({
  rows = 3,
  columns = 4,
  frames = CCE_TILED_MATMUL_FRAMES,
  autoplay = true,
  intervalMs = 1500,
  children,
}: KernelWalkthroughProps) {
  if (frames.length === 0) throw new Error("KernelWalkthrough requires at least one frame");
  if (frames.length % CCE_KERNEL_PHASES.length !== 0) {
    throw new Error("KernelWalkthrough frames must contain every phase for each tile");
  }

  const [activeIndex, setActiveIndex] = useState(0);
  const [manuallyPaused, setManuallyPaused] = useState(!autoplay);
  const { ref, active: ambientActive } = useAmbientMotion<HTMLDivElement>({
    enabled: autoplay && !manuallyPaused,
    threshold: 0.1,
  });
  const titleId = useId();
  const captionId = useId();
  const frame = frames[activeIndex] ?? frames[0];

  useEffect(() => {
    if (!ambientActive || frames.length < 2) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => advanceFrameIndex(index, frames.length));
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [ambientActive, frames.length, intervalMs]);

  const selectFrame = (index: number) => {
    setManuallyPaused(true);
    setActiveIndex((index + frames.length) % frames.length);
  };
  const tileStart = Math.floor(activeIndex / CCE_KERNEL_PHASES.length) * CCE_KERNEL_PHASES.length;

  return (
    <CodeHighlightProvider value={frame.codeLines}>
      <Box
        ref={ref}
        as="figure"
        data-viz="tiled-matmul"
        data-motion-id="kernel-viz.ambient"
        data-motion-state={ambientActive ? "active" : "static"}
        data-playback-state={manuallyPaused ? "paused" : ambientActive ? "playing" : "waiting"}
        data-active-step={activeIndex}
        my={8}
        p={{ base: 3, md: 5 }}
        rounded="lg"
        border="1px solid"
        borderColor="edge.default"
        bg="surface.panel"
        color="text.body"
        aria-labelledby={titleId}
        aria-describedby={captionId}
      >
        <Flex justify="space-between" align="baseline" gap={4} wrap="wrap" mb={4}>
          <Box>
            <Text id={titleId} as="h4" fontFamily="heading" fontSize="lg">
              A logit tile lives only long enough to update the log-sum-exp
            </Text>
            <Text color="text.muted" fontSize="sm">
              Tile {frame.tileIndex + 1} of {Math.ceil(frames.length / CCE_KERNEL_PHASES.length)}
              {" / "}{phaseLabel(frame.phase)}
            </Text>
          </Box>
          <Text fontFamily="mono" color="text.meta" fontSize="xs">
            STEP {activeIndex + 1}/{frames.length}
          </Text>
        </Flex>

        <Grid templateColumns={{ base: "minmax(0, 1fr)", lg: "minmax(0, 1.05fr) minmax(0, 0.95fr)" }} gap={5} alignItems="start">
          <Stack gap={3} minW={0}>
            <TiledMatmul rows={rows} columns={columns} frame={frame} />
            <Text minH={{ md: "3rem" }} color="text.muted" fontSize="sm" lineHeight="1.6">
              {frame.caption}
            </Text>

            <Flex gap={2} wrap="wrap" align="center">
              <Button
                minH="44px"
                size="sm"
                variant="outline"
                onClick={() => setManuallyPaused((value) => !value)}
                aria-label={manuallyPaused ? "Play kernel walkthrough" : "Pause kernel walkthrough"}
              >
                {manuallyPaused ? "Play" : "Pause"}
              </Button>
              <Button minH="44px" size="sm" variant="outline" onClick={() => selectFrame(activeIndex - 1)}>
                Previous
              </Button>
              <Button minH="44px" size="sm" variant="outline" onClick={() => selectFrame(activeIndex + 1)}>
                Next
              </Button>
            </Flex>

            <Box as="label" fontFamily="mono" fontSize="xs" color="text.meta">
              Walkthrough step
              <input
                type="range"
                aria-label="Walkthrough step"
                min={0}
                max={frames.length - 1}
                step={1}
                value={activeIndex}
                onChange={(event) => selectFrame(Number(event.currentTarget.value))}
                style={{
                  width: "100%",
                  height: "44px",
                  accentColor: "var(--chakra-colors-accent)",
                }}
              />
            </Box>

            <HStack gap={2} wrap="wrap" aria-label="Kernel phases">
              {CCE_KERNEL_PHASES.map((phase, phaseIndex) => {
                const frameIndex = tileStart + phaseIndex;
                return (
                  <Button
                    key={phase}
                    minH="44px"
                    size="xs"
                    variant={frame.phase === phase ? "solid" : "ghost"}
                    aria-current={frame.phase === phase ? "step" : undefined}
                    onClick={() => selectFrame(frameIndex)}
                  >
                    {phaseLabel(phase)}
                  </Button>
                );
              })}
            </HStack>
          </Stack>

          <Box minW={0} data-linked-code>
            {children}
          </Box>
        </Grid>

        <Text id={captionId} as="figcaption" mt={4} color="text.meta" fontSize="xs" lineHeight="1.6">
          The visual values are deterministic teaching fixtures. The source at right is the post&apos;s
          Triton excerpt; highlighted lines and the diagram are driven by the same frame.
        </Text>
      </Box>
    </CodeHighlightProvider>
  );
}

export function TiledMatmul({ rows, columns, frame }: TiledMatmulProps) {
  const tileWidth = 72;
  const tileHeight = 52;
  const gap = 8;
  const originX = 46;
  const originY = 88;
  const activeSlot = frame.tileIndex % (rows * columns);
  const lockHeld = frame.phase === "merge-lse" || frame.phase === "release-lock";
  const merged = frame.phase === "merge-lse" || frame.phase === "release-lock";

  return (
    <svg
      viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
      width="100%"
      style={{ height: "auto", display: "block" }}
      role="img"
      aria-label={frame.caption}
    >
      <title>{frame.caption}</title>
      <rect width={SVG_WIDTH} height={SVG_HEIGHT} rx="14" fill={cvar("surface-page")} />

      <text x={originX} y="42" fill={cvar("text-body")} style={{ fontFamily: "var(--chakra-fonts-heading)", fontSize: 18 }}>
        transient logits in SRAM
      </text>
      <text x={originX} y="64" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 11 }}>
        token blocks x vocabulary blocks
      </text>

      {Array.from({ length: rows * columns }, (_, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        const active = index === activeSlot;
        const discarded = active && frame.phase === "release-lock";
        return (
          <g key={index} opacity={discarded ? 0.38 : 1}>
            <rect
              x={originX + column * (tileWidth + gap)}
              y={originY + row * (tileHeight + gap)}
              width={tileWidth}
              height={tileHeight}
              rx="6"
              fill={cvar(active ? "accent-subtle" : "surface-raised")}
              stroke={cvar(active ? "accent-emphasized" : "edge-muted")}
              strokeWidth={active ? 3 : 1}
              strokeDasharray={discarded ? "5 4" : undefined}
            />
            {active && (
              <text
                x={originX + column * (tileWidth + gap) + tileWidth / 2}
                y={originY + row * (tileHeight + gap) + tileHeight / 2 + 4}
                textAnchor="middle"
                fill={cvar("accent-emphasized")}
                style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 11, fontWeight: 700 }}
              >
                {discarded ? "discard" : `tile ${frame.tileIndex + 1}`}
              </text>
            )}
          </g>
        );
      })}

      <path
        d="M 380 168 C 425 168, 425 126, 468 126"
        fill="none"
        stroke={cvar("accent-muted")}
        strokeWidth="2"
        strokeDasharray="6 5"
      />
      <text x="408" y="154" textAnchor="middle" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 10 }}>
        partial {frame.partialLse.toFixed(2)}
      </text>

      <rect
        x="468"
        y="88"
        width="92"
        height="76"
        rx="8"
        fill={cvar(lockHeld ? "accent-subtle" : "surface-raised")}
        stroke={cvar(lockHeld ? "accent-emphasized" : "edge-default")}
        strokeWidth="2"
      />
      <text x="514" y="116" textAnchor="middle" fill={cvar("text-body")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 12, fontWeight: 700 }}>
        {lockHeld ? "LOCKED" : "LOCK"}
      </text>
      <text x="514" y="140" textAnchor="middle" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 10 }}>
        {frame.phase === "acquire-lock" ? "atomic_cas" : frame.phase === "release-lock" ? "atomic_xchg" : "one writer"}
      </text>

      <path d="M 560 126 L 596 126" stroke={cvar(merged ? "accent-emphasized" : "edge-default")} strokeWidth="2" />
      <rect x="596" y="70" width="94" height="112" rx="8" fill={cvar("surface-raised")} stroke={cvar(merged ? "accent-emphasized" : "edge-default")} strokeWidth="2" />
      <text x="643" y="101" textAnchor="middle" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 10 }}>
        HBM
      </text>
      <text x="643" y="125" textAnchor="middle" fill={cvar("text-body")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 12, fontWeight: 700 }}>
        global LSE
      </text>
      <text x="643" y="151" textAnchor="middle" fill={cvar("accent-emphasized")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 16, fontWeight: 700 }}>
        {Number.isFinite(frame.globalLse) ? frame.globalLse.toFixed(2) : "-inf"}
      </text>

      <line x1="46" y1="306" x2="690" y2="306" stroke={cvar("edge-muted")} />
      <text x="46" y="335" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 11 }}>
        SRAM: one tile, immediately reduced and discarded
      </text>
      <text x="46" y="357" fill={cvar("text-meta")} style={{ fontFamily: "var(--chakra-fonts-mono)", fontSize: 11 }}>
        HBM: only the O(B) running log-sum-exp survives
      </text>
    </svg>
  );
}

function phaseLabel(phase: KernelPhase): string {
  switch (phase) {
    case "partial-lse":
      return "Partial log-sum-exp";
    case "acquire-lock":
      return "Acquire lock";
    case "merge-lse":
      return "Merge log-sum-exp";
    case "release-lock":
      return "Release";
  }
}
