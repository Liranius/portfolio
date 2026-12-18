import { z } from "zod";

import { articlePath, locales, type Locale } from "../shell/routes";
export { articlePath, locales, seriesPath, type Locale } from "../shell/routes";

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
export const articleSchema = z.strictObject({
  title: text,
  description: text,
  tag: text.optional(),
  rank: z.number().int().positive().optional(),
  related: slug.optional(),
  project: slug.optional(),
  illustration: slug.optional(),
  recommendedFor: z.array(slug).optional(),
  status: z.enum(["preview", "sample", "published"]),
});
const titles = z.strictObject({ zh: text, en: text });
const cover = z
  .strictObject({
    deck: titles,
    headline: titles.optional(),
    intro: titles,
    origin: slug.optional(),
  })
  .optional();
export const seriesSchema = z.discriminatedUnion("order", [
  z.strictObject({
    title: titles,
    cover,
    order: z.literal("manual"),
    entries: z.array(slug).min(1),
  }),
  z.strictObject({
    title: titles,
    cover,
    order: z.literal("recent"),
    entries: z
      .array(
        z.strictObject({
          id: slug,
          date: z.union([z.iso.date(), z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/)]).optional(),
        }),
      )
      .min(1),
  }),
]);

export type Section = { key: string; name: string };
type Source = { id: string; data: z.infer<typeof articleSchema>; sections: Section[] };
type SeriesSource = { id: string; data: z.infer<typeof seriesSchema> };

// 内容集合保留扩展名。两份同语言文件必须报错，不能由加载顺序决定胜者。
export function buildCatalog(sources: Source[], collections: SeriesSource[]) {
  const pairs = new Map<string, Map<Locale, Source>>();
  for (const source of sources) {
    const parts = /^([^/]+)\/([^/]+)\.mdx?$/.exec(source.id);
    if (!parts || !slug.safeParse(parts[1]).success)
      throw Error(`Invalid article path: ${source.id}`);
    const [, id, lang] = parts;
    if (lang !== "zh" && lang !== "en") throw Error(`Invalid language: ${source.id}`);
    const pair = pairs.get(id) ?? new Map<Locale, Source>();
    if (pair.has(lang)) throw Error(`Duplicate edition: ${source.id}`);
    const keys = new Set<string>(["main", "section-list"]);
    for (const { key, name } of source.sections) {
      if (!slug.safeParse(key).success || !name.trim())
        throw Error(`Invalid section: ${source.id}#${key}`);
      if (keys.has(key)) throw Error(`Duplicate section or layout ID: ${source.id}#${key}`);
      keys.add(key);
    }
    pair.set(lang, source);
    pairs.set(id, pair);
  }
  const articles = [...pairs.keys()].sort().flatMap((id) => {
    const pair = pairs.get(id)!;
    const zh = pair.get("zh");
    const en = pair.get("en");
    if (!zh || !en) throw Error(`Missing translation: ${id}/${zh ? "en" : "zh"}`);
    if (zh.data.status !== en.data.status) throw Error(`Mismatched status: ${id}`);
    if (
      zh.data.rank !== en.data.rank ||
      zh.data.related !== en.data.related ||
      zh.data.project !== en.data.project ||
      zh.data.illustration !== en.data.illustration ||
      zh.data.recommendedFor?.join(",") !== en.data.recommendedFor?.join(",") ||
      Boolean(zh.data.tag) !== Boolean(en.data.tag)
    )
      throw Error(`Mismatched navigation: ${id}`);
    const keys = (s: Source) => s.sections.map(({ key }) => key).join(",");
    if (keys(zh) !== keys(en))
      throw Error(`Mismatched sections: ${id} (${keys(zh)} / ${keys(en)})`);
    return locales.map((lang) => {
      const source = pair.get(lang)!;
      return {
        id,
        lang,
        href: articlePath(id, lang),
        ...source.data,
        sections: source.sections,
        source: source.id,
      };
    });
  });
  const memberships = new Map<string, string>();
  const series = collections
    .map(({ id, data }) => {
      slug.parse(id);
      const entries: { id: string; date?: string }[] =
        data.order === "manual"
          ? data.entries.map((article) => ({ id: article }))
          : [...data.entries].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
      for (const item of entries) {
        if (!pairs.has(item.id)) throw Error(`Missing article: ${item.id} in ${id}`);
        const previous = memberships.get(item.id);
        if (previous) throw Error(`Duplicate series entry: ${item.id} in ${previous} and ${id}`);
        memberships.set(item.id, id);
      }
      if (data.cover?.origin && !entries.some((item) => item.id === data.cover?.origin))
        throw Error(`Missing series origin in ${id}: ${data.cover.origin}`);
      return { id, title: data.title, order: data.order, cover: data.cover, entries };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  return { articles, series };
}

export type Catalog = ReturnType<typeof buildCatalog>;
export type Article = Catalog["articles"][number];
export type Series = Catalog["series"][number];

// A single complete article is easier to reach directly than through an empty series.
export function publicCatalog(catalog: Catalog): Catalog {
  const articles = catalog.articles.filter(
    (a) => a.status === "sample" || a.status === "published",
  );
  const ids = new Set(articles.map((a) => a.id));
  const series = catalog.series.flatMap((group) => {
    const entries = group.entries.filter((entry) => ids.has(entry.id));
    if (entries.length < 2) return [];
    const cover = group.cover;
    return [
      {
        ...group,
        entries,
        cover: cover?.origin && !ids.has(cover.origin) ? { ...cover, origin: undefined } : cover,
      },
    ];
  });
  return { articles, series };
}

export function seriesArticles(catalog: Catalog, series: Series, lang: Locale) {
  return series.entries.map(({ id, date }) => ({
    ...catalog.articles.find((entry) => entry.id === id && entry.lang === lang)!,
    date,
  }));
}
