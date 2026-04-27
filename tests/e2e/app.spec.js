import { expect, test } from "@playwright/test";

test("assembles and renders browser-only results", async ({ page }) => {
  await page.goto("/");
  await page.locator("#compile-form button[type='submit']").click();
  await expect(page.locator("#result")).toBeVisible();
  await expect(page.locator("#disasm tbody tr").first()).toBeVisible();
  await expect(page.locator("#graph-container svg")).toBeVisible();
});

test("assembles bundled examples for every supported architecture", async ({ page }) => {
  await page.goto("/");
  const options = await page.locator("#shellcodes option").count();

  for (let index = 0; index < options; index += 1) {
    await page.selectOption("#shellcodes", String(index));
    await page.locator("#compile-form button[type='submit']").click();
    await expect(page.locator("#error")).toBeEmpty();
    await expect(page.locator("#disasm tbody tr").first()).toBeVisible();
  }
});

test("graph labels fit inside graphviz node boxes", async ({ page }) => {
  await page.goto("/");
  await page.locator("#compile-form button[type='submit']").click();
  await page.locator("#graph-container svg").waitFor({ timeout: 15000 });

  const overflowingNodes = await page.locator("#graph-container svg g.node").evaluateAll((nodes) =>
    nodes.filter((node) => {
      const shape = node.querySelector("path, polygon, ellipse");
      if (!shape) {
        return false;
      }
      const shapeBox = shape.getBBox();
      const textBoxes = Array.from(node.querySelectorAll("text")).map((text) => text.getBBox());
      return textBoxes.some(
        (textBox) =>
          textBox.x < shapeBox.x - 1 ||
          textBox.y < shapeBox.y - 1 ||
          textBox.x + textBox.width > shapeBox.x + shapeBox.width + 1 ||
          textBox.y + textBox.height > shapeBox.y + shapeBox.height + 1,
      );
    }).length,
  );

  expect(overflowingNodes).toBe(0);
});
