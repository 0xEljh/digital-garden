import { HoverCard as ChakraHoverCard, Portal } from "@chakra-ui/react";

/** Portalled, positioned hover-card content. */
export const HoverCardContent = (props: ChakraHoverCard.ContentProps) => (
  <Portal>
    <ChakraHoverCard.Positioner>
      <ChakraHoverCard.Content
        {...props}
        _open={{ _motionReduce: { animationName: "fade-in", transform: "none" } }}
        _closed={{ _motionReduce: { animationName: "fade-out", transform: "none" } }}
      />
    </ChakraHoverCard.Positioner>
  </Portal>
);

export const HoverCardRoot = ChakraHoverCard.Root;
export const HoverCardTrigger = ChakraHoverCard.Trigger;
