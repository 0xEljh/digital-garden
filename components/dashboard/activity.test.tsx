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
