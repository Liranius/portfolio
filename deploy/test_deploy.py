"""Linux end-to-end release rehearsal. All network connections stay on loopback."""

import argparse
import contextlib
import fcntl
import getpass
import grp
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
import ssh_policy
from test_history import check_history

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
    error_log = folder / "https-error.log"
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
        error_log {error_log} error;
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
        yield site.Smoke(number, str(ca), 0), error_log


def check_policy(conf, base, snippet, inventory):
    def unrelated():
        return subprocess.check_output(
            ["/usr/sbin/sshd", "-T", "-f", conf, "-C",
             "user=other-account,host=example.invalid,addr=192.0.2.8,laddr=192.0.2.1,lport=2222"],
            text=True)

    def candidate_ok():
        result = subprocess.run(["bash", HERE / "prepare-host.sh", "--check-candidate", inventory, conf],
                                capture_output=True, text=True, timeout=15)
        assert "192.0.2." not in result.stderr and "example.invalid" not in result.stderr
        if result.returncode:
            assert "unexpected sshd setting" in result.stderr, result.stderr
        return result.returncode == 0

    conf.write_text(base)
    original = unrelated()
    assert not candidate_ok()
    conf.write_text(base + snippet)
    assert unrelated() == original
    assert candidate_ok()
    for bad in ("ForceCommand internal-sftp", "AuthorizedKeysFile .ssh/second",
                "PasswordAuthentication yes", "DisableForwarding no", "PermitTTY yes"):
        conf.write_text(base + "Match User portfolio-deploy\n    " + bad + "\n" + snippet)
        assert not candidate_ok(), bad
    print("PASS effective sshd preflight, precedence conflicts and unchanged unrelated account", flush=True)


def check_key_activation(folder, conf, base, local, entry, inventory, auth):
    # The real sshd resolves the unprivileged test user's groups. Only the Python
    # account record and installation paths are mapped to the disposable fixture.
    public = folder / "test.pub"
    keys = folder / ".ssh/authorized_keys"
    keys.parent.mkdir()
    identity = Mock(pw_uid=os.getuid(), pw_dir=str(folder), pw_shell="/bin/sh")
    group = grp.getgrgid(os.getgid()).gr_name
    rule = "Match Group " + group + " Address 192.0.2.77\n    ForceCommand internal-sftp\n"
    contexts = inventory.read_text()
    with (patch.multiple(ssh_policy, ACCOUNT=getpass.getuser(), HOME=folder, LIB=folder, KEYS=keys,
                         COMMAND=f"/usr/bin/python3 -I -B {entry}", SSHD=("/usr/sbin/sshd", "-f", str(conf))),
          patch.object(ssh_policy.pwd, "getpwnam", return_value=identity) as account):
        def enable():
            ssh_policy.install_key(public, inventory)

        conf.write_text(base + local)
        try:
            enable()
        except FileNotFoundError:
            assert not keys.exists()
        else:
            raise AssertionError("missing initialization marker accepted")
        (folder / ".initialized").touch()
        account.side_effect = KeyError()
        expect_failure(enable, "initialize the deployment identity")
        account.side_effect = None
        identity.pw_dir = "/wrong-home"
        expect_failure(enable, "unexpected deployment identity")
        identity.pw_dir = str(folder)
        for invalid in ("# empty", "localhost 127.0.0.1 127.0.0.1 22", "host 192.0.2.77 192.0.2.1",
                        "host 192.0.2.77 192.0.2.1 65536", "host,user=other 192.0.2.77 192.0.2.1 22"):
            inventory.write_text(invalid)
            expect_failure(enable, "connection")
        assert not keys.exists()
        print("PASS missing identity, incomplete initialization and missing or invalid SSH contexts block keys", flush=True)

        inventory.write_text(contexts)
        ssh_policy.preflight(inventory)
        assert not keys.exists()
        # Change policy after a successful check. The first row still passes.
        for condition in ("Address 192.0.2.77", "Host second.example.invalid", "Host 192.0.2.77",
                          "LocalAddress 192.0.2.1", "LocalPort 2222", "Group " + group + " Address 192.0.2.77"):
            earlier = "Match " + condition + "\n    ForceCommand internal-sftp\n"
            conf.write_text(base + earlier + local)
            expect_failure(enable, "row 2: unexpected sshd setting: forcecommand")
            assert not keys.exists(), condition
        print("PASS key activation rechecks source, host, destination, port and live group conflicts", flush=True)

        conf.write_text(base + local + rule)
        enable()
        assert keys.read_text() == auth and keys.stat().st_mode & 0o777 == 0o644
        inode = keys.stat().st_ino
        try:
            enable()
        except FileExistsError:
            assert keys.stat().st_ino == inode and keys.read_text() == auth
            assert list(keys.parent.iterdir()) == [keys]
        else:
            raise AssertionError("existing key replaced")
        print("PASS dedicated precedence permits atomic activation once, retry cannot replace the key", flush=True)


def check_ssh_limits(folder, number, pin, key):
    known = folder / "known_hosts"
    known.write_text(pin)
    extra = folder / "unlisted"
    run("ssh-keygen", "-q", "-N", "", "-t", "ed25519", "-f", extra)

    def rejected(reason, options, identity=key, command="status"):
        args = ["ssh", "-F", "/dev/null", "-p", str(number), "-i", identity,
                "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
                "-o", f"UserKnownHostsFile={known}", "-o", "GlobalKnownHostsFile=/dev/null",
                *options, f"{getpass.getuser()}@127.0.0.1", command]
        result = subprocess.run(args, input="", env={"PATH": os.environ["PATH"]}, capture_output=True,
                                text=True, timeout=10)
        assert result.returncode and reason in result.stderr, (reason, result.returncode, result.stderr)

    rejected("Permission denied", ["-T"], identity=extra)
    rejected("PTY allocation request failed", ["-tt"])
    rejected("remote port forwarding failed", ["-T", "-o", "ExitOnForwardFailure=yes",
                                                "-R", "127.0.0.1:0:127.0.0.1:1"])
    rejected("invalid operation", ["-T"], command="printf disallowed")
    print("PASS denied unlisted key, TTY, port forwarding and arbitrary command over loopback SSH", flush=True)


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
    expected = auth.replace("/usr/local/lib/portfolio/controller.py", str(entry))
    conf = folder / "sshd_config"
    base = f"""ListenAddress 127.0.0.1
Port {number}
AllowUsers {getpass.getuser()}
PidFile {folder}/sshd.pid
HostKey {host}
"""
    snippet = (HERE / "portfolio-sshd.conf").read_text()
    inventory = folder / "connections"
    inventory.write_text("first.example.invalid 192.0.2.8 192.0.2.2 22\n"
                         "second.example.invalid 192.0.2.77 192.0.2.1 2222\n")
    check_policy(conf, base, snippet, inventory)
    local = snippet.replace("Match User portfolio-deploy", "Match User " + getpass.getuser())
    local = local.replace("/var/lib/portfolio-deploy/.ssh/authorized_keys", str(folder / ".ssh/authorized_keys"))
    local = local.replace("/usr/local/lib/portfolio/controller.py", str(entry))
    check_key_activation(folder, conf, base, local, entry, inventory, expected)
    pin = f"[127.0.0.1]:{number} " + (folder / "host.pub").read_text()
    with daemon(folder, number, "/usr/sbin/sshd", "-e", "-D", "-f", conf):
        check_ssh_limits(folder, number, pin, key)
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


def check_initial_404(probe, error_log):
    # Only inspect these requests. Other scenarios deliberately inject failures.
    with error_log.open("rb") as log:
        log.seek(0, os.SEEK_END)
        for path in ("/zh/practice/", "/en/search.json", "/robots.txt", "/sitemap.xml", "/articles.json"):
            probe.request(path, 404)
        errors = log.read()
    assert not errors, f"unexpected Nginx errors serving initial 404s: {errors!r}"
    print("PASS initial HTML, JSON and crawler requests return 404 without Nginx errors", flush=True)


def check_routes(probe):
    request = probe.request
    # Direct requests to the internal URI yield the shared server's default 404.
    # compare_package separately proves that a site miss serves the custom file.
    default_404 = request("/404.html", 404)[0]
    for route in ["/", "/zh", "/en/", "/articles/", "/articles.json", "/en/articles/verify-checks/",
                  "/zh/practice/", "/_astro/test.js", "/404.html", "/robots.txt", "/sitemap.xml", "/mark.svg", "/index.html"]:
        path = route + "?utm_source=cv&next=%2Fzh%2F&tag=a&tag=b"
        assert request(path, 308, site.APEX)[1]["Location"] == "https://" + site.WWW + path
    for host in (site.APEX, site.WWW):
        for path, body in [("/minesweeper/", b"mines"), ("/bubble-star-game/", b"bubble"),
                           ("/another-app/", b"other")]:
            assert request(path, 200, host)[0] == body
        for path in ("/articles-more/", "/zh-old/", "/enough/", "/bubble-star-game", "/not-owned/"):
            assert request(path, 404, host)[0] == default_404, (host, path)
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
                assert probe.request("/404.html", 404)[0] != body, "custom error page must remain internal"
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


def exercise(root, probe, send, data, commit, error_log):
    def local(cmd, payload=b"", smoke=probe):
        return site.execute(root, cmd, io.BytesIO(payload), smoke)

    first = f"{commit}-{site.sha(data)}"
    assert control(send, commit, "status")["current"] == "initial"
    check_initial_404(probe, error_log)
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
    check_initial_404(probe, error_log)
    assert not home.parent.exists()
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
    shared = root / "shared/_astro"
    releases = root / "releases"
    assert {p.name for p in releases.iterdir()} == {first, second}
    assets = list((releases / first / "_astro").iterdir())
    for asset in assets:
        assert asset.samefile(releases / second / "_astro" / asset.name)
        assert asset.samefile(shared / asset.name) and asset.stat().st_nlink == 3
    print(f"PASS {len(assets)} shared inodes, {sum(p.stat().st_size for p in assets)} duplicate bytes avoided", flush=True)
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
    assert not (releases / reg_id).exists()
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
    assert (releases / bad_id).is_dir() and (releases / first).is_dir()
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
    assert not home.parent.exists()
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


def check_retention(root, probe, send, commit):
    releases = root / "releases"
    shared = root / "shared/_astro"
    prior = send("status")["current"]
    extra = "extra.abcdefgh.css"
    url = "/_astro/" + extra
    grace = site.ASSET_GRACE_SECONDS
    assert grace == 7 * 86400
    # Small, independently verifiable packages keep the time and fault tests fast.
    files = {name: (root / "current" / name).read_bytes() for name in site.REQUIRED}
    files.update({"articles.json": b'{"articles":[]}', "_astro/test.abcdefgh.js": b"test()",
                  "_astro/test.abcdefgh.css": b"html{}"})

    def candidate(label, additions=None):
        data = package(None, {**files, "index.html": label.encode(), **(additions or {})})
        return f"{commit}-{site.sha(data)}", data

    def publish(baseline, candidate):
        target, data = candidate
        return site.execute(root, f"publish {baseline} {target}", io.BytesIO(data), probe)

    def retained(*names):
        assert {p.name for p in releases.iterdir() if re.fullmatch(site.VERSION, p.name)} == set(names)

    a, b, c = (candidate(label) for label in ("A", "B", "C"))
    with patch.object(site.os, "link", side_effect=OSError("injected hard link failure")):
        try:
            publish(prior, a)
        except OSError as exc:
            assert "injected hard link failure" in str(exc)
        else:
            raise AssertionError("link failure did not stop publication")
    assert send("status") == dict(current=prior, verified=prior, previous=None, pending=None)
    assert set(releases.iterdir()) == {releases / prior}
    probe(releases / prior)
    print("PASS hard link failure before switch leaves healthy current and no partial stage", flush=True)

    # Advance only the controller clock. TLS, sshd and the host keep their real clocks.
    start = int(time.time())
    with patch.object(site, "time", wraps=time) as clock:
        clock.time.return_value = start
        assert publish(prior, a)["previous"] == prior
        retained(prior, a[0])
        assert site.asset_index(root)[extra][1] is None
        clock.time.return_value += 2 * grace
        assert publish(a[0], b)["previous"] == a[0]
        retained(a[0], b[0])
        retired = clock.time.return_value
        assert site.asset_index(root)[extra][1] == retired
        assert (shared / extra).stat().st_nlink == 1
        assert probe.request(url)[0] == b"body {}"
        clock.time.return_value += grace - 1
        assert publish(b[0], c)["previous"] == b[0]
        assert probe.request(url)[0] == b"body {}"
        clock.time.return_value += 1
        assert send("status")["current"] == c[0]
        assert probe.request(url)[0] == b"body {}"  # status has no cleanup side effects
        report = site.execute(root, f"rollback {c[0]}", io.BytesIO(), probe)
        assert report["current"] == b[0] and report["previous"] is None and not report["warnings"]
        retained(b[0])
        probe.request(url, 404)
        assert not (shared / extra).exists()
        wrong = candidate("conflict", {"_astro/new.abcdefgh.css": b"new", "_astro/" + extra: b"changed"})
        expect_failure(lambda: publish(b[0], wrong), "asset collision")
        assert not (shared / "new.abcdefgh.css").exists()
        retained(b[0])
        reuse = candidate("reuse", {"_astro/" + extra: b"body {}"})
        assert publish(b[0], reuse)["previous"] == b[0]
        assert site.asset_index(root)[extra][1] is None
        assert probe.request(url)[0] == b"body {}"
        clock.time.return_value += grace * 2
        assert publish(reuse[0], c)["previous"] == reuse[0]
        assert publish(c[0], a)["previous"] == c[0]
        assert site.asset_index(root)[extra][1] == clock.time.return_value
        assert probe.request(url)[0] == b"body {}"
    print("PASS last-reference grace, read-only status, expiry at 7 days, digest history and reuse", flush=True)

    # Kill just after the switch. Neither an older verified pair nor the pending site may be collected.
    pending = candidate("pending", {"_astro/pending.abcdefgh.css": b"pending"})
    point = site.point

    def interrupted(store, version):
        point(store, version)
        raise KeyboardInterrupt()

    with patch.object(site, "point", interrupted):
        try:
            publish(a[0], pending)
        except KeyboardInterrupt:
            pass
        else:
            raise AssertionError("switch was not interrupted")
    state = send("status")
    assert state == dict(verified=a[0], previous=c[0], current=pending[0], pending=pending[0])
    with (root / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        site.cleanup(root)
    retained(c[0], a[0], pending[0])
    assert probe.request("/_astro/pending.abcdefgh.css")[0] == b"pending"
    assert send(f"recover {pending[0]}")["current"] == a[0]
    retained(c[0], a[0])
    print("PASS interrupted switch protects current, pending, verified and previous through recovery", flush=True)

    # Crash inside a retirement. The verified operation stands, and the next mutation retries.
    rmtree = shutil.rmtree

    def disk_failure(path, *args, **kwargs):
        if Path(path).name.startswith(".retired-"):
            raise OSError("injected cleanup failure")
        return rmtree(path, *args, **kwargs)

    with patch.object(site.shutil, "rmtree", disk_failure):
        report = publish(a[0], b)
    assert report["warnings"] == ["cleanup-deferred"] and report["current"] == b[0]
    assert (releases / (".retired-" + c[0])).is_dir()
    assert probe.request("/")[0] == b"B"
    retained(a[0], b[0])
    stage = releases / ".stage-test1234"
    stage.mkdir()
    unmanaged = releases / "operator-notes"
    unmanaged.write_bytes(b"keep")
    assert send(f"rollback {b[0]}")["current"] == a[0]
    assert set(releases.iterdir()) == {releases / a[0], unmanaged}
    assert unmanaged.read_bytes() == b"keep"
    print("PASS cleanup I/O failure, committed switch, retry on rollback and orphan stage removal", flush=True)

    # A look-alike symlink must never delete a directory outside the store.
    sentinel = root.parent / "sentinel"
    sentinel.mkdir()
    (sentinel / "file").write_bytes(b"keep")
    link = releases / c[0]
    link.symlink_to(sentinel, target_is_directory=True)
    result = send(f"publish {a[0]} {b[0]}", b[1])
    assert result["warnings"] == ["cleanup-deferred"] and result["current"] == b[0]
    broken = candidate("fault", {"_astro/outage.abcdefgh.css": b"body {}"})
    expect_failure(lambda: send(f"publish {b[0]} {broken[0]}", broken[1]), "cleanup-deferred")
    assert send("status") == dict(verified=b[0], previous=a[0], current=b[0], pending=None)
    assert link.is_symlink() and (sentinel / "file").read_bytes() == b"keep"
    link.unlink()
    result = send(f"rollback {b[0]}")
    assert result["current"] == a[0] and not result["warnings"]
    retained(a[0])
    probe(releases / a[0])
    print("PASS unsafe release link deferred on success and auto-restore, recovery without download", flush=True)

    assert send(f"publish {a[0]} {b[0]}", b[1])["previous"] == a[0]
    index = root / "assets.json"
    saved = index.read_bytes()
    index.write_bytes(b'{"bad-entry": null}')
    expect_failure(lambda: publish(b[0], c), "invalid asset record")
    assert send("status") == dict(current=b[0], verified=b[0], previous=a[0], pending=None)
    report = send(f"rollback {b[0]}")
    assert report["current"] == a[0] and report["warnings"] == ["cleanup-deferred"]
    retained(a[0], b[0])
    assert probe.request("/")[0] == b"A"
    index.write_bytes(saved)
    assert send(f"publish {a[0]} {c[0]}", c[1])["warnings"] == []
    retained(a[0], c[0])
    probe(releases / c[0])
    print("PASS malformed index blocks publication, allows rollback and defers collection until repaired", flush=True)


def check_interrupted_changes(root, probe, send, commit):
    releases = root / "releases"
    original = send("status")["current"]
    files = {name: (root / "current" / name).read_bytes() for name in site.REQUIRED}

    def candidate(label):
        data = package(None, {**files, "index.html": label.encode(), "_astro/resume.abcdefgh.js": b"test()",
                              "_astro/resume.abcdefgh.css": b"body{}"})
        return f"{commit}-{site.sha(data)}", data

    def run(command, data=b""):
        return site.execute(root, command, io.BytesIO(data), probe)

    def interrupt(command, data=b"", *, at):
        save, point = site.save, site.point

        def save_or_fail(store, state):
            if at == "final" and state["pending"] is None:
                raise OSError("injected final write failure")
            save(store, state)

        def point_or_stop(store, version):
            if at == "before":
                raise KeyboardInterrupt()
            point(store, version)
            if at == "after":
                raise KeyboardInterrupt()

        with patch.object(site, "save", save_or_fail), patch.object(site, "point", point_or_stop):
            try:
                run(command, data)
            except KeyboardInterrupt:
                assert at in ("before", "after")
            except OSError as error:
                assert at == "final" and str(error) == "injected final write failure"
            else:
                raise AssertionError("interruption did not occur")
        state, current = site.inspect(root)
        assert state["phase"] == ("checked" if at == "final" else "switching")
        assert current == (state["verified"] if at == "before" else state["pending"])
        return state

    def finish_live(target, expected_previous):
        assert probe.request("/")[0] == (releases / target / "index.html").read_bytes()
        # A successful final response alone would miss a transient switch back to the outage.
        with patch.object(site, "point", side_effect=AssertionError("unnecessary pointer swap")):
            result = run("recover " + target)
        assert result["verified"] == result["current"] == target
        assert result["pending"] is None and result["previous"] == expected_previous
        assert send("status") == dict(current=target, verified=target, previous=expected_previous, pending=None)
        probe(releases / target)

    bad, data = candidate("outage")
    assert run(f"publish {original} {bad}", data)["previous"] == original
    (root / "current/home-down").touch()
    probe.request("/", 500)
    change = interrupt("rollback " + bad, at="final")
    assert change["operation"] == "rollback" and change["pending"] == original
    finish_live(original, None)
    assert not (releases / bad).exists()
    print("PASS interrupted rollback keeps serving the healthy predecessor after final write failure", flush=True)

    fixed, repair = candidate("fixed")
    for at in ("after", "final"):
        assert run(f"publish {original} {bad}", data)["previous"] == original
        (root / "current/home-down").touch()
        change = interrupt(f"publish {bad} {fixed}", repair, at=at)
        assert change["operation"] == "publish" and change["baseline_healthy"] is False
        finish_live(fixed, original)
        assert not (releases / bad).exists()
        assert send("rollback " + fixed)["verified"] == original
    print("PASS interrupted repair rechecks live target and retains earlier healthy fallback", flush=True)

    change = interrupt(f"publish {original} {bad}", data, at="final")
    assert change["baseline_healthy"] is True
    finish_live(bad, original)
    (root / "current/home-down").touch()
    interrupt("rollback " + bad, at="before")
    probe.request("/", 500)
    assert send("recover " + original)["current"] == original
    probe(releases / original)
    print("PASS verified upgrade resumes after journal failure, pre-switch emergency rollback retries", flush=True)

    # An earlier successful check cannot vouch for bytes that changed during the outage.
    interrupt(f"publish {original} {fixed}", repair, at="final")
    (releases / fixed / "en/index.html").write_bytes(b"changed")
    recovered = send("recover " + fixed)
    assert recovered["verified"] == original and recovered["pending"] is None
    assert not (releases / fixed).exists()
    probe(releases / original)
    print("PASS recovery revalidates even a checked target and rejects post-interruption damage", flush=True)


def check_damaged_files(root, probe, send, data, commit):
    releases, shared = root / "releases", root / "shared/_astro"
    good = send("status")["current"]
    bad = f"{commit}-{site.sha(data)}"
    assert send(f"publish {good} {bad}", data)["previous"] == good
    tree = releases / bad
    probe.request("/.manifest.json", 404)
    recorded = json.loads((tree / ".manifest.json").read_bytes())
    assert recorded == site.manifest(tree)
    html = (tree / "zh/index.html").read_text()
    for ext in ("js", "css"):
        asset = next(p for p in (tree / "_astro").glob("*." + ext) if p.name in html)
        cached = shared / asset.name
        assert asset.samefile(cached) and cached.stat().st_size > 0
        cached.write_bytes(b"")
        assert asset.read_bytes() == b"" and probe.request("/_astro/" + asset.name)[0] == b""
    expect_failure(lambda: site.verify_release(root, bad), "checksum mismatch")

    files = {name: (releases / good / name).read_bytes() for name in site.REQUIRED}
    repair = package(None, {**files, "index.html": b"repaired", "_astro/new.abcdefgh.js": b"test()",
                            "_astro/new.abcdefgh.css": b"html{}"})
    fixed = f"{commit}-{site.sha(repair)}"
    result = send(f"publish {bad} {fixed}", repair)
    assert result["previous"] == good and result["warnings"] == ["baseline-unhealthy"]
    assert (releases / good).is_dir() and not tree.exists()
    print("PASS full manifest detects corrupt linked homepage JS/CSS and saves the healthy predecessor", flush=True)

    page = releases / good / "zh/search.json"
    before = page.read_bytes()
    page.write_bytes(b"truncated")
    with patch.object(site, "point", wraps=site.point) as point:
        expect_failure(lambda: site.execute(root, "rollback " + fixed, io.BytesIO(), probe), "checksum mismatch")
        point.assert_not_called()
    assert send("status") == dict(current=fixed, verified=fixed, previous=good, pending=None)
    assert probe.request("/")[0] == b"repaired"
    page.write_bytes(before)
    assert send("rollback " + fixed)["current"] == good
    probe(releases / good)
    print("PASS corrupt rollback target is rejected before any switch, restored target can be retried", flush=True)

    # Atomic replacement by an unrelated file also leaves just one link. Never delete it by name.
    victim = shared / "new.abcdefgh.css"
    swap = root / "replacement"
    swap.write_bytes(b"foreign bytes")
    swap.replace(victim)
    assert victim.stat().st_nlink == 1
    records = site.asset_index(root)
    # A damaged file must not prevent expiry of another, correctly indexed file.
    other = shared / "new.abcdefgh.js"
    for asset in (victim, other):
        records[asset.name][1] = int(time.time()) - site.ASSET_GRACE_SECONDS
    site.persist(root, "assets.json", records)
    newer = package(None, {**files, "index.html": b"next", "_astro/next.abcdefgh.js": b"test()",
                           "_astro/next.abcdefgh.css": b"html{}"})
    target = f"{commit}-{site.sha(newer)}"
    result = send(f"publish {good} {target}", newer)
    assert result["current"] == target and result["warnings"] == ["cleanup-deferred"]
    assert not other.exists()
    assert victim.read_bytes() == b"foreign bytes" and site.asset_index(root)[victim.name] == records[victim.name]
    victim.write_bytes(b"html{}")
    assert send("rollback " + target)["warnings"] == []
    assert not victim.exists()
    print("PASS expiry keeps mismatched bytes, reports deferred cleanup and retries after correction", flush=True)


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
    # Corruption tests deliberately leave mismatched shared files on disk. A
    # historical restore must never overwrite those files to make a test pass.
    for scenario in ("service", "history"):
        with tempfile.TemporaryDirectory(prefix="portfolio-rehearsal-", dir=Path.home()) as tmp:
            folder = Path(tmp)
            root = folder / "store"
            root.mkdir()
            site.initial(root, b"Welcome to nginx!")
            with nginx(folder, root, Path(args.nginx).resolve(), Path(args.mime).resolve()) as (probe, error_log):
                with ssh(folder, root, probe) as send:
                    if scenario == "history":
                        check_history(root, probe, send, data, commit, package, workflow_env, expect_failure)
                        continue
                    exercise(root, probe, send, data, commit, error_log)
                    check_retention(root, probe, send, commit)
                    check_interrupted_changes(root, probe, send, commit)
                    check_damaged_files(root, probe, send, data, commit)
    print(f"PASS manual status, publish, rollback and recover with Git SHA-256 HEAD {commit}", flush=True)


if __name__ == "__main__":
    main()
