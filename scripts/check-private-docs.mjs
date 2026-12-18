import { execFileSync } from "node:child_process";
import { load } from "js-yaml";

// Use only repository rules so local Git excludes cannot alter the commit policy.
const indexed = execFileSync("git", [
  "ls-files",
  "--cached",
  "--ignored",
  "--exclude-from=.gitignore",
  "-z",
  "--",
  "design",
  "DESIGN.md",
  "experiments/astro",
  "src/content/local",
  "docs/handoffs",
  "docs/knowledge",
]);

if (indexed.length) {
  console.error("Git 索引包含本地材料。请按 docs/project-knowledge.md 取消对应文件的暂存。");
  process.exit(1);
}

// Read the staged blobs, even when the working tree has already been edited again.
const articles = execFileSync("git", ["ls-files", "--cached", "-z", "--", "src/content/articles"], {
  encoding: "utf8",
});
for (const file of articles.split("\0").filter((path) => /\.mdx?$/i.test(path))) {
  const source = execFileSync("git", ["show", ":" + file], { encoding: "utf8" });
  const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  if (!header || !["sample", "published"].includes(load(header[1])?.status)) {
    console.error("公开文章目录只接受样文和正式文章。请将未完稿移至 src/content/local/articles/。");
    process.exitCode = 1;
    break;
  }
}
