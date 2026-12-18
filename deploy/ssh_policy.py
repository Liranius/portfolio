"""Operator-only SSH preflight and one-time key installation. No network connections."""

import ipaddress
import os
from pathlib import Path
import pwd
import re
import subprocess
import sys
import tempfile

ACCOUNT = "portfolio-deploy"
HOME = Path("/var/lib/portfolio-deploy")
LIB = Path("/usr/local/lib/portfolio")
KEYS = HOME / ".ssh/authorized_keys"
COMMAND = f"/usr/bin/python3 -I -B {LIB}/controller.py"
SSHD = ("/usr/sbin/sshd",)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def render_key(path):
    lines = path.read_text().splitlines()
    require(len(lines) == 1, "expected a single public key")
    fields = lines[0].split()
    require(len(fields) >= 2 and fields[0] == "ssh-ed25519"
            and re.fullmatch(r"[a-zA-Z0-9+/]+=*", fields[1]), "expected an Ed25519 public key")
    public = f"ssh-ed25519 {fields[1]}"
    subprocess.run(["ssh-keygen", "-l", "-f", "-"], input=public + "\n",
                   capture_output=True, text=True, check=True, timeout=10)
    return f'restrict,command="{COMMAND}" {public}\n'


def address(value):
    require("%" not in value, "use an IP literal")
    ip = ipaddress.ip_address(value)
    actual = getattr(ip, "ipv4_mapped", None) or ip
    require(not (actual.is_loopback or actual.is_unspecified or actual.is_multicast),
            "expected a concrete non-loopback address")
    return str(ip)


def connections(path):
    # Never take user= or a free-form -C argument from the operator's inventory.
    checks = {}
    for n, line in enumerate(path.read_text().splitlines(), 1):
        row = line.partition("#")[0].split()
        if not row:
            continue
        try:
            host, remote, local, port = row
            remote, local = address(remote), address(local)
            require(host == remote or re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.-]*", host), "invalid host")
            require(re.fullmatch(r"[1-9][0-9]{0,4}", port) and int(port) <= 65535, "invalid port")
        except ValueError:
            raise ValueError(f"invalid SSH connection row {n}") from None
        # Include the numeric host used without reverse DNS as well as the reviewed name.
        for name in (host, remote):
            checks[(name, remote, local, port)] = n
        checks[("localhost", "127.0.0.1", "127.0.0.1", port)] = "loopback"
    require(checks, "at least one deployment connection is required")
    return checks


def check_policy(output):
    required = {
        "authenticationmethods": "publickey", "pubkeyauthentication": "yes",
        "passwordauthentication": "no", "kbdinteractiveauthentication": "no",
        "authorizedkeysfile": str(KEYS), "authorizedkeyscommand": "none",
        "trustedusercakeys": "none", "forcecommand": COMMAND,
        "permittty": "no", "permituserrc": "no", "permittunnel": "no",
        "disableforwarding": "yes", "allowagentforwarding": "no",
        "allowtcpforwarding": "no", "allowstreamlocalforwarding": "no",
        "x11forwarding": "no", "permituserenvironment": "no",
    }
    seen = set()
    for line in output.splitlines():
        key, _, value = line.partition(" ")
        if key in required:
            require(key not in seen and value == required[key], "unexpected sshd setting: " + key)
            seen.add(key)
    require(seen == required.keys(), "incomplete effective sshd policy")


def preflight(inventory, *, candidate=None):
    checks = connections(inventory)
    if candidate is None:
        # Match Group is meaningful only after the account exists.
        try:
            identity = pwd.getpwnam(ACCOUNT)
        except KeyError:
            raise ValueError("initialize the deployment identity first") from None
        require(identity.pw_uid != 0 and identity.pw_dir == str(HOME) and identity.pw_shell == "/bin/sh",
                "unexpected deployment identity")
    args = SSHD if candidate is None else (*SSHD, "-f", str(candidate))
    subprocess.run([*args, "-t"], capture_output=True, check=True, timeout=15)
    for (host, remote, local, port), row in checks.items():
        context = f"user={ACCOUNT},host={host},addr={remote},laddr={local},lport={port}"
        try:
            result = subprocess.run([*args, "-T", "-C", context], text=True, capture_output=True,
                                    check=True, timeout=15)
            check_policy(result.stdout)
        except (ValueError, subprocess.SubprocessError) as exc:
            reason = str(exc) if isinstance(exc, ValueError) else "sshd evaluation failed"
            raise ValueError(f"SSH policy failed on row {row}: {reason}") from None


def install_key(public_key, inventory):
    for path in (LIB, HOME, KEYS.parent, LIB / "controller.py", LIB / ".initialized"):
        info = path.lstat()
        require(not path.is_symlink() and info.st_uid == os.geteuid() and not info.st_mode & 0o022,
                "unsafe initialization path")
    require((LIB / ".initialized").is_file() and (LIB / "controller.py").is_file(),
            "incomplete initialization")
    entry = render_key(public_key)
    # Always evaluate the system configuration afresh. No candidate path or saved pass token.
    preflight(inventory)
    with tempfile.NamedTemporaryFile("w", dir=KEYS.parent, delete=False) as fd:
        try:
            fd.write(entry)
            fd.flush()
            os.fchmod(fd.fileno(), 0o644)
            os.fsync(fd.fileno())
            # Atomic create, including when two operators race. Never replace an existing key.
            os.link(fd.name, KEYS)
        finally:
            Path(fd.name).unlink(missing_ok=True)


def main(args):
    match args:
        case ["--render-key", key]:
            sys.stdout.write(render_key(Path(key)))
        case ["--check-candidate", inventory, config]:
            preflight(Path(inventory), candidate=Path(config))
            print("Candidate settings checked. Account and installed policy still require verification.")
        case ["--check-policy", inventory]:
            preflight(Path(inventory))
            print("Account and effective SSH settings checked for all supplied connections.")
        case ["--enable-key", key, inventory]:
            require(os.geteuid() == 0, "key installation requires root")
            install_key(Path(key), Path(inventory))
            print("Restricted key installed. Verify a fresh SSH session before any release.")
        case _:
            raise ValueError("expected --render-key KEY.pub, --check-candidate CONNECTIONS CONFIG, "
                             "--check-policy CONNECTIONS or --enable-key KEY.pub CONNECTIONS")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        # Do not echo connection details, public keys or raw daemon output.
        sys.exit(str(error) if isinstance(error, ValueError) else type(error).__name__)
