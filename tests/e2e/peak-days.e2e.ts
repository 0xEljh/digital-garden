import { expect, test } from "@playwright/test";

test("daily peaks follow the pinned week and restore independently on Escape", async ({ page }) => {
  await page.goto("/dashboard?weeks=4");
  const peaks = page.getByRole("region", { name: "Peak days" });
  const chart = page.getByRole("slider", { name: "Inspect weekly agent time" });
  const period = /9h 00m.*16 Dec 2026.*\$21\.30.*10 Dec 2026/;
  await expect(peaks).toHaveText(period);
  await chart.press("Home");
  await expect(peaks).toHaveText(/6h 00m.*24 Nov 2026.*2 days tied.*\$9\.90.*26 Nov 2026/);
  await chart.press("Escape");
  await expect(peaks).toHaveText(period);

  await page.getByRole("link", { name: "1 week", exact: true }).click();
  await expect(peaks).toHaveText(/9h 00m.*16 Dec 2026.*\$17\.80.*18 Dec 2026/);
  await page.getByRole("button", { name: "Previous week" }).press("Enter");
  await expect(peaks).toHaveText(/7h 30m.*11 Dec 2026.*\$21\.30.*10 Dec 2026/);
  await page.keyboard.press("Escape");
  await expect(peaks).toHaveText(/9h 00m.*16 Dec 2026.*\$17\.80.*18 Dec 2026/);

  await page.getByRole("link", { name: "12 weeks" }).click();
  await expect(peaks).toContainText("4 of 12 weeks");
  await chart.press("Home");
  await expect(peaks).toContainText("Daily totals unavailable");
});
