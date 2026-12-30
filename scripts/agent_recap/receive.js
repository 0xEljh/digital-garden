// Run under flock with `bun -e` in the deployed garden root.
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { agentReportVersion, parseWeeks } from "./lib/dashboard/agents.ts";

const path = "data/dashboard.json";
const weeks = parseWeeks(await Bun.stdin.json());
const prior = parseWeeks(JSON.parse(readFileSync(path, "utf8")));
const day = 86400000;
const now = new Date();
const end = Date.parse(now.toISOString().slice(0, 10)) - ((now.getUTCDay() + 6) % 7) * day;
const first = Math.max(Date.parse("2026-10-19"), end - 84 * day);
if (Date.parse(weeks[0].start) !== first || Date.parse(weeks.at(-1).start) !== end - 7 * day) {
  throw Error("Expected the current completed UTC weeks");
}
for (const week of weeks) {
  const old = prior.find(row => row.start === week.start);
  if (!week.daily || !week.userSkills || !week.agentSkills) throw Error("Missing detail");
  if (!old) continue;
  const total = (row, key) => Object.values(row.models).reduce((n, m) => n + m[key], 0);
  if (week.completedRuns < old.completedRuns || total(week, "runs") < total(old, "runs") ||
      total(week, "pricedRuns") < total(old, "pricedRuns")) {
    throw Error(`Coverage fell for ${week.start}`);
  }
}
const tmp = `${path}.${process.pid}.tmp`;
try {
  writeFileSync(tmp, JSON.stringify({ version: agentReportVersion, weeks }) + "\n",
    { mode: 0o600, flag: "wx" });
  renameSync(tmp, path);
} finally {
  rmSync(tmp, { force: true });
}
console.log(`Published ${weeks.length} weeks; ${weeks.at(-1).start}: ${weeks.at(-1).completedRuns} completed runs`);
