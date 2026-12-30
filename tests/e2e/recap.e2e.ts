import { expect, test } from "@playwright/test";

test("a traced model stays visible when it drops out of the top eight", async ({ page }) => {
  await page.goto("/dashboard?weeks=12");
  const rows = page.getByRole("button", { name: /^Trace / });
  const sol = page.getByRole("button", { name: /^Trace GPT-6\.1 Sol:/ });
  const next = page.getByRole("button", { name: "Next week", exact: true });
  await expect(rows).toHaveCount(8);
  await next.click();
  await expect(sol).toHaveCount(0);
  const more = page.getByRole("button", { name: "Show more (1)" });
  await more.click();
  await expect(rows).toHaveCount(9);
  await expect(sol).toBeVisible();
  const less = page.getByRole("button", { name: "Show less", exact: true });
  await less.click();
  await next.click();
  await sol.click();
  await page.getByRole("button", { name: "Previous week", exact: true }).click();
  await expect(sol).toHaveAttribute("aria-pressed", "true");
  await less.click();
  await expect(rows).toHaveCount(8);
  await expect(page.getByRole("status").filter({ hasText: "16h 01m" })).toContainText("$36.05");
  await more.click();
  await expect(sol).toHaveAttribute("aria-pressed", "false");
});

test("weekly averages follow the displayed period and disappear for individual weeks", async ({ page }) => {
  await page.goto("/dashboard?weeks=4");
  const chart = page.getByRole("slider");
  const tools = page.getByRole("list", { name: "dev tools" });
  const opus = page.getByRole("button", { name: /^Trace Claude Opus/ });
  await expect(page.getByText("25h 44m/week")).toBeVisible();
  await expect(opus.getByText("8h 41m/week")).toBeVisible();
  await expect(tools.getByText("0h 30m/week")).toBeVisible();
  await expect(page.getByRole("region", { name: "Peak days" })).not.toContainText("/week");
  await chart.hover();
  await expect(opus).not.toContainText("/week");
  await expect(tools.getByText("0h 30m/week")).toBeVisible();
  await chart.press("End");
  await expect(page.getByText(/\/week/)).toHaveCount(0);
  await chart.press("Escape");
  await expect(opus.getByText("8h 41m/week")).toBeVisible();
  await expect(tools.getByText("0h 30m/week")).toBeVisible();
  await page.getByRole("link", { name: "12 weeks" }).click();
  await expect(page.getByText("20h 48m/week")).toBeVisible();
  await expect(tools.getByText("0h 10m/week")).toBeVisible();
  await page.getByRole("link", { name: "1 week", exact: true }).click();
  await expect(page.getByRole("button", { name: "Next week" })).toBeDisabled();
  await expect(page.getByText(/\/week/)).toHaveCount(0);
});

test("weekly usage lines select the same week as the rankings and tools", async ({ page, isMobile }) => {
  await page.goto("/dashboard?weeks=4");
  const chart = page.getByRole("group", { name: "Weekly agent hours and API estimates" });
  const latest = chart.getByRole("button", { name: /14 Dec–20 Dec.*32h 00m.*\$70.03/ });
  if (isMobile) await latest.tap();
  else await latest.click();
  await expect(latest).toHaveAttribute("aria-pressed", "true");
  await expect(chart.getByText("32h 00m")).toBeVisible();
  await expect(chart.getByText("$70.03")).toBeVisible();
  if (!isMobile) {
    await page.getByRole("slider").focus();
    await chart.getByRole("button").first().hover();
    await expect(chart.getByText("23 Nov–29 Nov")).toBeVisible();
    await expect(chart.getByText("$43.06")).toBeVisible();
    await expect(latest).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("End");
    await expect(chart.getByText("14 Dec–20 Dec")).toBeVisible();
  }
  await expect(page.getByRole("list", { name: "dev tools" })).toContainText("T3 Code");
  await expect(page.getByRole("list", { name: "AI chat" })).toContainText("Claude");
  await page.getByRole("button", { name: "Show all user-invoked skills" }).click();
  await expect(page.getByRole("list", { name: "user-invoked skills" })).toContainText("high-standards");
  await latest.press("ArrowLeft");
  const previous = chart.getByRole("button", { name: /7 Dec–13 Dec/ });
  await expect(previous).toBeFocused();
  await expect(previous).toHaveAttribute("aria-pressed", "true");
  await expect(chart.getByText("26h 22m")).toBeVisible();
  await expect(chart.getByText("$58.65")).toBeVisible();
  if (isMobile) {
    await chart.getByText("$58.65").tap();
    await expect(previous).toHaveAttribute("aria-pressed", "true");
  }
  await previous.press("Home");
  await expect(page.getByText("T3 Code", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(chart.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "dev tools" })).toContainText("T3 Code");
});

test.describe("mixed mouse and touch input", () => {
  test.use({ hasTouch: true });

  test("touch selection overrides a stationary weekly usage preview", async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 1800 });
    await page.goto("/dashboard?weeks=4");
    const usage = page.getByRole("group", { name: "Weekly agent hours and API estimates" });
    await usage.getByRole("button", { name: /7 Dec–13 Dec/ }).hover();
    await expect(usage.getByText("$58.65")).toBeVisible();
    await page.getByRole("slider").tap({ position: { x: 2, y: 50 } });
    await expect(usage.getByRole("button", { pressed: true })).toHaveAccessibleName(/23 Nov–29 Nov/);
    await expect(usage.getByText("$43.06")).toBeVisible();
    await usage.getByRole("button", { name: /7 Dec–13 Dec/ }).hover();
    await expect(usage.getByText("$58.65")).toBeVisible();
    await page.getByRole("button", { name: /^Showing / }).tap();
    await expect(usage.getByText("$70.03")).toBeVisible();
  });
});

test("skill rankings follow the selected week independently", async ({ page }) => {
  await page.goto("/dashboard?weeks=4");
  const user = page.getByRole("list", { name: "user-invoked skills" }).getByRole("listitem").first();
  const agent = page.getByRole("list", { name: "agent-invoked skills" }).getByRole("listitem").first();
  await expect(user).toHaveText("research22");
  await expect(agent).toHaveText("browser-qa49");
  await page.getByRole("slider").press("Home");
  await expect(user).toHaveText("research6");
  await expect(agent).toHaveText("design-docs12");
});

test("one-week comparison keeps Escape available at the previous week", async ({ page }) => {
  await page.goto("/dashboard?weeks=1");
  const previous = page.getByRole("button", { name: "Previous week" });
  const next = page.getByRole("button", { name: "Next week" });
  await previous.press("Enter");
  await expect(previous).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(next).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(next).toBeDisabled();
  await expect(page.getByText(/61 confirmed/)).toBeVisible();
});

test("keyboard week selection takes precedence over a stationary pointer", async ({ page }) => {
  await page.goto("/dashboard?weeks=4");
  const next = page.getByRole("button", { name: "Next week" });
  const chart = page.getByRole("slider");
  await next.focus();
  await chart.hover({ position: { x: 2, y: 50 } });
  await expect(chart).toHaveAttribute("aria-valuetext", "23 Nov–29 Nov");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Showing 30 Nov–6 Dec/ })).toBeVisible();
  await expect(chart).toHaveAttribute("aria-valuetext", "30 Nov–6 Dec");

  const trace = page.getByRole("button", { name: /^Trace Claude Opus/ });
  await trace.press("Enter");
  await expect(trace).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Showing / }).focus();
  await chart.hover({ position: { x: 2, y: 50 } });
  await expect(chart).toHaveAttribute("aria-valuetext", "23 Nov–29 Nov");
  await page.keyboard.press("Enter");
  await expect(chart).toHaveAttribute("aria-valuetext", "All 4 weeks");
  await expect(trace).toHaveAttribute("aria-pressed", "false");
});

test("both sides of a selected handoff count just the selected tasks", async ({ page }) => {
  await page.goto("/dashboard?weeks=1");
  await expect(page.getByText(/Sample data/)).toBeVisible();
  const totals = () => page.locator("[data-side]").evaluateAll(banks => banks.map(bank =>
    [...bank.querySelectorAll("button")].reduce((sum, row) =>
      sum + Number(row.ariaLabel?.match(/(?:delegated|executed) (\d+)/)?.[1]), 0)));
  expect(await totals()).toEqual([61, 61]);
  const sender = page.getByRole("button", { name: /^Astra 6.3 delegated 45/ });
  await sender.click();
  await page.mouse.move(0, 0);
  expect(await totals()).toEqual([45, 45]);
  await page.getByRole("button", { name: "Astra 6.3 to Neon: 26 tasks" }).press("Enter");
  expect(await totals()).toEqual([26, 26]);
  await page.keyboard.press("Escape");
  expect(await totals()).toEqual([61, 61]);
});

test("dashboard history restores period totals even when the dates match", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(
    page.getByText(/Sample data/),
    "Stop the existing dev server or restart it with DASHBOARD_FIXTURE=1",
  ).toBeVisible();
  const chart = page.getByRole("slider", { name: "Inspect weekly agent time" });
  const trace = page.getByRole("button", { name: /^Trace Claude Opus/ });
  await expect(chart).toHaveAttribute("aria-valuetext", "All 4 weeks");
  await page.getByRole("link", { name: "4 weeks" }).click();
  await expect(page).toHaveURL("/dashboard?weeks=4");
  // The address bar changes before the new chart mounts. Both visits show the same dates.
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/dashboard\?weeks=4$/);
  await chart.press("Home");
  await trace.click();
  await expect(trace).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/47 confirmed/)).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText(/213 confirmed/)).toBeVisible();
  await expect(trace).toHaveAttribute("aria-pressed", "false");
  await chart.press("End");
  await expect(page.getByText(/61 confirmed/)).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL("/dashboard?weeks=4");
  await expect(page.getByText(/213 confirmed/)).toBeVisible();
});
