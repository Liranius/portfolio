import type { Locale } from "../shell/routes";
import { catalog } from "../work/catalog";
import { library } from "./library";

export async function worksFor(lang: Locale) {
  const items = catalog(lang);
  const { articles } = await library();
  const available = articles.filter((a) => a.lang === lang);
  for (const item of items) {
    const link = available.find((a) => a.project === item.id || a.id === item.article);
    if (link) item.article = link.id;
    else delete item.article;
  }
  return items;
}
