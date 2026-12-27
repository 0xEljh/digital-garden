import { dateMs, dayMs, models, type Handoff, type Model, type Week } from "./agents";

type Activity = { start: number; dev: number; design: number; total: number; chat: number };
const weekMs = 7 * dayMs;
const date = (ms: number, year = false) => new Date(ms).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: year ? "numeric" : undefined, timeZone: "UTC",
});
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const cost = (values: (number | null)[]) =>
  values.reduce<number | null>((total, value) => total === null || value === null ? null : total + value, 0);
const mean = (seconds: number, runs: number) => runs ? Math.round(seconds / runs) : null;

function desktop(days: Activity[]) {
  if (!days.length) return null;
  const segments = [
    { name: "Dev", seconds: sum(days.map(d => d.dev)) },
    { name: "Design", seconds: sum(days.map(d => d.design)) },
    { name: "Other active", seconds: sum(days.map(d => Math.max(0, d.total - d.dev - d.design))) },
  ];
  return {
    segments, days: days.length, seconds: sum(segments.map(s => s.seconds)),
    chatSeconds: sum(days.map(d => d.chat)),
  };
}

function summarize(weeks: Week[], activity: Activity[], names: Model[], start: number, end: number) {
  const ranked = (key: "skills" | "commands") => {
    const counts = new Map<string, number>();
    for (const week of weeks) {
      for (const [name, count] of Object.entries(week[key])) {
        if (count) counts.set(name, (counts.get(name) ?? 0) + count);
      }
    }
    return Array.from(counts, ([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "en")).slice(0, 6);
  };
  const handoffs: Handoff[] = [];
  for (const pair of weeks.flatMap(w => w.handoffs)) {
    const found = handoffs.find(h => h.from === pair.from && h.to === pair.to);
    if (found) found.count += pair.count;
    else handoffs.push({ ...pair });
  }
  handoffs.sort((a, b) => b.count - a.count);
  const all = weeks.flatMap(w => Object.values(w.models));
  const seconds = sum(all.map(m => m.seconds));
  return {
    start: date(start), range: `${date(start)}–${date(end - dayMs)}`,
    seconds, averageSeconds: mean(seconds, sum(all.map(m => m.runs))), apiMicros: cost(all.map(m => m.apiMicros)),
    models: names.map(name => {
      const rows = weeks.flatMap(w => w.models[name] ?? []);
      const work = sum(rows.map(m => m.seconds));
      return {
        name, seconds: work, share: seconds ? work / seconds : 0,
        apiMicros: cost(rows.map(m => m.apiMicros)),
        averageSeconds: mean(work, sum(rows.map(m => m.runs))),
        delegated: sum(handoffs.filter(h => h.from === name).map(h => h.count)),
        executed: sum(handoffs.filter(h => h.to === name).map(h => h.count)),
      };
    }),
    handoffs, handoffCount: sum(handoffs.map(h => h.count)), unresolved: sum(weeks.map(w => w.unresolved)),
    skills: ranked("skills"), commands: ranked("commands"),
    activity: desktop(activity.filter(day => day.start >= start && day.start < end)),
  };
}

export type Summary = ReturnType<typeof summarize>;
export type Report = NonNullable<ReturnType<typeof report>>;

export function report(weeks: Week[], activity: Activity[], requested?: string | string[]) {
  if (!weeks.length && !activity.length) return null;
  // When there is no agent export, keep the desktop report independently usable.
  const last = weeks.length
    ? dateMs(weeks.at(-1)!.start)
    : activity.reduce((max, d) => Math.max(max, d.start), -Infinity);
  const monday = last - ((new Date(last).getUTCDay() + 6) % 7) * dayMs;
  const end = monday + weekMs;
  const earliest = activity.reduce((min, d) => Math.min(min, d.start), last);
  const count = weeks.length || Math.ceil((end - earliest) / weekMs);
  const periods = [1, 4, 12].filter(p => count >= p);
  const period = periods.find(p => requested === String(p)) ?? (count >= 4 ? 4 : 1);
  const start = end - period * weekMs;
  const through = end - dayMs;
  const crossYear = new Date(start).getUTCFullYear() !== new Date(through).getUTCFullYear();
  const selected = weeks.slice(-Math.max(2, period));
  const names = models.filter(name => selected.some(w => w.models[name]));
  return {
    periods, period, range: `${date(start, crossYear)}–${date(through, true)}`,
    current: summarize(weeks.slice(-period), activity, names, start, end),
    series: selected.map(week => {
      const first = dateMs(week.start);
      return summarize([week], activity, names, first, first + weekMs);
    }),
  };
}
