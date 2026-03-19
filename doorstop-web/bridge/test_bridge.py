#!/usr/bin/env python3
"""
Bridge unit tests. Requires a sample Doorstop repo at ../sample-repo.
Run: python test_bridge.py
"""
import json
import subprocess
import sys
import os

BRIDGE_PATH = os.path.join(os.path.dirname(__file__), "doorstop_bridge.py")
REPO_PATH = os.path.join(os.path.dirname(__file__), "..", "sample-repo")


def run_command(cmd):
    proc = subprocess.Popen(
        [sys.executable, BRIDGE_PATH],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd=REPO_PATH,
    )
    cmd["root"] = REPO_PATH
    line = json.dumps(cmd) + "\n"
    stdout, stderr = proc.communicate(input=line.encode())
    if stderr:
        print(f"STDERR: {stderr.decode()}", file=sys.stderr)
    return json.loads(stdout.decode().strip())


def test_list_documents():
    result = run_command({"action": "list_documents"})
    assert result["ok"], f"Expected ok, got: {result}"
    assert isinstance(result["data"], list), "Expected list"
    print(f"✓ list_documents: found {len(result['data'])} documents")
    return result["data"]


def test_get_tree():
    result = run_command({"action": "get_tree"})
    assert result["ok"], f"Expected ok, got: {result}"
    print(f"✓ get_tree: root={result['data']['root']}, docs={len(result['data']['documents'])}")


def test_get_items(docs):
    if not docs:
        print("! Skipping get_items: no documents")
        return
    doc = docs[0]
    result = run_command({"action": "get_items", "prefix": doc["prefix"]})
    assert result["ok"], f"Expected ok, got: {result}"
    print(f"✓ get_items ({doc['prefix']}): found {len(result['data'])} items")


def test_validate():
    result = run_command({"action": "validate"})
    assert result["ok"], f"Expected ok, got: {result}"
    print(f"✓ validate: valid={result['data']['valid']}, issues={len(result['data']['issues'])}")


if __name__ == "__main__":
    print(f"Testing bridge with repo: {REPO_PATH}")
    if not os.path.exists(REPO_PATH):
        print(f"Sample repo not found at {REPO_PATH}. Run 'npm run dev' first to create it.")
        sys.exit(1)

    docs = test_list_documents()
    test_get_tree()
    test_get_items(docs)
    test_validate()
    print("\nAll tests passed!")
