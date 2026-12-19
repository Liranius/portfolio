import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

test("四幕案例能用键盘回到实践，循环动画可单独开关", async ({ page }) => {
  await page.goto("/zh/practice/");
  const motion = page.locator("#motion");
  await expect(page.locator(".cycle")).toHaveClass(/still/);
  await motion.click();
  await expect(motion).toHaveAccessibleName("暂停循环动画");
  await motion.click();
  await page.locator("#case-options button").first().press("ArrowRight");
  await expect(page.locator("#case-options button").nth(1)).toBeFocused();
  await expect(page.locator("#case-options button").nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.locator("#advance").click();
  await expect(page.locator("#step-copy b")).toContainText("02");
  await page.locator(".phase[data-i='2']").click();
  await expect(page.locator("#step-copy b")).toContainText("03");
  await page.locator("#advance").press("ArrowRight");
  await expect(page.locator("#step-copy b")).toContainText("04");
  await expect(page.locator(".phase[data-i='0']")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#advance").click();
  await expect(page.locator("#step-copy b")).toContainText("01");
});

test("分组、视图、财事复验和抽屉关闭后的焦点", { tag: "@editorial" }, async ({ page }) => {
  await page.goto("/zh/practice/");
  await expect(page.locator(".essays article")).toHaveCount(1);
  await page.locator("[data-kind=journal]").click();
  await expect(page.locator("#gallery article:visible")).toHaveCount(3);
  await page.locator("[data-kind=kit]").click();
  await expect(page.locator("#gallery article:visible")).toHaveCount(7);
  await page.locator("[data-trial=after]").click();
  await expect(page.locator(".trial-rows:visible")).toContainText("已拦截");
  await page.locator("[data-view=list]").click();
  await page.reload();
  await expect(page.locator("#gallery")).toHaveClass(/compact/);
  await expect(page.locator(".essays")).toBeHidden();
  const trigger = page.locator("#output .entry");
  await trigger.click();
  await expect(page.locator("#detail")).toBeVisible();
  await page.locator(".log-jumps [data-line]").first().click();
  await expect(page.locator(".log-focus")).toHaveCount(1);
  await expect(page.locator(".log-gap")).toHaveCount(0);
  await page.locator("[data-mode='0']").click();
  await expect(page.locator(".log-gap").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/\/zh\/practice\/$/);
});

test(
  "专题目录区分顺序与手记，保留上次选读章节和相关资源",
  { tag: "@editorial" },
  async ({ page }) => {
    await page.goto("/zh/practice/");
    await page.locator("#demo-guide a").click();
    await expect(page.locator("[data-chapter]")).toHaveCount(2);
    await expect(page.locator(".start-reading")).toHaveAttribute(
      "href",
      "/zh/articles/verify-checks/",
    );
    await page.locator('[data-chapter="demo-bookmark"]').click();
    await expect(page.locator(".related-resource")).toHaveAttribute(
      "href",
      "/zh/tools/plumbline/#knowledge",
    );
    await page.locator(".rail .back").click();
    await expect(page.locator(".start-reading")).toHaveAttribute(
      "href",
      /\/zh\/articles\/demo-bookmark\/$/,
    );
    await page.locator(".folio-back").click();
    await page.locator("#demo-log a").click();
    await expect(page.locator("[data-chapter]")).toHaveCount(3);
    await expect(page.locator("[data-chapter] time")).toHaveCount(2);
    await expect(page.locator(".start-reading")).toHaveAttribute(
      "href",
      "/zh/articles/demo-autumn/",
    );
    await expect(page.locator("[data-chapter]").last()).toHaveAttribute(
      "data-chapter",
      "demo-undated",
    );
  },
);

test(
  "减少动态效果时连续往返两个专题，页面替换完成且没有转场动画",
  { tag: "@editorial" },
  async ({ page }) => {
    await page.goto("/zh/practice/");
    const snapshots = await page.evaluateHandle(() => {
      const counts: number[] = [];
      document.addEventListener("astro:after-swap", () => {
        const transition = document.activeViewTransition;
        if (!transition) return;
        void transition.ready.then(() => {
          const animations = document
            .getAnimations()
            .filter(
              ({ effect }) =>
                effect instanceof KeyframeEffect &&
                effect.pseudoElement?.startsWith("::view-transition"),
            );
          counts.push(animations.length);
        });
      });
      return counts;
    });
    for (const series of ["demo-guide", "demo-log"]) {
      await page.locator(`#${series} a`).click();
      await page.locator(".folio-back").click();
    }
    await expect(page.locator("#advance")).toBeEnabled();
    await expect.poll(() => snapshots.jsonValue()).toEqual([0, 0, 0, 0]);
    await expect(page.locator(".cycle")).toHaveClass(/still/);
    await snapshots.dispose();
  },
);

test("Plumbline 模块与基线片段支持直接访问和刷新", async ({ page }) => {
  await page.goto("/en/practice/");
  await page.locator("#plumbline h4 a").click();
  await page.locator("[data-phaseview='1']").click();
  await page.locator("[data-sample='1']").click();
  await expect(page.locator("[data-sample='1']")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-module=knowledge]").click();
  await expect(page.locator(".decision-chain")).toBeVisible();
  await page.locator("[data-module=standards]").click();
  await expect(page.locator(".pl-contract")).toBeVisible();
  await expect(page).toHaveURL(/\/tools\/plumbline\/#standards$/);
  await page.reload();
  await expect(page.locator("[data-module=standards]")).toHaveAttribute("aria-pressed", "true");
  await page.locator(".kit-tail a").click();
  await page.locator("[data-stack=nx]").click();
  await page.locator("[data-source-file='2']").click();
  await expect(page).toHaveURL(/\/tools\/baselines\/#nx\/2$/);
  await page.reload();
  await expect(page.locator("[data-source-file='2']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".base-caption a")).toHaveAttribute(
    "href",
    /github\.com\/Liranius\/.+\/blob\/[0-9a-f]+\/.+#L\d+/,
  );
});

test("迁移实验、失败原因辨别和部署回退只演示本地结果", async ({ page }) => {
  await page.goto("/zh/practice/#tool/migration-lab");
  await page.locator("[data-level='3']").click();
  await expect(page.locator(".matrix-score strong")).toHaveText("10");
  await page.locator("[data-fault='7']").click();
  await expect(page.locator("#fault-note")).toContainText("M08");
  await page.locator("#detail .close").click();
  await page.locator("#failure-tests a").click();
  await page.locator("[data-run]").click();
  await expect(page.locator(".fault-result.good")).toBeVisible();
  await page.locator("[data-other]").check();
  await page.locator("[data-run]").click();
  await expect(page.locator(".fault-result.bad")).toBeVisible();
  await expect(page.locator(".fault-output")).toContainText("Cannot find module");
  await page.keyboard.press("Escape");
  await page.locator("#deployment a").click();
  await page.locator("[data-scenario='1']").click();
  await page.locator("[data-start]").click();
  await expect(page.locator(".release-status")).toHaveClass(/warning/);
  await expect(page.locator(".ledger-row.bad").first()).toBeVisible();
  await page.locator(".release-steps [data-step='1']").click();
  await expect(page.locator(".ledger-row.pending").first()).toBeVisible();
});

test("窄屏可切换跨端留样、核对位置并用键盘移动分隔线", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/practice/#tool/parity");
  await page.locator("[data-scene='1']").click();
  await page.locator("[data-revision='1']").click();
  await page.locator("[data-point='1']").click();
  const images = page.locator(".compare-plate img");
  await expect(images).toHaveCount(2);
  await images.evaluateAll((nodes) =>
    Promise.all(nodes.map((n) => (n as HTMLImageElement).decode())),
  );
  const range = page.locator("#detail input[type=range]");
  await range.press("ArrowRight");
  const value = await range.inputValue();
  await expect(page.locator(".compare-plate")).toHaveCSS("--cut", value + "%");
  await expect(
    page.locator("#detail").evaluate((n) => n.scrollWidth <= n.clientWidth),
  ).resolves.toBe(true);
});

test.describe("静态访问", () => {
  test.use({ javaScriptEnabled: false });

  test(
    "工程案例、专题链接、工具说明和预览正文保留在 HTML 中",
    { tag: "@editorial" },
    async ({ page }) => {
      await page.goto("/zh/practice/");
      await expect(page.locator("[data-static] details")).toHaveCount(4);
      await page.locator("[data-static] details summary").last().click();
      await expect(page.locator("[data-static] details[open] p").last()).toBeVisible();
      await expect(page.locator("#output p[data-static]")).toBeVisible();
      await page.locator("#demo-log a").click();
      await expect(page.locator("[data-chapter]")).toHaveCount(3);
      await page.locator(".start-reading").click();
      await expect(page.locator(".prose .kicker")).toContainText("文章提要");
      await expect(page.locator(".prose p").last()).toBeVisible();
    },
  );
});
