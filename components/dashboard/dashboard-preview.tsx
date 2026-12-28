import { Heading, HStack, Stack, Text } from "@chakra-ui/react";
import { Link } from "@/components/ui/link";
import { AsciiBarList } from "@/components/ui/ascii-bar";
import type { DashboardPreviewData } from "@/lib/dashboard/read";

const formatHours = (hours: number): string => {
  if (hours < 1) {
    return `${Math.round(hours * 60)}m`;
  }
  return `${hours.toFixed(1)}h`;
};

interface DashboardPreviewProps {
  analyticsData: DashboardPreviewData;
}

export const DashboardPreview = ({ analyticsData: analytics }: DashboardPreviewProps) => {
  const topTools = analytics?.topTools ?? [];

  return (
    <Stack gap={4} w="full">
      <Heading size="md" fontFamily="heading" textAlign="left">
        status
      </Heading>

      <Stack
        gap={3}
        p={4}
        borderWidth="1px"
        borderColor="edge.muted"
        borderRadius="lg"
        bg="surface.panel"
      >
        <Stack gap={1} fontFamily="mono" fontSize="xs" color="fg.muted">
          <HStack gap={3} align="baseline">
            <Text color="text.meta" minW="5.5rem">operator</Text>
            <Text>0xEljh</Text>
          </HStack>
          <HStack gap={3} align="baseline">
            <Text color="text.meta" minW="5.5rem">class</Text>
            <Text>ai research · systems engineer</Text>
          </HStack>
          <HStack gap={3} align="baseline">
            <Text color="text.meta" minW="5.5rem">assignment</Text>
            <Text>startup ai lab</Text>
          </HStack>
        </Stack>

        {analytics && (
          <Text fontSize="xs" fontFamily="mono" color="text.meta">
            week ending {analytics.weekEnding} UTC
          </Text>
        )}

        {topTools.length > 0 && (
          <Stack gap={2}>
            <Text fontSize="xs" fontFamily="mono" color="text.meta">
              tools
            </Text>
            <AsciiBarList
              data={topTools}
              barWidth={10}
              color="data.dev"
              showValue={true}
              valueSuffix="%"
            />
          </Stack>
        )}

        <HStack justify="space-between" pt={1}>
          <Text fontSize="xs" fontFamily="mono" color="fg.muted">
            {analytics ? `${formatHours(analytics.activeHours)} active · ${analytics.daysIncluded}/7 days` : "awaiting telemetry"}
          </Text>
          <Link href="/dashboard">
            <Text
              fontSize="xs"
              fontFamily="mono"
              color="accent.muted"
              _hover={{ color: "accent" }}
              transition="color 0.2s"
            >
              → stats
            </Text>
          </Link>
        </HStack>
      </Stack>
    </Stack>
  );
};
