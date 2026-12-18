"""Forced SSH command for a single static site. No shell, package hooks or service control."""

import fcntl
import hashlib
import http.client
import io
import json
import os
from pathlib import Path
import re
import shutil
import socket
import ssl
import sys
import tarfile
import tempfile
import time

ROOT = Path("/srv/portfolio")
WWW = "www.liranius.com"
APEX = "liranius.com"
SIBLINGS = ("/finevent/", "/minesweeper/", "/bubble-star-game/")
# This controller is installed as a standalone file. Keep the wire format in sync with release.py.
SHA256 = r"[0-9a-f]{64}"
IDENTITY = rf"{SHA256}-{SHA256}"
VERSION = rf"(?:initial|{IDENTITY})"
ASSET_GRACE_SECONDS = 7 * 24 * 60 * 60
MAX_PACKAGE = 64 * 1024 * 1024
MAX_CONTENT = 256 * 1024 * 1024
ROOT_FILES = {"index.html", "404.html", "articles.json", "mark.svg", "robots.txt", "sitemap.xml"}
REQUIRED = ROOT_FILES | {"articles/index.html"} | {
    f"{lang}/{page}" for lang in ("zh", "en")
    for page in ("index.html", "search.json", "articles/index.html", "practice/index.html", "about/index.html")
}


class Refusal(Exception):
    pass


def require(ok, reason):
    if not ok:
        raise Refusal(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def site_path(name):
    return (name in ROOT_FILES or name == "articles/index.html"
            or re.fullmatch(r"(zh|en)/(search\.json|([a-z0-9-]+/)*index\.html)", name)
            or re.fullmatch(r"_astro/[\w.-]+\.[\w-]{6,}\.(js|css|webp|png|jpg|svg|mp4|woff2)", name, re.ASCII))


def unpack(data, stage):
    # Never use extractall. Create only allow-listed regular files with our own modes.
    names = set()
    size = 0
    with tarfile.open(fileobj=io.BytesIO(data), mode="r|gz") as archive:
        for n, entry in enumerate(archive):
            require(n < 4096 and len(entry.name) <= 240, "archive bounds")
            name = entry.name.removeprefix("./")
            if entry.isdir():
                require(name in (".", "") or re.fullmatch(r"[\w-]+(/[\w-]+)*", name), "invalid directory")
                continue
            require(entry.type in (tarfile.REGTYPE, tarfile.AREGTYPE) and not entry.sparse
                    and name not in names and site_path(name), "invalid archive entry")
            names.add(name)
            size += entry.size
            require(0 < entry.size <= 32 * 1024 * 1024 and size <= MAX_CONTENT, "content bounds")
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(entry) as src, path.open("xb") as dest:
                shutil.copyfileobj(src, dest)
            require(path.stat().st_size == entry.size, "truncated file")
    require(REQUIRED <= names and (stage / "_astro").is_dir(), "incomplete site")
    for lang in ("zh", "en"):
        html = (stage / lang / "index.html").read_text()
        require(f'rel="canonical" href="https://{WWW}/{lang}/"' in html, "wrong canonical")
    require(all(a["status"] in ("sample", "published")
                for a in json.loads((stage / "articles.json").read_bytes())["articles"]), "editorial content")


def directory(path):
    require(not path.is_symlink() and path.is_dir(), "unsafe or missing directory")
    return path


def file_digest(path):
    require(not path.is_symlink() and path.is_file(), "unsafe release file")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def manifest(tree):
    # Only the paths admitted by unpack are public. The private manifest is never a payload.
    files = {}

    def visit(folder):
        for path in directory(folder).iterdir():
            require(not path.is_symlink(), "unsafe release entry")
            if path.is_dir():
                visit(path)
            else:
                name = path.relative_to(tree).as_posix()
                if site_path(name):
                    files[name] = file_digest(path)

    visit(tree)
    return files


def verify_release(root, version):
    """Check independent expected bytes, including resources outside the HTTP smoke sample."""
    tree = directory(directory(root / "releases") / version)
    path = tree / ".manifest.json"
    require(not path.is_symlink() and path.is_file(), "missing release manifest")
    expected = json.loads(path.read_bytes())
    files = manifest(tree)
    require(files == expected, "release checksum mismatch")
    if version == "initial":
        require(set(files) == {"index.html"}, "invalid initial release")
        return {}
    shared = directory(directory(root / "shared") / "_astro")
    assets = {name.removeprefix("_astro/"): digest for name, digest in files.items()
              if name.startswith("_astro/")}
    require(REQUIRED <= files.keys() and assets, "incomplete release")
    for name in assets:
        cached = shared / name
        require(not cached.is_symlink() and (tree / "_astro" / name).samefile(cached), "asset link mismatch")
    return assets


def asset_index(root):
    """Each immutable filename maps to [SHA-256, last reference lost at Unix time or null]."""
    path = root / "assets.json"
    require(not path.is_symlink() and path.is_file(), "missing asset index")
    records = json.loads(path.read_bytes())
    require(isinstance(records, dict), "invalid asset index")
    for name, row in records.items():
        require(site_path("_astro/" + name) and isinstance(row, list) and len(row) == 2
                and isinstance(row[0], str) and re.fullmatch(SHA256, row[0])
                and (row[1] is None or (type(row[1]) is int and row[1] >= 0)), "invalid asset record")
    return records


def prepare(root, version, data):
    require(sha(data) == version.split("-")[1], "archive checksum")
    shared = directory(directory(root / "shared") / "_astro")
    releases = directory(root / "releases")
    dest = releases / version
    records = asset_index(root)
    with tempfile.TemporaryDirectory(prefix=".stage-", dir=releases) as tmp:
        stage = Path(tmp) / "site"
        stage.mkdir()
        unpack(data, stage)
        files = manifest(stage)
        if dest.exists() or dest.is_symlink():
            verify_release(root, version)
            require(manifest(dest) == files, "version conflict")
        persist(stage, ".manifest.json", files)

        # Validate the whole batch before publishing even one new public URL.
        assets = list((stage / "_astro").iterdir())
        for asset in assets:
            cached = shared / asset.name
            digest = files["_astro/" + asset.name]
            if asset.name in records:
                require(records[asset.name][0] == digest, "asset collision")
            require(not cached.is_symlink() and (not cached.exists() or
                    (cached.is_file() and cached.read_bytes() == asset.read_bytes())), "asset collision")
            records[asset.name] = [digest, None]
        # Persist the digest before exposing the bytes. Reuse starts a fresh grace period.
        persist(root, "assets.json", records)
        for asset in assets:
            cached = shared / asset.name
            if cached.exists():
                asset.unlink()
                os.link(cached, asset)
            else:
                os.link(asset, cached)
        if not dest.exists():
            stage.rename(dest)


class Smoke:
    """TLS and Host use the public name. TCP never leaves the origin machine."""

    def __init__(self, port=443, ca=None, interval=0.35):
        self.port = port
        self.context = ssl.create_default_context(cafile=ca)
        self.interval = interval

    def request(self, path, status=200, host=WWW, headers=None):
        time.sleep(self.interval)
        conn = http.client.HTTPSConnection(host, timeout=5, context=self.context)
        with socket.create_connection(("127.0.0.1", self.port), timeout=5) as sock:
            conn.sock = self.context.wrap_socket(sock, server_hostname=host)
            try:
                conn.request("GET", path, headers=headers or {})
                response = conn.getresponse()
                body = response.read(8 * 1024 * 1024)
                require(response.status == status, f"HTTP {response.status} on {path}")
                return body, response.headers
            finally:
                conn.close()

    def failed_siblings(self):
        failed = set()
        for route in SIBLINGS:
            try:
                self.request(route)
            except (Refusal, OSError, http.client.HTTPException, ValueError):
                failed.add(route)
        return failed

    def __call__(self, folder):
        def compare(route, name, cache):
            body, headers = self.request(route)
            require(body == (folder / name).read_bytes(), f"unexpected content on {route}")
            if cache:
                require(cache in headers.get("Cache-Control", ""), f"cache mismatch on {route}")

        compare("/", "index.html", "no-cache")
        for path in ("/", "/zh/practice/", "/en/search.json"):
            query = path + "?source=cv&v=a%2Fb"
            _, headers = self.request(query, 308, APEX)
            require(headers.get("Location") == "https://" + WWW + query, "wrong redirect")
        if folder.name == "initial":
            return
        for lang in ("zh", "en"):
            compare(f"/{lang}/", f"{lang}/index.html", "no-cache")
            compare(f"/{lang}/search.json", f"{lang}/search.json", "no-cache")
        compare("/sitemap.xml", "sitemap.xml", "no-cache")
        articles = json.loads((folder / "articles.json").read_bytes())["articles"]
        if articles:
            path = articles[0]["href"]
            require(re.fullmatch(r"/(zh|en)/articles/[a-z0-9-]+/", path), "unexpected article URL")
            compare(path, path[1:] + "index.html", "no-cache")
        require(self.request("/zh/missing-page/", 404)[0] == (folder / "404.html").read_bytes(), "404 mismatch")
        self.request("/_astro/missing.js", 404)
        for ext in ("js", "css"):
            file = next((folder / "_astro").glob("*." + ext))
            compare("/_astro/" + file.name, "_astro/" + file.name, "max-age=31536000")
        video = next((folder / "_astro").glob("*.mp4"), None)
        if video:
            body, headers = self.request("/_astro/" + video.name, 206, headers={"Range": "bytes=0-15"})
            with video.open("rb") as stream:
                require(body == stream.read(16) and headers.get_content_type() == "video/mp4", "video range")


def persist(root, name, value):
    with tempfile.NamedTemporaryFile("w", dir=root, delete=False) as output:
        try:
            json.dump(value, output)
            output.flush()
            os.fsync(output.fileno())
            os.replace(output.name, root / name)
        finally:
            Path(output.name).unlink(missing_ok=True)
    fd = os.open(root, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def save(root, state):
    persist(root, "state.json", state)


def point(root, version):
    require(re.fullmatch(VERSION, version), "invalid release")
    directory(directory(root / "releases") / version)
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        link = Path(tmp) / "current"
        link.symlink_to("releases/" + version)
        os.replace(link, root / "current")


def initial(root, welcome):
    require(not any(root.iterdir()), "site directory must be empty")
    folder = root / "releases/initial"
    folder.mkdir(parents=True)
    (root / "shared/_astro").mkdir(parents=True)
    (folder / "index.html").write_bytes(welcome)
    persist(folder, ".manifest.json", manifest(folder))
    persist(root, "assets.json", {})
    point(root, "initial")
    save(root, {"verified": "initial", "previous": None, "pending": None})


def inspect(root):
    state = json.loads((root / "state.json").read_bytes())
    for k in ("verified", "previous", "pending"):
        require((k != "verified" and state[k] is None) or re.fullmatch(VERSION, state[k]), "invalid journal")
    if state["pending"]:
        op = state.get("operation")
        require(state["pending"] != state["verified"] and state.get("phase") in ("switching", "checked")
                and ((op == "rollback" and state["pending"] == state["previous"]
                      and state.get("baseline_healthy") is None)
                     or (op == "publish" and type(state.get("baseline_healthy")) is bool)),
                "invalid pending operation")
    current = os.readlink(root / "current")
    require(current in ["releases/" + v for v in (state["verified"], state["pending"]) if v],
            "unexpected current pointer")
    return state, current.split("/")[1]


def cleanup(root):
    """Under the release lock, after the journal and pointer agree."""
    state, current = inspect(root)
    keep = {current, state["verified"], state["previous"], state["pending"]} - {None}
    releases = directory(root / "releases")
    shared = directory(directory(root / "shared") / "_astro")
    records = asset_index(root)
    used = set()
    for version in keep:
        assets = verify_release(root, version)
        require(all(name in records and records[name][0] == digest for name, digest in assets.items()),
                "release and asset index disagree")
        used.update(assets)

    # Remove interrupted staging and retirement directories before reusing their names.
    for path in releases.iterdir():
        if re.fullmatch(rf"\.stage-[a-z0-9_]{{8}}|\.retired-{VERSION}", path.name):
            shutil.rmtree(directory(path))
    for path in releases.iterdir():
        if re.fullmatch(VERSION, path.name) and path.name not in keep:
            retired = releases / (".retired-" + path.name)
            directory(path).rename(retired)
            shutil.rmtree(retired)

    # The grace clock starts on loss of the last retained reference, never at build time.
    now = int(time.time())
    changed = False
    mismatched = False
    for asset in shared.iterdir():
        name = asset.name
        if name not in records:
            continue
        retired_at = records[name][1]
        if name in used:
            if retired_at is not None:
                records[name][1] = None
                changed = True
        elif retired_at is None:
            records[name][1] = now
            changed = True
        elif now - retired_at >= ASSET_GRACE_SECONDS:
            require(not asset.is_symlink() and asset.is_file(), "unsafe shared asset")
            require(asset.stat().st_nlink == 1, "asset still linked")
            if file_digest(asset) != records[name][0]:
                # Do not let a replacement stall grace clocks for unrelated files.
                mismatched = True
                continue
            # Retain the digest even after deletion to prevent immutable URL reuse.
            asset.unlink()
    if changed:
        persist(root, "assets.json", records)
    require(not mismatched, "retired asset checksum mismatch")


def finish_cleanup(root, warnings):
    try:
        cleanup(root)
    except (OSError, Refusal, ValueError, TypeError, KeyError):
        # Never undo a verified switch or mask a recovery because housekeeping failed.
        warnings.append("cleanup-deferred")


HEALTH_ERRORS = (Refusal, OSError, http.client.HTTPException, ValueError, KeyError, StopIteration)


def public_state(state, current):
    return {k: state[k] for k in ("verified", "previous", "pending")} | {"current": current}


def activate(root, version, smoke):
    # Reject a damaged rollback target before moving traffic. A live target needs no swap.
    verify_release(root, version)
    if os.readlink(root / "current") != "releases/" + version:
        point(root, version)
    smoke(root / "releases" / version)


def complete(change):
    previous = None
    if change["operation"] == "publish":
        if change["baseline_healthy"]:
            previous = change["verified"]
        elif change["previous"] != change["pending"]:
            previous = change["previous"]
    return {"verified": change["pending"], "previous": previous, "pending": None}


def unchanged(state):
    return {"verified": state["verified"], "previous": state["previous"], "pending": None}


def restore(root, state, smoke):
    activate(root, state["verified"], smoke)
    save(root, unchanged(state))


def recover(root, change, current, smoke):
    emergency = change["operation"] == "rollback" or not change["baseline_healthy"]
    target = change["pending"]
    if not emergency and (current != target or change["phase"] != "checked"):
        # Do not promote an ordinary upgrade that missed any post-switch check.
        restore(root, change, smoke)
        return
    if current == change["verified"]:
        # Before an emergency swap, retry the target only if the original still fails.
        try:
            activate(root, current, smoke)
        except HEALTH_ERRORS:
            pass
        else:
            save(root, unchanged(change))
            return

    # Recheck a live emergency target in place. Persistence failures must leave it live.
    try:
        activate(root, target, smoke)
    except HEALTH_ERRORS:
        restore(root, change, smoke)
    else:
        save(root, complete(change))


def compare_siblings(smoke, before, warnings, *, protect=False):
    after = smoke.failed_siblings()
    new = after - before
    if protect and new:
        raise Refusal("new sibling failure " + " ".join(sorted(new)))
    for route in sorted(after):
        warnings.append(("sibling-new " if route in new else "sibling-existing ") + route)


def execute(root, command, source, smoke):
    require(re.fullmatch(rf"status|publish {VERSION} {IDENTITY}|rollback {IDENTITY}|recover {VERSION}", command),
            "invalid operation")
    lock = (root / ".lock").open("a")
    with lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        state, current = inspect(root)
        op, *args = command.split()
        if op == "status":
            return public_state(state, current)
        warnings = []
        if op == "recover":
            require(state["pending"] == args[0], "unexpected pending version")
            before = smoke.failed_siblings()
            recover(root, state, current, smoke)
            compare_siblings(smoke, before, warnings)
        else:
            require(not state["pending"] and args[0] == current, "pending operation or stale baseline")
            baseline_healthy = None
            if op == "publish":
                target = args[1]
                require(target != current, "already current")
                data = source.read(MAX_PACKAGE + 1)
                require(len(data) <= MAX_PACKAGE, "package too large")
                prepare(root, target, data)
                try:
                    activate(root, current, smoke)
                    baseline_healthy = True
                except HEALTH_ERRORS:
                    # Permit a repair, but never promote a broken baseline to rollback target.
                    warnings.append("baseline-unhealthy")
                    baseline_healthy = False
            else:
                target = state["previous"]
                require(target is not None, "no verified predecessor")
            before = smoke.failed_siblings()
            change = {**state, "pending": target, "operation": op,
                      "baseline_healthy": baseline_healthy, "phase": "switching"}
            save(root, change)
            try:
                activate(root, target, smoke)
                # Only a normal upgrade has a healthy baseline worth reverting to.
                compare_siblings(smoke, before, warnings, protect=baseline_healthy is True)
            except Exception as error:
                try:
                    restore(root, state, smoke)
                except Exception:
                    raise Refusal("recovery verification failed, check status") from None
                reason = str(error) if isinstance(error, Refusal) else type(error).__name__
                finish_cleanup(root, warnings)
                suffix = " cleanup-deferred" if "cleanup-deferred" in warnings else ""
                raise Refusal(f"previous release restored and verified ({reason}){suffix}") from None
            # A write failure here leaves a recoverable journal, never an automatic switch back.
            save(root, {**change, "phase": "checked"})
            save(root, complete(change))
        finish_cleanup(root, warnings)
        state, current = inspect(root)
        return {**public_state(state, current), "warnings": warnings}


def main():
    os.umask(0o022)
    if "SSH_ORIGINAL_COMMAND" not in os.environ and sys.argv[1:] == ["init"]:
        initial(ROOT, sys.stdin.buffer.read())
        return
    command = os.environ.get("SSH_ORIGINAL_COMMAND", "")
    result = execute(ROOT, command, sys.stdin.buffer, Smoke())
    print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error) if isinstance(error, Refusal) else type(error).__name__, file=sys.stderr)
        sys.exit(1)
