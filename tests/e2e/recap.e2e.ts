import { expect, test } from "@playwright/test";

test("weekly hours and cost bars select the same week as the rankings and tools", async ({ page }) => {
  await page.goto("/dashboard?weeks=4");
  const bars = page.getByRole("group", { name: "Weekly agent hours and API estimates" });
  const latest = bars.getByRole("button", { name: /14 Dec–20 Dec.*32h 00m.*\$70.03/ });
  await latest.click();
  await expect(latest).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("list", { name: "dev tools" })).toContainText("T3 Code");
  await expect(page.getByRole("list", { name: "AI chat" })).toContainText("Claude");
  await page.getByRole("button", { name: "Show all user-invoked skills" }).click();
  await expect(page.getByRole("list", { name: "user-invoked skills" })).toContainText("high-standards");
  await bars.getByRole("button").first().click();
  await expect(page.getByText("T3 Code", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("list", { name: "dev tools" })).toContainText("T3 Code");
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
