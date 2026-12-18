import { expect, test } from "@playwright/test";

test("404 保留状态码、主题和语言，能回到可用的栏目", async ({ page }) => {
  await page.goto("/zh/");
  await page.locator("[data-theme-control]").click();
  const response = await page.goto("/zh/articles/demo-colors/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/找不到/);
  await expect(page.locator("[data-color]")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-language]").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("link", { name: "Engineering" }).click();
  await expect(page).toHaveURL(/\/en\/practice\/$/);
  await expect(page.locator("#advance")).toBeEnabled();
});

test("首发只展示完整文章，搜索、作品、工具和自述中的关联入口一致", async ({ page }) => {
  await page.goto("/zh/practice/");
  await expect(page.locator("#gallery .features")).toHaveCount(0);
  await expect(page.locator(".essays article")).toHaveCount(1);
  await page.locator("[data-kind=journal]").click();
  await expect(page.locator("#gallery article:visible")).toHaveCount(1);
  await page.locator("#verify-checks a").click();
  await expect(page.locator(".kicker")).toContainText("样文");
  await page.locator(".related-resource").click();
  await expect(page.locator("[data-module=standards]")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-module=inspector]").click();
  await expect(page.locator(".kit-page .kit-related")).toHaveAttribute(
    "href",
    "/zh/articles/verify-checks/",
  );
  await page.locator("[data-module=knowledge]").click();
  await expect(page.locator(".kit-page .kit-related")).toHaveCount(0);
  await page.locator("[data-switch-lang]").click();
  await page.locator('.primary-nav a[href="/en/about/"]').click();
  await page.locator(".bio-workflow a").click();
  await expect(page).toHaveURL(/\/en\/articles\/verify-checks\/$/);
  await page.locator("[data-search]").click();
  const box = page.getByRole("combobox");
  await box.fill("Mixing colors");
  await expect(page.locator(".search-status")).toContainText("No results");
  await box.fill("FinEvent");
  await expect(page.getByRole("option").filter({ hasText: "Sample" })).toHaveCount(1);
});

test("搜索请求失败原地重试，保留关键词和焦点", async ({ page }) => {
  await page.route("**/zh/search.json", (r) => r.abort(), { times: 1 });
  await page.goto("/zh/");
  await page.locator("[data-search]").click();
  const box = page.getByRole("combobox");
  await box.fill("Plumbline");
  await page.getByRole("button", { name: "重新搜索" }).click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("Plumbline");
  await expect(page.getByRole("option").first()).toContainText("Plumbline");
  await box.press("Enter");
  await expect(page.locator("#plumbline")).toBeFocused();
});

test("跨页加载失败保留现场，重试和历史导航能继续使用", async ({ page }) => {
  await page.goto("/zh/");
  await page.locator("[data-kind=games]").click();
  await page.route("**/zh/practice/", (r) => r.abort(), { times: 1 });
  await page.locator('.primary-nav a[href="/zh/practice/"]').click();
  await expect(page.locator(".recovery")).toContainText("加载失败");
  await expect(page.locator("#gallery .item")).toHaveCount(2);
  await page.locator("[data-resume]").click();
  await expect(page.locator("#advance")).toBeEnabled();
  await page.goBack();
  await expect(page.locator("#gallery .item")).toHaveCount(2);
  await expect(page.locator(".recovery")).toBeHidden();
});

test("失效锚点可回到页首，合法工具深链不会误报", async ({ page }) => {
  await page.goto("/en/practice/#tool/retired");
  await page.locator("[data-resume]").click();
  await expect(page).toHaveURL(/\/en\/practice\/$/);
  await expect(page.locator("#main")).toBeFocused();
  await page.goto("/en/tools/baselines/#nx/2");
  await expect(page.locator("[data-source-file='2']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recovery")).toBeHidden();
});

test("作品图片与视频加载失败可重试，试玩和演示说明仍可达", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/zh/");
  await page.locator("#finevent button.action").click();
  // Use real HTTP 404s, even if WebKit has preloaded the original media.
  await page.locator(".stage img").evaluate((image: HTMLImageElement) => {
    image.src = "/_astro/missing.png";
  });
  const retry = page.getByRole("button", { name: "重新加载" });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect
    .poll(() => page.locator(".stage img").evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await page.locator("#bubble-star-game button.action").click();
  // WebKit's media process can bypass page.route. Use a genuine HTTP 404.
  await page.locator(".stage video").evaluate((video: HTMLVideoElement) => {
    video.src = "/_astro/missing.mp4";
    video.load();
  });
  await expect(retry).toBeVisible();
  await expect(page.locator(".demo-note")).toContainText("磁铁");
  await expect(page.locator(".play-options .action")).toHaveAttribute("href", /^https:/);
  await retry.click();
  await expect(page.locator(".stage video")).toHaveAttribute("src", /tilt-combo\..*\.mp4$/);
});

test("交互组件加载失败后保留静态内容，可重新加载恢复", async ({ page }) => {
  const bundle = /\/_astro\/App\.[^/]+\.js(?:\?.*)?$/;
  await page.route(bundle, (r) => r.abort());
  await page.goto("/zh/");
  await expect(page.locator(".recovery")).toContainText("互动组件");
  await expect(page.locator("#finevent")).toContainText("全网定向采集");
  await page.unroute(bundle);
  await page.locator("[data-resume]").click();
  await expect(page.locator("astro-island:not([ssr])")).toHaveCount(1);
  await expect(page.locator(".recovery")).toBeHidden();
});
