import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/preview/**", route => route.fulfill({ json: {} }));
});

test("topic and view survive reloads, reading, and browser history", async ({ page }) => {
  await page.goto("/posts");
  const views = page.getByRole("navigation", { name: "Posts view" });
  const topics = page.getByRole("navigation", { name: "Filter posts by topic" });
  await expect(views.getByRole("link", { name: "Logbook" })).toHaveAttribute("aria-current", "page");
  await topics.getByRole("link", { name: "math" }).click();
  await page.waitForURL("/posts/topics/math");
  await expect(topics.getByRole("link", { name: "math" })).toHaveAttribute("aria-current", "page");
  const titles = page.getByRole("list", { name: "Posts" }).getByRole("link");
  await expect(titles.filter({ hasText: "Low-Friction Time Accounting" })).toHaveCount(0);
  const count = await titles.count();
  await views.getByRole("link", { name: "Observatory" }).click();
  const chart = page.getByRole("group", { name: /^Star chart/ });
  await expect(chart.getByRole("link")).toHaveCount(count);
  const chartURL = page.url();
  await page.reload();
  await expect(chart.getByRole("link")).toHaveCount(count);
  await expect(topics.getByRole("link", { name: "math" })).toHaveAttribute("aria-current", "page");
  const target = chart.getByRole("link", { name: "Cut Cross Entropy, Visualized" });
  await target.press("Enter");
  await page.waitForURL(/\/posts\/cut-cross-entropy/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cut Cross Entropy, Visualized");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/posts\/cut-cross-entropy$/);
  await page.getByRole("link", { name: /← Star chart/ }).click();
  await expect(page).toHaveURL(chartURL);
  await expect(target).toHaveAttribute("aria-current", "true");
  await page.goBack();
  await expect(page).toHaveURL(/\/posts\/cut-cross-entropy/);
  await page.goBack();
  await expect(page).toHaveURL(chartURL);
  await page.goBack();
  await expect(page).toHaveURL("/posts/topics/math");
  await expect(titles).toHaveCount(count);
});

test("interactive prose and inline links keep the Observatory reading path", async ({ page }) => {
  await page.goto("/posts/cut-cross-entropy?view=observatory&topic=math");
  await expect(page.getByRole("link", { name: /← Star chart/ })).toBeVisible();
  const order = page.getByRole("button", { name: /Vocabulary:/ });
  await order.click();
  await expect(order).toHaveText("Vocabulary: original");
  await expect(page.getByRole("link", { name: "on-chip SRAM" })).toHaveAttribute("href", /view=observatory.*#gpu-memory$/);
  await page.getByRole("link", { name: "derivation of cross-entropy loss" }).click();
  await page.waitForURL(/\/posts\/cross-entropy/);
  await page.getByRole("link", { name: /← Star chart/ }).click();
  await expect(page).toHaveURL("/posts/topics/math?view=observatory");
});

for (const view of ["Logbook", "Observatory"]) {
  test(`${view} keeps the archive topic after following a related post outside it`, async ({ page }) => {
    await page.route("https://**", route => route.abort());
    const chart = view === "Observatory";
    const archive = `/posts/topics/triton${chart ? "?view=observatory" : ""}`;
    await page.goto(archive);
    const entries = chart
      ? page.getByRole("group", { name: /^Star chart/ })
      : page.getByRole("list", { name: "Posts" });
    const start = entries.getByRole("link", { name: /GPU Programming Basics/ });
    await start.press("Enter");
    await page.getByRole("article").getByRole("link", { name: "LR Scheduling and SGD" }).last().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("LR Scheduling and SGD");
    await page.getByRole("link", { name: chart ? /← Star chart/ : /← Logbook/ }).press("Enter");
    await expect(page).toHaveURL(archive);
    await expect(start).toBeFocused();
  });
}

test("the same post has the same number in both views", async ({ page }) => {
  await page.goto("/posts/topics/math");
  const title = "Derivation: Cross-Entropy";
  await page.getByRole("list", { name: "Posts" }).getByRole("link", { name: title }).click();
  const summary = page.getByRole("navigation", { name: "Post navigation" }).locator("summary");
  const number = (await summary.innerText()).match(/\d+/)![0];
  await page.getByRole("link", { name: /← Logbook/ }).click();
  await page.getByRole("link", { name: "Observatory" }).click();
  const chart = page.getByRole("group", { name: /^Star chart/ });
  await expect(chart.getByRole("link", { name: title })).toHaveText(number);
});

test("each archive history entry restores keyboard focus on repeated visits", async ({ page }) => {
  await page.goto("/posts/topics/math");
  const entry = page.getByRole("list", { name: "Posts" }).getByRole("link", { name: "Derivation: Cross-Entropy" });
  await entry.press("Enter");
  await page.waitForURL(/\/posts\/cross-entropy/);
  await page.getByRole("link", { name: /← Logbook/ }).press("Enter");
  await expect(entry).toBeFocused();
  const other = page.getByRole("list", { name: "Posts" }).getByRole("link", { name: "Cut Cross Entropy, Visualized" });
  await other.press("Enter");
  await page.waitForURL(/\/posts\/cut-cross-entropy/);
  await page.goBack();
  await expect(other).toBeFocused();
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cut Cross Entropy, Visualized");
  await page.goBack();
  await expect(other).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Derivation: Cross-Entropy");
  await page.goBack();
  await expect(entry).toBeFocused();
});

test("switching views preserves the keyboard return point of each archive visit", async ({ page }) => {
  await page.goto("/posts");
  const log = page.getByRole("list", { name: "Posts" });
  const original = log.getByRole("link", { name: "Cut Cross Entropy, Visualized" });
  await original.press("Enter");
  await page.getByRole("link", { name: /← Logbook/ }).press("Enter");
  await expect(original).toBeFocused();
  await page.getByRole("link", { name: "Observatory", exact: true }).press("Enter");
  const other = page.getByRole("group", { name: /^Star chart/ })
    .getByRole("link", { name: "Derivation: Cross-Entropy" });
  await other.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Derivation: Cross-Entropy");
  await page.goBack();
  await expect(other).toBeFocused();
  await page.goBack();
  await expect(original).toBeFocused();
  await page.goForward();
  await expect(other).toBeFocused();
});

test("a manually closed preview stays closed across view changes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Inline touch previews");
  await page.goto("/posts");
  const preview = page.getByRole("button", { name: "Preview LR Scheduling and SGD" });
  await preview.tap();
  await page.getByRole("link", { name: "LR Scheduling and SGD" }).tap();
  await page.waitForURL("/posts/classic-sgd");
  await page.goBack();
  await expect(preview).toHaveAttribute("aria-expanded", "true");
  await preview.tap();
  await expect(preview).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("link", { name: "Observatory" }).tap();
  await expect(page.getByRole("group", { name: /^Star chart/ })).toBeVisible();
  await page.getByRole("link", { name: "Logbook" }).tap();
  await expect(preview).toHaveAttribute("aria-expanded", "false");
});

test("previewing and reading are distinct actions", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/posts");
  const mobile = info.project.use.isMobile;
  const entries = page.getByRole("list", { name: "Posts" });
  const note = entries.getByRole("link", { name: "LR Scheduling and SGD" });
  if (mobile) {
    await page.getByRole("button", { name: "Preview LR Scheduling and SGD" }).tap();
  } else {
    await note.focus();
    await note.press("ArrowDown");
    await expect(note).not.toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(note).toBeFocused();
  }
  await expect(page.getByText("My first encounter with training internals", { exact: true })).toBeVisible();
  await note.click();
  await page.waitForURL("/posts/classic-sgd");
  await expect(page.getByRole("article").getByText("Note", { exact: true })).toBeVisible();
  await page.getByText(/entry \d+$/).first().click();
  await page.getByRole("navigation", { name: "Post navigation" })
    .getByRole("link", { name: "Derivation: Cross-Entropy" }).click();
  await page.waitForURL("/posts/cross-entropy");
  await expect(page.getByText("Deep dive", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Derivation: Entropy" })).toBeVisible();
  await page.getByRole("link", { name: /← Logbook/ }).click();
  await page.getByRole("link", { name: "Observatory" }).click();
  const chart = page.getByRole("group", { name: /^Star chart/ });
  const first = chart.getByRole("link").first();
  const another = chart.getByRole("link").nth(1);
  if (mobile) {
    await another.tap();
  } else {
    await first.dragTo(another);
  }
  await expect(another).toHaveAttribute("aria-current", "true");
  await expect(page.locator("main").evaluate(el => el.getAnimations({ subtree: true }).length)).resolves.toBe(0);
  const href = await another.getAttribute("href");
  if (mobile) await another.tap();
  else await another.press("Enter");
  await page.waitForURL(href!);
});
