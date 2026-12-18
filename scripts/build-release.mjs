import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { build } from "astro";
import { load } from "js-yaml";

const origin = "https://www.liranius.com";
assert.notEqual(process.env.PORTFOLIO_EDITORIAL, "1", "编辑预览不能用于发布");
process.env.SITE_URL = origin;
await build({});

const files = new Set();
for (const entry of readdirSync("dist", { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const file = relative("dist", join(entry.parentPath, entry.name)).split(sep).join("/");
  assert(entry.isFile() && !/(^|\/)\.|\.(map|mdx?|env)$/i.test(file), file);
  files.add("/" + file);
}
const read = (path) => readFileSync("dist" + path, "utf8");
const pages = [...files].filter((p) => p.endsWith("/index.html")).map((p) => p.slice(0, -10));
const local = pages.filter((p) => /^\/(zh|en)\//.test(p));
assert(
  local.length > 0 && files.has("/404.html") && pages.includes("/") && pages.includes("/articles/"),
);
const locs = [...read("/sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.deepEqual(locs.sort(), local.map((p) => origin + p).sort(), "站点地图与双语页面不符");
assert(read("/robots.txt").includes("Sitemap: " + origin + "/sitemap.xml"));
const siblings = ["/finevent/", "/minesweeper/", "/bubble-star-game/"];
function checkLink(from, href) {
  const url = new URL(href, origin + from);
  if (url.origin !== origin || siblings.some((prefix) => url.pathname.startsWith(prefix))) return;
  assert(pages.includes(url.pathname) || files.has(url.pathname), `${from} → ${href}`);
}
for (const path of [...pages, "/404.html"]) {
  const html = read(path.endsWith("/") ? path + "index.html" : path);
  for (const [, href] of html.matchAll(/\s(?:src|href|poster)="([^"]*)"/g)) checkLink(path, href);
  if (!local.includes(path)) continue;
  assert(html.includes(`rel="canonical" href="${origin}${path}"`), path);
  for (const lang of ["en", "zh-CN"]) {
    const alternate = "/" + lang.slice(0, 2) + path.slice(3);
    assert(html.includes(`hreflang="${lang}" href="${origin}${alternate}"`), path);
  }
}
const { articles } = JSON.parse(read("/articles.json"));
const expected = [];
const unpublished = new Set();
for (const file of globSync("src/content/articles/*/*.{md,mdx}")) {
  const [, id, lang] = file
    .split(sep)
    .join("/")
    .match(/\/([^/]+)\/(zh|en)\.mdx?$/);
  const { status, title } = load(readFileSync(file, "utf8").split(/^---\s*$/m)[1]);
  const path = `/${lang}/articles/${id}/`;
  if (status === "preview") {
    unpublished.add("/articles/" + id + "/");
    unpublished.add(title);
  } else {
    assert(["sample", "published"].includes(status) && local.includes(path), path);
    expected.push(path);
  }
}
assert.deepEqual(articles.map((a) => a.href).sort(), expected.sort(), "公开目录与文章状态不符");
for (const lang of ["zh", "en"]) {
  const credits = read(`/${lang}/credits/index.html`).replaceAll("&quot;", '"');
  for (const file of ["lucide-0.468.0.txt", "feather.txt"]) {
    const notice = readFileSync(join("licenses", file), "utf8").trim().replaceAll("\r\n", "\n");
    assert(notice && credits.includes(notice), `${lang} 页面缺少完整许可 ${file}`);
  }
  const search = JSON.parse(read(`/${lang}/search.json`));
  for (const { href } of search) checkLink(`/${lang}/`, href);
  for (const path of expected.filter((p) => p.startsWith("/" + lang + "/")))
    assert(
      search.some((result) => result.href === path),
      path,
    );
}
for (const path of files) {
  if (!/\.(html|json|xml|js|css|txt|svg)$/.test(path)) continue;
  const body = read(path);
  for (const marker of unpublished)
    assert(!body.includes(marker), `${path} 含未发布文章 ${marker}`);
  assert(
    !/localhost:\d+|127\.0\.0\.1:\d+|[A-Z]:[\\/]+Users[\\/]|-----BEGIN [^<]*PRIVATE KEY-----/i.test(
      body,
    ),
    path,
  );
}

const out = ".cache/release";
mkdirSync(out, { recursive: true });
const name = "portfolio.tar.gz";
const archive = join(out, name);
execFileSync("tar", ["-czf", archive, "-C", "dist", "."]);
const digest = createHash("sha256").update(readFileSync(archive)).digest("hex");
writeFileSync(archive + ".sha256", `${digest}  ${name}\n`);
console.log(
  `${local.length} 个双语页面，${articles.length} 个文章语言版本，${files.size} 个文件。${archive} SHA-256 ${digest}`,
);
