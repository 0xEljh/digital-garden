import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseWeeks } from "./agents";
import { readDashboard, readDashboardPreview } from "./read";
import { report } from "./report";

const opus = "Claude Opus 5.5";
const sol = "GPT-6.1 Sol";
const usage = { seconds: 30, runs: 1, pricedRuns: 1, apiMicros: 4500 };
const week = {
  start: "2024-12-30",
  completedRuns: 3,
  models: { [opus]: usage, [sol]: { ...usage, seconds: 90, runs: 2, pricedRuns: 2 } },
  handoffs: [{ from: opus, to: sol, count: 2 }],
  unresolved: 1,
  returningAgents: {},
  agentSkills: { research: 2, "design-review": 1 },
  userSkills: { research: 1 },
};
const weeks = [
  week,
  { ...week, start: "2025-01-06" },
  { ...week, start: "2025-01-13" },
  {
    ...week, start: "2025-01-20", completedRuns: 1, models: { [sol]: { ...usage, seconds: 240 } },
    agentSkills: { "design-review": 12 }, handoffs: [],
  },
];

describe("peak days", () => {
  const idle = { completedRuns: 0, runs: 0, seconds: 0, pricedRuns: 0, apiMicros: null };
  const monday = { ...usage, completedRuns: 1, seconds: 90000, apiMicros: 50001 };
  const tuesday = { ...monday, seconds: 60, apiMicros: 50002 };
  const row = {
    ...week, completedRuns: 2, handoffs: [],
    models: { [opus]: { seconds: 90060, runs: 2, pricing: [
      { runs: 2, tokens: [100003, 0, 0, 0], usdPerMillion: [1, 0, 0, 0] },
    ] } },
    daily: [monday, tuesday, idle, idle, idle, idle, idle],
  };
  const normalized = (source: unknown) => parseWeeks({ version: 3, weeks: [source] }, "normalized");

  test("imports independent UTC peaks before display rounding and keeps the prior week out of the selection", () => {
    const [first] = normalized(row);
    const last = { ...first, start: "2025-01-20", daily: [idle, idle, idle, idle, idle, tuesday, monday] };
    const input = parseWeeks({ version: 3, weeks: [first, ...weeks.slice(1, 3), last] });
    const period = report(input, [], "4")!.current;
    expect(period.peaks).toMatchObject({
      weeks: 2,
      time: { date: "30 Dec 2024", value: 90000, ties: 2 },
      estimate: { date: "31 Dec 2024", value: 50002, ties: 2 },
    });
    expect(period.seconds).toBe(180360);
    const data = report(input, [], "1")!;
    expect(data.current.peaks).toMatchObject({
      time: { date: "26 Jan 2025", ties: 1 }, estimate: { date: "25 Jan 2025", ties: 1 },
    });
    expect(data.series[0].peaks).toMatchObject({ weeks: 0, time: null, estimate: null });
  });

  test("idle days and unpriced work cannot win even against a priced zero", () => {
    const unpriced = { ...monday, pricedRuns: 0, apiMicros: null };
    const source = { ...row, daily: [idle, unpriced, idle, idle, idle, idle, { ...tuesday, apiMicros: 0 }],
      models: { [opus]: { seconds: 90060, runs: 2, pricedRuns: 1, apiMicros: 0 } } };
    const summary = (w: unknown) => report(parseWeeks({ version: 3, weeks: [w] }), [], "1")!.current;
    expect(summary(source).peaks).toMatchObject({
      time: { date: "31 Dec 2024" }, estimate: { date: "5 Jan 2025", value: 0, ties: 1 },
    });
    expect(summary({ ...source, completedRuns: 1, models: { [opus]: { ...usage, pricedRuns: 0, apiMicros: null } },
      daily: [{ ...unpriced, seconds: 30 }, ...Array(6).fill(idle)] }).peaks).toMatchObject({
      time: { value: 30 }, estimate: null,
    });
    expect(summary({ ...source, completedRuns: 0, models: {}, daily: Array(7).fill(idle) }).peaks)
      .toMatchObject({ weeks: 1, time: null, estimate: null });
  });

  test("daily aggregates must be complete, public and reconcile to the weekly report", () => {
    for (const daily of [
      null, row.daily.slice(1), [...row.daily, idle],
      ...[{ runId: "private" }, { seconds: 89999 }, { completedRuns: 0 }, { runs: 0 },
        { pricedRuns: 0 }, { apiMicros: 50000 }, { apiMicros: null }, { seconds: 90000.1 },
      ].map(change => [{ ...monday, ...change }, ...row.daily.slice(1)]),
      [{ ...monday, seconds: 89999 }, tuesday, { ...idle, seconds: 1 }, ...row.daily.slice(3)],
    ]) expect(() => normalized({ ...row, daily })).toThrow();
  });

  test("a priced-only day cannot contain more time than all models with pricing", () => {
    const models = {
      [opus]: { ...usage, seconds: 7200, pricedRuns: 0, apiMicros: null },
      [sol]: { ...usage, seconds: 60, apiMicros: 33 },
    };
    const daily = [
      { ...models[opus], completedRuns: 1, seconds: 60 },
      { ...models[sol], completedRuns: 1, seconds: 7200 },
      ...Array(5).fill(idle),
    ];
    expect(() => parseWeeks({ version: 3, weeks: [{ ...row, models, daily }] })).toThrow();
  });
});

describe("weekly public recap", () => {
  test("counts each primary once in the selection, including returns after a quiet week", () => {
    const rows = weeks.map((w, i) => ({
      ...w, agentSkills: { pr: [1, 2, 0, 1][i] },
      returningAgents: i === 1 ? { [week.start]: { pr: 1 } } : i === 3 ? { [weeks[1].start]: { pr: 1 } } : {},
    }));
    const input = parseWeeks({ version: 3, weeks: rows });
    const data = report(input, [], "4")!;
    expect(data.current.agentSkills).toEqual([{ name: "pr", count: 2 }]);
    expect(data.series.map(w => w.agentSkills?.[0]?.count ?? 0)).toEqual([1, 2, 0, 1]);
    expect(report(input, [], "1")!.current.agentSkills).toEqual([{ name: "pr", count: 1 }]);
    for (const invalid of [
      { [week.start]: { pr: 1 } }, // The first week's only thread already returned in week two.
      { [weeks[1].start]: { pr: 2 } },
      { [weeks[3].start]: { pr: 1 } },
      { [weeks[1].start]: { secret: 0 } },
    ]) {
      expect(() => parseWeeks({ version: 3, weeks: [...rows.slice(0, 3), { ...rows[3], returningAgents: invalid }] })).toThrow();
    }
  });
  test("weights shares by active time, averages by run and counts each linked task once", () => {
    const data = report(parseWeeks({ version: 3, weeks }), [], ["1", "1"])!;
    expect(data.period).toBe(4);
    expect(data.range).toBe("30 Dec 2024–26 Jan 2025");
    const total = data.current;
    expect(total.seconds).toBe(600);
    expect(total.averageSeconds).toBe(60);
    expect(total.apiMicros).toBe(31500);
    expect(total.models.find(m => m.name === opus)).toMatchObject({
      share: 0.15, delegated: 6, executed: 0, averageSeconds: 30,
    });
    expect(total.models.find(m => m.name === sol)).toMatchObject({ share: 0.85, executed: 6 });
    expect(total.handoffCount).toBe(6);
    expect(total.unresolved).toBe(4);
    expect(total.agentSkills).toEqual([{ name: "design-review", count: 15 }, { name: "research", count: 6 }]);
    expect(total.userSkills).toEqual([{ name: "research", count: 4 }]);
  });

  test("skill rankings distinguish missing attribution from zero for each caller", () => {
    const rows = [
      { ...week, userSkills: null },
      { ...weeks[1], agentSkills: {}, userSkills: { research: 3 } },
      ...weeks.slice(2),
    ];
    const data = report(parseWeeks({ version: 3, weeks: rows }), [], "4")!;
    expect(data.current.userSkills).toBeNull();
    expect(data.current.agentSkills).toContainEqual({ name: "research", count: 4 });
    expect(data.series[1]).toMatchObject({ userSkills: [{ name: "research", count: 3 }], agentSkills: [] });
    const missing = report(parseWeeks({ version: 3, weeks: [{ ...week, agentSkills: null }] }), [], "1")!;
    expect(missing.current).toMatchObject({ userSkills: [{ name: "research", count: 1 }], agentSkills: null });
  });

  test("native child skill calls can be observed without measured parent time", () => {
    const row = { ...week, models: {}, handoffs: [], userSkills: null, agentSkills: { "implementation-review": 2 } };
    const data = report(parseWeeks({ version: 3, weeks: [row] }), [], "1")!;
    expect(data.current).toMatchObject({
      seconds: null, userSkills: null, agentSkills: [{ name: "implementation-review", count: 2 }],
    });
  });

  test("one week keeps the comparison out of totals and handles an idle week", () => {
    const idle = { ...week, start: "2025-01-06", completedRuns: 0, unresolved: 0, models: {}, handoffs: [], agentSkills: {}, userSkills: {} };
    const data = report(parseWeeks({ version: 3, weeks: [week, idle] }), [], "1")!;
    expect(data.series.map(s => s.seconds)).toEqual([120, 0]);
    expect(data.current).toMatchObject({ seconds: 0, averageSeconds: null, handoffCount: 0 });
    expect(data.current.models.every(m => m.share === 0)).toBe(true);
    expect(data.current.apiMicros).toBe(0);
  });

  test("unsupported runs and absent skill telemetry never imply zero activity or spend", () => {
    const gap = { ...week, start: "2025-01-06", completedRuns: 308, unresolved: 0,
      models: {}, handoffs: [], agentSkills: {}, userSkills: null };
    const input = parseWeeks({ version: 3, weeks: [week, gap, ...weeks.slice(2)] });
    const data = report(input, [], "4")!;
    expect(data.series[1]).toMatchObject({
      available: false, completedRuns: 308, seconds: null, apiMicros: null, userSkills: null,
    });
    expect(data.current).toMatchObject({
      available: true, measuredRuns: 7, completedRuns: 315, seconds: 480, pricedRuns: 7, apiMicros: 22500, userSkills: null,
    });
    expect(data.current.models.find(m => m.name === opus)?.apiMicros).toBe(9000);
  });

  test("the calendar spans both reports without shifting older measurements into newer weeks", () => {
    const agent = parseWeeks({ version: 3, weeks });
    const days = ["2024-11-18", "2025-02-09"].map(date => ({
      start: Date.parse(date), total: 300, dev: 120, design: 60, chat: 30,
    }));
    const data = report(agent, days, "12")!;
    expect(data.period).toBe(12);
    expect(data.range).toBe("18 Nov 2024–9 Feb 2025");
    expect(data.series).toHaveLength(12);
    expect(data.series.map(w => w.seconds)).toEqual([null, null, null, null, null, null, 120, 120, 120, 240, null, null]);
    expect(data.current).toMatchObject({ reportedWeeks: 4, seconds: 600, pricedRuns: 10, apiMicros: 31500 });
    expect(data.current.activity?.seconds).toBe(600);
    expect(report(agent, days, "1")?.current.seconds).toBeNull();
    // A successful export with no observations still anchors the calendar.
    const gap = report(agent, [], "1", Date.parse("2025-02-03"))!;
    expect(gap.range).toBe("27 Jan–2 Feb 2025");
    expect(gap.current).toMatchObject({ seconds: null, activity: null });
    expect(gap.series[0].seconds).toBe(240);
  });

  test("prices disjoint token buckets before rounding; missing pricing remains unknown", () => {
    const bucket = { runs: 1, tokens: [100, 51, 60, 20], usdPerMillion: [5, 0.5, 6.25, 25] };
    const row = { seconds: 30, runs: 3, pricing: [bucket, { ...bucket, usdPerMillion: [1, .5, 0, 2] }] };
    const source = { ...week, completedRuns: 4, models: { [opus]: row, [sol]: { seconds: 90, runs: 1, pricing: [] } } };
    const result = parseWeeks({ version: 3, weeks: [source] }, "normalized");
    expect(result[0].models[opus]?.apiMicros).toBe(1566);
    expect(JSON.stringify(result)).not.toContain("tokens");
    expect(report(result, [], "1")!.current).toMatchObject({ apiMicros: 1566, pricedRuns: 2, measuredRuns: 4 });
    expect(result[0].models[sol]?.apiMicros).toBeNull();
    for (const invalid of [
      { tokens: [1, -2, 0, 3] }, { usdPerMillion: [5, -1, 1, 1] },
      { tokens: [1, 2, 3] }, { usdPerMillion: null }, { runs: 4 },
    ]) {
      const models = { ...source.models, [opus]: { ...row, pricing: [{ ...bucket, ...invalid }] } };
      expect(() => parseWeeks({ version: 3, weeks: [{ ...source, models }] }, "normalized")).toThrow();
    }
  });

  test("rejects unapproved labels, impossible usage, malformed dates and ambiguous counts", () => {
    for (const invalid of [
      { agentSkills: { "private-project": 1 } }, { userSkills: { "/design details": 3 } },
      { userSkills: { "$research": 1 } }, { agentSkills: { research: -1 } },
      { prompts: ["not public"] }, { start: "2025-02-31" }, { start: "2025-01-01" },
      { models: { [opus]: { ...usage, seconds: -1 } } },
      { models: { [opus]: { ...usage, runs: 0 } } },
      { models: { [opus]: { ...usage, apiMicros: Infinity } } },
      ...[{ pricedRuns: 2 }, { pricedRuns: 0 }, { apiMicros: null }].map(change =>
        ({ ...week, models: { ...week.models, [opus]: { ...usage, ...change } } })),
      { models: { unknown: usage } }, { completedRuns: 2 }, { completedRuns: undefined },
      { handoffs: [{ from: opus, to: opus, count: 1 }] },
      { handoffs: [{ from: opus, to: "unknown", count: 1 }] },
      { handoffs: [...week.handoffs, ...week.handoffs] },
    ]) {
      expect(() => parseWeeks({ version: 3, weeks: [{ ...week, ...invalid }] })).toThrow();
    }
    expect(() => parseWeeks({ version: 3, weeks: [week, weeks[2]] })).toThrow();
  });
});

test("the reader projects only matching ActivityWatch summaries and each input fails independently", async () => {
  const dir = await mkdtemp(join(tmpdir(), "dashboard-"));
  try {
    expect(await readDashboard(dir, "1")).toBeNull();
    const day = (start_date: string) => ({
      period: { start_date },
      summary: {
        dev_time: { seconds: 60 }, planning_time: { seconds: 120 },
        total_active_time: { seconds: 300 }, ai_chat_time: { seconds: 45 },
      },
      top_apps: [{ name: "private" }],
    });
    const aw = join(dir, "desktop.json");
    const header = { version: 2, timezone: "UTC", through: "2025-01-27" };
    const agents = join(dir, "dashboard.json");
    await writeFile(join(dir, "250127_aw_analytics.json"), JSON.stringify({ daily: [day("2025-01-26")] }));
    expect(await readDashboard(dir, "1")).toBeNull();
    await writeFile(aw, JSON.stringify({ ...header, daily: [day("2025-01-19"), { ...day("2025-01-20"), partial: true }, day("2025-01-26")] }));
    await writeFile(agents, "malformed");
    const desktop = await readDashboard(dir, "1");
    expect(desktop?.current.activity?.seconds).toBe(600);
    expect(desktop?.current.activity?.partialDays).toBe(1);
    expect(desktop?.current.activity?.segments.map(s => s.seconds)).toEqual([120, 240, 240]);
    expect(desktop?.series.map(s => [s.activity?.seconds, s.seconds])).toEqual([[300, null], [600, null]]);
    expect(desktop?.current.activity?.chatSeconds).toBe(90);
    expect(JSON.stringify(desktop)).not.toContain("private");
    await writeFile(agents, JSON.stringify({ version: 3, weeks }));
    const joined = await readDashboard(dir, "1");
    expect(joined?.series.map(s => s.activity?.seconds)).toEqual([300, 600]);
    for (const invalid of [
      { daily: [day("2025-01-20"), day("2025-01-20")] }, { timezone: "Asia/Singapore" },
      { through: "2025-01-25" }, { through: "2099-01-05" }, { daily: [day("2025-01-27")] },
    ]) {
      await writeFile(aw, JSON.stringify({ ...header, daily: [day("2025-01-20")], ...invalid }));
      expect((await readDashboard(dir, "1"))?.current).toMatchObject({ seconds: 240, activity: null });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("home uses the last completed desktop week, even with missing days", async () => {
  const dir = await mkdtemp(join(tmpdir(), "dashboard-preview-"));
  try {
    const day = (start_date: string, seconds: number) => ({
      period: { start_date },
      summary: {
        dev_time: { seconds: 120 }, planning_time: { seconds: 120 },
        total_active_time: { seconds }, ai_chat_time: { seconds: 45 },
      },
      ai_chats_breakdown: [{ name: "private", seconds: 45 }],
    });
    const path = join(dir, "desktop.json");
    const header = { version: 2, timezone: "UTC", through: "2025-01-20" };
    const minimal = day("2025-01-14", 1800);
    await writeFile(path, JSON.stringify({ ...header, daily: [minimal] }));
    expect(await readDashboardPreview(dir)).toMatchObject({
      weekEnding: "19 Jan 2025", daysIncluded: 1, activeHours: 0.5, tools: [], chats: [],
    });
    await writeFile(path, JSON.stringify({
      ...header, daily: [day("2025-01-12", 3600), minimal, {
        ...day("2025-01-13", 1800),
        dev_tools_breakdown: [{ name: "Editor", seconds: 90 }, { name: "Terminal", seconds: 30 },
          { name: "Private project", seconds: 500 }],
        ai_chats_breakdown: [{ name: "Claude", seconds: 45 }],
      }],
    }));
    const preview = await readDashboardPreview(dir);
    expect(preview).toMatchObject({
      weekEnding: "19 Jan 2025", daysIncluded: 2, activeHours: 1,
      tools: [{ name: "Editor", seconds: 90 }, { name: "Terminal", seconds: 30 }],
      chats: [{ name: "Claude", seconds: 45 }], devSeconds: 240, chatSeconds: 90,
    });
    const activity = (await readDashboard(dir, "1"))!.current.activity!;
    expect(activity.tools).toEqual(preview!.tools);
    expect(activity.chats).toEqual(preview!.chats);
    expect(JSON.stringify(activity)).not.toMatch(/private/i);
    await writeFile(path, "malformed");
    expect(await readDashboardPreview(dir)).toBeNull();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
