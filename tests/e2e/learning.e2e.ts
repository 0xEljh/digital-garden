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
const themed = article
  .replace("<style>", '<meta name="garden-theme" content="site">\n<style>')
  .replace(/body \{.*\}/, "h2 { color: var(--warm); font-family: serif; }")
  .replace("  a { color: #a14420; }\n", "");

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
  execFileSync("bun", ["scripts/garden-cat.ts", "-", "--preview", join(root, "themed.html")], { input: themed });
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
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await page.getByRole("slider").press("ArrowLeft");
  await expect(page.locator("figcaption")).toContainText("2 Hz");
});

test("the site menu reaches Learning and returns to site search", async ({ page, isMobile }) => {
  await page.goto("/posts");
  const nav = page.getByRole("navigation", { name: "Main", exact: true });
  for (const path of ["/posts", "/learning"]) {
    await expect(page).toHaveURL(path);
    if (isMobile) await nav.getByRole("button", { name: "Open Menu" }).click();
    await expect(nav.getByRole("link")).toHaveText(["home", "portfolio", "log", "learning", "stats"]);
    if (path === "/posts") await nav.getByRole("link", { name: "learning" }).click();
  }
  await expect(page.getByLabel("Change theme")).toHaveCount(0);
  await nav.getByRole("button", { name: /search/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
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

test("an HTML article can take the reader's theme for whatever it leaves unstyled", async ({ page }) => {
  const style = (selector: string, property: string) => page.locator(selector).first()
    .evaluate((e, name) => getComputedStyle(e).getPropertyValue(name), property);
  await page.goto(pathToFileURL(join(root, "themed.html")).href);
  expect(await style("body", "background-color")).toBe("rgb(31, 31, 40)");
  expect(await style("h1", "font-family")).toContain("Tickerbit");
  expect(await style("h2", "font-family")).toBe("serif");
  await page.goto("/learning");
  await page.evaluate(() => localStorage.setItem("theme", "flexoki"));
  await page.goto("/learning/coin-flips");
  expect(await style("body", "background-color")).toBe("rgb(251, 249, 245)");
  await page.route("/learning/themed", route => route.fulfill({ path: join(root, "themed.html") }));
  await page.goto("/learning/themed");
  expect(await style("body", "background-color")).toBe("rgb(16, 15, 15)");
  expect(await style("h2", "color")).toBe("rgb(218, 112, 44)");
  await page.getByRole("slider").fill("100");
  await expect(page.getByRole("status")).toContainText("100 flips");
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
