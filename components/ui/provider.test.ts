import { expect, test } from "bun:test";
import { DEFAULT_DISPLAY_THEME, DISPLAY_THEMES } from "@/lib/display-theme";
import { system } from "./provider";

test("every display theme overrides the default palette", () => {
  const css = JSON.stringify(system.getTokenCss());
  for (const theme of DISPLAY_THEMES) {
    if (theme !== DEFAULT_DISPLAY_THEME) expect(css).toContain(`[data-theme=${theme}]`);
  }
});
