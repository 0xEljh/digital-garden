import { readFile, readdir } from "node:fs/promises";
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
  const files = await readdir(dir);
  const latest = files.filter(file => /^\d{6}_aw_analytics\.json$/.test(file)).sort().at(-1);
  const raw = await readJson(join(dir, latest ?? "aw_analytics.json"));
  if (!raw || typeof raw !== "object" || !("daily" in raw) || !Array.isArray(raw.daily)) {
    throw Error("Missing daily reports");
  }
  const seen = new Set<number>();
  return raw.daily.map(({ period, summary, dev_tools_breakdown }) => {
    const start = dateMs(period.start_date);
    if (start > Date.now() || seen.has(start) || (period.type !== undefined && period.type !== "daily")) {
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
}

// The existing home preview has a rolling seven-day window. Keep the report
// itself on the server, including the daily and AI application breakdowns.
export async function readDashboardPreview(dir: string) {
  const days = await readActivity(dir).catch(() => []);
  if (!days.length) return null;
  const last = days.reduce((latest, d) => Math.max(latest, d.start), -Infinity);
  const window = days.filter(d => d.start > last - 7 * dayMs);
  const tools = new Map<string, number>();
  let total = 0;
  for (const { tools: entries } of window) {
    if (!Array.isArray(entries)) continue;
    for (const item of entries) {
      const name = item?.name;
      if (typeof name !== "string" || !/^[\p{L}\p{N} ._#+-]{1,48}$/u.test(name) ||
          !Number.isFinite(item.seconds) || item.seconds <= 0 || item.seconds > 86400) continue;
      tools.set(name, (tools.get(name) ?? 0) + item.seconds);
      total += item.seconds;
    }
  }
  return {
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
    readActivity(dir).catch(() => []),
  ]);
  return report(weeks, activity, requested);
}
