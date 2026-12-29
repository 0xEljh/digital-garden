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
  expect(html).toContain("$0.90");
  expect(html).toContain("not actual spend");
  expect(html).toContain("Weekly agent hours and API estimates");
});
