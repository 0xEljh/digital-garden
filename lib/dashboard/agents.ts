// Only reviewed, public names can reach the chart, rankings or page props.
export const models = [
  "Claude Opus 5.5", "Claude Opus 5.6", "Claude Fable 5.1", "Claude Fable 5.2",
  "Gemini 4 Neon", "DeepSeek V4.1 Flash", "Kimi K3", "Muse Spark 1.3 Contributor",
  "GLM 5.3", "GLM 5.3 Flash", "GLM 5.4", "GPT-6 Luna",
  "GPT-6 Sol", "GPT-6.1 Sol", "GPT-6.2 Sol", "GPT-6 Astra", "GPT-6.2 Astra", "GPT-6.3 Astra",
] as const;
export type Model = typeof models[number];
const skills = [
  "address-feedback", "browser-qa", "cleanup-basic", "colorfigures", "delicate",
  "design-docs", "design-review", "designing-deep-modules", "find-docs",
  "github-attachments", "github-cli", "high-standards", "implementation-review",
  "minicharts", "pr", "research", "retro", "splice", "splice-pr", "statechart",
  "technical-writing", "tinycharts", "wizard", "writing-for-agents",
];
export const agentReportVersion = 3;

type Usage = { seconds: number; runs: number; pricedRuns: number; apiMicros: number | null };
type Day = Usage & { completedRuns: number };
export type Handoff = { from: Model; to: Model; count: number };
export type Week = {
  start: string;
  completedRuns: number;
  models: Partial<Record<Model, Usage>>;
  daily?: Day[];
  handoffs: Handoff[];
  unresolved: number;
  userSkills: Record<string, number> | null;
  agentSkills: Record<string, number> | null;
  returningAgents: Record<string, Record<string, number>>;
};

export const dayMs = 86_400_000;

export function dateMs(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) throw Error("Expected YYYY-MM-DD");
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) throw Error("Invalid date");
  return ms;
}

function fields(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key))) throw Error("Unexpected fields or labels");
  return value as Record<string, unknown>;
}

function integer(value: unknown, min = 0, max = 1e9) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw Error(`Expected an integer between ${min} and ${max}`);
  }
  return value;
}

function skillCounts(value: unknown) {
  if (value === null) return null;
  return Object.fromEntries(Object.entries(fields(value, skills))
    .map(([name, count]) => [name, integer(count)]));
}

function model(name: unknown): Model {
  const match = models.find(item => item === name);
  if (!match) throw Error("Unknown model");
  return match;
}

// Disjoint fresh input, cache read, cache write and output buckets. Dollars
// per million tokens are microdollars per token. Round once per model/week.
function estimate(pricing: unknown) {
  if (!Array.isArray(pricing)) throw Error("Expected pricing buckets");
  let total = 0;
  let pricedRuns = 0;
  for (const bucket of pricing) {
    const { runs, tokens, usdPerMillion: rates } = fields(bucket, ["runs", "tokens", "usdPerMillion"]);
    if (!Array.isArray(tokens) || !Array.isArray(rates) || tokens.length !== 4 || rates.length !== 4) {
      throw Error("Expected four token counts and four prices");
    }
    pricedRuns += integer(runs, 1);
    for (const [i, amount] of tokens.entries()) {
      const rate = rates[i];
      if (!Number.isFinite(rate) || rate < 0) throw Error("Invalid API price");
      total += integer(amount, 0, Number.MAX_SAFE_INTEGER) * rate;
    }
  }
  return { pricedRuns, apiMicros: pricedRuns ? Math.round(total) : null };
}

function parseDaily(value: unknown, usage: Usage[], completedRuns: number): Day[] {
  if (!Array.isArray(value) || value.length !== 7) throw Error("Expected seven daily totals");
  const days = value.map(raw => {
    const d = fields(raw, ["completedRuns", "runs", "seconds", "pricedRuns", "apiMicros"]);
    const runs = integer(d.runs);
    const pricedRuns = integer(d.pricedRuns, 0, runs);
    if ((d.apiMicros === null) !== (pricedRuns === 0)) throw Error("Inconsistent daily pricing coverage");
    return {
      completedRuns: integer(d.completedRuns, runs), runs, pricedRuns,
      seconds: integer(d.seconds, 0, runs ? 1e9 * models.length : 0),
      apiMicros: d.apiMicros === null ? null : integer(d.apiMicros, 0, 1e12 * models.length),
    };
  });
  if (days.reduce((n, d) => n + d.completedRuns, 0) !== completedRuns) throw Error("Daily completions differ from week");
  for (const key of ["runs", "seconds", "pricedRuns", "apiMicros"] as const) {
    const total = (rows: Usage[]) => rows.reduce((n, row) => n + (row[key] ?? 0), 0);
    if (total(days) !== total(usage)) throw Error(`Daily ${key} differs from week`);
  }
  // Fully priced days can draw time only from models with priced runs, and vice versa.
  const pricedTime = (rows: Usage[], fully: boolean) => rows
    .filter(row => fully ? row.pricedRuns === row.runs : row.pricedRuns > 0)
    .reduce((n, row) => n + row.seconds, 0);
  if (pricedTime(days, true) > pricedTime(usage, false) || pricedTime(usage, true) > pricedTime(days, false)) {
    throw Error("Daily time conflicts with model pricing coverage");
  }
  return days;
}

export function parseWeeks(input: unknown, format: "public" | "normalized" = "public"): Week[] {
  const { version, weeks } = fields(input, ["version", "weeks"]);
  if (version !== agentReportVersion || !Array.isArray(weeks) || weeks.length < 1 || weeks.length > 12) {
    throw Error(`Expected version ${agentReportVersion} and 1–12 weeks`);
  }
  let nextStart: number | undefined;
  const remaining = new Map<string, Record<string, number>>();
  return weeks.map(raw => {
    const row = fields(raw, ["start", "completedRuns", "models", "daily", "handoffs", "unresolved", "userSkills", "agentSkills", "returningAgents"]);
    const start = dateMs(row.start);
    if (new Date(start).getUTCDay() !== 1 || (nextStart !== undefined && start !== nextStart) ||
        start + 7 * dayMs > Date.now()) throw Error("Expected consecutive, completed Monday–Sunday weeks");
    nextStart = start + 7 * dayMs;

    const usage: Week["models"] = {};
    for (const [key, value] of Object.entries(fields(row.models, models))) {
      const normalized = format === "normalized";
      const item = fields(value, normalized
        ? ["seconds", "runs", "pricing"]
        : ["seconds", "runs", "pricedRuns", "apiMicros"]);
      const runs = integer(item.runs, 1);
      const price = normalized ? estimate(item.pricing) : item;
      const pricedRuns = integer(price.pricedRuns, 0, runs);
      if ((price.apiMicros === null) !== (pricedRuns === 0)) throw Error("Inconsistent pricing coverage");
      usage[model(key)] = {
        seconds: integer(item.seconds, 1), runs, pricedRuns,
        apiMicros: price.apiMicros === null ? null : integer(price.apiMicros, 0, 1e12),
      };
    }

    if (!Array.isArray(row.handoffs)) throw Error("Expected a list of confirmed handoffs");
    const handoffs: Handoff[] = [];
    for (const value of row.handoffs) {
      const pair = fields(value, ["from", "to", "count"]);
      const from = model(pair.from);
      const to = model(pair.to);
      if (from === to || !usage[from] || !usage[to] || handoffs.some(h => h.from === from && h.to === to)) {
        throw Error("Expected a unique pair of different active models");
      }
      handoffs.push({ from, to, count: integer(pair.count, 1) });
    }
    const measured = Object.values(usage).reduce((n, model) => n + model.runs, 0);
    const completedRuns = integer(row.completedRuns, measured);
    const agentSkills = skillCounts(row.agentSkills);
    // A thread can have only one predecessor and one successor per skill.
    const incoming = { ...agentSkills };
    const returningAgents: Week["returningAgents"] = {};
    for (const [prior, value] of Object.entries(fields(row.returningAgents, [...remaining.keys()]))) {
      const outgoing = remaining.get(prior)!;
      const counts = skillCounts(value);
      if (!counts || !agentSkills) throw Error("Missing skill counts for returning agents");
      for (const [skill, count] of Object.entries(counts)) {
        integer(count, 1, Math.min(incoming[skill] ?? 0, outgoing[skill] ?? 0));
        incoming[skill] -= count;
        outgoing[skill] -= count;
      }
      returningAgents[prior] = counts;
    }
    if (agentSkills) remaining.set(String(row.start), { ...agentSkills });
    return {
      start: String(row.start), completedRuns, models: usage, handoffs,
      ...(row.daily === undefined ? {} : { daily: parseDaily(row.daily, Object.values(usage), completedRuns) }),
      unresolved: integer(row.unresolved),
      userSkills: skillCounts(row.userSkills),
      agentSkills, returningAgents,
    };
  });
}
