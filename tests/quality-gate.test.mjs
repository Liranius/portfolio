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

it("质量流程只归档通过模拟与浏览器验收的 main 推送产物", () => {
  const steps = workflow.jobs.verify.steps;
  const slot = (id) => steps.findIndex((step) => step.id === id);
  const index = steps.findIndex((step) => step.with?.name?.startsWith("portfolio-"));
  expect(steps[slot("build")].run).toBe("pnpm run build:release");
  expect(slot("rehearsal")).toBeGreaterThan(slot("build"));
  expect(steps[slot("rehearsal")].run).toContain("pnpm test:deploy");
  expect(index).toBeGreaterThan(slot("rehearsal"));
  expect(index).toBeGreaterThan(slot("e2e"));
  expect(steps[index].if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/main'");
  expect(steps[index].with.path.trim().split("\n")).toEqual([
    ".cache/release/portfolio.tar.gz",
    ".cache/release/portfolio.tar.gz.sha256",
  ]);
  expect(steps[index].with["if-no-files-found"]).toBe("error");
});

it("生产入口只能从 main 手动执行，默认查状态，独立发布身份只在执行步骤可用", () => {
  const delivery = load(readFileSync(".github/workflows/deploy.yml", "utf8"));
  expect(Object.keys(delivery.on)).toEqual(["workflow_dispatch"]);
  const operation = delivery.on.workflow_dispatch.inputs.operation;
  expect(operation.options).toEqual([
    "status",
    "publish",
    "archive",
    "restore",
    "rollback",
    "recover",
  ]);
  expect(operation.default).toBe("status");
  expect(delivery.permissions).toEqual({ contents: "read", actions: "read" });
  expect(delivery.concurrency["cancel-in-progress"]).toBe(false);
  const job = delivery.jobs.release;
  expect(job.if).toBe("github.ref == 'refs/heads/main'");
  expect(job.environment).toBe("production");
  const [checkout, command] = job.steps;
  expect(checkout.uses).toMatch(/^actions\/checkout@[a-f0-9]{40}$/);
  expect(checkout.with["persist-credentials"]).toBe(false);
  expect(checkout.env).toBeUndefined();
  expect(command.env.SSH_IDENTITY).toContain("secrets.PORTFOLIO_DEPLOY_KEY");
  expect(command.run).toBe("python3 -I -B deploy/release.py");
  expect(job.steps).toHaveLength(2);
});

it("只允许生产复验成功的发布或补档写入 Releases，恢复任务没有写权限", () => {
  const delivery = load(readFileSync(".github/workflows/deploy.yml", "utf8"));
  const { release, archive } = delivery.jobs;
  expect(release.permissions).toBeUndefined();
  expect(delivery.on.workflow_dispatch.inputs.restore_version.type).toBe("string");
  expect(release.steps[1].env.RESTORE_VERSION).toBe("${{ inputs.restore_version }}");
  expect(delivery.on.workflow_dispatch.inputs.source_pin.type).toBe("string");
  expect(release.steps[1].env.SOURCE_PIN).toBe("${{ inputs.source_pin }}");
  expect(release.steps[1].id).toBe("ship");
  expect(release.outputs.source_pin).toBe("${{ steps.ship.outputs.source_pin }}");
  expect(release.outputs.version).toBe("${{ steps.ship.outputs.version }}");
  expect(archive.needs).toBe("release");
  expect(archive.steps[1].env.SOURCE_PIN).toBe("${{ needs.release.outputs.source_pin }}");
  expect(JSON.stringify(archive)).not.toMatch(/inputs\.source_pin/);
  expect(archive.if).toBe(
    "needs.release.result == 'success' && github.ref == 'refs/heads/main' && (inputs.operation == 'publish' || inputs.operation == 'archive')",
  );
  expect(archive.permissions).toEqual({ contents: "write", actions: "read" });
  expect(archive.environment).toBeUndefined();
  expect(JSON.stringify(archive)).not.toMatch(/SSH_|secrets\./);
  expect(archive.steps).toHaveLength(2);
  expect(archive.steps[0]).toEqual(release.steps[0]);
  expect(archive.steps[1].env.VERIFIED_VERSION).toBe("${{ needs.release.outputs.version }}");
  expect(archive.steps[1].run).toBe("python3 -I -B deploy/release.py archive-job");
});
