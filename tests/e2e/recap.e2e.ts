import { expect, test } from "@playwright/test";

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
