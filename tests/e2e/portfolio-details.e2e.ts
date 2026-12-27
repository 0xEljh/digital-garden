import { expect, test } from "@playwright/test";

test("the paper compares all four objectives on the same round-six data", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/portfolio");
  await page.getByRole("link", { name: /Success Can Still Fail/ }).click();
  await expect(page).toHaveURL(/\/portfolio\/success-can-still-fail$/, { timeout: 15_000 });
  await expect(page.getByRole("link", { name: /Figure 5a/ })).toHaveAttribute(
    "href", "https://arxiv.org/html/2611.38977v1#S4.F5",
  );

  const figure = page.getByRole("figure");
  const weight = page.getByRole("checkbox", { name: "Weight by token probability" });
  const anchor = page.getByRole("checkbox", { name: "Anchor to the base model" });
  const toggle = async (control: typeof weight) => {
    if (testInfo.project.use.isMobile) await control.tap();
    else await control.press("Space");
  };
  const expectResult = async (name: string, score: string) => {
    await expect(figure.getByRole("status")).toHaveText(`${name} · ${score} mean success`);
    await expect(figure.getByText(score, { exact: true })).toBeVisible();
  };

  await expect(weight).toBeChecked();
  await expect(anchor).not.toBeChecked();
  await expectResult("Dynamic Fine-Tuning", "22.2%");
  await toggle(anchor);
  await expectResult("Anchored Supervised Fine-Tuning", "66.8%");
  await toggle(weight);
  await expectResult("Supervised Fine-Tuning + KL", "51.7%");
  await toggle(anchor);
  await expectResult("Supervised Fine-Tuning", "54.2%");
  await toggle(weight);
  await expectResult("Dynamic Fine-Tuning", "22.2%");

  await page.getByRole("link", { name: /Back to portfolio/ }).click();
  await expect(page).toHaveURL(/\/portfolio$/);
});

test("switching between VIGIL's memory stores leaves the full write-up and source accessible", async ({ page }) => {
  await page.goto("/portfolio/vigil-vision-memory");
  const recall = page.getByRole("radio", { name: "Entity recall" });
  await expect(recall).toBeChecked();
  const result = page.getByRole("figure").getByRole("status");
  await expect(result).toContainText("Vector index");
  await recall.press("ArrowDown");
  await expect(result).toContainText("Historical graphs");
  await expect(page.getByText(/Created over a weekend at the Mistral Worldwide/)).toBeVisible();
  await expect(page.getByRole("link", { name: /View Source/ })).toHaveAttribute(
    "href", "https://github.com/0xEljh/VIGIL",
  );
});
