import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { dateMs, dayMs, parseWeeks } from "./agents";
import { report } from "./report";

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8"));
}

function seconds(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 86400) {
    throw Error("Invalid desktop time");
  }
  return value;
}

async function readActivity(dir: string) {
  // Legacy dated analytics add phone time and group by local date.
  const raw = await readJson(join(dir, "desktop.json"));
  if (!raw || typeof raw !== "object" || !("version" in raw) || raw.version !== 1 ||
      !("timezone" in raw) || raw.timezone !== "UTC" || !("through" in raw) ||
      !("daily" in raw) || !Array.isArray(raw.daily)) {
    throw Error("Expected a UTC desktop report");
  }
  const through = dateMs(raw.through);
  if (through > Date.now() || new Date(through).getUTCDay() !== 1) throw Error("Invalid desktop week");
  const seen = new Set<number>();
  const days = raw.daily.map(({ period, summary, dev_tools_breakdown }) => {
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
    if (chat > design || dev + design > total + 1) throw Error("Invalid desktop totals");
    return { start, dev, design, chat, total, tools: dev_tools_breakdown as unknown };
  });
  return { through, days };
}

export async function readDashboardPreview(dir: string) {
  const report = await readActivity(dir).catch(() => null);
  if (!report) return null;
  const window = report.days.filter(d => d.start >= report.through - 7 * dayMs);
  if (!window.length) return null;
  const tools = new Map<string, number>();
  let total = 0;
  for (const { tools: entries } of window) {
    if (!Array.isArray(entries)) continue;
    for (const item of entries) {
      const name = item?.name;
      if (!["Editor", "Terminal", "Browser", "IDE"].includes(name) ||
          !Number.isFinite(item.seconds) || item.seconds <= 0 || item.seconds > 86400) continue;
      tools.set(name, (tools.get(name) ?? 0) + item.seconds);
      total += item.seconds;
    }
  }
  return {
    weekEnding: new Date(report.through - dayMs).toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    }),
    daysIncluded: window.length,
    activeHours: window.reduce((sum, d) => sum + d.total, 0) / 3600,
    topTools: [...tools].sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([name, seconds]) => ({ name, value: seconds / total * 100 })),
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
