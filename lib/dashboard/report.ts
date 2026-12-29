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
  const ranked = (key: "userSkills" | "agentSkills") => {
    if (!weeks.length) return null;
    const counts = new Map<string, number>();
    for (const week of weeks) {
      const calls = week[key];
      if (calls === null) return null;
      for (const [name, count] of Object.entries(calls)) {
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
  const measuredRuns = sum(all.map(m => m.runs));
  const completedRuns = sum(weeks.map(w => w.completedRuns));
  const expectedWeeks = (end - start) / weekMs;
  const complete = weeks.length === expectedWeeks && measuredRuns === completedRuns;
  const available = complete || measuredRuns > 0;
  return {
    start: date(start), range: `${date(start)}–${date(end - dayMs)}`,
    available, measuredRuns, completedRuns, reportedWeeks: weeks.length, expectedWeeks,
    seconds: available ? seconds : null, averageSeconds: mean(seconds, measuredRuns),
    apiMicros: complete ? cost(all.map(m => m.apiMicros)) : null,
    models: names.map(name => {
      const rows = weeks.flatMap(w => w.models[name] ?? []);
      const work = sum(rows.map(m => m.seconds));
      return {
        name, seconds: work, share: seconds ? work / seconds : 0,
        apiMicros: complete ? cost(rows.map(m => m.apiMicros)) : null,
        averageSeconds: mean(work, sum(rows.map(m => m.runs))),
        delegated: sum(handoffs.filter(h => h.from === name).map(h => h.count)),
        executed: sum(handoffs.filter(h => h.to === name).map(h => h.count)),
      };
    }),
    handoffs, handoffCount: sum(handoffs.map(h => h.count)), unresolved: sum(weeks.map(w => w.unresolved)),
    userSkills: ranked("userSkills"),
    agentSkills: ranked("agentSkills"),
    activity: desktop(activity.filter(day => day.start >= start && day.start < end)),
  };
}

export type Summary = ReturnType<typeof summarize>;
export type Report = NonNullable<ReturnType<typeof report>>;

export function report(weeks: Week[], activity: Activity[], requested?: string | string[], desktopEnd?: number) {
  if (!weeks.length && !activity.length) return null;
  const byDate = new Map(weeks.map(w => [dateMs(w.start), w]));
  const dates = [...byDate.keys(), ...activity.map(d => d.start)];
  const last = Math.max(...dates);
  const monday = last - ((new Date(last).getUTCDay() + 6) % 7) * dayMs;
  const end = Math.max(monday + weekMs, desktopEnd ?? -Infinity);
  const count = Math.ceil((end - Math.min(...dates)) / weekMs);
  const periods = [1, 4, 12].filter(p => count >= p);
  const period = periods.find(p => requested === String(p)) ?? (count >= 4 ? 4 : 1);
  const start = end - period * weekMs;
  const through = end - dayMs;
  const crossYear = new Date(start).getUTCFullYear() !== new Date(through).getUTCFullYear();
  // Align by calendar, never by array index: the reports can start or end weeks apart.
  const first = period === 1 && count > 1 ? start - weekMs : start;
  const selected = weeks.filter(w => dateMs(w.start) >= first);
  const names = models.filter(name => selected.some(w => w.models[name]));
  return {
    periods, period, range: `${date(start, crossYear)}–${date(through, true)}`,
    current: summarize(selected.filter(w => dateMs(w.start) >= start), activity, names, start, end),
    series: Array.from({ length: (end - first) / weekMs }, (_, i) => {
      const day = first + i * weekMs;
      const week = byDate.get(day);
      return summarize(week ? [week] : [], activity, names, day, day + weekMs);
    }),
  };
}
