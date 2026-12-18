import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { existsSync } from "node:fs";
import { articleSchema, seriesSchema } from "./articles/catalog";
import { articlePatterns, base, seriesPatterns } from "./site/content-paths";

function relativeEntry(entry: string) {
  const name = entry.replaceAll("\\", "/");
  const path = name.replace(/^(?:examples|local)\//, "");
  if (name !== path && existsSync(`${base}/${path}`)) throw Error(`Duplicate content: ${path}`);
  return path.slice(path.indexOf("/") + 1);
}

export const collections = {
  articles: defineCollection({
    loader: glob({
      base,
      pattern: articlePatterns,
      generateId: ({ entry }) => relativeEntry(entry),
    }),
    schema: articleSchema,
  }),
  series: defineCollection({
    loader: seriesPatterns.length
      ? glob({
          base,
          pattern: seriesPatterns,
          generateId: ({ entry }) => relativeEntry(entry).slice(0, -5),
        })
      : async () => [],
    schema: seriesSchema,
  }),
};
