import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "js-yaml";
import { expect, it } from "vitest";

const workflow = load(readFileSync(".github/workflows/quality.yml", "utf8"));
const required = workflow.jobs.verify.steps
  .filter((step) => step.id && step.id !== "audit")
  .map((step) => step.id);
const passing = Object.fromEntries(required.map((id) => [id, { outcome: "success" }]));
const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

function audit(steps, sha = head) {
  const dir = mkdtempSync(join(tmpdir(), "portfolio-ci-"));
  const output = join(dir, "output");
  try {
    const result = spawnSync(process.execPath, ["scripts/verify-ci.mjs"], {
      encoding: "utf8",
      env: {
        ...process.env,
        STEP_RESULTS: JSON.stringify(steps),
        GITHUB_SHA: sha,
        GITHUB_OUTPUT: output,
      },
    });
    if (result.error) throw result.error;
    return {
      status: result.status,
      errors: result.stderr,
      sha: result.status === 0 ? readFileSync(output, "utf8").trim() : undefined,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

it("全部必需步骤成功且签出提交与事件一致时才通过", () => {
  expect(audit(passing)).toMatchObject({ status: 0, sha: `verified_sha=${head}` });
  expect(audit(passing, "outdated").errors).toContain("Checkout differs");
});

it.each(required)("缺少 %s 的结果时阻断合并", (id) => {
  const result = audit({ ...passing, [id]: undefined });
  expect(result.status).toBe(1);
  expect(result.errors).toContain(`Required steps did not succeed: ${id}`);
});

it.each(["failure", "skipped", "cancelled"])("即使结论被改写为成功也拒绝 %s", (outcome) => {
  const result = audit({ ...passing, lint: { outcome, conclusion: "success" } });
  expect(result.status).toBe(1);
  expect(result.errors).toContain("Required steps did not succeed: lint");
});
