import { getCollection, render } from "astro:content";
import { buildCatalog, publicCatalog } from "../articles/catalog";
import { seriesPatterns } from "./content-paths";

export async function library() {
  const [articles, series] = await Promise.all([
    getCollection("articles"),
    seriesPatterns.length ? getCollection("series") : [],
  ]);
  const sources = await Promise.all(
    articles.map(async (entry) => {
      const { headings } = await render(entry);
      const sections = headings
        .filter((h) => h.depth === 2)
        .map((h) => ({ key: h.slug, name: h.text }));
      return { id: entry.id, data: entry.data, sections };
    }),
  );
  const catalog = buildCatalog(sources, series);
  return process.env.PORTFOLIO_EDITORIAL === "1" ? catalog : publicCatalog(catalog);
}
