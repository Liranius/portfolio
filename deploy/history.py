"""GitHub Releases for exact, previously verified site versions. No SSH access here."""

import hashlib
import http.client
import json
import os
import re
import subprocess
import tempfile

REPO = "Liranius/portfolio"
BASE = f"repos/{REPO}"
ARCHIVE = "portfolio.tar.gz"
CHECKSUM = ARCHIVE + ".sha256"
RECEIPT = "portfolio.json"
LIMIT = 64 * 1024 * 1024
BOUNDS = {ARCHIVE: LIMIT, CHECKSUM: 128, RECEIPT: 4096}
SHA256 = r"[0-9a-f]{64}"
IDENTITY = rf"{SHA256}-{SHA256}"
BOT = "github-actions[bot]"


def check(value, reason):
    if not value:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def api(path, binary=False, *, method="GET", body=None, asset=False):
    args = ["gh", "api", path]
    if asset:
        args += ["-H", "Accept: application/octet-stream"]
    if body is not None:
        args += ["--method", method, "--input", "-"]
    raw = json.dumps(body).encode() if body is not None else None
    # gh needs an API token, not the deployment key, runner control files or saved logins.
    with tempfile.TemporaryDirectory() as home:
        env = {"PATH": os.environ["PATH"], "HOME": home, "GH_CONFIG_DIR": home,
               "GH_HOST": "github.com", "GH_TOKEN": os.environ["GH_TOKEN"], "GH_PROMPT_DISABLED": "1"}
        result = subprocess.run(args, input=raw, capture_output=True, timeout=90, env=env)
    check(result.returncode == 0, "GitHub metadata or artifact unavailable")
    return result.stdout if binary else json.loads(result.stdout)


def upload(release_id, name, data):
    # Never send the write token to a URL or redirect supplied in release metadata.
    conn = http.client.HTTPSConnection("uploads.github.com", timeout=90)
    try:
        conn.request("POST", f"/{BASE}/releases/{release_id}/assets?name={name}", data, {
            "Authorization": "Bearer " + os.environ["GH_TOKEN"],
            "Content-Type": "application/octet-stream", "User-Agent": "portfolio-release",
        })
        check(conn.getresponse().status == 201, "asset upload uncertain, inspect draft before retry")
    finally:
        conn.close()


def number(n):
    check(type(n) is int and n > 0, "invalid GitHub ID")
    return n


def tag(version):
    check(re.fullmatch(IDENTITY, version), "expected a full archived version ID")
    return "portfolio-" + version


def parse_pin(value):
    # Only copied from the approved production record, never from Release assets.
    check(re.fullmatch(rf"(?:[1-9][0-9]{{0,19}}:){{3}}{SHA256}", value), "invalid production source pin")
    run, attempt, artifact, checksum = value.split(":")
    return dict(run=int(run), attempt=int(attempt), artifact=int(artifact), zip_sha256=checksum)


def source_pin(source):
    value = "{run}:{attempt}:{artifact}:{zip_sha256}".format(**source)
    check(parse_pin(value) == source, "invalid production source")
    return value


def receipt(version, source):
    commit, checksum = version.split("-")
    source_pin(source)
    return {
        "format": 2, "repository": REPO, "version": version, "commit": commit,
        "file": ARCHIVE, "sha256": checksum,
        "workflow": ".github/workflows/quality.yml", "branch": "main", "event": "push",
        "run": number(source["run"]), "attempt": number(source["attempt"]),
        "artifact": number(source["artifact"]), "zip_sha256": source["zip_sha256"],
    }


def encode(record):
    return (json.dumps(record, sort_keys=True, indent=2) + "\n").encode()


def checksum_file(version):
    return (version.split("-")[1] + "  " + ARCHIVE + "\n").encode()


def check_release(item, version, *, draft):
    check(item["tag_name"] == tag(version) and item["draft"] is draft and item["prerelease"] is False
          and item["author"]["login"] == BOT and re.fullmatch(SHA256, item["target_commitish"]),
          "unexpected release identity or state")
    number(item["id"])


def publication(version, issuer, source):
    # Every field promoted from a draft must be generated from approved inputs.
    return {
        "tag_name": tag(version), "target_commitish": issuer, "prerelease": False,
        "name": "Portfolio " + version,
        "body": f"Verified site version `{version}`.\n\n"
                f"[Source](https://github.com/{REPO}/commit/{version.split('-')[0]}) · "
                f"[Quality run](https://github.com/{REPO}/actions/runs/{source['run']}/attempts/{source['attempt']})\n\n"
                f"Provenance SHA-256: {digest(encode(receipt(version, source)))}\n\n"
                f"Archiving commit: {issuer}\n\n"
                "Use portfolio.tar.gz for restore. The tag points to the archiving workflow commit.",
    }


def verify_draft(item, version, fields):
    check_release(item, version, draft=True)
    check(all(item.get(key) == value for key, value in fields.items()), "draft metadata conflict")


def contents(item, *, partial=False):
    # Independent listing also catches additional files beyond embedded API results.
    files = api(f"{BASE}/releases/{number(item['id'])}/assets?per_page=100")
    names = {f["name"] for f in files}
    check(len(names) == len(files) and names <= BOUNDS.keys() and (partial or names == BOUNDS.keys()),
          "unexpected release asset set")
    data = {}
    for f in files:
        name = f["name"]
        check(f["state"] == "uploaded" and f["uploader"]["login"] == BOT
              and 0 < f["size"] <= BOUNDS[name], "unexpected release asset")
        raw = api(f"{BASE}/releases/assets/{number(f['id'])}", binary=True, asset=True)
        check(len(raw) == f["size"] and f.get("digest") == "sha256:" + digest(raw),
              "GitHub release asset digest mismatch")
        data[name] = raw
    return data


def ancestor(older, newer):
    check(re.fullmatch(SHA256, older) and re.fullmatch(SHA256, newer), "invalid archive commit")
    if older != newer:
        comparison = api(f"{BASE}/compare/{older}...{newer}?per_page=1")
        check(comparison["status"] == "ahead" and comparison["merge_base_commit"]["sha"] == older,
              "archive outside main history")


def restore(version, head, source):
    # The approved full ID is the independent pin. Never trust a checksum supplied by the release alone.
    name = tag(version)
    item = api(f"{BASE}/releases/tags/{name}")
    check_release(item, version, draft=False)
    ref = api(f"{BASE}/git/ref/tags/{name}")
    check(ref["ref"] == "refs/tags/" + name and ref["object"]["type"] == "commit"
          and ref["object"]["sha"] == item["target_commitish"], "archive tag moved")
    ancestor(version.split("-")[0], item["target_commitish"])
    ancestor(item["target_commitish"], head)
    data = contents(item)
    check(data[CHECKSUM] == checksum_file(version) and digest(data[ARCHIVE]) == version.split("-")[1],
          "archived package differs from approved version")
    check(data[RECEIPT] == encode(receipt(version, source)), "wrong archive provenance")
    fields = publication(version, item["target_commitish"], source)
    check(all(item.get(k) == v for k, v in fields.items()), "published metadata conflict")
    return data[ARCHIVE]


def find_release(name):
    # The by-tag endpoint only finds published releases. Include drafts for crash-safe retries.
    page = 1
    while True:
        items = api(f"{BASE}/releases?per_page=100&page={page}")
        for item in items:
            if item["tag_name"] == name:
                return item
        if len(items) < 100:
            return None
        page += 1


def archive(version, issuer, source, fetch):
    name = tag(version)
    commit = version.split("-")[0]
    ancestor(commit, issuer)
    item = find_release(name)
    if item and not item["draft"]:
        # A published receipt remains verifiable even after Actions artifacts expire.
        restore(version, issuer, source)
        return "already archived"

    check(not api(f"{BASE}/git/matching-refs/tags/{name}"), "archive tag already exists")
    # An older draft is reusable only on the same main lineage. The stable receipt
    # describes the production bytes, not the workflow that eventually finishes.
    original = item["target_commitish"] if item else issuer
    fields = publication(version, original, source)
    if item:
        verify_draft(item, version, fields)
        ancestor(commit, original)
        ancestor(original, issuer)
    payload = fetch()
    check(digest(payload) == version.split("-")[1] and 0 < len(payload) <= LIMIT, "not the verified payload")
    expected = {ARCHIVE: payload, CHECKSUM: checksum_file(version), RECEIPT: encode(receipt(version, source))}
    if not item:
        item = api(f"{BASE}/releases", method="POST", body={**fields, "draft": True})
    verify_draft(item, version, fields)
    url = f"{BASE}/releases/{item['id']}"

    def reread():
        draft = api(url)
        verify_draft(draft, version, fields)
        check(draft["id"] == item["id"], "draft identity changed")
        return draft

    existing = contents(reread(), partial=True)
    check(all(expected[k] == v for k, v in existing.items()), "draft conflict, no assets overwritten")
    for key, value in expected.items():
        if key not in existing:
            upload(item["id"], key, value)
    check(contents(reread()) == expected, "draft verification failed")
    check(not api(f"{BASE}/git/matching-refs/tags/{name}"), "archive tag changed before publication")
    check(api(f"{BASE}/commits/main")["sha"] == issuer, "main advanced before publication")
    reread()
    # Explicitly supply the approved text and current tag target, even for a retry.
    # A changed draft body must never become public by simply flipping the draft flag.
    approved = publication(version, issuer, source)
    api(url, method="PATCH", body={**approved, "draft": False, "make_latest": "false"})
    check(restore(version, issuer, source) == payload, "published release verification failed")
    return "archived"
