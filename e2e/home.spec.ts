import { expect, test } from "@playwright/test";

test.describe("静态输出", () => {
  test.use({ javaScriptEnabled: false });

  test("禁用脚本后入口展示作品，语言切换和三栏导航仍可用", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "作品集" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "财事", exact: true })).toBeVisible();
    await expect(page.locator("[data-search]")).toBeHidden();
    await expect(page.locator(".brand")).toHaveAccessibleName(
      page.viewportSize()!.width > 1150 ? "屏前幕后 Behind the Screen · 作品" : "屏前幕后 · 作品",
    );
    await expect(page.locator(".brand svg")).toBeVisible();
    await expect(page.locator(".brand svg")).toHaveAttribute("aria-hidden", "true");
    await page.locator("#finevent summary").click();
    await expect(page.locator("#finevent details a")).toHaveCount(7);
    await expect(page.locator("#finevent details a").last()).toHaveAttribute(
      "href",
      "/zh/articles/verify-checks/",
    );
    await page.locator("#bubble-star-game summary").click();
    await expect(
      page.locator('#bubble-star-game a[href="https://www.liranius.com/bubble-star-game/"]'),
    ).toBeVisible();
    await page.locator("[data-switch-lang]").click();
    await expect(page.getByRole("heading", { name: "FinEvent", exact: true })).toBeVisible();
    await page.locator(".primary-nav").getByText("Engineering").click();
    await expect(page.locator("#tools")).toBeVisible();
    await page.locator(".primary-nav").getByText("About").click();
    await expect(page.locator("h1")).toContainText("Liranius");
  });
});

test("自动语言入口、直达链接、手动偏好和跟随系统", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page).toHaveTitle("Work · Behind the Screen");
  await expect(page.locator(".brand")).toHaveAccessibleName("Behind the Screen · Work");
  await expect(page.locator("meta[property='og:site_name']")).toHaveAttribute(
    "content",
    "Behind the Screen",
  );
  await expect(page.locator(".finder")).toHaveAttribute("aria-label", "Search Behind the Screen");
  await page.emulateMedia({ colorScheme: "dark" });
  const theme = page.locator("[data-theme-control]");
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await theme.click();
  await page.locator("[data-switch-lang]").click();
  await expect(page).toHaveURL(/\/zh\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveTitle("作品集 · 屏前幕后");
  await expect(page.locator(".brand")).toHaveAttribute("href", "/zh/");
  await expect(page.locator("meta[property='og:title']")).toHaveAttribute(
    "content",
    "作品集 · 屏前幕后",
  );
  await expect(page.locator("meta[name=author]")).toHaveAttribute("content", "Liranius");
  await page.goto("/");
  await expect(page).toHaveURL(/\/zh\/$/);
  await page.goto("/en/about/");
  await expect(page.locator("h1")).toContainText("Hi");
  await page.goto("/zh/practice/");
  await page.locator("[data-defaults]").click();
  await expect(page).toHaveURL(/\/en\/practice\/$/);
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await page.goto("/");
  await expect(page).toHaveURL(/\/en\/$/);
});

test("客户端导航保留公共状态，更新焦点、双语元数据和当前栏目", async ({ page }) => {
  await page.goto("/zh/");
  const nav = page.locator(".primary-nav");
  await expect(page.locator("header")).toBeInViewport();
  await expect(page.locator(".utilities a[href='https://github.com/Liranius']")).toBeVisible();
  await expect(nav.locator("[aria-current]")).toHaveText("作品");
  await page.evaluate(() => {
    Object.defineProperty(window, "sameVisit", { value: true });
  });
  await nav.getByText("工程实践").click();
  await expect(page.locator("main")).toBeFocused();
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", /\/zh\/practice\/$/);
  await page.getByRole("link", { name: /按规范整改/ }).click();
  await expect(nav.locator("[aria-current]")).toHaveText("工程实践");
  await expect(page.locator("meta[property='og:type']")).toHaveAttribute("content", "article");
  await expect(page.locator("head link[hreflang=en]")).toHaveAttribute(
    "href",
    /\/en\/articles\/verify-checks\/$/,
  );
  await expect(page.locator(".copy")).toHaveCount(2);
  await nav.getByText("关于我").click();
  await expect(page.locator("main")).toBeFocused();
  await expect(page.locator("meta[property='og:type']")).toHaveAttribute("content", "website");
  await expect(page.locator("progress")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator(".copy")).toHaveCount(2);
  await expect(page.locator(".zoomable")).toHaveCount(1);
  await page.goForward();
  await expect(nav.locator("[aria-current]")).toHaveText("关于我");
  await page.locator(".brand").click();
  await expect(page.locator("h1")).toHaveText("作品集");
  expect(await page.evaluate(() => "sameVisit" in window)).toBe(true);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});

for (const { ios, expected } of [
  { ios: true, expected: "auto" },
  { ios: false, expected: "manual" },
]) {
  test(`滚动后离页使用 ${expected}，连续返回和前进保留原位置`, async ({ page }) => {
    // Desktop WebKit lacks iOS's touch callout. Exercise both branches without
    // pretending that Playwright can render Safari's interactive swipe preview.
    await page.addInitScript((simulateIOS) => {
      CSS.supports = new Proxy(CSS.supports, {
        apply(target, receiver, args: string[]) {
          if (args[0] === "-webkit-touch-callout") return simulateIOS;
          return Reflect.apply(target, receiver, args);
        },
      });
    }, ios);
    await page.goto("/zh/");
    await page.locator("[data-kind=games]").click();
    await page.locator("[data-view=list]").click();
    const pushes = await page.evaluateHandle(() => {
      const modes: ScrollRestoration[] = [];
      const push = history.pushState.bind(history);
      history.pushState = (...args) => {
        modes.push(history.scrollRestoration);
        push(...args);
      };
      return modes;
    });
    const nav = page.locator(".primary-nav");
    // A locator click can move the scroll position before pressing a sticky link.
    const leave = async (index: number, y: number) => {
      const link = nav.locator("a").nth(index);
      await page.evaluate((top) => scrollTo(0, top), y);
      const position = await page.evaluate(() => scrollY);
      expect(position).toBeGreaterThan(0);
      await link.evaluate((a: HTMLAnchorElement) => a.click());
      await expect(page.locator("main")).toBeFocused();
      return position;
    };
    const work = await leave(1, 240);
    await expect(page.locator("#advance")).toBeVisible();
    const practice = await leave(2, 380);
    await expect(nav.locator("[aria-current]")).toHaveText("关于我");
    expect(await pushes.jsonValue()).toEqual([expected, expected]);
    await pushes.dispose();
    expect(await page.evaluate(() => history.scrollRestoration)).toBe("manual");
    await page.goBack();
    await expect(page.locator("#advance")).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(practice);
    await page.goBack();
    await expect(page.locator("#gallery.list .item")).toHaveCount(2);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(work);
    await page.goForward();
    await expect(page.locator("#advance")).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(practice);
    expect(await page.evaluate(() => history.scrollRestoration)).toBe("manual");
  });
}

test("普通动效下往返作品与工程实践，两次原生转场都完成", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/zh/");
  const completed = await page.evaluateHandle(() => {
    const paths: string[] = [];
    document.addEventListener("astro:after-swap", () => {
      const transition = document.activeViewTransition;
      if (!transition) return;
      const path = location.pathname;
      // A skipped transition also resolves finished, but rejects ready before capture.
      void Promise.all([transition.ready, transition.finished]).then(
        () => paths.push(path),
        () => {},
      );
    });
    return paths;
  });
  await page.locator('.primary-nav a[href="/zh/practice/"]').click();
  await expect.poll(() => completed.jsonValue()).toEqual(["/zh/practice/"]);
  await expect(page.locator(".cycle .flow")).toHaveCSS("animation-name", "orbit");
  await expect(page.locator(".cycle .flow")).toHaveCSS("animation-play-state", "running");
  await page.locator(".brand").click();
  await expect.poll(() => completed.jsonValue()).toEqual(["/zh/practice/", "/zh/"]);
  await expect(page.locator("#main")).toBeFocused();
  await expect(page.locator("#gallery .item")).toHaveCount(6);
  await completed.dispose();
});

test("搜索按需获取索引，键盘选择、跳转工具与回到同页结果", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/search.json")) requests.push(req.url());
  });
  await page.goto("/zh/");
  expect(requests).toHaveLength(0);
  const trigger = page.locator("[data-search]");
  await trigger.click();
  await expect(page.getByRole("dialog", { name: "搜索屏前幕后" })).toBeVisible();
  const input = page.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.fill("财事");
  await expect(page.getByRole("option").first()).toContainText("财事");
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", "match-1");
  await input.press("ArrowUp");
  await expect(input).toHaveAttribute("aria-activedescendant", "match-0");
  await input.press("Escape");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Control+k");
  await input.fill("Tool Output");
  await expect(page.getByRole("option")).toHaveCount(1);
  await input.press("Enter");
  await expect(page).toHaveURL(/\/zh\/practice\/#output$/);
  await expect(page.locator("#output")).toBeFocused();
  await expect(trigger).toBeVisible();
  await page.keyboard.press("Meta+k");
  await expect(input).toBeFocused();
  await input.fill("Plumbline");
  await expect(page.getByRole("option").first()).toContainText("Plumbline");
  await page.keyboard.press("Enter");
  await expect(page.locator("#plumbline")).toBeFocused();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(requests).toHaveLength(1);
});

test("搜索网络失败可重试，搜索结果使用当前语言", async ({ page }) => {
  await page.goto("/en/about/");
  await page.route("**/en/search.json", (route) => route.abort(), { times: 1 });
  await page.locator("[data-search]").click();
  await expect(page.locator(".search-status")).toContainText("unavailable");
  await page.keyboard.press("Escape");
  await page.locator("[data-search]").click();
  await page.getByRole("combobox").fill("气泡星星");
  await page.getByRole("option", { name: /Bubble Star/ }).click();
  await expect(page).toHaveURL(/\/en\/#bubble-star-game$/);
  await expect(page.locator("#bubble-star-game")).toBeInViewport();
});

test.describe("中文系统与存储降级", () => {
  test.use({ locale: "zh-HK", reducedMotion: "reduce" });

  test("禁用存储时主题在跨页、切换语言及历史导航间延续", async ({ page }) => {
    await page.addInitScript(() => {
      for (const key of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, key, {
          get() {
            throw Error("Storage unavailable");
          },
        });
    });
    await page.goto("/");
    await expect(page).toHaveURL(/\/zh\/$/);
    await page.locator("[data-theme-control]").click();
    await page.locator(".primary-nav").getByText("关于我").click();
    await expect(page).toHaveURL(/\/zh\/about\/$/);
    await expect(page.locator("[data-theme-control]")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("[data-switch-lang]").click();
    await expect(page).toHaveURL(/\/en\/about\/$/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.goBack();
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(page.locator("[data-theme-control]")).toHaveAttribute("aria-pressed", "true");
  });
});

test("320px 英文导航和正文目录都可达且不挤出视口", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  for (const path of ["/en/", "/en/practice/", "/en/about/", "/en/articles/verify-checks/"]) {
    await page.goto(path);
    await expect(page.locator("[data-search]")).toBeVisible();
    await expect(page.locator(".utilities a[href='https://github.com/Liranius']")).toBeInViewport({
      ratio: 1,
    });
    await expect(page.locator(".primary-nav a")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  const brand = page.locator(".brand");
  await expect(brand).toHaveAccessibleName("Behind the Screen · Work");
  const target = await brand.boundingBox();
  expect(target!.width).toBeGreaterThanOrEqual(44);
  expect(target!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Contents" }).click();
  await expect(page.locator(".outline a").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Contents" })).toBeFocused();
});

test("站标聚焦时露出终端，减弱动态效果下无过渡，仍可回到作品", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/zh/practice/");
  const brand = page.locator(".brand");
  const prompt = brand.locator(".terminal-prompt");
  await expect(prompt).toHaveCSS("opacity", "0");
  // WebKit can skip links during Tab traversal depending on platform preferences.
  await brand.focus();
  await expect(brand).toBeFocused();
  await expect(prompt).toHaveCSS("opacity", "1");
  await expect(brand.locator(".front-window")).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Tab");
  await expect(prompt).toHaveCSS("opacity", "0");
  await brand.press("Enter");
  await expect(page).toHaveURL(/\/zh\/$/);
});

test("英文文章顶栏在临界宽度下保留站标和目录操作空间", async ({ page }) => {
  await page.goto("/en/articles/verify-checks/");
  const brand = page.locator(".brand");
  const contents = page.getByRole("button", { name: "Contents" });
  for (const width of [375, 390, 430]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(brand.locator(".wordmark")).toBeVisible();
    await expect(contents).toBeVisible();
    await expect(page.locator(".utilities a[href='https://github.com/Liranius']")).toBeInViewport({
      ratio: 1,
    });
    const left = await brand.boundingBox();
    const right = await contents.boundingBox();
    expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x);
  }
});
