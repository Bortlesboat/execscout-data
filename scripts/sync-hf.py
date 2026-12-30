"""Preview or publish an allowlisted dataset mirror of the validated GitHub edition."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
DATASET = "bortles/execscout-sp500-leadership"
EXTRAS = [
    "README.md", "SCHEMA.md", "CONTRIBUTING.md", "LICENSE", "CITATION.cff",
    "datapackage.json", "docs/sync.md", "mcp/README.md",
    "assets/daily-brief-dark.png", "assets/daily-brief-light.png",
]


def metadata(revision="main"):
    url = f"https://huggingface.co/api/datasets/{DATASET}/revision/{revision}?blobs=true"
    with urlopen(url, timeout=30) as response:
        data = json.load(response)
    return data["sha"], {item["rfilename"]: item for item in data["siblings"]}


def matches(item, content):
    if item.get("lfs"):
        return hashlib.sha256(content).hexdigest() == item["lfs"]["sha256"]
    header = f"blob {len(content)}\0".encode()
    return hashlib.sha1(header + content, usedforsecurity=False).hexdigest() == item.get("blobId")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    generated = json.loads(subprocess.check_output(["node", "scripts/sync.mjs", "--files"], cwd=ROOT))
    parent, remote = metadata()
    if any(name.startswith("ledger/") and name not in generated for name in remote):
        raise SystemExit("Remote ledger has other revisions. Review them before publishing.")
    updates = {}
    for name in [*generated, *EXTRAS]:
        path = ROOT / name
        if path.resolve() != path or not path.is_relative_to(ROOT):
            raise SystemExit(f"Invalid mirror path {name}")
        content = path.read_bytes()
        if path.suffix != ".png":
            content = content.replace(b"\r\n", b"\n")
        if path.suffix == ".csv":
            content = content.replace(b"\n", b"\r\n")  # Keep the published CSV format on every OS.
        if matches(remote.get(name, {}), content):
            continue
        if name.startswith("ledger/") and name in remote:
            raise SystemExit(f"Refusing to replace {name}")
        updates[name] = content
    print(json.dumps({"dataset": DATASET, "parent": parent, "changes": list(updates), "write": args.write}))
    if not args.write or not updates:
        return

    from huggingface_hub import CommitOperationAdd, HfApi
    day = json.loads((ROOT / "data/daily-brief.json").read_bytes())["asOf"]
    commit = HfApi(token=os.environ["HF_TOKEN"]).create_commit(
        repo_id=DATASET, repo_type="dataset", revision="main", parent_commit=parent,
        operations=[CommitOperationAdd(path_in_repo=k, path_or_fileobj=v) for k, v in updates.items()],
        commit_message=f"Sync ExecScout data for {day}",
    )
    print(commit.commit_url)
    head, published = metadata(commit.oid)
    if head != commit.oid or any(not matches(published.get(k, {}), v) for k, v in updates.items()):
        raise SystemExit("Uploaded revision failed verification. Inspect the commit before retrying.")
    print(f"Verified {len(updates)} files at {head}")


if __name__ == "__main__":
    main()
