import type { Article, Locale } from "../articles/catalog";
import type { Readings } from "../practice/common";

export function readings(articles: Article[], lang: Locale) {
  const result: Readings = {};
  for (const article of articles) {
    if (article.lang !== lang) continue;
    const link = { title: article.title, href: article.href };
    if (article.related) result[article.related] ??= link;
    for (const key of article.recommendedFor ?? []) result[key] = link;
  }
  return result;
}
