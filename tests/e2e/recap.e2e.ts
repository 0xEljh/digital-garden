import { expect, test } from "@playwright/test";

test("dashboard history restores period totals even when the dates match", async ({ page }) => {
  test.skip(process.env.DASHBOARD_FIXTURE !== "1", "Requires the sample dashboard");
  await page.goto("/dashboard");
  const chart = page.getByRole("slider", { name: "Inspect weekly agent time" });
  const trace = page.getByRole("button", { name: /^Trace Claude Opus/ });
  await page.getByRole("link", { name: "4 weeks" }).click();
  await expect(page).toHaveURL("/dashboard?weeks=4");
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
