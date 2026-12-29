import { expect, test } from "@playwright/test";

test("both rankings link to pinned skill files and explain expanded entries", async ({ page, isMobile }) => {
  await page.goto("/dashboard?weeks=4");
  const tip = page.getByRole("tooltip");
  for (const kind of ["user", "agent"]) {
    const name = `${kind}-invoked skills`;
    const list = page.getByRole("list", { name });
    await expect(list.getByRole("link")).toHaveCount(6);
    await page.getByRole("button", { name: `Show all ${name}` }).press("Space");
    await page.mouse.move(0, 0);
    const links = await list.getByRole("link").evaluateAll(nodes => nodes.map(node => ({
      skill: node.textContent, href: node.getAttribute("href"),
    })));
    expect(links.length).toBeGreaterThan(6);
    for (const { skill, href } of links) {
      expect(href).toMatch(new RegExp(`^https://github\\.com/0xEljh/dotfiles/blob/[a-f0-9]{40}/ai-tools/shared/skills/${skill}/SKILL\\.md$`));
    }
    const collapse = page.getByRole("button", { name: `Collapse ${name}` });
    await expect(collapse).toBeInViewport({ ratio: 1 });
    await expect(tip).toBeHidden();
    await collapse.press("Shift+Tab");
    const last = list.getByRole("link").last();
    await expect(last).toBeFocused();
    await expect(tip).toBeVisible();
    await expect(last).toHaveAccessibleDescription(await tip.innerText());
    await expect(tip).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await expect(last).toBeFocused();
    await collapse.click();
    await expect(list.getByRole("link")).toHaveCount(6);
  }
  await page.getByRole("button", { name: "Show all agent-invoked skills" }).click();
  const unavailable = page.getByText("tinycharts", { exact: true });
  await unavailable.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  if (isMobile) {
    await unavailable.tap();
    await expect(tip).toContainText("No public source available.");
    await page.getByRole("heading", { name: "agent-invoked skills" }).tap();
    await expect(tip).toBeHidden();
    await unavailable.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  }
  const before = await page.evaluate(() => window.scrollY);
  await unavailable.hover();
  await expect(tip).toContainText("No public source available.");
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await expect(page.getByRole("link", { name: "tinycharts" })).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();
  const research = page.getByRole("list", { name: "user-invoked skills" }).getByRole("link", { name: "research" });
  await research.scrollIntoViewIfNeeded();
  await research.hover();
  await expect(tip).toContainText("primary sources");
  await expect(tip).toBeInViewport({ ratio: 1 });
});
