import { Tooltip as ChakraTooltip, Portal } from "@chakra-ui/react"
import type { ReactNode } from "react"

interface TooltipProps extends ChakraTooltip.RootProps {
  showArrow?: boolean
  content: ReactNode
  contentProps?: ChakraTooltip.ContentProps
}

export const Tooltip = ({ showArrow, children, content, contentProps, ...rest }: TooltipProps) => (
  <ChakraTooltip.Root {...rest}>
    <ChakraTooltip.Trigger asChild>{children}</ChakraTooltip.Trigger>
    <Portal>
      <ChakraTooltip.Positioner>
        <ChakraTooltip.Content
          {...contentProps}
          _open={{ _motionReduce: { animationName: "fade-in", transform: "none" } }}
          _closed={{ _motionReduce: { animationName: "fade-out", transform: "none" } }}
        >
          {showArrow && (
            <ChakraTooltip.Arrow>
              <ChakraTooltip.ArrowTip />
            </ChakraTooltip.Arrow>
          )}
          {content}
        </ChakraTooltip.Content>
      </ChakraTooltip.Positioner>
    </Portal>
  </ChakraTooltip.Root>
)
