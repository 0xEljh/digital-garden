import { dateMs, dayMs, models, type Handoff, type Model, type Week } from "./agents";

type Duration = { name: string; seconds: number };
type Activity = {
  start: number; dev: number; design: number; total: number; chat: number;
  tools?: Duration[]; chats?: Duration[]; partial?: boolean;
};
const weekMs = 7 * dayMs;
const date = (ms: number, year = false) => new Date(ms).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: year ? "numeric" : undefined, timeZone: "UTC",
});
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
function cost(rows: { apiMicros: number | null; pricedRuns: number }[], idle: boolean) {
  const pricedRuns = sum(rows.map(m => m.pricedRuns));
  const apiMicros = pricedRuns || idle ? sum(rows.map(m => m.apiMicros ?? 0)) : null;
  return { pricedRuns, apiMicros };
}
const mean = (seconds: number, runs: number) => runs ? Math.round(seconds / runs) : null;

export function foreground(days: Activity[]) {
  if (!days.length) return null;
  function breakdown(key: "tools" | "chats") {
    const totals = new Map<string, number>();
    for (const { name, seconds } of days.flatMap(day => day[key] ?? [])) {
      totals.set(name, (totals.get(name) ?? 0) + seconds);
    }
    return Array.from(totals, ([name, seconds]) => ({ name, seconds }))
      .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, "en"));
  }
  const segments = [
    { name: "Dev", seconds: sum(days.map(d => d.dev)) },
    { name: "Design", seconds: sum(days.map(d => d.design)) },
    { name: "Other active", seconds: sum(days.map(d => Math.max(0, d.total - d.dev - d.design))) },
  ];
  return {
    segments, days: days.length, partialDays: days.filter(day => day.partial).length,
    seconds: sum(days.map(day => day.total)),
    devSeconds: segments[0].seconds, chatSeconds: sum(days.map(d => d.chat)),
    tools: breakdown("tools"), chats: breakdown("chats"),
  };
}

function peakDays(weeks: Week[], start: number, end: number) {
  const reported = weeks.filter(w => w.daily);
  function peak(key: "seconds" | "apiMicros") {
    // Keep gaps in their calendar positions. Idle days cannot tie a priced zero.
    const values = Array<number | null>((end - start) / dayMs).fill(null);
    for (const week of reported) {
      const offset = (dateMs(week.start) - start) / dayMs;
      week.daily!.forEach((day, i) => {
        if (day.runs) values[offset + i] = day[key];
      });
    }
    const known = values.filter(value => value !== null);
    if (!known.length) return null;
    const value = Math.max(...known);
    const first = start + values.indexOf(value) * dayMs;
    return { date: date(first, true), value, ties: known.filter(n => n === value).length, values };
  }
  return { weeks: reported.length, time: peak("seconds"), estimate: peak("apiMicros") };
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
      if (key === "agentSkills") {
        for (const [prior, returns] of Object.entries(week.returningAgents)) {
          if (dateMs(prior) < start) continue;
          for (const [name, n] of Object.entries(returns)) counts.set(name, counts.get(name)! - n);
        }
      }
    }
    return Array.from(counts, ([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "en"));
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
    ...cost(all, complete && !completedRuns),
    peaks: peakDays(weeks, start, end),
    models: names.map(name => {
      const rows = weeks.flatMap(w => w.models[name] ?? []);
      const work = sum(rows.map(m => m.seconds));
      return {
        name, seconds: work, share: seconds ? work / seconds : 0,
        ...cost(rows, complete && !rows.length),
        runs: sum(rows.map(m => m.runs)),
        averageSeconds: mean(work, sum(rows.map(m => m.runs))),
        delegated: sum(handoffs.filter(h => h.from === name).map(h => h.count)),
        executed: sum(handoffs.filter(h => h.to === name).map(h => h.count)),
      };
    }),
    handoffs, handoffCount: sum(handoffs.map(h => h.count)), unresolved: sum(weeks.map(w => w.unresolved)),
    userSkills: ranked("userSkills"),
    agentSkills: ranked("agentSkills"),
    activity: foreground(activity.filter(day => day.start >= start && day.start < end)),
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
