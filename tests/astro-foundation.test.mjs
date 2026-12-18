import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { expect, it, onTestFinished } from "vitest";

const require = createRequire(import.meta.url);
const astro = resolve("node_modules/astro/bin/astro.mjs");
const tsc = resolve("node_modules/typescript7/bin/tsc");

// 在根包下建独立站点，复用锁定的依赖。故障文件和 dist 均不进入真实站点。
function site() {
  const cache = resolve(".cache");
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, "astro-test-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of ["src/pages", "src/site", "tests"]) {
    mkdirSync(join(dir, name), { recursive: true });
  }
  const { references } = require("../tsconfig.json");
  for (const name of [
    "package.json",
    "astro.config.ts",
    "vite.config.ts",
    "tsconfig.json",
    "tsconfig.base.json",
    ...references.map(({ path }) => path),
  ]) {
    copyFileSync(name, join(dir, name));
  }
  const write = (file, content) => writeFileSync(join(dir, file), content);
  write("tests/example.ts", "export {};");
  function run(cli, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd: dir,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", NO_COLOR: "1" },
      encoding: "utf8",
      timeout: 60_000,
    });
    if (result.error) throw result.error;
    const output = result.stdout + result.stderr;
    return { status: result.status, output };
  }
  return { dir, write, run, read: (file) => readFileSync(join(dir, file), "utf8") };
}

it("Astro 检查器解析到 TS 6，项目编译器保留 TS 7", () => {
  const fromChecker = createRequire(require.resolve("@astrojs/check"));
  expect(fromChecker("typescript").version).toMatch(/^6\./);
  expect(require("typescript7/package.json").version).toMatch(/^7\./);
});

it("TS 7 拒绝应用声明、TSX 和 Astro 适配代码错误，修复后增量重检通过", () => {
  const { run, write } = site();
  write("src/bad.d.ts", "declare const label: MissingDeclarationType;");
  write("src/App.tsx", "const title: string = 42; export const App = () => <h1>{title}</h1>;");
  write("src/site/data.ts", "export const count: number = false;");
  const failed = run(tsc, "-b", "--pretty", "false");
  expect(failed.status, failed.output).not.toBe(0);
  expect(failed.output).toMatch(/bad\.d\.ts.*TS2304/);
  expect(failed.output).toMatch(/App\.tsx.*TS2322/);
  expect(failed.output).toMatch(/data\.ts.*TS2322/);
  write("src/bad.d.ts", "declare const label: string;");
  write("src/App.tsx", "export const App = () => <h1>{label}</h1>;");
  write("src/site/data.ts", "export const count: number = 1;");
  const fixed = run(tsc, "-b");
  expect(fixed.status, fixed.output).toBe(0);
}, 120_000);

it("Astro 模板类型错误会阻断检查，修复后通过", () => {
  const { run, write } = site();
  const check = () => run(astro, "check", "--tsconfig", "tsconfig.site.json");
  const page = (value) => `---\nconst count: number = ${value};\n---\n<p>{count}</p>`;
  write("src/pages/index.astro", page("false"));
  const failed = check();
  expect(failed.status, failed.output).not.toBe(0);
  expect(failed.output).toContain("index.astro");
  expect(failed.output).toContain("2322");
  write("src/pages/index.astro", page("1"));
  const fixed = check();
  expect(fixed.status, fixed.output).toBe(0);
}, 120_000);

it("MDX 引用失效会阻断构建，修复后输出可直接阅读的正文与按需激活的 React 组件", () => {
  const { run, read, write } = site();
  write(
    "src/pages/example.mdx",
    'import Demo from "../Demo";\n\n# Example\n\n<Demo client:visible />\n',
  );
  const failed = run(astro, "build");
  expect(failed.status, failed.output).not.toBe(0);
  expect(failed.output).toContain("Demo");
  write("src/Demo.tsx", "export default function Demo() { return <p>Static result</p>; }");
  const fixed = run(astro, "build");
  expect(fixed.status, fixed.output).toBe(0);
  const html = read("dist/example/index.html");
  expect(html).toMatch(/<h1[^>]*>Example<\/h1>/);
  expect(html).toContain("<p>Static result</p>");
  expect(html).toContain('client="visible"');
}, 120_000);

it("真实构建拒绝没有稳定键的标题和错误的组件参数，新增一对文章只需写 Markdown", () => {
  const { dir, run, read, write } = site();
  for (const file of [
    "articles",
    "shell",
    "site",
    "components",
    "content.config.ts",
    "content/articles/verify-checks",
    "pages/[lang]/articles",
    "pages/[lang]/series",
    "pages/articles.json.ts",
  ]) {
    cpSync(join("src", file), join(dir, "src", file), { recursive: true });
  }
  mkdirSync(join(dir, "src/content/series"));
  write(
    "src/content/series/demo.json",
    JSON.stringify({
      title: { zh: "专题", en: "Series" },
      order: "manual",
      entries: ["verify-checks"],
    }),
  );
  // Public builds must not even parse unfinished work or its private ordering.
  mkdirSync(join(dir, "src/content/local/articles/broken"), { recursive: true });
  mkdirSync(join(dir, "src/content/local/series"));
  write("src/content/local/articles/broken/zh.md", "## Incomplete draft");
  write("src/content/local/series/in-progress.json", "{");
  const added = "src/content/articles/new-note";
  mkdirSync(join(dir, added));
  const body = (heading) =>
    `---\ntitle: New note\ndescription: Test\nstatus: published\n---\n\n## ${heading}\n\n\`\`\`md\n## Example only\n\`\`\`\n`;
  write(added + "/zh.md", body("中文 {#sample}"));
  write(added + "/en.md", body("Missing ID"));
  const reject = (message) => {
    const result = run(astro, "build");
    expect(result.status, result.output).not.toBe(0);
    expect(result.output).toContain(message);
  };
  reject("章节键");
  write(added + "/en.md", body("Translated **section** {#sample}"));
  const article = "src/content/articles/verify-checks/en.mdx";
  const source = read(article);
  write(article, source.replace("{#scope}", ""));
  reject("章节键");
  write(article, source.replace("record={record}", 'record="broken"'));
  reject("CheckReplay:");
  write(article, source);
  const fixed = run(astro, "build");
  expect(fixed.status, fixed.output).toBe(0);
  expect(read("dist/zh/articles/index.html")).toContain("/zh/articles/new-note/");
  expect(read("dist/en/articles/new-note/index.html")).toContain('id="sample"');
  const index = JSON.parse(read("dist/articles.json"));
  const edition = index.articles.find((item) => item.id === "new-note" && item.lang === "en");
  expect(edition.sections).toEqual([{ key: "sample", name: "Translated section" }]);
}, 180_000);
