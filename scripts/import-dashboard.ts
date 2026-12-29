import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { agentReportVersion, parseWeeks } from "../lib/dashboard/agents";

const source = process.argv[2];
if (!source || process.argv.length !== 3) {
  console.error("Usage: bun scripts/import-dashboard.ts normalized.json");
  process.exit(1);
}

async function load() {
  const text = await readFile(source, "utf8");
  try {
    return JSON.parse(text);
  } catch {
    throw Error("Invalid JSON");
  }
}

try {
  const weeks = parseWeeks(await load(), "normalized");
  const dir = join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  const temp = join(dir, `dashboard-${process.pid}.json`);
  try {
    await writeFile(temp, JSON.stringify({ version: agentReportVersion, weeks }) + "\n");
    await rename(temp, join(dir, "dashboard.json"));
  } finally {
    await rm(temp, { force: true });
  }
  console.log(`Imported ${weeks.length} ${weeks.length === 1 ? "week" : "weeks"} into data/dashboard.json`);
} catch (error) {
  console.error("Import failed:", error instanceof Error ? error.message : "Invalid input");
  process.exitCode = 1;
}
