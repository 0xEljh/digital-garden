import { Heading, HStack, Stack, Text } from "@chakra-ui/react";
import { Link } from "@/components/ui/link";
import { AsciiBar } from "@/components/ui/ascii-bar";
import { percent, time } from "./display";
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

function TopTools({ title, total, rows, color }: {
  title: string; total: number; rows: NonNullable<DashboardPreviewData>["tools"]; color: string;
}) {
  return <Stack gap={1} fontSize="xs" fontFamily="mono">
    <HStack justify="space-between" color="text.meta">
      <Text>{title}</Text><Text>{time(total)}</Text>
    </HStack>
    {rows.map(item => {
      const share = Math.min(1, item.seconds / total);
      return <HStack key={item.name} gap={2} color="fg.muted">
        <Text flex="1" overflowWrap="anywhere">{item.name}</Text>
        <span aria-hidden="true"><AsciiBar value={share * 100} width={8} color={color} /></span>
        <Text minW="7ch" textAlign="end">{percent(share)}</Text>
      </HStack>;
    })}
  </Stack>;
}

export const DashboardPreview = ({ analyticsData: analytics }: DashboardPreviewProps) => {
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
            <br />desktop + estimated phone use
            {analytics.partialDays > 0 && ` · ${analytics.partialDays} partial`}
          </Text>
        )}

        {analytics && <>
          <TopTools title="dev tools" total={analytics.devSeconds} rows={analytics.tools} color="data.dev" />
          <TopTools title="AI chat" total={analytics.chatSeconds} rows={analytics.chats} color="data.design" />
        </>}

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
