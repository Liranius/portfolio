import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const required = [
  "checkout",
  "node",
  "pnpm",
  "install",
  "commits",
  "format",
  "lint",
  "types",
  "unit",
  "build",
  "rehearsal",
  "chromium",
  "e2e",
];
const steps = JSON.parse(process.env.STEP_RESULTS);
const failed = required.filter((id) => steps[id]?.outcome !== "success");
if (failed.length) throw new Error(`Required steps did not succeed: ${failed.join(", ")}`);
const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (sha !== process.env.GITHUB_SHA) throw new Error("Checkout differs from the event commit");
appendFileSync(process.env.GITHUB_OUTPUT, `verified_sha=${sha}\n`);
