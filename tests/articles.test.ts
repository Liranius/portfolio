import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  articleSchema,
  buildCatalog,
  publicCatalog,
  seriesArticles,
  seriesSchema,
} from "../src/articles/catalog";
import { replaySteps } from "../src/articles/replay";

function edition(id: string, ...keys: string[]) {
  return {
    id,
    data: articleSchema.parse({ title: "Title", description: "Summary", status: "sample" }),
    sections: keys.map((key) => ({ key, name: "Chapter" })),
  };
}

const pair = [edition("one/zh.md", "scope", "result"), edition("one/en.md", "scope", "result")];
const title = { zh: "专题", en: "Series" };
const series = (...entries: string[]) => ({
  id: "guide",
  data: seriesSchema.parse({ title, order: "manual", entries }),
});

describe("双语内容校验", () => {
  it("公开目录只保留完整内容，专题须有两篇，隐藏的起读篇目不再引用", () => {
    const draft = [edition("two/zh.md"), edition("two/en.md")];
    const released = [edition("three/zh.md"), edition("three/en.md")];
    for (const version of draft) version.data.status = "preview";
    for (const version of released) version.data.status = "published";
    const all = [...pair, ...draft, ...released];
    const group = series("two", "one", "three");
    group.data.cover = { deck: title, intro: title, origin: "two" };
    const catalog = buildCatalog(all, [group]);
    const live = publicCatalog(catalog);
    expect(live.articles.map((e) => e.id)).toEqual(["one", "one", "three", "three"]);
    expect(live.series[0].entries.map((e) => e.id)).toEqual(["one", "three"]);
    expect(live.series[0].cover?.origin).toBeUndefined();
    expect(catalog.series[0].cover?.origin).toBe("two");
    expect(publicCatalog(buildCatalog(all, [series("one", "two")])).series).toEqual([]);
  });

  it("拒绝无效路径、重复版本、缺失译文和发布状态不一致", () => {
    expect(() => buildCatalog([edition("One/en.md")], [])).toThrow("Invalid article path");
    expect(() => buildCatalog([...pair, edition("one/en.mdx")], [])).toThrow("Duplicate edition");
    expect(() => buildCatalog([pair[0]], [])).toThrow("Missing translation: one/en");
    const en = edition("one/en.md", "scope", "result");
    en.data.status = "published";
    expect(() => buildCatalog([pair[0], en], [])).toThrow("Mismatched status");
  });

  it("专题指定的起点必须属于该专题", () => {
    const group = series("one");
    group.data.cover = { deck: title, intro: title, origin: "missing" };
    expect(() => buildCatalog(pair, [group])).toThrow("Missing series origin");
  });

  it("中英文保持相同的入口顺序与关联目标", () => {
    const en = edition("one/en.md", "scope", "result");
    en.data.related = "standards";
    expect(() => buildCatalog([pair[0], en], [])).toThrow("Mismatched navigation");
  });

  it("按实践月份倒序，无日期手记排在最后，拒绝虚构月份", () => {
    const notes = {
      title,
      order: "recent",
      entries: [{ id: "one" }, { id: "two", date: "2026-04" }, { id: "three", date: "2026-10" }],
    };
    const articles = [
      ...pair,
      edition("two/zh.md"),
      edition("two/en.md"),
      edition("three/zh.md"),
      edition("three/en.md"),
    ];
    const catalog = buildCatalog(articles, [{ id: "notes", data: seriesSchema.parse(notes) }]);
    expect(seriesArticles(catalog, catalog.series[0], "en").map(({ date }) => date)).toEqual([
      "2026-10",
      "2026-04",
      undefined,
    ]);
    notes.entries[1].date = "2026-13";
    expect(seriesSchema.safeParse(notes).success).toBe(false);
  });

  it("拒绝章节重复、缺失和调序，翻译标题不改变锚点", () => {
    expect(() => buildCatalog([edition("one/zh.md", "main")], [])).toThrow("layout ID");
    expect(() => buildCatalog([edition("one/zh.md", "scope", "scope")], [])).toThrow(
      "Duplicate section",
    );
    for (const keys of [["scope"], ["result", "scope"]]) {
      expect(() => buildCatalog([pair[0], edition("one/en.md", ...keys)], [])).toThrow(
        "Mismatched sections",
      );
    }
    const zh = edition("one/zh.md", "scope", "result");
    zh.sections[0].name = "新标题";
    expect(buildCatalog([zh, pair[1]], []).articles[0].sections[0].key).toBe("scope");
  });

  it("拒绝引用不存在的文章或重复收录", () => {
    expect(() => buildCatalog(pair, [series("missing")])).toThrow("Missing article");
    expect(() => buildCatalog(pair, [series("one", "one")])).toThrow("Duplicate series entry");
  });

  it("按专题指定顺序或实践日期排列，日期必须有效", () => {
    const articles = [...pair, edition("two/zh.md"), edition("two/en.md")];
    const recent = {
      title,
      order: "recent",
      entries: [
        { id: "one", date: "2026-10-01" },
        { id: "two", date: "2026-12-01" },
      ],
    };
    const catalog = buildCatalog(articles, [{ id: "recent", data: seriesSchema.parse(recent) }]);
    expect(seriesArticles(catalog, catalog.series[0], "zh").map((a) => a.href)).toEqual([
      "/zh/articles/two/",
      "/zh/articles/one/",
    ]);
    const ordered = buildCatalog(articles, [series("two", "one")]);
    expect(ordered.series[0].entries.map((e) => e.id)).toEqual(["two", "one"]);
    recent.entries[0].date = "2026-02-30";
    expect(seriesSchema.safeParse(recent).success).toBe(false);
  });
});

it("回放只接受完整的双语结果，并从同一份数据生成各阶段", () => {
  const record = JSON.parse(
    readFileSync("src/content/articles/verify-checks/experiment.json", "utf8"),
  );
  expect(replaySteps({ record }, "zh").map((s) => s.results[0].code)).toEqual([
    "exit 0",
    "TS2322",
    "exit 0",
  ]);
  expect(replaySteps({ record }, "en")[2].label).toBe("Reverted");
  expect(() => replaySteps({ record, lang: "zh" }, "en")).toThrow("CheckReplay");
  record.stages[1].en.pop();
  expect(() => replaySteps({ record }, "zh")).toThrow("stages");
});
