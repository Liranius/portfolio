import { expect, test, type Page } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const aboutScript = /\/_astro\/about\.astro[^/]+\.js$/;
const projectScript = /\/_astro\/project\.[^/]+\.js$/;

// Control the relative order of downloads without relying on network speed or timers.
async function hold(page: Page, url: RegExp | string) {
  type Outcome = "continue" | "abort";
  let release!: (outcome: Outcome) => void;
  const gate = new Promise<Outcome>((resolve) => {
    release = resolve;
  });
  let received!: (url: string) => void;
  const requested = new Promise<string>((resolve) => {
    received = resolve;
  });
  await page.route(url, async (route) => {
    received(route.request().url());
    if ((await gate) === "abort") await route.abort();
    else await route.continue();
  });
  return { requested, release };
}

async function delayAbout(
  page: Page,
  direct: boolean,
  interact: () => Promise<void>,
  outcome: "continue" | "abort" = "continue",
) {
  if (!direct) await page.goto("/en/practice/");
  const script = await hold(page, aboutScript);
  try {
    if (direct) await page.goto("/en/about/", { waitUntil: "commit" });
    else await page.locator('.primary-nav a[href="/en/about/"]').click();
    await script.requested;
    await interact();
  } finally {
    script.release(outcome);
  }
}

for (const direct of [true, false]) {
  test(`关于我脚本延迟时，${direct ? "直接访问" : "站内切页"}后首次选择作品仍打开详情`, async ({
    page,
  }, testInfo) => {
    const project = page.locator('[data-show="smart-cooking"]');
    await delayAbout(page, direct, async () => {
      if (testInfo.project.use.hasTouch) await project.tap();
      else await project.press("Enter");
      await expect(project).toHaveAttribute("aria-busy", "true");
    });
    await expect(page.getByRole("dialog")).toHaveAccessibleName(/Smart Cooking/);
    await expect(page).toHaveURL(/\/en\/about\/$/);
    await page.keyboard.press("Escape");
    await expect(project).toBeFocused();
    await expect(project).not.toHaveAttribute("aria-busy");
  });
}

test("关于我脚本加载失败时，先前的点击仍能定位到作品卡片", async ({ page }) => {
  const project = page.locator('[data-show="smart-cooking"]');
  await delayAbout(page, true, () => project.click(), "abort");
  await expect(page).toHaveURL(/\/en\/#smart-cooking$/);
  await expect(page.locator("#smart-cooking")).toBeInViewport();
});

test("等待期间改选项目只打开最后一次选择，关闭后不会弹出旧选择", async ({ page }) => {
  const evidence = page.locator('[data-show="orders"]');
  await delayAbout(page, false, async () => {
    await page.locator('[data-show="bubble-star-game"]').click();
    await evidence.click();
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(/513/);
  await page.keyboard.press("Escape");
  await expect(evidence).toBeFocused();
  await expect(dialog).toHaveCount(0);
});

async function startSelection(page: Page, early: boolean) {
  await page.goto(early ? "/en/practice/" : "/en/about/");
  const script = await hold(page, early ? aboutScript : projectScript);
  if (early) await page.locator('.primary-nav a[href="/en/about/"]').click();
  const link = page.locator('[data-show="smart-cooking"]');
  await link.click();
  const scriptURL = await script.requested;
  const busy = early ? link : page.locator("[data-projects]");
  await expect(busy).toHaveAttribute("aria-busy", "true");
  return { script, scriptURL, busy };
}

for (const early of [true, false]) {
  test(`${early ? "页面" : "作品详情"}脚本延迟期间切页，原请求失败也不会抢走导航`, async ({
    page,
  }) => {
    const { script, scriptURL, busy } = await startSelection(page, early);
    const destination = await hold(page, "**/en/practice/");
    try {
      await page.locator('.primary-nav a[href="/en/practice/"]').click();
      await destination.requested;
      await expect(busy).not.toHaveAttribute("aria-busy");
      const failed = page.waitForEvent("requestfailed", (r) => r.url() === scriptURL);
      script.release("abort");
      await failed;
    } finally {
      script.release("abort");
      destination.release("continue");
    }
    await expect(page).toHaveURL(/\/en\/practice\/$/);
    await expect(page.locator("#gallery")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("作品详情加载时改选作品，展示最后一次选择并归还焦点", async ({ page }) => {
  const { script } = await startSelection(page, false);
  const star = page.locator('[data-show="bubble-star-game"]');
  try {
    await star.click();
  } finally {
    script.release("continue");
  }
  await expect(page.getByRole("dialog")).toHaveAccessibleName(/Bubble Star/);
  await page.keyboard.press("Escape");
  await expect(star).toBeFocused();
});

test("详情脚本失败时，当前选择仍可经原链接到达", async ({ page }) => {
  await page.route(projectScript, (route) => route.abort());
  await page.goto("/en/about/");
  await page.locator('[data-show="smart-cooking"]').click();
  await expect(page).toHaveURL(/\/en\/#smart-cooking$/);
  await expect(page.locator("#smart-cooking")).toBeInViewport();
});

test("电路板链接可用键盘定位章节，订单复验可返回或延伸阅读", async ({ page }) => {
  await page.goto("/zh/about/");
  await expect(page.locator("h1")).toHaveText("你好，我是 Liranius");
  await expect(page.locator("#hero")).toContainText("做了 10 年前端");
  await expect(page.locator("#title-code")).toContainText("写了 10 年代码之后");
  await expect(page.locator(".bio-part")).toHaveCount(5);
  await page.locator(".wire-link").first().press("Enter");
  await expect(page.locator("#title-code")).toBeFocused();
  const total = page.locator(".bill-result b");
  await expect(total).toHaveText("$140");
  await page.getByRole("button", { name: "修正规则" }).click();
  await expect(total).toHaveText("$100");
  await expect(page.locator(".bill-result")).toContainText("已排除归档订单");
  await page.getByRole("button", { name: "复现错误" }).click();
  await expect(total).toHaveText("$140");
  const evidence = page.locator('[data-show="orders"]');
  await evidence.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(/513/);
  await expect(dialog.locator(".story")).toContainText("514 条单测");
  await expect(dialog.locator("figure a")).toHaveAttribute("target", "_blank");
  await page.keyboard.press("Escape");
  await expect(evidence).toBeFocused();
  await evidence.click();
  await dialog.locator(".related").click();
  await expect(page).toHaveURL(/\/zh\/tools\/plumbline\/#standards$/);
  await expect(page.locator(".pl-contract")).toBeVisible();
});

test(
  "组织树切换箭头及说明，AI 分工保留需求和交付，专题可直达",
  { tag: "@editorial" },
  async ({ page }) => {
    await page.goto("/en/about/");
    await expect(page.locator("#hero")).toContainText("10 years in frontend development");
    await expect(page.locator("#title-code")).toContainText("After 10 years of writing code");
    await page.locator('.wire-link[data-layer="1"]').click();
    await expect(page.locator("#title-team")).toBeFocused();
    const graph = page.locator(".team-graph");
    const edge = graph.locator(".team-paths");
    await expect(edge).toHaveCSS("marker-start", "none");
    await page.getByRole("button", { name: "Flag risks" }).click();
    await expect(graph).toHaveAccessibleName(/Risks flow/);
    await expect(edge).toHaveCSS("marker-end", "none");
    await expect(edge).toHaveCSS("marker-start", /bio-tip/);
    await expect(page.locator(".bio-team p")).toContainText("coordinate resources");
    await page.getByRole("button", { name: "Break down goals" }).click();
    await expect(edge).toHaveCSS("marker-end", /bio-tip/);
    const roles = page.locator(".bio-workflow dd");
    const before = await roles.allTextContents();
    await page.getByRole("button", { name: "With AI" }).click();
    await expect(roles).toHaveText([before[0], /AI proposals/, /what to merge/, before[3]]);
    await page.getByRole("button", { name: "Before AI" }).click();
    await expect(roles).toHaveText(before);
    await page.locator(".bio-workflow a").click();
    await expect(page).toHaveURL(/\/en\/series\/demo-guide\/$/);
    await expect(page.locator("[data-chapter]")).toHaveCount(2);
  },
);

test("在夜景下浏览作品详情，关闭后保留阅读位置，再跑一圈返回驾驶区", async ({ page }) => {
  await page.goto("/zh/about/");
  await page.locator('.wire-link[data-layer="2"]').click();
  await expect(page.locator("#title-life")).toBeFocused();
  const project = page.locator('[data-show="smart-cooking"]');
  const popup = page.getByRole("dialog");
  await project.click();
  await expect(popup).toHaveAccessibleName(/Smart Cooking/);
  await page.keyboard.press("ArrowRight");
  await expect(popup.locator(".pager span")).toHaveText(/^2 \//);
  await popup.locator(".close").click();
  await expect(project).toBeFocused();
  const star = page.locator('[data-show="bubble-star-game"]');
  await star.click();
  await expect(popup.locator("video")).toBeVisible();
  await expect(popup.locator(".qr img")).toBeVisible();
  await expect(popup.locator(".play-options .action")).toHaveAttribute("href", /^https:/);
  await page.keyboard.press("Escape");
  await expect(star).toBeFocused();
  await expect(page.locator("#title-life")).toBeInViewport();
  await page.locator(".bio-encore").click();
  await expect(page.locator(".bio-drive")).toBeFocused();
  await expect(page.locator(".drive-start")).toHaveText("重新开始");
  await expect(page.locator(".road-screen")).toBeInViewport();
});

async function trackFrames(page: Page) {
  await page.addInitScript(() => {
    const context = CanvasRenderingContext2D.prototype;
    const counter = { total: 0 };
    Object.assign(window, { driveFrames: counter });
    context.putImageData = new Proxy(Reflect.get(context, "putImageData"), {
      apply(draw, surface: CanvasRenderingContext2D, args) {
        if (surface.canvas.width === 640) counter.total++;
        return Reflect.apply(draw, surface, args);
      },
    });
  });
  return () =>
    page.evaluate(
      () => (window as Window & { driveFrames?: { total: number } }).driveFrames!.total,
    );
}

test("减少动态效果时静止，方向键仅在驾驶区生效，暂停、完赛、重开", async ({
  page,
  browserName,
}) => {
  test.slow(browserName === "webkit", "WebKit 逐帧执行 35 秒的虚拟赛程可能超过默认超时");
  const frames = await trackFrames(page);
  await page.goto("/en/about/");
  const game = page.locator(".bio-drive");
  const status = game.locator('[role="status"]');
  await game.scrollIntoViewIfNeeded();
  await expect(page.locator("#drive-tips")).toContainText("Paused");
  await page.keyboard.press("ArrowRight");
  await expect.poll(frames).toBe(1);
  await page.clock.install({ time: new Date("2026-01-01T01:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T01:00:05Z"));
  await game.press("Enter");
  await game.press("ArrowLeft");
  await game.press("ArrowLeft");
  await game.press("ArrowLeft");
  await page.clock.runFor(650);
  await expect(status).toContainText("Grass");
  await game.press("Space");
  await expect(status).toHaveText("Paused");
  await page.locator(".drive-right").click();
  await page.clock.runFor(350);
  await expect(status).toContainText("Track");
  await page.locator(".drive-start").click();
  await page.clock.runFor(35000);
  await expect(page.locator("#drive-tips")).toContainText("Lap time");
  await expect(page.locator(".drive-toggle")).toBeDisabled();
  await page.locator(".drive-start").click();
  await expect(page.locator(".drive-toggle")).toBeEnabled();
  await expect(page.locator(".drive-start")).toHaveText("Restart");
});

test("搜索弹窗、离屏和跨页时停止赛车绘制，返回后只挂载一次", async ({ page }) => {
  const frames = await trackFrames(page);
  await page.goto("/zh/about/");
  const screen = page.locator(".road-screen");
  await screen.scrollIntoViewIfNeeded();
  await page.locator(".drive-start").click();
  await expect.poll(frames).toBeGreaterThan(2);
  await page.locator("[data-search]").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const paused = await frames();
  await page.getByRole("dialog").locator("input").fill("Plumbline");
  await expect(page.getByRole("option").first()).toBeVisible();
  expect(await frames()).toBe(paused);
  await page.keyboard.press("Escape");
  await expect.poll(frames).toBeGreaterThan(paused);
  await page.locator("#bio-team").scrollIntoViewIfNeeded();
  await expect(screen).not.toBeInViewport();
  await page.locator('[data-picker="flow"] button').last().click();
  const offscreen = await frames();
  await page.locator('[data-picker="roles"] button').last().click();
  expect(await frames()).toBe(offscreen);
  await screen.scrollIntoViewIfNeeded();
  await expect.poll(frames).toBeGreaterThan(offscreen);
  await page.locator('header a[href="/zh/practice/"]').click();
  await expect(page.locator("#advance")).toBeVisible();
  const left = await frames();
  await page.locator("#advance").click();
  expect(await frames()).toBe(left);
  await page.goBack();
  await expect(page.locator(".drive-toggle")).toHaveCount(1);
  await expect(page.locator("#drive-tips")).toContainText("已暂停");
});

test.describe("静态阅读", () => {
  test.use({ javaScriptEnabled: false });

  test("保留正文、跳转和互动结论", async ({ page }) => {
    await page.goto("/zh/about/");
    await expect(page.locator(".bio-opening h2")).toHaveCount(5);
    await expect(page.locator(".drive-pad")).toBeHidden();
    await page.locator(".wire-link").first().click();
    await expect(page.locator("#title-code")).toBeInViewport();
    await expect(page.locator(".bio-lab noscript p")).toContainText("$100");
    await expect(page.locator(".bio-workflow noscript p").first()).toContainText("AI");
    await expect(page.locator(".bio-prose strong")).toContainText("Git 仓库");
    await expect(page.locator(".bio-projects a")).toHaveCount(2);
    await page.locator('[data-show="smart-cooking"]').click();
    await expect(page).toHaveURL(/\/zh\/#smart-cooking$/);
    await expect(page.locator("#smart-cooking")).toBeInViewport();
  });
});
