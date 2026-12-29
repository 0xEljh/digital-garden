import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { report } from "@/lib/dashboard/report";
import { Recap } from "./recap";

test("activity ranks five tools and chats against their full category totals", () => {
  const data = report([], [{
    start: Date.parse("2026-12-14"), total: 7200, dev: 3600, design: 3000, chat: 1800,
    tools: [
      { name: "SSH", seconds: 120 }, { name: "Terminal", seconds: 600 },
      { name: "Neovim", seconds: 480 }, { name: "GitHub", seconds: 360 },
      { name: "OpenCode", seconds: 240 }, { name: "T3 Code", seconds: 900 },
    ],
    chats: [
      { name: "Poe", seconds: 60 }, { name: "Claude", seconds: 300 },
      { name: "Gemini", seconds: 240 }, { name: "Grok", seconds: 180 },
      { name: "Copilot", seconds: 120 }, { name: "ChatGPT", seconds: 720 },
    ],
  }])!;
  const text = renderToStaticMarkup(<Recap data={data} />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  expect(text).toContain("Design 0h 50m");
  expect(text).toContain("dev tools 1h 00m T3 Code 0h 15m 25.0%");
  expect(text).toContain("OpenCode 0h 04m 6.7%");
  expect(text).toContain("AI chat 0h 30m ChatGPT 0h 12m 40.0%");
  expect(text).toContain("Copilot 0h 02m 6.7%");
  expect(text).not.toMatch(/SSH|Poe|Unattributed/);
});

test("weekly activity averages use recorded calendar weeks without projecting partial days", () => {
  const day = { total: 7200, dev: 3600, design: 2400, chat: 1200 };
  const data = report([], [
    { ...day, start: Date.parse("2026-11-23"), partial: true,
      tools: [{ name: "T3 Code", seconds: 3539.5 }], chats: [{ name: "Claude", seconds: 45 }] },
    { ...day, start: Date.parse("2026-11-24") },
    { ...day, start: Date.parse("2026-12-14") },
  ], "4")!;
  const text = renderToStaticMarkup(<Recap data={data} />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  expect(text).toContain("active time 6h 00m 3h 00m/week");
  expect(text).toContain("Dev 3h 00m 1h 30m/week 50.0%");
  expect(text).toContain("Design 2h 00m 1h 00m/week 33.3%");
  expect(text).toContain("Other active 1h 00m 0h 30m/week 16.7%");
  expect(text).toContain("dev tools 3h 00m 1h 30m/week T3 Code 0h 59m 0h 29m/week");
  expect(text).toContain("AI chat 1h 00m 0h 30m/week Claude 0h 01m &lt;1m/week");
});
