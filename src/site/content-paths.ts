import { existsSync, globSync } from "node:fs";

// Production never scans either overlay. Browser tests never read local writing.
export const base = "./src/content";
const extra =
  process.env.PORTFOLIO_EDITORIAL !== "1"
    ? undefined
    : process.env.PORTFOLIO_FIXTURES === "1"
      ? "examples"
      : "local";
function patterns(dir: string, match: string) {
  const folders = extra ? [dir, `${extra}/${dir}`] : [dir];
  return folders
    .filter((folder) => existsSync(`${base}/${folder}`))
    .map((folder) => `${folder}/${match}`);
}

export const articlePatterns = patterns("articles", "**/*.{md,mdx}");
// Empty series are normal at launch. Avoid asking Astro for a missing collection.
export const seriesPatterns = patterns("series", "**/*.json").filter(
  (pattern) => globSync(pattern, { cwd: base }).length > 0,
);
