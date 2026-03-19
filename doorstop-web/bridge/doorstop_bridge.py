#!/usr/bin/env python3
"""
Doorstop Bridge — JSON-RPC-style interface for Node.js backend.
Accepts JSON commands on stdin, returns JSON results on stdout.
"""
import sys
import json
import os
import traceback

try:
    import doorstop
except ImportError:
    print(json.dumps({"ok": False, "error": "doorstop not installed. Run: pip install doorstop"}), flush=True)
    sys.exit(1)


def handle_command(cmd):
    action = cmd.get("action")
    root = cmd.get("root", ".")

    if action == "list_documents":
        tree = doorstop.build(root=root)
        return [
            {
                "prefix": d.prefix,
                "path": str(d.path),
                "parent": str(d.parent) if d.parent else None,
                "count": sum(1 for _ in d),
                "sep": d.sep,
                "digits": d.digits,
            }
            for d in tree.documents
        ]

    elif action == "get_items":
        tree = doorstop.build(root=root)
        doc = tree.find_document(cmd["prefix"])
        items = []
        for item in doc:
            try:
                items.append({
                    "uid": str(item.uid),
                    "level": str(item.level),
                    "text": item.text or "",
                    "header": item.header or "",
                    "active": item.active,
                    "derived": item.derived,
                    "normative": item.normative,
                    "reviewed": item.reviewed,
                    "links": [{"uid": str(l), "stamp": l.stamp} for l in item.links],
                    "ref": item.ref or "",
                    "extended": {k: item.get(k) for k in item.extended},
                })
            except Exception as e:
                items.append({"uid": str(item.uid), "error": str(e)})
        return items

    elif action == "get_item":
        tree = doorstop.build(root=root)
        item = tree.find_item(cmd["uid"])
        return {
            "uid": str(item.uid),
            "level": str(item.level),
            "text": item.text or "",
            "header": item.header or "",
            "active": item.active,
            "derived": item.derived,
            "normative": item.normative,
            "reviewed": item.reviewed,
            "links": [{"uid": str(l), "stamp": l.stamp} for l in item.links],
            "ref": item.ref or "",
            "extended": {k: item.get(k) for k in item.extended},
        }

    elif action == "add_item":
        tree = doorstop.build(root=root)
        doc = tree.find_document(cmd["prefix"])
        level = cmd.get("level")
        item = doc.add_item(level=level, reorder=cmd.get("reorder", True))
        if cmd.get("text"):
            item.text = cmd["text"]
        if cmd.get("header"):
            item.header = cmd["header"]
        for attr, val in cmd.get("extended", {}).items():
            item.set(attr, val)
        item.save()
        return {"uid": str(item.uid)}

    elif action == "edit_item":
        tree = doorstop.build(root=root)
        item = tree.find_item(cmd["uid"])
        for field in ["text", "header", "active", "derived", "normative"]:
            if field in cmd:
                setattr(item, field, cmd[field])
        if "level" in cmd:
            item.level = doorstop.common.Level(cmd["level"])
        for attr, val in cmd.get("extended", {}).items():
            item.set(attr, val)
        item.save()
        return {"uid": str(item.uid), "status": "updated"}

    elif action == "delete_item":
        tree = doorstop.build(root=root)
        item = tree.find_item(cmd["uid"])
        item.delete()
        return {"uid": cmd["uid"], "status": "deleted"}

    elif action == "link_items":
        tree = doorstop.build(root=root)
        child = tree.find_item(cmd["child"])
        child.link(cmd["parent"])
        child.save()
        return {"child": cmd["child"], "parent": cmd["parent"], "status": "linked"}

    elif action == "unlink_items":
        tree = doorstop.build(root=root)
        child = tree.find_item(cmd["child"])
        child.unlink(cmd["parent"])
        child.save()
        return {"child": cmd["child"], "parent": cmd["parent"], "status": "unlinked"}

    elif action == "validate":
        tree = doorstop.build(root=root)
        issues = []
        valid = True
        try:
            for issue in tree.iter_issues():
                issues.append(str(issue))
                if "error" in str(issue).lower():
                    valid = False
        except Exception as e:
            issues.append(str(e))
            valid = False
        return {"valid": valid and len(issues) == 0, "issues": issues}

    elif action == "validate_document":
        tree = doorstop.build(root=root)
        doc = tree.find_document(cmd["prefix"])
        issues = []
        valid = True
        try:
            for issue in doc.iter_issues():
                issues.append(str(issue))
                if "error" in str(issue).lower():
                    valid = False
        except Exception as e:
            issues.append(str(e))
            valid = False
        return {"valid": valid and len(issues) == 0, "issues": issues}

    elif action == "review_item":
        tree = doorstop.build(root=root)
        item = tree.find_item(cmd["uid"])
        item.review()
        item.save()
        return {"uid": cmd["uid"], "status": "reviewed"}

    elif action == "get_tree":
        tree = doorstop.build(root=root)
        return {
            "root": tree.root,
            "documents": [
                {
                    "prefix": d.prefix,
                    "parent": str(d.parent) if d.parent else None,
                    "path": str(d.path),
                    "count": sum(1 for _ in d),
                }
                for d in tree.documents
            ],
        }

    elif action == "create_document":
        tree = doorstop.build(root=root)
        doc = tree.new_document(
            path=cmd["path"],
            prefix=cmd["prefix"],
            parent=cmd.get("parent"),
            sep=cmd.get("sep", ""),
            digits=cmd.get("digits", 3),
        )
        return {"prefix": doc.prefix, "path": str(doc.path)}

    elif action == "get_traceability":
        tree = doorstop.build(root=root)
        parent_prefix = cmd.get("parent_prefix")
        child_prefix = cmd.get("child_prefix")

        rows = []
        for doc in tree.documents:
            if child_prefix and doc.prefix != child_prefix:
                continue
            for item in doc:
                links = [str(l) for l in item.links]
                rows.append({
                    "uid": str(item.uid),
                    "prefix": doc.prefix,
                    "header": item.header or "",
                    "links": links,
                    "link_stamps": {str(l): l.stamp for l in item.links},
                })
        return rows

    else:
        return {"error": f"Unknown action: {action}"}


if __name__ == "__main__":
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            cmd = json.loads(line)
            result = handle_command(cmd)
            print(json.dumps({"ok": True, "data": result}), flush=True)
        except doorstop.DoorstopError as e:
            print(json.dumps({"ok": False, "error": str(e), "type": "DoorstopError"}), flush=True)
        except Exception as e:
            print(json.dumps({
                "ok": False,
                "error": str(e),
                "traceback": traceback.format_exc()
            }), flush=True)
