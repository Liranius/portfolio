import { expect, test } from "@playwright/test";

test.use({ locale: "zh-TW", colorScheme: "light", reducedMotion: "reduce" });

test(
  "从作品跨到文章、工具和个人页，返回后保留偏好与阅读记录",
  { tag: "@editorial" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(page).toHaveURL(/\/zh\/$/);
    await page.locator("[data-theme-control]").click();
    await page.locator("[data-kind=games]").click();
    await page.locator("[data-view=list]").click();
    await expect(page.locator("#gallery.list h3")).toHaveText(["气泡星星", "扫雷"]);

    const nav = page.locator(".primary-nav");
    await nav.getByText("工程实践").click();
    await page.locator("#demo-guide a").click();
    await page.locator('[data-chapter="demo-bookmark"]').click();
    await page.locator(".related-resource").click();
    await expect(page.locator(".decision-chain")).toBeVisible();
    await page.locator("[data-switch-lang]").click();
    await expect(page).toHaveURL(/\/en\/tools\/plumbline\/#knowledge$/);
    await expect(page.locator("[data-module=knowledge]")).toHaveAttribute("aria-pressed", "true");

    await nav.getByText("About").click();
    const cooking = page.locator('[data-show="smart-cooking"]');
    await cooking.click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName(/Smart Cooking/);
    await page.keyboard.press("Escape");
    await expect(cooking).toBeFocused();

    await nav.getByText("Work").click();
    await expect(page.locator("#gallery.list h3")).toHaveText(["Bubble Star", "Minesweeper"]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await nav.getByText("Engineering").click();
    await page.locator("#demo-guide a").click();
    await page.locator(".start-reading").click();
    await expect(page).toHaveURL(/\/en\/articles\/demo-bookmark\/$/);
    await page.locator(".rail .back").click();
    await expect(page).toHaveURL(/\/en\/series\/demo-guide\/$/);
    await page.locator("[data-defaults]").click();
    await expect(page).toHaveURL(/\/zh\/series\/demo-guide\/$/);
    await expect(page.locator("[data-theme-control]")).toHaveAttribute("aria-pressed", "false");
    expect(errors).toEqual([]);
  },
);

test.describe("禁用脚本时的工具链接", () => {
  test.use({ javaScriptEnabled: false });

  test("从财事正文跳到 Plumbline 对应的规范说明", async ({ page }) => {
    await page.goto("/zh/articles/verify-checks/");
    await page.locator(".related-resource").click();
    await expect(page).toHaveURL(/\/zh\/tools\/plumbline\/#standards$/);
    await expect(page.locator("#standards h2")).toBeInViewport();
    await expect(page.locator("#standards a")).toHaveAttribute("href", /\/zh\/articles\//);
    await expect(page.locator("[data-explore]")).toBeHidden();
  });
});
