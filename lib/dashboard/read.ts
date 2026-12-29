import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { dateMs, dayMs, parseWeeks } from "./agents";
import { foreground, report } from "./report";
import labels from "./foreground.json";

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8"));
}

function seconds(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 86400) {
    throw Error("Invalid desktop time");
  }
  return value;
}

function breakdown(raw: unknown, allowed: string[], limit: number) {
  if (!Array.isArray(raw)) return [];
  const entries = raw.flatMap(item => allowed.includes(item?.name) && Number.isFinite(item.seconds) && item.seconds > 0
    ? [{ name: String(item.name), seconds: Number(item.seconds) }] : []);
  const sum = entries.reduce((n, item) => n + item.seconds, 0);
  if (new Set(entries.map(item => item.name)).size !== entries.length || sum > limit + .001 * entries.length) return [];
  return entries;
}

async function readActivity(dir: string) {
  // Legacy dated analytics add phone time and group by local date.
  const raw = await readJson(join(dir, "desktop.json"));
  if (!raw || typeof raw !== "object" || !("version" in raw) || raw.version !== 2 ||
      !("timezone" in raw) || raw.timezone !== "UTC" || !("through" in raw) ||
      !("daily" in raw) || !Array.isArray(raw.daily)) {
    throw Error("Expected a UTC desktop report");
  }
  const through = dateMs(raw.through);
  if (through > Date.now() || new Date(through).getUTCDay() !== 1) throw Error("Invalid desktop week");
  const seen = new Set<number>();
  const days = raw.daily.map(({ period, summary, partial = false, dev_tools_breakdown, ai_chats_breakdown }) => {
    const start = dateMs(period.start_date);
    if (start >= through || start < through - 84 * dayMs || seen.has(start) ||
        (period.type !== undefined && period.type !== "daily")) {
      throw Error("Invalid or duplicate desktop date");
    }
    seen.add(start);
    const dev = seconds(summary.dev_time.seconds);
    const design = seconds(summary.planning_time.seconds);
    const chat = seconds(summary.ai_chat_time.seconds);
    const total = seconds(summary.total_active_time.seconds);
    if (typeof partial !== "boolean" || chat > design || dev + design > total + .0011) throw Error("Invalid activity totals");
    return { start, dev, design, chat, total, partial,
      tools: breakdown(dev_tools_breakdown, labels.tools, dev),
      chats: breakdown(ai_chats_breakdown, labels.chats, chat),
    };
  });
  return { through, days };
}

export async function readDashboardPreview(dir: string) {
  const report = await readActivity(dir).catch(() => null);
  if (!report) return null;
  const window = report.days.filter(d => d.start >= report.through - 7 * dayMs);
  const activity = foreground(window);
  if (!activity) return null;
  return {
    weekEnding: new Date(report.through - dayMs).toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    }),
    daysIncluded: window.length, partialDays: activity.partialDays,
    activeHours: activity.seconds / 3600,
    devSeconds: activity.devSeconds, chatSeconds: activity.chatSeconds,
    tools: activity.tools.slice(0, 3), chats: activity.chats.slice(0, 3),
  };
}

export type DashboardPreviewData = Awaited<ReturnType<typeof readDashboardPreview>>;

export async function readDashboard(dir: string, requested?: string | string[]) {
  const [weeks, activity] = await Promise.all([
    readJson(join(dir, "dashboard.json")).then(input => parseWeeks(input)).catch(() => []),
    readActivity(dir).catch(() => null),
  ]);
  return report(weeks, activity?.days ?? [], requested, activity?.through);
}
