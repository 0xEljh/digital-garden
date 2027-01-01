import React from "react";
import { Box, Stack, Text, type BoxProps } from "@chakra-ui/react";
import { Tooltip } from "@/components/ui/tooltip";
import { InlineLatex } from "./latex";

/** Text with $inline math$: odd segments sit between dollar signs. */
function renderTooltipText(input: string): React.ReactNode {
  return input.split("$").map((segment, i) =>
    i % 2
      ? <InlineLatex key={i} math={segment} />
      : <React.Fragment key={i}>{segment}</React.Fragment>
  );
}

export interface VarTooltipProps extends BoxProps {
  tooltip: string;
  children: React.ReactNode;
}

export function VarTooltip({ tooltip, children, ...spanProps }: VarTooltipProps) {
  const tooltipContent = (
    <Stack gap={1} maxW="320px" p={1}>
      <Text fontSize="xs" color="gray.300" lineHeight="tall">
        {renderTooltipText(tooltip)}
      </Text>
    </Stack>
  );

  return (
    <Tooltip
      content={tooltipContent}
      openDelay={200}
      closeDelay={100}
      showArrow
      contentProps={{
        bg: "gray.800",
        borderColor: "gray.700",
        borderWidth: "1px",
        rounded: "md",
        shadow: "lg",
        p: 2,
      }}
    >
      <Box
        as="span"
        cursor="help"
        textDecoration="underline"
        textDecorationStyle="dotted"
        textDecorationColor="gray.600"
        textUnderlineOffset="2px"
        {...spanProps}
      >
        {children}
      </Box>
    </Tooltip>
  );
}
