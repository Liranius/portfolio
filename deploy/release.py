"""Manual GitHub Actions entry point. Ship the verified bytes, never run files from them."""

import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

ARCHIVE = "portfolio.tar.gz"
# The Git object ID and the package checksum are independent SHA-256 values.
SHA256 = r"[0-9a-f]{64}"
VERSION = rf"(?:initial|{SHA256}-{SHA256})"
SIBLING = r"/(?:finevent|minesweeper|bubble-star-game)/"
LIMIT = 64 * 1024 * 1024


def check(value, reason):
    if not value:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def api(path, binary=False):
    result = subprocess.run(["gh", "api", path], capture_output=True, timeout=90)
    check(result.returncode == 0, "GitHub metadata or artifact unavailable")
    return result.stdout if binary else json.loads(result.stdout)


def artifact(repo, commit, run_id):
    check(re.fullmatch("[1-9][0-9]*", run_id), "expected a numeric CI run ID")
    url = f"repos/{repo}/actions/runs/{run_id}"
    run = api(url)
    check(str(run["id"]) == run_id and run["event"] == "push" and run["head_branch"] == "main"
          and run["head_sha"] == commit and run["head_repository"]["full_name"] == repo
          and run["path"] == ".github/workflows/quality.yml"
          and run["status"] == "completed" and run["conclusion"] == "success", "unverified CI run")
    name = f"portfolio-{run_id}-{int(run['run_attempt'])}"
    listing = api(f"{url}/artifacts?name={name}")
    check(listing["total_count"] == 1 and len(listing["artifacts"]) == 1, "missing or ambiguous artifact")
    item = listing["artifacts"][0]
    check(item["name"] == name and not item["expired"] and 0 < item["size_in_bytes"] <= LIMIT
          and item["workflow_run"]["head_sha"] == commit and str(item["workflow_run"]["id"]) == run_id,
          "unexpected artifact")
    data = api(f"repos/{repo}/actions/artifacts/{int(item['id'])}/zip", binary=True)
    check(item.get("digest") == "sha256:" + digest(data), "GitHub artifact digest mismatch")
    with zipfile.ZipFile(io.BytesIO(data)) as bundle:
        check(sorted(bundle.namelist()) == [ARCHIVE, ARCHIVE + ".sha256"]
              and bundle.getinfo(ARCHIVE).file_size <= LIMIT
              and bundle.getinfo(ARCHIVE + ".sha256").file_size < 128, "unexpected archive files")
        payload = bundle.read(ARCHIVE)
        check(bundle.read(ARCHIVE + ".sha256") == f"{digest(payload)}  {ARCHIVE}\n".encode(),
              "package checksum mismatch")
    return payload


def send(command, payload, host, port, known_hosts, private_key, user="portfolio-deploy"):
    check(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]*", host) and 1 <= int(port) <= 65535, "invalid SSH endpoint")
    check(known_hosts.strip() and private_key.strip(), "missing host pin or identity")
    with tempfile.TemporaryDirectory() as tmp:
        key, hosts = Path(tmp) / "identity", Path(tmp) / "hosts"
        key.touch(mode=0o600)
        key.write_text(private_key.strip() + "\n")
        hosts.write_text(known_hosts.strip() + "\n")
        args = ["ssh", "-F", "/dev/null", "-T", "-i", str(key), "-p", str(int(port)),
                "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes", "-o", "ForwardAgent=no",
                "-o", "ClearAllForwardings=yes", "-o", "StrictHostKeyChecking=yes",
                "-o", "GlobalKnownHostsFile=/dev/null", "-o", f"UserKnownHostsFile={hosts}",
                "-o", "UpdateHostKeys=no", "-o", "ConnectTimeout=10", "-o", "ServerAliveInterval=10",
                "-o", "ServerAliveCountMax=3", f"{user}@{host}", command]
        result = subprocess.run(args, input=payload, capture_output=True, timeout=210,
                                env={"PATH": os.environ["PATH"]})
    if result.returncode:
        reason = result.stderr.decode(errors="replace")
        if "previous release restored and verified" in reason:
            suffix = ", cleanup-deferred" if "cleanup-deferred" in reason else ""
            regression = re.search(rf"new sibling failure((?: {SIBLING}){{1,3}})\)", reason)
            if regression:
                raise ValueError(f"new sibling failure{regression[1]}, previous release restored and verified" + suffix)
            raise ValueError("smoke failed, previous release restored and verified" + suffix)
        if "recovery verification failed" in reason:
            raise ValueError("recovery verification failed, inspect status before retry")
        if "pending operation or stale baseline" in reason:
            raise ValueError("stale baseline or interrupted operation, inspect status")
        raise ValueError("operation failed or connection interrupted, inspect status before retry")
    report = json.loads(result.stdout)
    for field in ("current", "verified", "previous", "pending"):
        check((field in ("previous", "pending") and report[field] is None)
              or re.fullmatch(VERSION, report[field]), "invalid status reply")
    result = {k: report[k] for k in ("current", "verified", "previous", "pending")}
    if "warnings" in report:
        warnings = report["warnings"]
        check(isinstance(warnings, list) and len(warnings) <= 5
              and all(isinstance(w, str) and re.fullmatch(
                  rf"baseline-unhealthy|cleanup-deferred|sibling-(?:existing|new) {SIBLING}", w) for w in warnings),
              "invalid controller warnings")
        result["warnings"] = warnings
    return result


def release(env):
    repo, commit = env["GITHUB_REPOSITORY"], env["GITHUB_SHA"]
    check(repo == "Liranius/portfolio" and env["GITHUB_REF"] == "refs/heads/main"
          and env["GITHUB_EVENT_NAME"] == "workflow_dispatch", "manual dispatch on main required")
    check(re.fullmatch(SHA256, commit), "invalid commit: expected a full Git SHA-256 ID")
    op, run_id, baseline = env["OPERATION"], env["CI_RUN"], env["EXPECTED"]
    check(op in ("status", "publish", "rollback", "recover"), "unknown operation")
    check((op == "status" and not baseline) or (op != "status" and re.fullmatch(VERSION, baseline)),
          "supply the reviewed version for mutations only")
    check(bool(run_id) == (op == "publish"), "supply a CI run only for publish")
    command, payload = op, b""
    if op != "status":
        command += " " + baseline
    if op == "publish":
        payload = artifact(repo, commit, run_id)
        command += f" {commit}-{digest(payload)}"
    check(api(f"repos/{repo}/commits/main")["sha"] == commit, "main advanced, dispatch again")
    result = send(command, payload, env["SSH_HOST"], env.get("SSH_PORT") or "22",
                  env["SSH_HOST_KEYS"], env["SSH_IDENTITY"])
    if op != "status":
        check(result["pending"] is None and result["verified"] == result["current"], "unverified state")
    if op == "publish":
        check(result["current"] == command.split()[-1], "unexpected release, inspect status")
        if "baseline-unhealthy" in result.get("warnings", []):
            check(result["previous"] not in (baseline, result["current"]), "unhealthy rollback target")
        else:
            check(result["previous"] == baseline, "unexpected rollback target, inspect status")
    if op == "rollback":
        check(result["current"] != baseline, "rollback not confirmed")
    return result


if __name__ == "__main__":
    try:
        report = release(os.environ)
        for warning in report.get("warnings", []):
            print("::warning::" + warning)
        print(json.dumps(report, indent=2))
    except subprocess.TimeoutExpired:
        sys.exit("Timeout. Use status before taking any further action.")
    except ValueError as error:
        sys.exit(str(error))
