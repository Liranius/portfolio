import { expect, test, type Page } from "@playwright/test";

test("首图按短弧滚动，隔项经过半圈，方向键跨越首尾", async ({ page }) => {
  await page.goto("/zh/");
  const wheel = page.locator(".montage");
  const dots = page.locator(".pips button");
  await dots.nth(2).click();
  await expect(page.locator("#hero-title")).toHaveText("Smart Cooking");
  await expect(wheel).toHaveAttribute("style", /860ms/);
  await expect(page.locator(".w2")).toHaveAttribute("data-place", "front");
  await dots.nth(2).press("ArrowRight");
  await expect(dots.nth(3)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(dots.first()).toBeFocused();
  await expect(wheel).toHaveAttribute("style", /--turn:\s*4/);
  await expect(wheel).toHaveCSS("--turn", "4");
  await expect(wheel).toHaveAttribute("style", /540ms/);
  await page.locator(".w1").click();
  await expect(page.locator("#hero-title")).toHaveText("气泡星星");
  await expect(wheel).toHaveCSS("--turn", "5");
  await page.locator(".w1").click();
  await expect(page.locator("#detail")).toBeVisible();
  await expect(page.locator(".stage video")).toHaveJSProperty("paused", false);
  await page.keyboard.press("Escape");
  await expect(page.locator(".w1")).toBeFocused();
  await expect(page.locator("video")).toHaveCount(0);
});

test("详情可从当前页翻到首尾，原图、开源和试玩入口各归其位", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const videos: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(".mp4")) videos.push(r.url());
  });
  await page.goto("/en/");
  const dialog = page.locator("#detail");
  await expect(page.locator("#gallery .item")).toHaveCount(6);
  await expect(page.locator("#gallery .github-link")).toHaveCount(4);
  await expect(page.locator("#gallery a[href*='www.liranius.com']")).toHaveCount(0);
  expect(videos).toEqual([]);
  await page.locator("#feature-open").click();
  await expect(dialog).toHaveAccessibleName("FinEvent");
  await expect(dialog.getByRole("link", { name: /source on GitHub/ })).toHaveAttribute(
    "href",
    "https://github.com/Liranius/finevent",
  );
  await expect(dialog.locator(".pager span")).toHaveText("1 / 6");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator(".pager span")).toHaveText("6 / 6");
  await dialog.getByRole("button", { name: "Next slide" }).click();
  await expect(dialog.locator(".stage img")).toHaveAttribute("alt", "Collect and classify reports");
  await expect(dialog.locator(".stage a")).toHaveAttribute("target", "_blank");
  await page.keyboard.press("Escape");
  await expect(page.locator("#feature-open")).toBeFocused();
  await page.locator("#mine-sweeper .action").click();
  await expect(dialog.getByRole("link", { name: /Play now/ })).toHaveAttribute(
    "href",
    "https://www.liranius.com/minesweeper/",
  );
  await dialog.locator(".close").click();
  await page.locator("#bubble-star-game .action").click();
  await expect(dialog.locator("video")).toHaveJSProperty("paused", true);
  await expect(dialog.locator(".qr img")).toHaveJSProperty("complete", true);
  await expect(dialog.getByRole("link", { name: /Play on the web/ })).toHaveAttribute(
    "href",
    "https://www.liranius.com/bubble-star-game/",
  );
  await expect(dialog.locator(".pager")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bubble-star-game .action")).toBeFocused();
});

test("筛选和视图在跨页和语言切换后保留，搜索可揭示筛选外的作品", async ({ page }) => {
  await page.goto("/zh/");
  await page.locator("[data-kind=games]").click();
  await expect(page.locator(".item h3")).toHaveText(["气泡星星", "扫雷"]);
  await page.locator("[data-view=list]").click();
  await expect(page.locator("#gallery")).toHaveClass(/list/);
  await page.locator(".primary-nav a").nth(1).click();
  await expect(page).toHaveURL(/practice\/$/);
  await page.locator(".brand").click();
  await expect(page.locator("#gallery.list .item")).toHaveCount(2);
  await page.locator("[data-switch-lang]").click();
  await expect(page.locator("#gallery.list h3")).toHaveText(["Bubble Star", "Minesweeper"]);
  await page.locator("[data-search]").click();
  await page.getByRole("combobox").fill("AnaStock");
  await page
    .getByRole("option", { name: /AnaStock/ })
    .first()
    .click();
  await expect(page.locator("#anastock")).toBeFocused();
  await expect(page.locator("#anastock")).toBeInViewport();
  await expect(page.locator("#gallery.list .item")).toHaveCount(6);
  await page.locator("[data-kind=games]").click();
  await expect(page.locator("#anastock")).toHaveCount(0);
  await page.locator("[data-search]").click();
  await page.getByRole("combobox").fill("AnaStock");
  await page
    .getByRole("option", { name: /AnaStock/ })
    .first()
    .click();
  await expect(page.locator("#anastock")).toBeFocused();
  await page.locator("[data-kind=tools]").click();
  await page.locator("[data-view=grid]").click();
  await expect(page.locator("#gallery.grid .item")).toHaveCount(4);
  await expect(page.locator("#gallery")).not.toHaveClass(/moving/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("按输入方式验收悬停预览、键盘切换和触屏横滑", async ({ page, hasTouch }) => {
  await page.goto("/zh/");
  await expect(page.locator(".pips")).toBeVisible();
  await verifyInput(page, hasTouch);
  await expect(page.locator("#detail")).toHaveCount(0);
});

function verifyInput(page: Page, hasTouch: boolean) {
  return hasTouch ? touchScreen(page) : desktop(page);
}
async function desktop(page: Page) {
  const next = page.locator(".switcher .next");
  await expect(next).toHaveCSS("opacity", "0");
  await page.locator("#hero").hover();
  await expect(next).toHaveCSS("opacity", "1");
  await next.click();
  await expect(page.locator("#hero-title")).toHaveText("气泡星星");
  await page.locator("#finevent .picture").hover();
  await expect(page.locator(".preview-caption")).toContainText("01 / 03");
  await expect(page.locator(".preview-caption")).toContainText("02 / 03");
  await page.locator("#finevent .picture").click();
  await expect(page.locator(".pager span")).toHaveText("2 / 6");
  await expect(page.locator(".preview-frame")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.locator("[data-view=list]").click();
  await expect(page.locator("#showcase")).toBeVisible();
  await expect(page.locator("#gallery")).not.toHaveClass(/moving/);
  await page.locator("#bubble-star-game .picture").hover();
  await expect(page.locator(".reel video")).toBeVisible();
  await expect(page.locator(".reel video")).toHaveJSProperty("paused", false);
  await page.locator(".reel-control").click();
  await expect(page.locator(".reel video")).toHaveJSProperty("paused", true);
  await page.locator("#smart-cooking .info").hover();
  await expect(page.locator(".reel-footer strong")).toHaveText("Smart Cooking");
  await expect(page.locator(".preview-frame")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".reel-control")).toHaveAccessibleName(/播放预览/);
  await page.locator(".reel").click();
  await expect(page.locator(".pager span")).toHaveText("2 / 5");
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#mine-sweeper .info").hover();
  await expect(page.locator(".reel-footer strong")).toHaveText("扫雷");
  await expect(page.locator(".reel-control")).toHaveAccessibleName(/播放预览/);
  await page.locator("[data-view=list]").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".reel-footer strong")).toHaveText("财事");
  await page.setViewportSize({ width: 979, height: 800 });
  await expect(page.locator("#showcase")).toHaveCount(0);
}

async function swipe(page: Page) {
  const hero = page.locator(".montage");
  const box = await hero.boundingBox();
  if (!box) throw Error("首图缺失");
  if (page.context().browser()?.browserType().name() !== "chromium") {
    // Playwright exposes native touch moves only via Chromium's CDP.
    const touch = { pointerType: "touch", isPrimary: true, clientY: box.y + box.height * 0.6 };
    await hero.dispatchEvent("pointerdown", { ...touch, clientX: box.x + box.width * 0.8 });
    await hero.dispatchEvent("pointermove", { ...touch, clientX: box.x + box.width * 0.55 });
    await hero.dispatchEvent("pointerup", { ...touch, clientX: box.x + box.width * 0.25 });
    return;
  }
  const session = await page.context().newCDPSession(page);
  const at = (fraction: number) => [
    { x: box.x + box.width * fraction, y: box.y + box.height * 0.6 },
  ];
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0.8) });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(0.55) });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(0.25) });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await session.detach();
}

async function touchScreen(page: Page) {
  await expect(page.locator(".switcher .next")).toBeHidden();
  await swipe(page);
  await expect(page.locator("#hero-title")).toHaveText("气泡星星");
  await expect(page.locator("#detail")).toHaveCount(0);
  await page.locator("[data-view=list]").tap();
  await expect(page.locator("#gallery")).not.toHaveClass(/moving/);
  await expect(page.locator("#showcase")).toHaveCount(0);
  await page.locator("#anastock .picture").tap();
  await expect(page.locator("#detail")).toHaveAccessibleName("AnaStock");
  await expect(page.locator("#detail .github-link")).toHaveCount(0);
  await expect(page.locator(".pager span")).toHaveText("1 / 5");
  await page.locator("#detail .close").tap();
  await expect(page.locator(".preview-frame")).toHaveCount(0);
}
