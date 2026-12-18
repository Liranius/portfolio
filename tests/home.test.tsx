import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { catalog } from "../src/work/catalog";
import { App } from "../src/App";
import { browserLanguage, localizedPath } from "../src/shell/routes";
import { filterIndex, searchIndex } from "../src/shell/search";

it.each(["zh", "en"] as const)("首页静态提供作品及同语言文章链接 · %s", (lang) => {
  const html = renderToStaticMarkup(<App lang={lang} items={catalog(lang)} />);
  expect(html).toContain(lang === "zh" ? '<h1 class="sr">作品集</h1>' : '<h1 class="sr">Work</h1>');
  expect(html).toContain(`href="/${lang}/articles/verify-checks/"`);
  expect(html).toContain(lang === "zh" ? "气泡星星" : "Bubble Star");
});

it("语言仅替换路径首段，中文语系默认中文", () => {
  expect(browserLanguage("zh-Hant-HK")).toBe("zh");
  expect(browserLanguage("zh")).toBe("zh");
  expect(browserLanguage("fr")).toBe("en");
  expect(localizedPath("/en/articles/en/", "zh")).toBe("/zh/articles/en/");
});

it("中英文关键词能定位作品和工具，结果指向当前语言", () => {
  const items = searchIndex("en", { articles: [], series: [] });
  expect(filterIndex(items, "气泡星星")[0].href).toBe("/en/#bubble-star-game");
  expect(filterIndex(items, "output log")[0].href).toBe("/en/practice/#output");
  expect(filterIndex(items, "[]")).toEqual([]);
});

it.each(["zh", "en"] as const)("校验六个作品的媒体、首图与预览顺序 · %s", (lang) => {
  const items = catalog(lang);
  expect(items.filter((item) => item.feature).map((item) => item.id)).toEqual([
    "finevent",
    "bubble-star-game",
    "smart-cooking",
    "mine-sweeper",
  ]);
  expect(items.map((item) => item.slides.length)).toEqual([6, 1, 5, 4, 5, 4]);
  expect(items.filter((item) => item.wechat).map((item) => item.id)).toEqual(["bubble-star-game"]);
  for (const item of items) {
    expect(item.icon).toBeTruthy();
    expect(item.preview.length).toBeGreaterThan(0);
    for (const index of item.preview) expect(item.slides[index]?.src).toBeTruthy();
    for (const slide of item.slides) {
      expect(slide.title.length).toBeGreaterThan(0);
      expect(slide.copy.length).toBeGreaterThan(0);
      expect(slide.src).toBeTruthy();
    }
  }
});
