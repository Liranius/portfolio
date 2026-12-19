"""Simulate GitHub only. Exercise production client, controller, SSH and HTTP on loopback."""

import io
import json
import os
from pathlib import Path
import tempfile
import time
import zipfile
from unittest.mock import patch

import controller as site
import history
import release


class Releases:
    """No live GitHub credentials, uploads, or network fallback."""
    def __init__(self):
        self.main = None
        self.item = None
        self.assets = []
        self.data = {}
        self.ref = None
        self.writes = 0
        self.ancestors = set()

    def upload(self, release_id, name, data):
        assert self.item["draft"] and release_id == self.item["id"]
        assert all(a["name"] != name for a in self.assets)
        self.writes += 1
        key = len(self.assets) + 1
        self.data[key] = data
        self.assets.append(dict(id=key, name=name, size=len(data), digest="sha256:" + history.digest(data),
                                uploader={"login": history.BOT}, state="uploaded"))

    def api(self, path, binary=False, *, method="GET", body=None, asset=False):
        assert path.startswith(history.BASE + "/")
        path = path[len(history.BASE)+1:]
        if path == "commits/main":
            return {"sha": self.main}
        if path.startswith("compare/"):
            older, newer = path.removeprefix("compare/").removesuffix("?per_page=1").split("...")
            return {"status": "ahead" if (older, newer) in self.ancestors else "diverged",
                    "merge_base_commit": {"sha": older}}
        if path == "releases?per_page=100&page=1":
            return [self.item] if self.item else []
        if path.startswith("git/matching-refs/tags/"):
            return [self.ref] if self.ref else []
        if path == "releases" and method == "POST":
            assert self.item is None and body["draft"]
            self.writes += 1
            self.item = dict(body, id=42, author={"login": history.BOT})
            return self.item
        if not self.item:
            raise ValueError("missing release")
        if path == "releases/42/assets?per_page=100":
            return self.assets
        if path.startswith("releases/assets/"):
            assert binary and asset
            return self.data[int(path.split("/")[-1])]
        if path == "releases/42":
            if method == "PATCH":
                assert set(body) == {"tag_name", "target_commitish", "name", "body", "prerelease",
                                     "draft", "make_latest"}
                assert not body["draft"] and body["make_latest"] == "false" and len(self.assets) == 3
                assert self.item["draft"]
                self.writes += 1
                self.item.update(body)
                self.ref = {"ref": "refs/tags/" + self.item["tag_name"],
                            "object": {"type": "commit", "sha": self.item["target_commitish"]}}
            return self.item
        if path == "releases/tags/" + self.item["tag_name"]:
            return self.item
        if path == "git/ref/tags/" + self.item["tag_name"]:
            return self.ref
        raise AssertionError(path)


def check_transport(fails):
    """Check the real transport's request shapes without credentials or sockets."""
    with (patch.dict(os.environ, GH_TOKEN="fixture", GH_HOST="other", SSH_IDENTITY="test",
                     SSH_HOST_KEYS="test", SSH_HOST="test", GITHUB_OUTPUT="test", EXTRA="test"),
          patch.object(history.subprocess, "run") as run):
        run.return_value.returncode = 0
        run.return_value.stdout = b"{}"
        history.api("repos/example/repo/releases/2", method="PATCH", body={"draft": False})
        assert run.call_args.args[0][-4:] == ["--method", "PATCH", "--input", "-"]
        assert json.loads(run.call_args.kwargs["input"]) == {"draft": False}
        run.return_value.stdout = b"\x00\xff"
        assert history.api("example", binary=True, asset=True) == b"\x00\xff"
        assert run.call_args.args[0][-2:] == ["-H", "Accept: application/octet-stream"]
        for call in run.call_args_list:
            child = call.kwargs["env"]
            assert child == {"GH_HOST": "github.com", "GH_TOKEN": "fixture", "PATH": os.environ["PATH"],
                             "HOME": child["HOME"], "GH_CONFIG_DIR": child["HOME"], "GH_PROMPT_DISABLED": "1"}
            assert child["HOME"] != os.environ["HOME"] and not Path(child["HOME"]).exists()
        run.return_value.stdout = json.dumps(dict(current="initial", verified="initial",
                                                  previous=None, pending=None)).encode()
        release.send("status", b"", "127.0.0.1", "22", "test", "test")
        assert run.call_args.kwargs["env"] == {"PATH": os.environ["PATH"]}
        run.return_value.returncode = 1
        fails(lambda: history.api("example"), "unavailable")
    with (patch.dict(os.environ, GH_TOKEN="fixture"),
          patch.object(history.http.client, "HTTPSConnection") as connection):
        channel = connection.return_value
        channel.getresponse.return_value.status = 201
        history.upload(42, history.ARCHIVE, b"payload")
        connection.assert_called_once_with("uploads.github.com", timeout=90)
        assert channel.request.call_args.args[:3] == (
            "POST", f"/{history.BASE}/releases/42/assets?name=portfolio.tar.gz", b"payload")
        channel.getresponse.return_value.status = 302
        fails(lambda: history.upload(42, history.ARCHIVE, b"payload"), "upload uncertain")
        assert channel.request.call_count == channel.close.call_count == 2
    print("PASS isolated gh/SSH environments, JSON, binary integrity and upload redirects refused", flush=True)


def check_history(root, probe, send, data, commit, package, workflow_env, fails):
    check_transport(fails)
    repo = history.REPO
    first = commit + "-" + history.digest(data)
    newer = ("0" if commit[0] != "0" else "1") + commit[1:]
    baseline = send("status")["current"]
    env = workflow_env(commit, "publish", baseline)
    store = Releases()
    store.main = commit
    calls = []

    def remote(command, payload, *_):
        calls.append(command)
        return send(command, payload)

    bundle = io.BytesIO()
    with zipfile.ZipFile(bundle, "w") as z:
        z.writestr(history.ARCHIVE, data)
        z.writestr(history.CHECKSUM, history.checksum_file(first))
    zipped = bundle.getvalue()
    source = dict(run=12, attempt=1, artifact=8, zip_sha256=history.digest(zipped))
    pin = f"12:1:8:{history.digest(zipped)}"
    backfill = dict(workflow_env(newer, "archive", first), SOURCE_PIN=pin)
    expired = rerun = False
    latest = commit
    ci_calls = []
    run = dict(id=12, event="push", head_branch="main", head_sha=commit, run_attempt=1,
               head_repository={"full_name": repo}, path=".github/workflows/quality.yml",
               status="completed", conclusion="success")
    item = dict(id=8, name="portfolio-12-1", expired=False, size_in_bytes=len(zipped),
                workflow_run=dict(id=12, head_sha=commit), digest="sha256:" + history.digest(zipped))

    def github(path, binary=False):
        if path == f"repos/{repo}/commits/main":
            return {"sha": latest}
        assert not expired, "restore and published retries must work without CI history"
        endpoint = path.removeprefix(f"repos/{repo}/actions/")
        ci_calls.append(endpoint)
        if endpoint == "runs/12":
            return dict(run, run_attempt=2) if rerun else run
        if endpoint == "runs/12/artifacts?name=portfolio-12-1":
            return dict(total_count=1, artifacts=[item])
        if endpoint == "runs/12/attempts/1":
            return run
        if endpoint == "artifacts/8":
            return item
        assert endpoint == "artifacts/8/zip" and binary
        return zipped

    with (patch.object(history, "api", store.api), patch.object(history, "upload", store.upload),
          patch.object(release, "api", github), patch.object(release, "send", remote)):
        with tempfile.TemporaryDirectory() as tmp:
            output, summary = Path(tmp) / "output", Path(tmp) / "summary"
            record = dict(env, GITHUB_OUTPUT=output, GITHUB_STEP_SUMMARY=summary)
            with patch.object(release, "send", side_effect=ValueError("interrupted")):
                fails(lambda: release.release(record), "interrupted")
            expected = f"version={first}\nsource_pin={pin}\n"
            assert "Candidate only" in summary.read_text() and expected in summary.read_text()
            assert "Verified production" not in summary.read_text() and not output.exists()
            summary.write_text("")
            published = release.release(record)
            assert published["verified"] == first and published["source_pin"] == pin and not store.writes
            release.export_record(record, published)
            assert output.read_text() == expected and "Verified production" in summary.read_text()
        job = dict(env, VERIFIED_VERSION=published["verified"], SOURCE_PIN=published["source_pin"])
        wrong = first[:-1] + ("0" if first[-1] != "0" else "1")
        rerun = True
        ci_calls.clear()
        fails(lambda: release.archive_job(dict(job, VERIFIED_VERSION=wrong)), "not the verified payload")
        assert ci_calls == ["runs/12/attempts/1", "artifacts/8", "artifacts/8/zip"]
        fails(lambda: release.archive_job(dict(job, VERIFIED_VERSION="")), "missing verified")
        fails(lambda: release.archive_job(dict(job, SOURCE_PIN="")), "source pin")
        fails(lambda: release.archive_job(dict(job, CI_RUN="13")), "invalid archive source")
        with patch.dict(run, run_attempt=2):
            fails(lambda: release.archive_job(job), "unexpected CI attempt")
        for changes in [dict(id=9), dict(digest="sha256:" + "0" * 64)]:
            with patch.dict(item, changes):
                fails(lambda: release.archive_job(job), "differs from production")
        with patch.dict(item, expired=True):
            fails(lambda: release.archive_job(job), "unexpected artifact")
        assert not store.writes and len(calls) == 1
        print("PASS interrupted candidate, verified output, exact attempt after CI rerun, artifact ID and ZIP", flush=True)
        # A failed upload must leave only a draft and never replay the publish command.
        def interrupted(key, name, content):
            if name == history.CHECKSUM:
                raise ValueError("upload interrupted")
            store.upload(key, name, content)

        with patch.object(history, "upload", interrupted):
            fails(lambda: release.archive_job(job), "upload interrupted")
        assert store.item["draft"] and len(store.assets) == 1 and len(calls) == 1
        fails(lambda: history.restore(first, commit, source), "unexpected release")
        assert send("status")["verified"] == first
        with patch.dict(store.data, {1: b"bad"}):
            fails(lambda: release.archive_job(job), "digest mismatch")
        for field in ["name", "body"]:
            with patch.dict(store.item, {field: "edited"}):
                fails(lambda: release.archive_job(job), "draft metadata conflict")
                assert store.item["draft"] and store.writes == 2

        def edit_during_read(path, *args, **kwargs):
            result = store.api(path, *args, **kwargs)
            if path.endswith("/releases/assets/3"):
                store.item["body"] = "edited during readback"
            return result

        approved = history.publication(first, commit, source)
        with patch.object(history, "api", edit_during_read):
            fails(lambda: release.archive_job(job), "draft metadata conflict")
        assert store.item["draft"] and store.writes == 4
        store.item["body"] = approved["body"]

        def lost_reply(path, *args, **kwargs):
            if kwargs.get("method") == "PATCH":
                assert kwargs["body"] == {**approved, "draft": False, "make_latest": "false"}
                store.item.update(name="edited at publish", body="edited at publish")
                store.api(path, *args, **kwargs)
                raise ValueError("reply lost")
            return store.api(path, *args, **kwargs)

        with patch.object(history, "api", lost_reply):
            fails(lambda: release.archive_job(job), "reply lost")
        assert not store.item["draft"] and all(store.item[k] == v for k, v in approved.items())
        expired = True
        assert store.writes == 5 and release.archive_job(job) == "already archived" and store.writes == 5
        assert len(calls) == 1 and store.data[1] == data and "runs/12" not in ci_calls
        expired = False
        print("PASS interrupted draft, edited metadata, final PATCH, lost reply and idempotent retry", flush=True)

        latest = newer
        fails(lambda: release.release(dict(backfill, EXPECTED="initial")), "welcome page")
        fails(lambda: release.release(dict(backfill, CI_RUN="12")), "supply a CI run")
        fails(lambda: release.release(dict(env, SOURCE_PIN=pin)), "only for archive")
        for invalid in ["", "0:1:8:" + "1" * 64, pin + "\n", pin[:-1], "12:01:8:" + "1" * 64]:
            fails(lambda: release.release(dict(backfill, SOURCE_PIN=invalid)), "source pin")
        fails(lambda: release.release(dict(backfill, EXPECTED=wrong)), "no longer current")
        with patch.object(release, "send", return_value=dict(published, pending=wrong)):
            fails(lambda: release.release(backfill), "unverified state")
        result = release.release(backfill)
        assert result["verified"] == first and calls[1:] == ["status", "status"]
        # Simulate the first production release, which predates the archive job.
        store = Releases()
        store.main = newer
        fill = dict(backfill, VERIFIED_VERSION=result["verified"], SOURCE_PIN=result["source_pin"])
        with (patch.object(history, "api", store.api), patch.object(history, "upload", store.upload)):
            fails(lambda: release.archive_job(fill), "outside main history")
            assert store.writes == 0
            store.ancestors.add((commit, newer))
            store.ref = {"ref": "pre-existing"}
            fails(lambda: release.archive_job(fill), "tag already exists")
            store.ref = None
            assert release.archive_job(fill) == "archived"
            assert store.item["target_commitish"] == newer
            assert json.loads(store.data[3])["commit"] == commit and history.restore(first, newer, source) == data
            print("PASS status-only backfill, tag collision, old source and newer main archive issuer", flush=True)

        # Simulate a different interrupted run with all three assets, then advance main.
        store = Releases()
        store.main = latest = commit

        def stop_before_patch(path, *args, **kwargs):
            if kwargs.get("method") == "PATCH":
                raise ValueError("before patch")
            return store.api(path, *args, **kwargs)

        with (patch.object(history, "api", store.api), patch.object(history, "upload", store.upload)):
            with patch.object(history, "api", stop_before_patch):
                fails(lambda: release.archive_job(job), "before patch")
            saved = dict(store.data)
            assert store.item["draft"] and len(saved) == 3 and store.writes == 4
            latest = newer
            fails(lambda: release.archive_job(job), "main advanced")
            fails(lambda: release.archive_job(fill), "outside main history")
            store.ancestors.add((commit, newer))
            with patch.dict(store.item, body="foreign draft"):
                fails(lambda: release.archive_job(fill), "draft metadata conflict")
            unrelated = "e" * 64
            with patch.dict(store.item, history.publication(first, unrelated, source)):
                fails(lambda: release.archive_job(fill), "outside main history")
            fails(lambda: release.archive_job(fill), "main advanced before publication")
            assert store.item["draft"] and store.writes == 4
            store.main = newer
            assert release.archive_job(fill) == "archived"
            assert store.item["target_commitish"] == newer and store.data == saved and store.writes == 5
            assert history.restore(first, newer, source) == data
            print("PASS interrupted complete draft resumed on newer main with unchanged original receipt", flush=True)

            # Publish twice to discard the old version. Only its archive can restore it now.
            current = first
            shared = root / "shared/_astro"
            asset = next(shared.glob("*.js"))
            original = asset.read_bytes()
            files = {k: (root / "current" / k).read_bytes() for k in site.REQUIRED}
            files.update({"articles.json": b'{"articles":[]}', "_astro/recent.abcdefgh.js": b"test()",
                          "_astro/recent.abcdefgh.css": b"html{}"})
            for label in ["B", "C"]:
                page = (root / "current/index.html").read_bytes() + f"<!-- {label} -->".encode()
                changed = package(None, {**files, "index.html": page})
                target = newer + "-" + history.digest(changed)
                assert send(f"publish {current} {target}", changed)["previous"] == current
                current = target
            assert not (root / "releases" / first).exists()
            expired = True
            request = dict(workflow_env(newer, "restore", current), RESTORE_VERSION=first, SOURCE_PIN=pin)
            previous_calls = len(calls)

            def reject(reason, **updates):
                fails(lambda: release.release(dict(request, **updates)), reason)
                assert len(calls) == previous_calls

            reject("distinct full target", RESTORE_VERSION="latest")
            reject("distinct full target", RESTORE_VERSION=current)
            reject("distinct full target", RESTORE_VERSION=first[:-1])
            reject("distinct full target", RESTORE_VERSION="initial")
            reject("supply a CI run", CI_RUN="12")
            reject("manual dispatch", GITHUB_REF="refs/heads/other")
            reject("distinct full target", OPERATION="rollback", SOURCE_PIN="")
            reject("source pin", SOURCE_PIN="")
            reject("provenance", SOURCE_PIN=pin.replace("12:1:8:", "12:2:8:"))
            for field in ["name", "body"]:
                with patch.dict(store.item, {field: "edited"}):
                    reject("published metadata conflict")
            reject("outside main history", GITHUB_SHA=commit)
            latest = commit
            reject("main advanced")
            latest = newer
            with patch.dict(store.item, prerelease=True):
                reject("unexpected release")
            with patch.dict(store.ref["object"], sha=commit):
                reject("tag moved")
            with patch.dict(store.item["author"], login="someone"):
                reject("unexpected release")
            with patch.dict(store.assets[0], state="starter"):
                reject("unexpected release asset")
            store.assets.append(store.assets[0])
            reject("asset set")
            store.assets.pop()
            with patch.dict(store.data, {1: b"bad"}):
                reject("asset digest")
            forged = history.encode(dict(json.loads(store.data[3]), repository="other/repo"))
            for key, raw, reason in [(1, b"substituted", "approved version"), (2, b"bad", "approved version"),
                                     (3, forged, "provenance")]:
                with (patch.dict(store.data, {key: raw}),
                      patch.dict(store.assets[key-1], size=len(raw), digest="sha256:" + history.digest(raw))):
                    reject(reason)
            for update in [dict(run=13), dict(attempt=2), dict(artifact=9), dict(zip_sha256="0" * 64)]:
                other = {**source, **update}
                raw = history.encode(history.receipt(first, other))
                with (patch.dict(store.data, {3: raw}),
                      patch.dict(store.assets[2], size=len(raw), digest="sha256:" + history.digest(raw)),
                      patch.dict(store.item, history.publication(first, newer, other))):
                    reject("provenance")
                    fails(lambda: release.archive_job(fill), "provenance")
            assert send("status")["current"] == current and store.writes == 5
            print("PASS archive metadata, issuer, payload, checksum and provenance faults refused before SSH", flush=True)
            fails(lambda: release.release(dict(request, EXPECTED="initial")), "stale baseline")
            assert send("status")["current"] == current
            # A corrupt file still in the grace period must not be overwritten.
            assert asset.stat().st_nlink == 1
            asset.write_bytes(b"foreign")
            fails(lambda: release.release(request), "operation failed")
            assert asset.read_bytes() == b"foreign" and send("status")["current"] == current
            asset.write_bytes(original)
            with patch.object(site, "time", wraps=time) as clock:
                clock.time.return_value = int(time.time()) + site.ASSET_GRACE_SECONDS + 1
                site.cleanup(root)
            assert not asset.exists()
            print("PASS restore refuses same-name corruption, protects current, survives asset expiry", flush=True)
            restored = release.release(request)
            assert asset.read_bytes() == original and asset.samefile(root / "current/_astro" / asset.name)
            assert restored["current"] == restored["verified"] == first
            assert restored["previous"] == current and restored["pending"] is None
            assert probe.request("/")[0] == (root / "releases" / first / "index.html").read_bytes()
            assert send("rollback " + first)["current"] == current and store.writes == 5
            assert probe.request("/")[0] == page
            # The archived workflow itself can also be older than the current dispatcher.
            latest = "f" * 64
            store.ancestors.add((newer, latest))
            assert history.restore(first, latest, source) == data
            print("PASS expired CI, local eviction, historical restore through SSH/TLS, offline rollback", flush=True)
