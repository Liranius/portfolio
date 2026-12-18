import { projects, tools } from "./directory";
import { navigation, sectionPath, seriesPath, type Locale } from "./routes";
import { statusLabel } from "../articles/labels";
import type { Catalog } from "../articles/catalog";

export type Result = { title: string; category: string; href: string; keywords: string };

export function searchIndex(lang: Locale, { articles, series }: Catalog): Result[] {
  const words = navigation[lang];
  const other = lang === "zh" ? "en" : "zh";
  const entries: Result[] = [];
  for (const item of projects.concat(tools)) {
    const work = projects.includes(item);
    entries.push({
      title: item.name[lang],
      category: work ? words.work : words.tools,
      href: sectionPath(lang, work ? "work" : "practice") + "#" + item.id,
      keywords: [item.id, item.name[other], item.description[lang]].join(" "),
    });
  }
  for (const group of series) {
    entries.push({
      title: group.title[lang],
      category: words.series,
      href: seriesPath(group.id, lang),
      keywords: group.title[other],
    });
  }
  for (const article of articles) {
    if (article.lang !== lang) continue;
    const project = projects.find((p) => p.article === article.id || p.id === article.project);
    entries.push({
      title: article.title,
      category: statusLabel(article),
      href: article.href,
      keywords: [
        words.articles,
        article.description,
        article.tag,
        project?.name.zh,
        project?.name.en,
        ...article.sections.map((h) => h.name),
      ].join(" "),
    });
  }
  return entries;
}

export function filterIndex(entries: Result[], query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return entries
    .filter((entry) => {
      const match = `${entry.title} ${entry.category} ${entry.keywords}`.toLowerCase();
      return terms.every((term) => match.includes(term));
    })
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().includes(terms[0])) -
        Number(a.title.toLowerCase().includes(terms[0])),
    );
}
