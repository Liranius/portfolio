import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it } from "vitest";

const guard = resolve("scripts/check-private-docs.mjs");

it("当前仓库索引不含本地交接和私有笔记", () => {
  execFileSync(process.execPath, [guard]);
});

it("拦截已进入索引的私有文件，允许公开决策和知识结构", () => {
  const cwd = mkdtempSync(join(tmpdir(), "portfolio-privacy-"));
  const env = { ...process.env };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) {
    delete env[key];
  }
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });
  const check = () => spawnSync(process.execPath, [guard], { cwd, env, encoding: "utf8" });
  const local = [
    "design/homepage.html",
    "DESIGN.md",
    "experiments/astro/README.md",
    "src/content/local/articles/scratch/zh.md",
    "src/content/local/series/plan.json",
    "docs/handoffs/local.md",
    "docs/knowledge/codex/checkpoints/old.md",
    "docs/knowledge/codex/portfolio/new.md",
    "docs/knowledge/codex/private/notes.md",
    "docs/knowledge/codex/other/Codex checkpoint - snapshot.md",
    "docs/knowledge/codex/decisions/plumbline-project-boundary.md",
    "docs/knowledge/codex/decisions/双语首发只公开完整文章.md",
  ];
  const shared = [
    "docs/knowledge/codex/decisions/example.md",
    "docs/knowledge/schemas/decision.md",
  ];
  try {
    git("init", "-q");
    copyFileSync(".gitignore", join(cwd, ".gitignore"));
    for (const path of [...local, ...shared]) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), "fixture");
    }
    git("add", "--", ".");
    expect(
      git("ls-files", "-z", "--", ".", ":(exclude).gitignore").split("\0").filter(Boolean),
    ).toEqual(shared);
    expect(check().status).toBe(0);
    const clean = git("write-tree").trim();
    for (const path of local) {
      git("add", "--force", "--", path);
      expect(check()).toMatchObject({
        status: 1,
        stderr: expect.stringContaining("索引包含本地材料"),
      });
      git("read-tree", clean);
    }
    const article = "src/content/articles/example/zh.md";
    const draft = "---\ntitle: Example\nstatus: preview\n---\n";
    mkdirSync(dirname(join(cwd, article)), { recursive: true });
    writeFileSync(join(cwd, article), draft);
    git("add", "--", article);
    writeFileSync(join(cwd, article), draft.replace("preview", "published"));
    expect(check()).toMatchObject({
      status: 1,
      stderr: expect.stringContaining("公开文章目录"),
    });
    git("add", "--", article);
    writeFileSync(join(cwd, article), draft);
    expect(check().status).toBe(0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 30_000);
