import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { report } from "@/lib/dashboard/report";
import { ModelStory } from "./model-story";

test("the comparison explains prior-week estimates even when the latest agent report is missing", () => {
  const { current, series } = report([{
    start: "2025-03-17", completedRuns: 3,
    models: { "GPT-6.1 Sol": { seconds: 60, runs: 1, pricedRuns: 1, apiMicros: 900000 } },
    handoffs: [], unresolved: 0, agentSkills: {}, returningAgents: {}, userSkills: {},
  }], [], "1", Date.parse("2025-03-31"))!;
  const html = renderToStaticMarkup(
    <ModelStory current={current} series={series} initial={1} pinned={0} pin={() => {}} />,
  );
  expect(html).toContain("1 of 3 runs timed");
  expect(html).toContain("17 Mar–23 Mar: 0h 01m, $0.90 API estimate, 1 of 3 runs priced");
  expect(html).toContain("24 Mar–30 Mar: time unavailable, estimate unavailable");
});

test("weekly agent time includes idle weeks but skips missing and entirely untimed weeks", () => {
  const empty = { handoffs: [], unresolved: 0, agentSkills: {}, returningAgents: {}, userSkills: {}, models: {} };
  const { current, series } = report([
    { ...empty, start: "2025-03-10", completedRuns: 3,
      models: { "GPT-6.1 Sol": { seconds: 7139, runs: 2, pricedRuns: 0, apiMicros: null } } },
    { ...empty, start: "2025-03-17", completedRuns: 0 },
    { ...empty, start: "2025-03-24", completedRuns: 1 },
  ], [], "4", Date.parse("2025-04-07"))!;
  const html = renderToStaticMarkup(
    <ModelStory current={current} series={series} initial={null} pinned={null} pin={() => {}} />,
  );
  expect(html).toContain("1h 59m of agent work, 0h 59m per week, 59m 30s per run");
  expect(html).toContain("Trace GPT-6.1 Sol: 100% of agent time, 1h 59m, 0h 59m per week, 59m 30s per run");
});
