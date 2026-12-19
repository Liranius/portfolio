"""Manual GitHub Actions entry point. Ship the verified bytes, never run files from them."""

import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

# Keep isolated mode for the entry point. Only its own reviewed sibling is imported.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import history
from history import ARCHIVE, IDENTITY, LIMIT, REPO, SHA256, api, check, digest

VERSION = rf"(?:initial|{IDENTITY})"
SIBLING = r"/(?:finevent|minesweeper|bubble-star-game)/"


def artifact(repo, commit, run_id, *, pinned=None):
    check(re.fullmatch("[1-9][0-9]{0,19}", run_id), "expected a numeric CI run ID")
    url = f"repos/{repo}/actions/runs/{run_id}"
    if pinned:
        check(str(pinned["run"]) == run_id, "unexpected CI run")
        url += f"/attempts/{pinned['attempt']}"
    run = api(url)
    check(str(run["id"]) == run_id and run["event"] == "push" and run["head_branch"] == "main"
          and run["head_sha"] == commit and run["head_repository"]["full_name"] == repo
          and run["path"] == ".github/workflows/quality.yml"
          and run["status"] == "completed" and run["conclusion"] == "success", "unverified CI run")
    attempt = history.number(run["run_attempt"])
    name = f"portfolio-{run_id}-{attempt}"
    if pinned:
        check(attempt == pinned["attempt"], "unexpected CI attempt")
        item = api(f"repos/{repo}/actions/artifacts/{pinned['artifact']}")
    else:
        listing = api(f"{url}/artifacts?name={name}")
        check(listing["total_count"] == 1 and len(listing["artifacts"]) == 1, "missing or ambiguous artifact")
        item = listing["artifacts"][0]
    check(item["name"] == name and not item["expired"] and 0 < item["size_in_bytes"] <= LIMIT
          and item["workflow_run"]["head_sha"] == commit and str(item["workflow_run"]["id"]) == run_id,
          "unexpected artifact")
    artifact_id = history.number(item["id"])
    if pinned:
        check(artifact_id == pinned["artifact"] and item.get("digest") == "sha256:" + pinned["zip_sha256"],
              "artifact differs from production record")
    data = api(f"repos/{repo}/actions/artifacts/{artifact_id}/zip", binary=True)
    checksum = digest(data)
    check(item.get("digest") == "sha256:" + checksum and len(data) == item["size_in_bytes"],
          "GitHub artifact digest mismatch")
    with zipfile.ZipFile(io.BytesIO(data)) as bundle:
        check(sorted(bundle.namelist()) == [ARCHIVE, ARCHIVE + ".sha256"]
              and bundle.getinfo(ARCHIVE).file_size <= LIMIT
              and bundle.getinfo(ARCHIVE + ".sha256").file_size < 128, "unexpected archive files")
        payload = bundle.read(ARCHIVE)
        check(bundle.read(ARCHIVE + ".sha256") == f"{digest(payload)}  {ARCHIVE}\n".encode(),
              "package checksum mismatch")
    return payload, {"run": int(run_id), "attempt": attempt, "artifact": artifact_id, "zip_sha256": checksum}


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


def dispatch(env):
    repo, commit = env["GITHUB_REPOSITORY"], env["GITHUB_SHA"]
    check(repo == REPO and env["GITHUB_REF"] == "refs/heads/main"
          and env["GITHUB_EVENT_NAME"] == "workflow_dispatch", "manual dispatch on main required")
    check(re.fullmatch(SHA256, commit), "invalid commit: expected a full Git SHA-256 ID")
    return repo, commit


def latest(repo, commit):
    check(api(f"repos/{repo}/commits/main")["sha"] == commit, "main advanced, dispatch again")


def archive_job(env):
    """Separate job. No production environment or SSH credentials, including on retry."""
    repo, issuer = dispatch(env)
    version = env["VERIFIED_VERSION"]
    check(re.fullmatch(IDENTITY, version), "missing verified production version")
    commit = version.split("-")[0]
    source = history.parse_pin(env.get("SOURCE_PIN", ""))
    check((env["OPERATION"] == "publish" and commit == issuer and env["CI_RUN"] == str(source["run"]))
          or (env["OPERATION"] == "archive" and version == env["EXPECTED"] and not env["CI_RUN"]),
          "invalid archive source")
    latest(repo, issuer)

    def fetch():
        payload, _ = artifact(repo, commit, str(source["run"]), pinned=source)
        latest(repo, issuer)
        return payload

    return history.archive(version, issuer, source, fetch)


def release(env):
    repo, commit = dispatch(env)
    op, run_id, baseline = env["OPERATION"], env["CI_RUN"], env["EXPECTED"]
    target = env.get("RESTORE_VERSION", "")
    check(op in ("status", "publish", "rollback", "recover", "archive", "restore"), "unknown operation")
    check((op == "status" and not baseline) or (op != "status" and re.fullmatch(VERSION, baseline)),
          "supply the reviewed version for operations other than status")
    check(bool(run_id) == (op == "publish"), "supply a CI run only for publish")
    pin = env.get("SOURCE_PIN", "")
    if op in ("archive", "restore"):
        source = history.parse_pin(pin)
    else:
        check(not pin, "source pin only for archive and restore")
    check(not run_id or re.fullmatch("[1-9][0-9]*", run_id), "expected a numeric CI run ID")
    check((op == "restore" and re.fullmatch(IDENTITY, target) and target != baseline)
          or (op != "restore" and not target), "supply a distinct full target only for restore")
    command, payload = op, b""
    if op == "archive":
        check(baseline != "initial", "the welcome page cannot be archived")
        command = "status"
    elif op == "publish":
        payload, source = artifact(repo, commit, run_id)
        pin = history.source_pin(source)
        target = f"{commit}-{digest(payload)}"
        command = f"publish {baseline} {target}"
    elif op == "restore":
        payload = history.restore(target, commit, source)
        command = f"publish {baseline} {target}"
    elif op != "status":
        command += " " + baseline
    latest(repo, commit)
    if op == "publish" and env.get("GITHUB_STEP_SUMMARY"):
        # Even if the SSH reply is lost the operator can correlate this candidate with status.
        summary(env, "Candidate only. Check status if interrupted.", target, pin)
    result = send(command, payload, env["SSH_HOST"], env.get("SSH_PORT") or "22",
                  env["SSH_HOST_KEYS"], env["SSH_IDENTITY"])
    if op != "status":
        check(result["pending"] is None and result["verified"] == result["current"], "unverified state")
    if op == "archive":
        check(result["current"] == baseline, "archive baseline no longer current")
    if op in ("publish", "restore"):
        check(result["current"] == target, "unexpected release, inspect status")
        if "baseline-unhealthy" in result.get("warnings", []):
            check(result["previous"] not in (baseline, result["current"]), "unhealthy rollback target")
        else:
            check(result["previous"] == baseline, "unexpected rollback target, inspect status")
    if op == "rollback":
        check(result["current"] != baseline, "rollback not confirmed")
    if op in ("publish", "archive"):
        result["source_pin"] = pin
    return result


def summary(env, label, version, pin):
    with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as output:
        print(f"### {label}\n\n~~~text\nversion={version}\nsource_pin={pin}\n~~~\n", file=output)


def export_record(env, report):
    version, pin = report["verified"], report["source_pin"]
    check(re.fullmatch(IDENTITY, version), "invalid production version")
    history.parse_pin(pin)
    with open(env["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        print(f"version={version}\nsource_pin={pin}", file=output)
    label = "Verified production publish" if env["OPERATION"] == "publish" else "Current version and supplied source"
    summary(env, label, version, pin)


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["archive-job"]:
            print(archive_job(os.environ))
            sys.exit(0)
        check(not sys.argv[1:], "unexpected arguments")
        report = release(os.environ)
        if os.environ["OPERATION"] in ("publish", "archive"):
            export_record(os.environ, report)
        for warning in report.get("warnings", []):
            print("::warning::" + warning)
        print(json.dumps(report, indent=2))
    except subprocess.TimeoutExpired:
        sys.exit("Timeout. Use status before taking any further action.")
    except ValueError as error:
        sys.exit(str(error))
    except (KeyError, TypeError, OSError, zipfile.BadZipFile):
        sys.exit("Invalid or unavailable release data. Inspect status and the archive before retrying.")
