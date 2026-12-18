import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import { writeFile } from "node:fs/promises";
import { defineConfig } from "astro/config";
import vite from "./vite.config";

// Editorial builds have a separate output tree and never carry production URLs.
const editorial = process.env.PORTFOLIO_EDITORIAL === "1";
const previewDir = process.env.PORTFOLIO_FIXTURES === "1" ? "examples" : "editorial";
const site = !editorial && process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined;
if (site && (!["https:", "http:"].includes(site.protocol) || site.href !== site.origin + "/")) {
  throw Error("SITE_URL 必须是站点根地址，不含路径、参数、凭据或片段");
}

export default defineConfig({
  site: site?.href,
  output: "static",
  ...(editorial
    ? { outDir: `./.cache/${previewDir}`, cacheDir: `./.cache/astro-${previewDir}` }
    : {}),
  markdown: {
    processor: satteri({
      features: { attributes: true },
      // 在 Astro 按标题自动生成 slug 前检查作者写下的稳定键。
      hastPlugins: [
        ({ fileURL }) => {
          if (
            !fileURL ||
            !/\/src\/content\/(?:(?:local|examples)\/)?articles\//.test(fileURL.pathname)
          )
            return false;
          const reject = (message: string): never => {
            throw new Error(`${fileURL.pathname}: ${message}`);
          };
          return {
            name: "article-sections",
            element: {
              filter: ["h1", "h2"],
              visit(node) {
                if (node.tagName === "h1") reject("文章标题只写在 frontmatter 中");
                const key = node.properties.id;
                if (typeof key !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key))
                  reject("二级标题缺少有效章节键，例如 ## 实验回放 {#replay}");
              },
            },
            mdxJsxFlowElement: {
              filter: ["h1", "h2"],
              visit() {
                reject("请使用 Markdown 章节标题，例如 ## 实验回放 {#replay}");
              },
            },
          };
        },
      ],
    }),
  },
  integrations: [
    mdx(),
    react(),
    {
      name: "stackroom-sitemap",
      hooks: {
        "astro:build:done": async ({ dir, pages }) => {
          if (!site) return;
          const urls = pages
            .map(({ pathname }) => new URL(pathname, site))
            .filter((url) => /^\/(zh|en)\//.test(url.pathname) && !url.pathname.endsWith(".json"))
            .map((url) => `<url><loc>${url.href.replaceAll("&", "&amp;")}</loc></url>`);
          await writeFile(
            new URL("sitemap.xml", dir),
            `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
          );
          await writeFile(
            new URL("robots.txt", dir),
            `User-agent: *\nAllow: /\nSitemap: ${new URL("/sitemap.xml", site)}\n`,
          );
        },
      },
    },
  ],
  vite,
});
