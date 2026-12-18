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


def prepare(root, version, data):
    require(sha(data) == version.split("-")[1], "archive checksum")
    shared = root / "shared/_astro"
    dest = root / "releases" / version
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        stage = Path(tmp) / "site"
        stage.mkdir()
        unpack(data, stage)
        for asset in (stage / "_astro").iterdir():
            cached = shared / asset.name
            # Link fully written files on the same filesystem. Never replace an old hash.
            if cached.exists():
                require(not cached.is_symlink() and cached.read_bytes() == asset.read_bytes(), "asset collision")
            else:
                os.link(asset, cached)
        if dest.exists():
            def manifest(tree):
                return {p.relative_to(tree): sha(p.read_bytes()) for p in tree.rglob("*") if p.is_file()}
            require(not dest.is_symlink() and manifest(dest) == manifest(stage), "version conflict")
        else:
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


def save(root, state):
    # One journal records the last verified pair even across a killed SSH session.
    with tempfile.NamedTemporaryFile("w", dir=root, delete=False) as output:
        json.dump(state, output)
        output.flush()
        os.fsync(output.fileno())
    os.replace(output.name, root / "state.json")
    fd = os.open(root, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def point(root, version):
    require(re.fullmatch(VERSION, version) and (root / "releases" / version).is_dir(), "missing release")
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
    point(root, "initial")
    save(root, {"verified": "initial", "previous": None, "pending": None})


def inspect(root):
    state = json.loads((root / "state.json").read_bytes())
    for k in ("verified", "previous", "pending"):
        require((k != "verified" and state[k] is None) or re.fullmatch(VERSION, state[k]), "invalid journal")
    current = os.readlink(root / "current")
    require(current in ["releases/" + v for v in (state["verified"], state["pending"]) if v],
            "unexpected current pointer")
    return state, current.split("/")[1]


def restore(root, state, smoke):
    point(root, state["verified"])
    smoke(root / "releases" / state["verified"])
    save(root, {**state, "pending": None})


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
            return {**state, "current": current}
        warnings = []
        if op == "recover":
            require(state["pending"] == args[0], "unexpected pending version")
            before = smoke.failed_siblings()
            restore(root, state, smoke)
            compare_siblings(smoke, before, warnings)
        else:
            require(not state["pending"] and args[0] == current, "pending operation or stale baseline")
            previous = None
            if op == "publish":
                target = args[1]
                require(target != current, "already current")
                data = source.read(MAX_PACKAGE + 1)
                require(len(data) <= MAX_PACKAGE, "package too large")
                prepare(root, target, data)
                try:
                    smoke(root / "releases" / current)
                    previous = current
                except (Refusal, OSError, http.client.HTTPException, ValueError, KeyError, StopIteration):
                    # Permit a repair, but never promote a broken baseline to rollback target.
                    warnings.append("baseline-unhealthy")
                    if state["previous"] != target:
                        previous = state["previous"]
            else:
                target = state["previous"]
                require(target is not None, "no verified predecessor")
            before = smoke.failed_siblings()
            save(root, {**state, "pending": target})
            try:
                point(root, target)
                smoke(root / "releases" / target)
                # Only a normal upgrade has a healthy baseline worth reverting to.
                compare_siblings(smoke, before, warnings, protect=previous == current)
            except Exception as error:
                try:
                    restore(root, state, smoke)
                except Exception:
                    raise Refusal("recovery verification failed, check status") from None
                reason = str(error) if isinstance(error, Refusal) else type(error).__name__
                raise Refusal(f"previous release restored and verified ({reason})") from None
            save(root, {"verified": target, "previous": previous, "pending": None})
        state, current = inspect(root)
        return {**state, "current": current, "warnings": warnings}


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
