import { expect, test } from "@playwright/test";

for (const lang of ["zh", "en"]) {
  const en = lang === "en";

  test(`${lang} · 演示图注、史料与图标许可均可访问`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    const dialog = page.locator("#detail");
    const caption = dialog.locator("#media-description");
    await page.locator("#anastock button.action").click();
    await page.keyboard.press("ArrowLeft");
    await expect(caption).toContainText(en ? "fictional" : "虚构");
    await expect(dialog.locator(".stage img")).toHaveAttribute("src", /live-demo\..+\.png$/);
    await page.keyboard.press("Escape");

    await page.locator("#smart-cooking button.action").click();
    await page.keyboard.press("ArrowRight");
    await expect(caption).toContainText(en ? "three preset recipes" : "三份预设菜谱");
    await expect(dialog.locator(".credit-link")).toHaveAttribute(
      "href",
      `/${lang}/credits/#lucide`,
    );
    await page.keyboard.press("ArrowRight");
    await expect(caption).toContainText(en ? "42 minutes" : "42 分钟");
    await page.keyboard.press("Escape");

    await page.locator("#chairman-mao-chatbot button.action").click();
    await expect(caption).toContainText(en ? "notes" : "整理稿");
    const popup = page.waitForEvent("popup");
    await dialog.locator(".credit-link").click();
    const credits = await popup;
    await expect(credits).toHaveURL(new RegExp(`/${lang}/credits/#history$`));
    await expect(credits.locator("#history h2")).toBeInViewport();
    await expect(credits.locator("#history a")).toHaveCount(4);
    await expect(credits.locator("#history")).toContainText("第 85 页");
    await credits.locator("[data-switch-lang]").click();
    await expect(credits).toHaveURL(new RegExp(`/${en ? "zh" : "en"}/credits/#history$`));
    await credits.close();
    await expect(dialog).toBeVisible();
  });
}

test.describe("静态展示说明", () => {
  test.use({ javaScriptEnabled: false });

  test("无脚本时可读图注和原始许可，展开长文本不溢出", async ({ page }) => {
    for (const lang of ["zh", "en"]) {
      await page.goto(`/${lang}/`);
      await page.locator("#finevent summary").click();
      await expect(page.locator("#finevent details")).toContainText(
        lang === "en" ? "preset AI" : "预设样例",
      );
      await page.locator("#smart-cooking summary").click();
      await expect(page.locator("#smart-cooking .credit-link")).toBeVisible();
      await page.locator(".colophon a").click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/credits/$`));
      const licenses = page.locator("#lucide details");
      await expect(licenses).toHaveCount(2);
      for (const license of await licenses.all()) {
        await license.locator("summary").click();
        const text = license.locator("pre");
        await expect(text).toBeVisible();
        await expect(text).toContainText("Cole Bemis");
        expect(await text.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      }
    }
  });
});
