import { expect, test } from "@playwright/test";

test("作品集主页在视口内完整展示", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Liranius 的作品集");
  await expect(page.getByRole("heading", { level: 1, name: "Liranius 的作品集" })).toBeInViewport();
  await expect(page.getByText("这里记录我做过的项目与创作。")).toBeInViewport();
  const fitsViewport = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(fitsViewport).toBe(true);
});
