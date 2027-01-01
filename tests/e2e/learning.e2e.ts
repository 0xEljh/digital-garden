import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

let root: string;
const source = readFileSync("examples/learning/aliasing.md", "utf8") +
  "\nSee [the notes](https://example.org/notes).\n";
const article = readFileSync("examples/learning/coin-flips.html", "utf8");

test.beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "learning-reader-"));
  const env = { ...process.env, GARDEN_LEARNING_ROOT: root, GARDEN_LEARNING_TARGET: "staging" };
  execFileSync("bun", ["scripts/garden-publish.ts", "init"], { env, stdio: "pipe" });
  for (const input of [source, readFileSync("examples/learning/temperature.md", "utf8"), article]) {
    execFileSync("bun", ["scripts/garden-publish.ts"], {
      env, stdio: "pipe", input: JSON.stringify({ format: 1, operation: "publish", target: "staging", source: input }),
    });
  }
  execFileSync("bun", ["scripts/garden-cat.ts", "-", "--preview", join(root, "preview.html")], { input: source });
  execFileSync("bun", ["scripts/garden-cat.ts", "-", "--preview", join(root, "article.html")], { input: article });
});

test.afterAll(() => rmSync(root, { recursive: true, force: true }));

test.beforeEach(async ({ context }) => {
  await context.route("/learning**", route => {
    const path = new URL(route.request().url()).pathname;
    const file = path === "/learning" ? "index.html" : `entry/${path.split("/").pop()}.html`;
    return route.fulfill({ path: join(root, "current/public", file), headers: { "Cache-Control": "private, no-store" } });
  });
});

test("file preview keeps the manuscript and controls without site destinations", async ({ page }) => {
  await page.goto(pathToFileURL(join(root, "preview.html")).href);
  await expect(page.getByRole("link")).toHaveText(["Skip to content", "the notes"]);
  await expect(page.getByRole("link", { name: "the notes" })).toHaveAttribute("href", "https://example.org/notes");
  await page.getByLabel("Change theme").selectOption("flexoki");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "flexoki");
  await page.getByRole("slider").press("ArrowLeft");
  await expect(page.locator("figcaption")).toContainText("2 Hz");
});

test("a filter survives both return links and browser Back, but not a fresh visit", async ({ page, context, isMobile }) => {
  const search = page.getByRole("searchbox");
  const result = page.getByRole("link", { name: /seven waves/ });
  await page.goto("/learning");
  for (const [back, query] of [
    [null, "Spinning wheel"], ["Learning log", "SEVEN"], ["All explanations", "three?"],
  ] as const) {
    await search.fill(query);
    await expect(page.getByRole("listitem")).toHaveCount(1);
    if (isMobile) await result.tap();
    else await result.press("Enter");
    await expect(page).toHaveURL("/learning/aliasing");
    if (back === "All explanations") {
      await page.getByRole("link", { name: "Skip to content" }).press("Enter");
      await expect(page.getByRole("main")).toBeFocused();
      await page.reload();
    }
    if (back) await page.getByRole("link", { name: back }).click();
    else await page.goBack();
    await expect(search).toHaveValue(query);
  }
  await expect(page.getByRole("listitem")).toHaveCount(1);
  const fresh = await context.newPage();
  await fresh.goto("/learning/aliasing");
  await fresh.getByRole("link", { name: "All explanations" }).click();
  await expect(fresh.getByRole("listitem")).toHaveCount(3);
  await fresh.close();
  await search.clear();
  await result.click();
  await page.getByRole("link", { name: "Learning log" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(3);
});

test("an HTML article keeps its own controls and styles and leads back to the log", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/learning");
  await page.getByRole("searchbox").fill("coin");
  await page.getByRole("link", { name: /coin/i }).click();
  await expect(page).toHaveURL("/learning/coin-flips");
  await page.getByRole("slider").fill("100");
  await expect(page.getByRole("status")).toContainText("100 flips");
  await page.getByRole("link", { name: "Try the extremes" }).click();
  await expect(page).toHaveURL("/learning/coin-flips#extremes");
  const back = page.getByRole("link", { name: "Learning log" });
  const color = (link: typeof back) => link.evaluate(e => getComputedStyle(e).color);
  expect(await color(back)).not.toBe(await color(page.getByRole("link", { name: "Try the extremes" })));
  await back.click();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await page.goto(pathToFileURL(join(root, "article.html")).href);
  await expect(page.getByRole("link")).toHaveText(["Try the extremes"]);
  expect(errors).toEqual([]);
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("file preview is readable and served links work", async ({ page }) => {
    await page.goto(pathToFileURL(join(root, "preview.html")).href);
    await expect(page.locator("figcaption")).toContainText("both 7 Hz and 3 Hz");
    await expect(page.getByRole("link")).toHaveText(["Skip to content", "the notes"]);
    await page.goto("/learning");
    await page.getByRole("link", { name: /seven waves/ }).click();
    await expect(page).toHaveURL("/learning/aliasing");
    await expect(page.getByRole("navigation").getByRole("link", { name: "learning" })).toHaveAttribute("href", "/learning");
    await expect(page.locator("figcaption")).toContainText("both 7 Hz and 3 Hz");
    await page.getByRole("link", { name: "All explanations" }).click();
    await expect(page.getByRole("listitem")).toHaveCount(3);
  });
});
