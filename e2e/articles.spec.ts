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
    await page.getByRole("link", { name: /按规范整改/ }).click();
    await expect(page).toHaveURL(new RegExp(replay + "$"));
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

test.describe("无脚本降级", () => {
  test.use({ javaScriptEnabled: false });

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
