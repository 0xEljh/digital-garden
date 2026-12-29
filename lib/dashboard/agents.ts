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
export const agentReportVersion = 2;

type Usage = { seconds: number; runs: number; apiMicros: number | null };
export type Handoff = { from: Model; to: Model; count: number };
export type Week = {
  start: string;
  completedRuns: number;
  models: Partial<Record<Model, Usage>>;
  handoffs: Handoff[];
  unresolved: number;
  userSkills: Record<string, number> | null;
  agentSkills: Record<string, number> | null;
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
function estimate(tokens: unknown, rates: unknown) {
  if (tokens === null && rates === null) return null;
  if (!Array.isArray(tokens) || !Array.isArray(rates) || tokens.length !== 4 || rates.length !== 4) {
    throw Error("Expected four token counts and four prices, or null for both");
  }
  const total = tokens.reduce((sum, amount, i) => {
    const rate = rates[i];
    if (!Number.isFinite(rate) || rate < 0) throw Error("Invalid API price");
    return sum + integer(amount, 0, Number.MAX_SAFE_INTEGER) * rate;
  }, 0);
  return Math.round(total);
}

export function parseWeeks(input: unknown, format: "public" | "normalized" = "public"): Week[] {
  const { version, weeks } = fields(input, ["version", "weeks"]);
  if (version !== agentReportVersion || !Array.isArray(weeks) || weeks.length < 1 || weeks.length > 12) {
    throw Error(`Expected version ${agentReportVersion} and 1–12 weeks`);
  }
  let nextStart: number | undefined;
  return weeks.map(raw => {
    const row = fields(raw, ["start", "completedRuns", "models", "handoffs", "unresolved", "userSkills", "agentSkills"]);
    const start = dateMs(row.start);
    if (new Date(start).getUTCDay() !== 1 || (nextStart !== undefined && start !== nextStart) ||
        start + 7 * dayMs > Date.now()) throw Error("Expected consecutive, completed Monday–Sunday weeks");
    nextStart = start + 7 * dayMs;

    const usage: Week["models"] = {};
    for (const [key, value] of Object.entries(fields(row.models, models))) {
      const normalized = format === "normalized";
      const item = fields(value, normalized
        ? ["seconds", "runs", "tokens", "usdPerMillion"]
        : ["seconds", "runs", "apiMicros"]);
      const price = normalized ? estimate(item.tokens, item.usdPerMillion) : item.apiMicros;
      usage[model(key)] = {
        seconds: integer(item.seconds, 1),
        runs: integer(item.runs, 1),
        apiMicros: price === null ? null : integer(price, 0, 1e12),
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
    return {
      start: String(row.start), completedRuns: integer(row.completedRuns, measured), models: usage, handoffs,
      unresolved: integer(row.unresolved),
      userSkills: skillCounts(row.userSkills),
      agentSkills: skillCounts(row.agentSkills),
    };
  });
}
