import { expect, test, type Page } from "@playwright/test";

const replay = "/zh/articles/verify-checks/";
const colors = "/en/articles/demo-colors/";

async function revealOutline(page: Page) {
  if (await page.locator(".outline button").isVisible()) {
    await page.locator(".outline button").click();
  }
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

// locator.click 会在按下吸顶链接前滚动正文，改变本来要验收的阅读位置。
async function switchInPlace(page: Page) {
  const link = page.locator("a[data-switch-lang]");
  await expect(link).toBeInViewport();
  const box = await link.boundingBox();
  if (!box) throw Error("Language link is not visible");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

test(
  "语言选择、专题和独立文章都能到达，普通 Markdown 不加载 React",
  { tag: "@editorial" },
  async ({ page }) => {
    await page.goto("/articles/");
    await expect(page).toHaveURL(/\/en\/articles\/$/);
    await page.getByRole("link", { name: "Mixing colors", exact: false }).click();
    await expect(page).toHaveURL(new RegExp(colors + "$"));
    await expect(page.locator("astro-island")).toHaveCount(0);
    await expect(page.locator(".prose h2")).toHaveCount(3);
    await expect(page.locator(".prose")).toContainText("yellow and blue");
    expect(await horizontalOverflow(page)).toBe(false);
    await page.locator("[data-theme-control]").click();
    await page.locator("[data-switch-lang]").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".prose")).toContainText("把黄色和蓝色混在一起");
    await page.goto("/articles/");
    await expect(page).toHaveURL(/\/zh\/articles\/$/);
    await page.getByRole("link", { name: /示例读本/ }).click();
    await page.getByRole("link", { name: /折个书角/ }).click();
    await expect(page).toHaveURL(/\/zh\/articles\/demo-fold\/$/);
  },
);

test("财事图示、复制、章节跳转及按需加载的三阶段回放", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          document.body.dataset.copied = text;
          return Promise.resolve();
        },
      },
    });
  });
  await page.goto(replay);
  const island = page.locator("astro-island");
  await expect(island).toHaveAttribute("client", "visible");
  await expect(page.locator("[data-result]")).toHaveCount(3);
  const component = await island.getAttribute("component-url");
  const renderer = await island.getAttribute("renderer-url");
  expect(scripts.filter((s) => s.endsWith(component!) || s.endsWith(renderer!))).toHaveLength(0);
  const zoom = page.getByRole("button", { name: /放大/ });
  await zoom.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(zoom).toBeFocused();
  await page.locator(".copy").first().click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    /engineeringProbe: string = 42/,
  );
  await revealOutline(page);
  await page.locator('.outline a[href="#replay"]').click();
  await expect(page.locator('.outline a[href="#replay"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  await expect(page.locator("[data-stage]")).toHaveCount(3);
  expect(scripts.some((s) => s.endsWith(component!))).toBe(true);
  await expect(page.locator("[data-result]")).toHaveCount(1);
  await page.getByRole("button", { name: "接入后" }).click();
  await expect(page.locator('[data-result="after"]')).toContainText("TS2322");
  await page.getByRole("button", { name: "撤销错误" }).click();
  await expect(page.locator('[data-result="reset"]')).toContainText("120 项用例");
  expect(await horizontalOverflow(page)).toBe(false);
});

test("中英切换按章节和相对进度续读，显式锚点优先", async ({ page }) => {
  await page.goto(replay);
  await page.locator("#probe").evaluate((node) => {
    const start = node.getBoundingClientRect().top;
    const end = document.querySelector("#replay")!.getBoundingClientRect().top;
    window.scrollBy(
      0,
      start - document.querySelector("header")!.offsetHeight - 16 + (end - start) * 0.28,
    );
  });
  await expect(page.locator('.outline a[href="#probe"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  await switchInPlace(page);
  await expect(page).toHaveURL(/\/en\/articles\/verify-checks\/$/);
  await expect
    .poll(() =>
      page.locator("#probe").evaluate((node) => {
        const start = node.getBoundingClientRect().top;
        const end = document.querySelector("#replay")!.getBoundingClientRect().top;
        const current =
          (document.querySelector("header")!.offsetHeight + 16 - start) / (end - start);
        return Math.abs(0.28 - current);
      }),
    )
    .toBeLessThan(0.02);
  await page.goto(replay + "#map");
  await expect(page.locator('.outline a[href="#map"]')).toHaveAttribute("aria-current", "location");
});

test("序言首节之前的排程图在切换语言和专题续读后仍在视口内", async ({ page }) => {
  await page.goto("/zh/articles/first-release/");
  await expect(page.locator("progress")).toBeVisible();
  const kitchen = page.locator("#kitchen");
  await kitchen.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await switchInPlace(page);
  await expect(page).toHaveURL(/\/en\/articles\/first-release\/$/);
  await expect(kitchen).toBeInViewport();
  await page.goto("/en/series/ai-engineering/");
  await expect(page.locator(".start-reading")).toContainText("Continue reading");
  await page.locator(".start-reading").click();
  await expect(kitchen).toBeInViewport();
});

test("专题首读序言，排程可键盘切换，切换语言后沿阅读路线进入样文并续读", async ({ page }) => {
  await page.goto("/zh/articles/");
  await page.getByRole("link", { name: /AI 时代的软件工程实践/ }).click();
  const start = page.locator(".start-reading");
  await expect(start).toHaveAttribute("href", "/zh/articles/first-release/");
  await expect(start).toContainText("开始阅读");
  await expect(page.locator(".from-start")).toHaveAttribute("href", replay);
  await start.click();
  await expect(page.locator(".kicker")).toContainText("技术文章");
  await expect(page.locator(".prose h1")).toHaveText("当 AI 写完第一版之后");
  await expect(page.locator(".prose h2")).toHaveCount(7);
  await expect(page.locator(".fr-plate li")).toHaveCount(3);
  const original = page.getByRole("radio", { name: "原页面排程" });
  await expect(original).toBeChecked();
  const oven = page.locator("#kitchen");
  const height = await oven.evaluate((el) => el.getBoundingClientRect().height);
  await original.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "补传设备复算" })).toBeChecked();
  await expect(oven.locator(".fr-replay")).toBeVisible();
  await expect(oven.locator(".fr-replay")).toContainText("180");
  await expect(oven.locator(".fr-original")).toBeHidden();
  await expect(oven.evaluate((el) => el.getBoundingClientRect().height)).resolves.toBe(height);
  expect(await horizontalOverflow(page)).toBe(false);
  await revealOutline(page);
  await page.locator('.outline a[href="#workflow"]').click();
  const section = page.locator('.outline a[href="#workflow"]');
  await expect(section).toHaveAttribute("aria-current", "location");
  await switchInPlace(page);
  await expect(page.locator("h1")).toHaveText("After AI writes the first version");
  await expect(section).toHaveAttribute("aria-current", "location");
  await expect(page.locator("#workflow")).toBeInViewport();
  await expect(page.locator(".fr-metric b")).toHaveText(["−37.30%", "−4.19%"]);
  await expect(page.locator(".fr-route li")).toHaveCount(8);
  const follow = page.locator(".fr-route a");
  await expect(follow).toHaveAttribute("href", "/en/articles/verify-checks/");
  await expect(follow).toContainText("Sample");
  await follow.click();
  await expect(page.locator(".kicker")).toContainText("Sample");
  await page.locator(".rail .back").click();
  await expect(start).toHaveJSProperty(
    "href",
    new URL("/en/articles/verify-checks/", page.url()).href,
  );
  await expect(start).toContainText("Continue reading");
  await expect(page.locator('[data-chapter="verify-checks"] small')).toHaveText([
    "Full sample",
    "Last read",
  ]);
  await expect(page.locator(".from-start")).toHaveJSProperty(
    "href",
    new URL("/en/articles/first-release/", page.url()).href,
  );
});

test("搜索可直达正式文章，交互切页后重新生效", async ({ page }) => {
  await page.goto("/en/practice/");
  await page.locator("[data-search]").click();
  const box = page.getByRole("combobox");
  await box.fill("After AI writes");
  await expect(page.getByRole("option")).toHaveCount(1);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/en\/articles\/first-release\/$/);
  await page.locator("#loop").scrollIntoViewIfNeeded();
  await expect(page.locator(".fr-plate")).toHaveClass(/fr-draw/);
  await page.locator(".rail .back").click();
  await page.locator(".start-reading").click();
  await page.locator("#loop").scrollIntoViewIfNeeded();
  await expect(page.locator(".fr-plate")).toHaveClass(/fr-draw/);
});

test.describe("无脚本降级", () => {
  test.use({ javaScriptEnabled: false });

  test("窄屏行内代码有独立底色，短名称保持完整，长标识符在正文内折行", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto("/zh/articles/first-release/");
    const name = page.locator(".prose p code").first();
    await expect(name).toHaveText("ai-workflow-research");
    await expect(name).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const lines = () =>
      name.evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size;
      });
    expect(await lines()).toBe(1);
    await name.evaluate((node) => {
      node.textContent = "VeryLongIdentifier".repeat(10);
    });
    expect(await lines()).toBeGreaterThan(1);
    expect(await horizontalOverflow(page)).toBe(false);
    await page.goto(replay);
    await expect(page.locator(".prose pre code").first()).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    );
  });

  test("序言在无脚本窄屏保留双语图示、排程切换和续读链接", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto("/en/articles/first-release/");
    await expect(page.locator(".fr-figure")).toHaveCount(3);
    await expect(page.locator(".fr-original")).toContainText("120");
    await page.getByRole("radio", { name: "Scheduler only" }).check();
    await expect(page.locator(".fr-replay")).toBeVisible();
    await expect(page.locator(".fr-replay")).toContainText("180");
    await expect(page.locator(".fr-replay")).toContainText("oven");
    await expect(page.locator(".fr-plate")).toContainText("regression test");
    await expect(page.locator(".fr-bar")).toHaveCount(4);
    expect(await horizontalOverflow(page)).toBe(false);
    await page.locator("[data-switch-lang]").click();
    await expect(page.locator(".fr-route li")).toHaveCount(8);
    await expect(page.locator(".fr-route a")).toHaveAttribute("href", replay);
    await expect(page.locator(".fr-original")).toBeVisible();
    await expect(page.locator(".fr-plate")).toContainText("补回归测试");
    expect(await horizontalOverflow(page)).toBe(false);
  });

  test(
    "双语正文、实验记录、结论和普通提要均由静态 HTML 提供",
    { tag: "@editorial" },
    async ({ page }) => {
      await page.goto(replay);
      await expect(page.locator(".outline a")).toHaveCount(6);
      await expect(page.getByRole("table")).toHaveCount(3);
      await expect(page.locator("article")).toContainText("撤销后，两个版本的三项检查均恢复正常");
      await expect(page.locator("#map")).toBeVisible();
      expect(await horizontalOverflow(page)).toBe(false);
      await page.locator("[data-switch-lang]").click();
      await expect(page.getByRole("table")).toHaveCount(3);
      await expect(page.locator("[data-result=after]")).toContainText("forbidOnly");
      await page.goto(colors);
      await expect(page.getByRole("heading", { level: 2 })).toHaveCount(3);
      await expect(page.locator("article")).toContainText("two pigments");
    },
  );
});

test.describe("中文浏览器禁用存储", () => {
  test.use({ locale: "zh-TW", colorScheme: "dark" });

  test("默认中文深色，语言切换至少保留所在章节", async ({ page }) => {
    await page.addInitScript(() => {
      for (const key of ["localStorage", "sessionStorage"]) {
        Object.defineProperty(window, key, {
          get() {
            throw new Error("Storage unavailable");
          },
        });
      }
    });
    await page.goto("/articles/");
    await expect(page).toHaveURL(/\/zh\/articles\/$/);
    await expect(page.locator("[data-theme-control]")).toHaveAttribute("aria-pressed", "true");
    await page.goto(replay + "#probe");
    await expect(page.locator('.outline a[href="#probe"]')).toHaveAttribute(
      "aria-current",
      "location",
    );
    await switchInPlace(page);
    await expect(page).toHaveURL(/\/en\/articles\/verify-checks\/#probe$/);
    await expect(page.locator('.outline a[href="#probe"]')).toHaveAttribute(
      "aria-current",
      "location",
    );
  });
});
