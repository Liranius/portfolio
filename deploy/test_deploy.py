"""Linux end-to-end release rehearsal. All network connections stay on loopback."""

import argparse
import contextlib
import fcntl
import getpass
import io
import http.client
import json
import os
import re
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
from unittest.mock import Mock, patch
import zipfile

import controller as site
import release

HERE = Path(__file__).resolve().parent


def checkout_commit():
    # WSL cannot resolve the drive-letter gitdir in a Git for Windows linked checkout.
    link = HERE.parent / ".git"
    windows_link = link.is_file() and re.match(r"gitdir: [A-Za-z]:[\\/]", link.read_text())
    git = "git.exe" if windows_link else "git"
    commit = subprocess.check_output([git, "rev-parse", "--verify", "HEAD^{commit}"],
                                     cwd=HERE.parent, text=True).strip()
    assert re.fullmatch(r"[0-9a-f]{64}", commit), "expected a full SHA-256 Git object ID"
    assert os.environ.get("GITHUB_SHA", commit) == commit, "checkout differs from GITHUB_SHA"
    return commit


def change_last_digit(value):
    # Preserve the first 63 digits so prefix-only comparisons fail this test.
    return value[:-1] + ("1" if value[-1] == "0" else "0")


def run(*command):
    subprocess.run(command, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=True, timeout=20)


def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.contextmanager
def daemon(folder, number, *cmd):
    with (folder / ("test-%d.log" % number)).open("w+") as log:
        process = subprocess.Popen(cmd, stdout=log, stderr=log, cwd=folder)
        try:
            for _ in range(100):
                if process.poll() is not None:
                    log.seek(0)
                    raise RuntimeError(log.read(900))
                try:
                    with socket.create_connection(("127.0.0.1", number), timeout=0.2):
                        break
                except OSError:
                    time.sleep(0.05)
            else:
                raise TimeoutError("local listener did not start")
            yield
        finally:
            process.terminate()
            process.wait(timeout=8)


@contextlib.contextmanager
def nginx(folder, root, binary, mime):
    number = port()
    plain = port()
    while plain == number:
        plain = port()
    ca = folder / "cert.pem"
    run("openssl", "req", "-newkey", "rsa:2048", "-nodes", "-x509", "-days", "1",
        "-subj", "/CN=" + site.WWW, "-addext", f"subjectAltName=DNS:{site.WWW},DNS:{site.APEX}",
        "-keyout", folder / "key.pem", "-out", ca)
    snippet = (HERE / "portfolio.nginx.conf").read_text().replace("/srv/portfolio", str(root))
    # Per-release fault switches exist only in this disposable server.
    snippet = snippet.replace("location = / {", "location = / {\n"
                              f"    if (-f {root}/current/home-down) {{ return 500; }}")
    (folder / "portfolio.conf").write_text(snippet)
    (folder / "default").mkdir()
    (folder / "default/index.nginx-debian.html").write_bytes(b"Welcome to nginx!")
    shutil.copyfile(HERE / "portfolio-canonical.conf", folder / "canonical.conf")
    config = folder / "nginx.conf"
    config.write_text(f"""worker_processes 1;
pid {folder}/nginx.pid;
error_log stderr crit;
events {{ worker_connections 128; }}
http {{
    access_log off;
    include {mime};
    client_body_temp_path {folder}/body;
    proxy_temp_path {folder}/proxy;
    fastcgi_temp_path {folder}/fastcgi;
    uwsgi_temp_path {folder}/uwsgi;
    scgi_temp_path {folder}/scgi;
    server {{
        listen 127.0.0.1:{plain};
        server_name www.liranius.com liranius.com;
        include {folder}/canonical.conf;
        if ($host = www.liranius.com) {{ return 301 https://$host$request_uri; }}
        if ($host = liranius.com) {{ return 301 https://$host$request_uri; }}
        return 404;
    }}
    server {{
        listen 127.0.0.1:{number} ssl;
        include {folder}/canonical.conf;
        server_name www.liranius.com liranius.com;
        ssl_certificate {ca};
        ssl_certificate_key {folder}/key.pem;
        root {folder}/default;
        index index.html index.htm index.nginx-debian.html;
        location / {{ try_files $uri $uri/ =404; }}
        include {folder}/portfolio.conf;
        set $alias_path "";
        if ($host != www.liranius.com) {{ set $alias_path $uri; }}
        if ($alias_path ~ ^/finevent/) {{ return 308 https://www.liranius.com$request_uri; }}
        location = /finevent {{ return 308 https://www.liranius.com/finevent/; }}
        location ^~ /finevent/ {{
            if (-f {root}/finevent-down) {{ return 503; }}
            if (-f {root}/current/finevent-down) {{ return 503; }}
            if (-f {root}/current/_astro/outage.abcdefgh.css) {{ return 503; }}
            return 200 'fin';
        }}
        location = /minesweeper {{ return 308 https://www.liranius.com/minesweeper/; }}
        location ^~ /minesweeper/ {{ return 200 'mines'; }}
        location /bubble-star-game/ {{ return 200 'bubble'; }}
        location /another-app/ {{ return 200 'other'; }}
    }}
}}
""")
    args = [binary, "-p", str(folder), "-c", config]
    run(*args, "-t")
    with daemon(folder, number, *args, "-g", "daemon off;"):
        def http_redirect(host, path, expected):
            conn = http.client.HTTPConnection("127.0.0.1", plain, timeout=3)
            try:
                conn.request("GET", path, headers={"Host": host})
                response = conn.getresponse()
                dest = site.WWW if expected == 308 else host
                assert response.status == expected
                assert response.getheader("Location") == "https://" + dest + path
            finally:
                conn.close()

        for path in ("/", "/zh/?cv=a%2Fb", "/en/about/", "/articles/", "/sitemap.xml"):
            http_redirect(site.APEX, path, 308)
            http_redirect(site.WWW, path, 301)
        for path in ("/finevent/", "/minesweeper/", "/bubble-star-game/", "/enough/", "/other/"):
            http_redirect(site.APEX, path, 301)
        print("PASS direct HTTP 308 for portfolio only, retained shared HTTP behavior", flush=True)
        yield site.Smoke(number, str(ca), 0)


@contextlib.contextmanager
def ssh(folder, root, probe):
    number = port()
    host, key = folder / "host", folder / "test"
    for path in (host, key):
        run("ssh-keygen", "-q", "-N", "", "-t", "ed25519", "-f", path)
    entry = folder / "local.py"
    # Exercise the exact command handler with a disposable root and private test CA.
    shutil.copyfile(HERE / "controller.py", folder / "controller.py")
    entry.write_text(f"""import sys
sys.path.insert(0, {str(folder)!r})
import controller
controller.ROOT = controller.Path({str(root)!r})
probe = controller.Smoke({probe.port}, {str(folder / 'cert.pem')!r}, 0)
controller.Smoke = lambda: probe
try:
    controller.main()
except controller.Refusal as e:
    sys.exit(str(e))
""")
    # Render the same restricted key as the operator would, substituting only
    # the disposable controller path. No privileged installation in this test.
    auth = subprocess.check_output(
        ["bash", HERE / "prepare-host.sh", "--render-key", folder / "test.pub"], text=True)
    assert auth.startswith('restrict,command="/usr/bin/python3 -I -B /usr/local/lib/portfolio/controller.py" ')
    (folder / "authorized_keys").write_text(auth.replace("/usr/local/lib/portfolio/controller.py", str(entry)))
    conf = folder / "sshd_config"
    conf.write_text(f"""ListenAddress 127.0.0.1
Port {number}
AllowUsers {getpass.getuser()}
PidFile {folder}/sshd.pid
HostKey {host}
AuthorizedKeysFile {folder}/authorized_keys
AuthenticationMethods publickey
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitTTY no
DisableForwarding yes
PermitUserRC no
""")
    pin = f"[127.0.0.1]:{number} " + (folder / "host.pub").read_text()
    with daemon(folder, number, "/usr/sbin/sshd", "-e", "-D", "-f", conf):
        transport = release.send
        def send(cmd, payload=b"", pinned=pin):
            return transport(cmd, payload, "127.0.0.1", number, pinned, key.read_text(), getpass.getuser())
        yield send


def expect_failure(func, reason):
    try:
        func()
    except (site.Refusal, ValueError, BlockingIOError, tarfile.TarError) as exc:
        if reason and reason not in str(exc):
            raise
        return
    raise AssertionError("expected rejection: " + reason)


def package(source, changes):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w:gz", compresslevel=1) as dest:
        if source:
            with tarfile.open(fileobj=io.BytesIO(source)) as src:
                for item in src:
                    if item.isfile() and item.name.removeprefix("./") not in changes:
                        dest.addfile(item, src.extractfile(item))
        for name, data in changes.items():
            item = tarfile.TarInfo(name)
            if data is None:
                item.type = tarfile.SYMTYPE
                item.linkname = "index.html"
                dest.addfile(item)
            else:
                item.size = len(data)
                dest.addfile(item, io.BytesIO(data))
    return output.getvalue()


def check_routes(probe):
    request = probe.request
    for route in ["/", "/zh", "/en/", "/articles/", "/articles.json", "/en/articles/verify-checks/",
                  "/zh/practice/", "/_astro/test.js", "/404.html", "/robots.txt", "/sitemap.xml", "/mark.svg", "/index.html"]:
        path = route + "?utm_source=cv&next=%2Fzh%2F&tag=a&tag=b"
        assert request(path, 308, site.APEX)[1]["Location"] == "https://" + site.WWW + path
    for host in (site.APEX, site.WWW):
        for path, body in [("/minesweeper/", b"mines"), ("/bubble-star-game/", b"bubble"),
                           ("/another-app/", b"other")]:
            assert request(path, 200, host)[0] == body
        for path in ("/articles-more/", "/zh-old/", "/enough/", "/bubble-star-game", "/not-owned/"):
            assert b"Stackroom" not in request(path, 404, host)[0]
        request("/minesweeper", 308, host)
        request("/finevent", 308, host)
    assert request("/finevent/", 308, site.APEX)[1]["Location"] == "https://www.liranius.com/finevent/"
    assert request("/finevent/")[0] == b"fin"
    print("PASS nginx -t, scoped 308 with path, encoded query, duplicate keys and sibling isolation", flush=True)


def workflow_env(commit, operation, expected=""):
    return dict(GITHUB_REPOSITORY="Liranius/portfolio", GITHUB_SHA=commit, GITHUB_REF="refs/heads/main",
                GITHUB_EVENT_NAME="workflow_dispatch", OPERATION=operation,
                CI_RUN="12" if operation == "publish" else "", EXPECTED=expected,
                SSH_HOST="127.0.0.1", SSH_HOST_KEYS="fixture", SSH_IDENTITY="fixture")


def control(send, commit, operation, expected=""):
    """Run the manual client for non-publish operations through the test SSH connection."""
    with (patch.object(release, "api", return_value={"sha": commit}) as api,
          patch.object(release, "send", lambda cmd, payload, *_: send(cmd, payload))):
        report = release.release(workflow_env(commit, operation, expected))
        api.assert_called_once_with("repos/Liranius/portfolio/commits/main")
        return report


def check_invalid_versions(local, commit, digest):
    invalid = (commit[:40], commit[:-1], commit + "0", commit[:-1] + "g")
    versions = [f"{bad}-{digest}" for bad in invalid]
    versions += [f"{commit}-{bad}" for bad in (digest[:40], digest[:-1], digest + "0", digest[:-1] + "g")]
    with (patch.object(release, "api", side_effect=AssertionError("unexpected GitHub contact")),
          patch.object(release, "send", side_effect=AssertionError("unexpected SSH contact"))):
        for bad in invalid:
            expect_failure(lambda: release.release(workflow_env(bad, "status")), "invalid commit")
        for version in versions:
            expect_failure(lambda: release.release(workflow_env(commit, "rollback", version)), "reviewed version")
            for cmd in (f"publish initial {version}", f"rollback {version}", f"recover {version}"):
                expect_failure(lambda: local(cmd), "invalid operation")
    print("PASS reject truncated, overlong and non-hex Git IDs and package digests", flush=True)


def check_dispatch(send, data, expected_id, baseline="initial"):
    """Use the real release client. Replace GitHub HTTP only, and pin the local test account."""
    commit, checksum = expected_id.split("-")
    assert checksum == site.sha(data)
    env = workflow_env(commit, "publish", baseline)
    repo = env["GITHUB_REPOSITORY"]
    mismatch = change_last_digit(commit)
    run_info = dict(id=12, event="push", head_branch="main", head_sha=commit, run_attempt=2,
                    head_repository={"full_name": repo}, path=".github/workflows/quality.yml",
                    status="completed", conclusion="success")
    base = f"repos/{repo}/actions"
    url = base + "/runs/12"

    def bundle(checksum):
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as z:
            z.writestr(release.ARCHIVE, data)
            z.writestr(release.ARCHIVE + ".sha256", checksum + "  portfolio.tar.gz\n")
        return buffer.getvalue()

    valid = bundle(site.sha(data))
    item = dict(id=99, name="portfolio-12-2", size_in_bytes=len(valid), expired=False,
                workflow_run=dict(id=12, head_sha=commit), digest="sha256:" + site.sha(valid))

    def dispatch(*, workflow=None, metadata=None, payload=valid, event=None, latest=commit):
        def stub(path, binary=False):
            if path == url and not binary:
                return {**run_info, **(workflow or {})}
            if path == url + "/artifacts?name=portfolio-12-2" and not binary:
                return {"total_count": 1, "artifacts": [{**item, **(metadata or {})}]}
            if path == base + "/artifacts/99/zip" and binary:
                return payload
            if path == f"repos/{repo}/commits/main" and not binary:
                return {"sha": latest}
            raise AssertionError(path)

        with patch.object(release, "api", stub):
            return release.release({**env, **(event or {})})

    with patch.object(release, "send", side_effect=AssertionError("unexpected SSH contact")):
        for change in [dict(event="pull_request"), dict(head_branch="testing"), dict(conclusion="failure"),
                       dict(head_sha=mismatch), dict(head_repository={"full_name": "fork/portfolio"}),
                       dict(path=".github/workflows/other.yml")]:
            expect_failure(lambda: dispatch(workflow=change), "unverified CI")
        expect_failure(lambda: dispatch(event=dict(GITHUB_REF="refs/heads/test")), "manual dispatch")
        expect_failure(lambda: dispatch(event=dict(CI_RUN="abc")), "numeric CI run")
        expect_failure(lambda: dispatch(event=dict(EXPECTED="")), "reviewed version")
        expect_failure(lambda: dispatch(metadata=dict(expired=True)), "unexpected artifact")
        expect_failure(lambda: dispatch(metadata=dict(name="portfolio-12-1")), "unexpected artifact")
        expect_failure(lambda: dispatch(metadata=dict(workflow_run=dict(id=12, head_sha=mismatch))),
                       "unexpected artifact")
        expect_failure(lambda: dispatch(payload=valid[:-1]), "artifact digest")
        corrupt = bundle("0" * 64)
        expect_failure(lambda: dispatch(metadata=dict(digest="sha256:" + site.sha(corrupt)),
                                        payload=corrupt), "package checksum")
        expect_failure(lambda: dispatch(latest=mismatch), "main advanced")
    with patch.object(release, "send", lambda cmd, payload, *_: send(cmd, payload)):
        report = dispatch()
        assert report["verified"] == expected_id
    print("PASS simulated Actions dispatch, main/run provenance, stale commit, ZIP and tar integrity", flush=True)
    return report


def compare_package(data, probe):
    """Check the entire deliverable independently of the controller's extraction."""
    count = 0
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        for member in tar:
            if not member.isfile():
                continue
            name = member.name.removeprefix("./")
            path = "/" + name.removesuffix("index.html")
            query = path + "?from=cv&tag=a%2Fb&tag=x"
            assert probe.request(query, 308, site.APEX)[1]["Location"] == "https://" + site.WWW + query
            if name == "404.html":
                body, headers = probe.request("/en/unknown/", 404)
            else:
                body, headers = probe.request(path)
                policy = "max-age=31536000" if path.startswith("/_astro/") else "no-cache"
                assert policy in headers.get("Cache-Control", ""), path
            assert body == tar.extractfile(member).read(), path
            if path.endswith(".js"):
                assert headers.get_content_type() in ("application/javascript", "text/javascript")
            if path.endswith(".css"):
                assert headers.get_content_type() == "text/css"
            count += 1
    print(f"PASS {count} payloads compared via HTTPS and {count} exact 308 locations", flush=True)


def exercise(root, probe, send, data, commit):
    def local(cmd, payload=b"", smoke=probe):
        return site.execute(root, cmd, io.BytesIO(payload), smoke)

    first = f"{commit}-{site.sha(data)}"
    assert control(send, commit, "status")["current"] == "initial"
    check_invalid_versions(local, commit, site.sha(data))
    check_routes(probe)
    expect_failure(lambda: send("status", pinned="untrusted"), "connection interrupted")
    expect_failure(lambda: send("not-a-release"), "connection interrupted")
    expect_failure(lambda: send(f"publish initial {first}", data[:128]), "connection interrupted")
    wrong_checksum = change_last_digit(site.sha(data))
    expect_failure(lambda: local(f"publish initial {commit}-{wrong_checksum}", data), "archive checksum")
    assert send("status")["current"] == "initial"
    print("PASS ephemeral SSH, host pin, forced command, checksum refusal", flush=True)
    with (root / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        expect_failure(lambda: local("status"), "")
    for name, value in [("../bad", b"text"), ("index.html", None), ("finevent/index.html", b"wrong")]:
        bad = package(None, {name: value})
        expect_failure(lambda: local(f"publish initial {commit}-{site.sha(bad)}", bad), "invalid archive")
    assert not (root / "bad").exists()
    check_dispatch(send, data, first)
    compare_package(data, probe)
    check_routes(probe)
    status = control(send, commit, "status")
    assert status == {"current": first, "verified": first, "previous": "initial", "pending": None}
    expect_failure(lambda: send(f"publish initial {first}", data), "stale baseline")
    outage = root / "finevent-down"
    home = root / "releases" / first / "home-down"
    outage.touch()
    home.touch()
    probe.request("/", 500)
    probe.request("/finevent/", 503)
    result = control(send, commit, "rollback", first)
    assert result["current"] == "initial" and result["warnings"] == ["sibling-existing /finevent/"]
    assert send("status") == {"current": "initial", "verified": "initial", "previous": None, "pending": None}
    assert probe.request("/")[0] == b"Welcome to nginx!"
    home.unlink()
    result = send(f"publish initial {first}", data)
    assert result["verified"] == first and result["warnings"] == ["sibling-existing /finevent/"]
    outage.unlink()
    print("PASS rollback from HTTP 500 and republish during independent HTTP 503", flush=True)
    print("PASS package allowlist, lock, first activation, TLS smoke, stale baseline", flush=True)
    old_asset = next((root / "current/_astro").glob("*.js"))
    old_bytes = old_asset.read_bytes()
    collision = package(data, {"_astro/" + old_asset.name: b"changed"})
    expect_failure(lambda: local(f"publish {first} {commit}-{site.sha(collision)}", collision), "asset collision")
    # Second release adds an asset and changes the homepage.
    changes = {"index.html": (root / "current/index.html").read_bytes() + b"<!-- second -->",
               "_astro/extra.abcdefgh.css": b"body {}"}
    second_data = package(data, changes)
    second = f"{change_last_digit(commit)}-{site.sha(second_data)}"
    assert send(f"publish {first} {second}", second_data)["previous"] == first
    assert probe.request("/")[0].endswith(b"<!-- second -->")
    # Even a newly failing sibling cannot veto restoration of the site.
    sibling = root / "releases" / first / "finevent-down"
    sibling.touch()
    result = send(f"rollback {second}")
    assert result["current"] == first and result["warnings"] == ["sibling-new /finevent/"]
    sibling.unlink()
    assert probe.request("/_astro/extra.abcdefgh.css")[0] == b"body {}"
    assert probe.request("/_astro/" + old_asset.name)[0] == old_bytes
    expect_failure(lambda: local(f"rollback {second}"), "stale baseline")
    print("PASS second deployment, identical-path conflict, manual rollback and old assets", flush=True)
    regression = package(data, {"_astro/outage.abcdefgh.css": b"body {}"})
    reg_id = f"{commit}-{site.sha(regression)}"
    expect_failure(lambda: send(f"publish {first} {reg_id}", regression), "new sibling failure /finevent/")
    assert send("status") == {"current": first, "verified": first, "previous": None, "pending": None}
    probe.request("/finevent/")
    print("PASS new sibling outage reverts healthy upgrade only, never manual rollback", flush=True)
    # Produce a real HTTP 404 during post-switch verification, then verify recovery.
    broken = package(data, {"articles.json": b'{"articles":[{"status":"published","href":"/zh/articles/missing/"}]}'})
    bad_id = f"{commit}-{site.sha(broken)}"
    outage.touch()
    expect_failure(lambda: send(f"publish {first} {bad_id}", broken), "previous release restored")
    assert send("status") == {"current": first, "verified": first, "previous": None, "pending": None}
    probe.request("/finevent/", 503)
    probe(root / "current")
    def interrupted(path):
        if path.name == second:
            raise KeyboardInterrupt()
        probe(path)
    try:
        local(f"publish {first} {second}", second_data, Mock(wraps=probe, side_effect=interrupted))
    except KeyboardInterrupt:
        pass
    state = control(send, commit, "status")
    assert state["pending"] == second and state["current"] == second and state["verified"] == first
    expect_failure(lambda: local(f"publish {first} {second}", second_data), "pending operation")
    expect_failure(lambda: local("recover initial"), "unexpected pending")
    restored = control(send, commit, "recover", second)
    assert restored["current"] == first and restored["pending"] is None
    assert restored["warnings"] == ["sibling-existing /finevent/"]
    probe(root / "current")
    print("PASS HTTP 404 auto-rollback, interruption and explicit recovery during sibling HTTP 503", flush=True)
    # A broken candidate and broken baseline must leave a recoverable journal.
    expect_failure(lambda: local(f"rollback {first}"), "no verified predecessor")
    home.touch()
    expect_failure(lambda: send(f"publish {first} {bad_id}", broken), "recovery verification failed")
    assert send("status") == {"current": first, "verified": first, "previous": None, "pending": bad_id}
    expect_failure(lambda: local(f"recover {bad_id}"), "HTTP 500")
    expect_failure(lambda: local(f"publish {first} {second}", second_data), "pending operation")
    home.unlink()
    restored = send(f"recover {bad_id}")
    assert restored["pending"] is None and restored["warnings"] == ["sibling-existing /finevent/"]
    print("PASS failed site recovery keeps pending until the homepage passes verification", flush=True)
    home.touch()
    probe.request("/", 500)
    repaired = check_dispatch(send, second_data, second, first)
    assert repaired["warnings"] == ["baseline-unhealthy", "sibling-existing /finevent/"]
    assert repaired["previous"] is None and repaired["pending"] is None
    home.unlink()
    outage.unlink()
    probe(root / "releases" / second)
    expect_failure(lambda: local(f"rollback {second}"), "no verified predecessor")
    print("PASS repair from HTTP 500 without a predecessor during sibling HTTP 503", flush=True)
    # Preserve an earlier good predecessor after a repair, skipping the bad baseline.
    assert send(f"publish {second} {first}", data)["previous"] == second
    home.touch()
    repaired = send(f"publish {first} {reg_id}", regression)
    assert repaired["warnings"] == ["baseline-unhealthy", "sibling-new /finevent/"]
    assert repaired["current"] == reg_id and repaired["previous"] == second
    probe(root / "releases" / reg_id)
    assert send(f"rollback {reg_id}")["current"] == second
    probe.request("/finevent/")
    print("PASS repair retains earlier good predecessor and reports new sibling failure", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--nginx", default=shutil.which("nginx") or "/usr/sbin/nginx")
    parser.add_argument("--mime", default="/etc/nginx/mime.types")
    args = parser.parse_args()
    if not __debug__ or os.getuid() == 0:
        sys.exit("Run as a normal Linux user with Python assertions enabled")
    commit = checkout_commit()
    os.umask(0o022)
    archive = HERE.parent / ".cache/release" / release.ARCHIVE
    data = archive.read_bytes()
    assert site.sha(data) == Path(str(archive) + ".sha256").read_text().split()[0]
    with tempfile.TemporaryDirectory(prefix="portfolio-rehearsal-", dir=Path.home()) as tmp:
        folder = Path(tmp)
        root = folder / "store"
        root.mkdir()
        site.initial(root, b"Welcome to nginx!")
        with nginx(folder, root, Path(args.nginx).resolve(), Path(args.mime).resolve()) as probe:
            with ssh(folder, root, probe) as send:
                exercise(root, probe, send, data, commit)
    print(f"PASS manual status, publish, rollback and recover with Git SHA-256 HEAD {commit}", flush=True)


if __name__ == "__main__":
    main()
