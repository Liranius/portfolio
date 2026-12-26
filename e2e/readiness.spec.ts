import { expect, test, type Page } from "@playwright/test";
import { hold } from "./hold";

test.use({ reducedMotion: "reduce" });

const article = "/zh/articles/verify-checks/";
const reader = "**/_astro/_id_.astro*.js";
const practice = "**/_astro/practice.astro*.js";
const kit = "**/_astro/_tool_.astro*.js";
const about = "**/_astro/about.astro*.js";

async function delay(
  page: Page,
  script: string,
  visit: () => Promise<unknown>,
  act: () => Promise<void>,
) {
  const gate = await hold(page, script);
  try {
    await visit();
    await gate.requested;
    await act();
  } finally {
    gate.release("continue");
  }
}

test("读者在脚本就绪前已滚动时，不再强制恢复上次进度", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "stack.reading.verify-checks",
      JSON.stringify({ id: "replay", fraction: 0 }),
    ),
  );
  let moved = 0;
  await delay(
    page,
    reader,
    () => page.goto(article, { waitUntil: "commit" }),
    async () => {
      await expect(page.locator(".prose h1")).toBeVisible();
      await page.mouse.wheel(0, 550);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
      moved = await page.evaluate(() => window.scrollY);
    },
  );
  await expect(page.locator("progress")).toBeVisible();
  // Let the first ResizeObserver delivery and its scroll update complete.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - moved)).toBeLessThan(80);
});

test("没有提前操作时仍恢复进度，明确指定的章节优先", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "stack.reading.verify-checks",
      JSON.stringify({ id: "probe", fraction: 0 }),
    ),
  );
  await page.goto(article);
  await expect(page.locator('.outline a[href="#probe"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
  await page.goto("/en/articles/verify-checks/#replay");
  await expect(page.locator('.outline a[href="#replay"]')).toHaveAttribute(
    "aria-current",
    "location",
  );
});

test("正文脚本失败仍可读目录、跳转章节，重试后恢复增强阅读", async ({ page }) => {
  await page.route(reader, (r) => r.abort());
  await page.goto("/en/articles/verify-checks/");
  const link = page.locator('.outline a[href="#replay"]');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.locator("#replay")).toBeInViewport();
  await page.unroute(reader);
  await page.getByRole("button", { name: "Reload", exact: true }).click();
  await expect(page.locator("progress")).toBeVisible();
  await expect(link).toHaveAttribute("aria-current", "location");
  await expect(page.locator(".recovery")).toBeHidden();
});

test("从关于我进入工程实践，等待时各组保留最后一次操作", async ({ page }) => {
  await page.goto("/zh/about/");
  const trial = page.locator("[data-trial=after]");
  const mode = page.locator("[data-view=list]");
  const tools = page.locator("[data-kind=kit]");
  await delay(
    page,
    practice,
    () => page.locator('.primary-nav a[href="/zh/practice/"]').click(),
    async () => {
      await trial.click();
      await mode.press("Enter");
      await page.locator("[data-kind=journal]").click();
      await tools.click();
    },
  );
  for (const control of [trial, mode, tools]) {
    await expect(control).toHaveAttribute("aria-pressed", "true");
    await expect(control).not.toHaveAttribute("aria-busy");
  }
  await expect(page.locator(".trial-rows:visible")).toContainText("已拦截");
  await expect(page.locator(".features")).toBeHidden();
});

test("工具页接管时替换节点仍保留模板和所选文件", async ({ page }) => {
  await delay(
    page,
    kit,
    () => page.goto("/en/tools/baselines/#vue/0", { waitUntil: "commit" }),
    async () => {
      await page.locator("[data-stack=nest]").click();
      await page.locator('[data-source-file="1"]').click();
    },
  );
  await expect(page).toHaveURL(/#nest\/1$/);
  await expect(page.locator('[data-source-file="1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-stack=nest]")).toHaveAttribute("aria-pressed", "true");
});

test("Plumbline 的比较和检查项在首次重绘后都保留", async ({ page }) => {
  await delay(
    page,
    kit,
    () => page.goto("/zh/tools/plumbline/", { waitUntil: "commit" }),
    async () => {
      await page.locator('[data-phaseview="1"]').click();
      await page.locator('[data-sample="1"]').click();
    },
  );
  await expect(page.locator('[data-phaseview="1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-sample="1"]')).toHaveAttribute("aria-pressed", "true");
});

test("Plumbline 等待期间点击模块，加载后展示最后选中的案例", async ({ page }) => {
  await delay(
    page,
    kit,
    () => page.goto("/zh/tools/plumbline/", { waitUntil: "commit" }),
    async () => {
      await page.locator("[data-module=standards]").click();
      await page.locator("[data-module=knowledge]").click();
    },
  );
  await expect(page).toHaveURL(/#knowledge$/);
  await expect(page.locator(".decision-chain")).toBeVisible();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
});

test("等待工程实践加载时离开，取消的筛选不写入当前会话", async ({ page }) => {
  await page.goto("/zh/about/");
  const gate = await hold(page, practice);
  const next = await hold(page, "**/zh/");
  try {
    await page.locator('.primary-nav a[href="/zh/practice/"]').click();
    await gate.requested;
    const filter = page.locator("[data-kind=journal]");
    await filter.click();
    await expect(filter).toHaveAttribute("aria-busy", "true");
    await page.locator('.primary-nav a[href="/zh/"]').click();
    await next.requested;
    await expect(filter).not.toHaveAttribute("aria-busy");
    gate.release("continue");
    await expect(page.locator("#advance")).toBeEnabled();
    await expect(filter).toHaveAttribute("aria-pressed", "false");
  } finally {
    gate.release("continue");
    next.release("continue");
  }
  await expect(page).toHaveURL(/\/zh\/$/);
  await page.locator('.primary-nav a[href="/zh/practice/"]').click();
  await expect(page.locator("#advance")).toBeEnabled();
  await expect(page.locator("[data-kind=all]")).toHaveAttribute("aria-pressed", "true");
});

test("上一页脚本晚到不提前结束当前页接管，也不重复绑定顶栏", async ({ page }) => {
  await page.goto("/zh/");
  const previous = await hold(page, practice);
  const current = await hold(page, about);
  const choice = page.locator("[data-picker=bill] button:last-child");
  try {
    await page.locator('.primary-nav a[href="/zh/practice/"]').click();
    await previous.requested;
    await page.locator("[data-view=list]").click();
    await page.locator('.primary-nav a[href="/zh/about/"]').click();
    await current.requested;
    await choice.click();
    await page.evaluate(() => {
      document.addEventListener(
        "astro:page-load",
        () => {
          document.body.dataset.previousFinished = "yes";
        },
        { once: true },
      );
    });
    previous.release("continue");
    await expect(page.locator("body")).toHaveAttribute("data-previous-finished", "yes");
    await expect(page.locator(".recovery")).toBeHidden();
    await expect(choice).toHaveAttribute("aria-busy", "true");
  } finally {
    previous.release("continue");
    current.release("continue");
  }
  await expect(choice).toBeEnabled();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recovery")).toBeHidden();
  const theme = page.locator("[data-theme-control]");
  const before = await theme.getAttribute("aria-pressed");
  await theme.click();
  await expect(theme).toHaveAttribute("aria-pressed", String(before !== "true"));
});

test("Plumbline 的旧检查项不能按序号套到另一模块的重试策略", async ({ page }) => {
  await delay(
    page,
    kit,
    () => page.goto("/zh/tools/plumbline/", { waitUntil: "commit" }),
    async () => {
      await page.locator("[data-module=knowledge]").click();
      await page.locator('[data-sample="1"]').click();
    },
  );
  await expect(page.locator(".decision-chain")).toBeVisible();
  await expect(page.locator('[data-sample="0"]')).toHaveAttribute("aria-pressed", "true");
});

test.describe("完全禁用脚本", () => {
  test.use({ javaScriptEnabled: false });

  test("基线页保留配置片段和源码链接，不暴露不能切换的按钮", async ({ page }) => {
    await page.goto("/zh/tools/baselines/");
    await expect(page.locator(".base-source pre")).toBeVisible();
    await expect(page.locator(".base-caption a")).toBeVisible();
    await expect(page.locator(".kit-page button:visible:enabled")).toHaveCount(0);
  });
});

test("关于我各组首击和赛车启动互不覆盖", async ({ page }) => {
  const selections = page.locator("[data-picker] button:last-child");
  await delay(
    page,
    about,
    () => page.goto("/zh/about/", { waitUntil: "commit" }),
    async () => {
      await page.locator(".drive-start").click();
      await expect(selections).toHaveCount(3);
      for (const choice of await selections.all()) await choice.click();
    },
  );
  await expect(page.locator(".drive-start")).toHaveText("重新开始");
  await expect(page.locator("[data-picker] button:last-child[aria-pressed=true]")).toHaveCount(3);
  await expect(page.locator('.bio-lab [data-alternate="$100"]')).toContainText("$100");
});

test("工程实践脚本失败后工具深链仍有说明，可原位重新加载抽屉", async ({ page }) => {
  await page.route(practice, (r) => r.abort());
  await page.goto("/zh/practice/");
  await page.locator("[data-drawer=output]").click();
  await expect(page.locator('[id="tool/output"]')).toBeInViewport();
  await expect(page.locator("[data-trial=after]")).toBeHidden();
  await expect(page.locator("[data-practice] details")).toHaveCount(4);
  await page.unroute(practice);
  await page.getByRole("button", { name: "重新加载", exact: true }).click();
  await expect(page.locator("#detail")).toBeVisible();
  await expect(page.locator(".recovery")).toBeHidden();
});

test("工具页与关于我局部失败时仍可读静态结论，离开后提示清除", async ({ page }) => {
  await page.route(kit, (r) => r.abort());
  await page.goto("/en/tools/plumbline/#knowledge");
  await expect(page.locator(".pl-summary#knowledge")).toBeInViewport();
  await expect(page.locator("[data-module=knowledge]")).toBeHidden();
  await expect(page.locator(".recovery")).toBeVisible();
  await page.goto("/en/tools/baselines/");
  await expect(page.locator("[data-stack=nest]")).toBeDisabled();
  await expect(page.locator(".base-source")).toBeVisible();
  await page.route(about, (r) => r.abort());
  await page.locator('.primary-nav a[href="/en/about/"]').click();
  await expect(page.locator(".bio-lab [data-static]")).toContainText("$100");
  await expect(page.locator(".drive-pad")).toBeHidden();
  await expect(page.locator(".recovery")).toBeVisible();
  await page.locator('.primary-nav a[href="/en/practice/"]').click();
  await expect(page.locator("#advance")).toBeEnabled();
  await expect(page.locator(".recovery")).toBeHidden();
});
