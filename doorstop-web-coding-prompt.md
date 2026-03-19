# Coding Prompt: Doorstop Web — A Node.js Requirements Management Web Application

## Project Summary

Build a full-stack **Node.js web application** that provides a modern, browser-based requirements management interface inspired by [Requirement Yogi](https://docs.requirementyogi.com/data-center). The backend uses the open-source **[Doorstop](https://github.com/doorstop-dev/doorstop)** Python library as its requirements engine — reading, writing, linking, and validating YAML-based requirement items stored in a Git-versioned repository. The frontend delivers a rich, interactive single-page application with real-time editing, traceability matrices, dependency visualization, baselines, and Excel/ReqIF import/export — eliminating Doorstop's CLI-only workflow and making requirements accessible to non-developers.

---

## 1. Architecture Overview

### 1.1 Three-Tier Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  BROWSER (React 18 SPA)                                      │
│  ┌──────────┐ ┌──────────┐ ┌────────┐ ┌──────────────────┐  │
│  │ Document  │ │Traceability│ │Coverage│ │ Baseline Manager │  │
│  │ Editor    │ │ Matrix    │ │ Matrix │ │                  │  │
│  └─────┬────┘ └─────┬────┘ └───┬────┘ └────────┬─────────┘  │
│        └─────────────┴──────────┴───────────────┘            │
│                          │  REST / SSE                        │
├──────────────────────────┼───────────────────────────────────┤
│  NODE.JS BACKEND         │  (Express.js)                     │
│  ┌───────────┐  ┌────────┴────────┐  ┌────────────────────┐ │
│  │ REST API  │  │ Python Bridge   │  │ Git Integration    │ │
│  │ Router    │  │ (child_process) │  │ (simple-git)       │ │
│  └───────────┘  └────────┬────────┘  └────────────────────┘ │
├──────────────────────────┼───────────────────────────────────┤
│  DOORSTOP (Python)       │                                   │
│  ┌───────────┐  ┌────────┴────────┐  ┌────────────────────┐ │
│  │ doorstop  │  │ YAML Item Files │  │ .doorstop.yml      │ │
│  │ library   │  │ (per-directory) │  │ Config Files       │ │
│  └───────────┘  └─────────────────┘  └────────────────────┘ │
│                          │                                   │
│                     Git Repository                           │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18, Zustand, TailwindCSS | SPA with state management |
| **Rich Text** | TipTap (ProseMirror) | Markdown/rich-text requirement editing |
| **Visualization** | D3.js | Traceability graph, dependency diagrams |
| **Tables** | TanStack Table (React Table v8) | Sortable, filterable requirement tables |
| **Backend** | Node.js 20+, Express.js | REST API server |
| **Python Bridge** | `child_process.spawn` | Invoke Doorstop Python API via bridge scripts |
| **Git** | simple-git | Commit, branch, diff, log operations |
| **Database** | SQLite (better-sqlite3) | Caching, search index, baselines, user sessions |
| **Auth** | Passport.js (local + LDAP optional) | User authentication |
| **Real-time** | Server-Sent Events (SSE) | Live updates on concurrent edits |
| **Export** | ExcelJS, archiver | Excel export/import, ReqIF XML |

### 1.3 Doorstop Python Bridge

The Node.js backend does **not** reimplement Doorstop's logic. Instead, it delegates to Doorstop via a set of Python bridge scripts that use the `doorstop` library directly. Communication is through JSON over stdin/stdout.

**Bridge script pattern** (`/bridge/doorstop_bridge.py`):

```python
#!/usr/bin/env python3
"""
Doorstop Bridge — JSON-RPC-style interface for Node.js backend.
Accepts JSON commands on stdin, returns JSON results on stdout.
"""
import sys
import json
import doorstop

def handle_command(cmd):
    action = cmd.get("action")
    tree = doorstop.build(root=cmd.get("root", "."))

    if action == "list_documents":
        return [{"prefix": d.prefix, "path": str(d.path), "parent": str(d.parent) if d.parent else None,
                 "count": sum(1 for _ in d)} for d in tree.documents]

    elif action == "get_items":
        doc = tree.find_document(cmd["prefix"])
        items = []
        for item in doc:
            items.append({
                "uid": str(item.uid), "level": str(item.level),
                "text": item.text, "header": item.header or "",
                "active": item.active, "derived": item.derived,
                "normative": item.normative, "reviewed": item.reviewed,
                "links": [{"uid": str(l), "stamp": l.stamp} for l in item.links],
                "ref": item.ref or "",
                "extended": {k: item.get(k) for k in item.extended}
            })
        return items

    elif action == "add_item":
        doc = tree.find_document(cmd["prefix"])
        item = doc.add_item(level=cmd.get("level"), reorder=cmd.get("reorder", True))
        item.text = cmd.get("text", "")
        if cmd.get("header"): item.header = cmd["header"]
        for attr, val in cmd.get("extended", {}).items():
            item.set(attr, val)
        item.save()
        return {"uid": str(item.uid)}

    elif action == "edit_item":
        item = tree.find_item(cmd["uid"])
        for field in ["text", "header", "active", "derived", "normative", "level"]:
            if field in cmd: setattr(item, field, cmd[field])
        for attr, val in cmd.get("extended", {}).items():
            item.set(attr, val)
        item.save()
        return {"uid": str(item.uid), "status": "updated"}

    elif action == "delete_item":
        item = tree.find_item(cmd["uid"])
        item.delete()
        return {"uid": cmd["uid"], "status": "deleted"}

    elif action == "link_items":
        child = tree.find_item(cmd["child"])
        child.link(cmd["parent"])
        child.save()
        return {"child": cmd["child"], "parent": cmd["parent"], "status": "linked"}

    elif action == "unlink_items":
        child = tree.find_item(cmd["child"])
        child.unlink(cmd["parent"])
        child.save()
        return {"child": cmd["child"], "parent": cmd["parent"], "status": "unlinked"}

    elif action == "validate":
        issues = []
        for issue in tree.iter_issues():
            issues.append(str(issue))
        return {"valid": tree.validate(), "issues": issues}

    elif action == "review_item":
        item = tree.find_item(cmd["uid"])
        item.review()
        item.save()
        return {"uid": cmd["uid"], "status": "reviewed"}

    elif action == "get_tree":
        return {"root": tree.root, "documents": [
            {"prefix": d.prefix, "parent": str(d.parent) if d.parent else None}
            for d in tree.documents
        ]}

    elif action == "create_document":
        doc = tree.new_document(path=cmd["path"], prefix=cmd["prefix"],
                                parent=cmd.get("parent"), sep=cmd.get("sep", ""))
        return {"prefix": doc.prefix, "path": str(doc.path)}

    else:
        return {"error": f"Unknown action: {action}"}

if __name__ == "__main__":
    for line in sys.stdin:
        try:
            cmd = json.loads(line.strip())
            result = handle_command(cmd)
            print(json.dumps({"ok": True, "data": result}), flush=True)
        except Exception as e:
            print(json.dumps({"ok": False, "error": str(e)}), flush=True)
```

**Node.js bridge client** (`/src/services/doorstopBridge.js`):

```javascript
const { spawn } = require('child_process');
const readline = require('readline');

class DoorstopBridge {
  constructor(repoPath) {
    this.repoPath = repoPath;
    this.process = null;
    this.pending = new Map();
    this.requestId = 0;
  }

  async start() {
    this.process = spawn('python3', ['bridge/doorstop_bridge.py'], {
      cwd: this.repoPath,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    const rl = readline.createInterface({ input: this.process.stdout });
    rl.on('line', (line) => {
      try {
        const result = JSON.parse(line);
        const resolve = this.pending.get(this.requestId);
        if (resolve) { resolve(result); this.pending.delete(this.requestId); }
      } catch (e) { /* log parse error */ }
    });
  }

  async send(command) {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      this.pending.set(id, resolve);
      this.process.stdin.write(JSON.stringify({ ...command, root: this.repoPath }) + '\n');
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('Timeout')); } }, 30000);
    });
  }

  async listDocuments() { return this.send({ action: 'list_documents' }); }
  async getItems(prefix) { return this.send({ action: 'get_items', prefix }); }
  async addItem(prefix, data) { return this.send({ action: 'add_item', prefix, ...data }); }
  async editItem(uid, data) { return this.send({ action: 'edit_item', uid, ...data }); }
  async deleteItem(uid) { return this.send({ action: 'delete_item', uid }); }
  async linkItems(child, parent) { return this.send({ action: 'link_items', child, parent }); }
  async unlinkItems(child, parent) { return this.send({ action: 'unlink_items', child, parent }); }
  async validate() { return this.send({ action: 'validate' }); }
  async reviewItem(uid) { return this.send({ action: 'review_item', uid }); }
}
```

---

## 2. Doorstop Data Model Reference

Understanding Doorstop's file-based data model is critical for the bridge layer.

### 2.1 Repository Structure

```
project-root/
├── .doorstop.yml              # Root marker
├── reqs/
│   ├── .doorstop.yml          # Document config: prefix=REQ, parent=null, digits=3
│   ├── REQ001.yml             # Requirement item
│   ├── REQ002.yml
│   └── REQ003.yml
├── specs/
│   ├── .doorstop.yml          # Document config: prefix=SPC, parent=REQ
│   ├── SPC001.yml
│   └── SPC002.yml
├── tests/
│   ├── .doorstop.yml          # Document config: prefix=TST, parent=SPC
│   ├── TST001.yml
│   └── TST002.yml
└── assets/
    └── images/
```

### 2.2 Document Configuration (`.doorstop.yml`)

```yaml
settings:
  digits: 3
  prefix: REQ
  sep: ''          # Separator between prefix and number (e.g., '-' → REQ-001)
  parent: null     # null = root document; otherwise parent prefix
attributes:
  defaults:
    priority: medium
    status: draft
    type: functional
  publish:
    - priority
    - status
```

### 2.3 Item File (e.g., `REQ001.yml`)

```yaml
active: true
derived: false
header: 'System shall support user authentication'
level: 2.1
links:
- SPC001: null          # Link to child, null = not yet reviewed
- SPC002: tH4WaE8wJz... # Link with review fingerprint
normative: true
ref: 'src/auth/login.js'  # External file reference
reviewed: 9TcFUzsQWU...   # Item review fingerprint (null = unreviewed)
text: |
  The system **shall** provide user authentication via
  username/password or SSO integration with LDAP/SAML providers.

  Acceptance criteria:
  - Login form with validation
  - Session timeout after 30 minutes of inactivity
  - Password complexity enforcement
# Extended (custom) attributes:
priority: high
status: approved
rationale: 'Required for security compliance per ISO 27001'
owner: 'alice@example.com'
type: functional
```

### 2.4 Key Doorstop Concepts

| Concept | Description |
|---------|-------------|
| **Document** | A directory of YAML items sharing a prefix (e.g., `REQ`, `SPC`, `TST`) |
| **Item** | A single requirement/test case stored as a `.yml` file |
| **Tree** | The hierarchy of documents forming parent→child relationships |
| **Link** | A traceability link from a child item to a parent item |
| **Level** | Hierarchical numbering (e.g., `1.0`, `2.1`, `2.2`) for document structure |
| **Normative** | Whether the item is a binding requirement (vs. informational heading) |
| **Derived** | Requirement not directly traceable to a parent (exempt from link checks) |
| **Active** | Whether the item is included in validation and publishing |
| **Reviewed** | Fingerprint hash confirming the item has been reviewed in its current state |
| **Ref** | External reference to a source file or keyword in the codebase |
| **Extended Attributes** | Arbitrary custom key-value pairs beyond standard Doorstop fields |

---

## 3. REST API Design

### 3.1 Endpoints

All endpoints return JSON. Prefix: `/api/v1`.

#### Documents

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/documents` | List all documents in the tree |
| `GET` | `/documents/:prefix` | Get document metadata and configuration |
| `POST` | `/documents` | Create a new document |
| `PUT` | `/documents/:prefix` | Update document configuration |
| `DELETE` | `/documents/:prefix` | Delete a document and all items |
| `GET` | `/documents/:prefix/items` | List all items in a document (paginated, filterable) |

#### Items

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/items/:uid` | Get a single item by UID |
| `POST` | `/documents/:prefix/items` | Add a new item to a document |
| `PUT` | `/items/:uid` | Update an item's fields |
| `DELETE` | `/items/:uid` | Delete an item |
| `POST` | `/items/:uid/review` | Mark item as reviewed |
| `PUT` | `/items/:uid/level` | Reorder item (change level) |
| `POST` | `/items/batch` | Batch update multiple items |

#### Links (Traceability)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/items/:uid/links` | Get parent links for an item |
| `GET` | `/items/:uid/rlinks` | Get reverse (child) links for an item |
| `POST` | `/items/:uid/links` | Create a link from item to parent |
| `DELETE` | `/items/:uid/links/:parentUid` | Remove a link |
| `POST` | `/items/:uid/links/:parentUid/review` | Review a specific link |

#### Traceability

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/traceability` | Full traceability matrix (all docs) |
| `GET` | `/traceability/:parentPrefix/:childPrefix` | Matrix between two specific documents |
| `GET` | `/coverage/:prefix` | Coverage report for a document |
| `GET` | `/tree` | Get document tree hierarchy |

#### Validation

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/validate` | Validate entire tree |
| `GET` | `/validate/:prefix` | Validate a specific document |
| `GET` | `/items/:uid/issues` | Get validation issues for a specific item |

#### Search

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/search?q=...&prefix=...&type=...&status=...` | Full-text search with filters |
| `GET` | `/search/syntax` | Return supported search operators |

#### Baselines

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/baselines` | List all baselines |
| `POST` | `/baselines` | Create a new baseline (snapshot) |
| `GET` | `/baselines/:id` | Get baseline metadata |
| `GET` | `/baselines/:id/items` | Get frozen items in a baseline |
| `GET` | `/baselines/:id1/diff/:id2` | Diff between two baselines |
| `DELETE` | `/baselines/:id` | Delete a baseline |

#### Import / Export

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/export/:prefix?format=xlsx` | Export document to Excel/CSV/ReqIF |
| `POST` | `/import/:prefix` | Import from Excel/CSV/ReqIF (multipart upload) |
| `GET` | `/publish/:prefix?format=html` | Publish document as HTML/Markdown/LaTeX |

#### Git Operations

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/git/status` | Git status of the repository |
| `POST` | `/git/commit` | Commit current changes |
| `GET` | `/git/log` | Git log (paginated) |
| `GET` | `/git/diff` | Uncommitted diff |
| `GET` | `/git/branches` | List branches |
| `POST` | `/git/checkout` | Switch branch |

#### SSE (Real-time Updates)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/events` | SSE stream for live item changes, validation results, import progress |

### 3.2 Query Parameters for Item Listing

```
GET /api/v1/documents/REQ/items?page=1&limit=50&sort=level&order=asc
    &filter[status]=approved
    &filter[priority]=high,critical
    &filter[active]=true
    &filter[reviewed]=false
    &search=authentication
```

### 3.3 SSE Event Format

```
event: item_updated
data: {"uid":"REQ001","fields":["text","status"],"user":"alice","timestamp":"2026-03-19T10:30:00Z"}

event: validation_complete
data: {"valid":false,"issueCount":3,"prefix":"REQ"}

event: import_progress
data: {"phase":"parsing","current":45,"total":120,"prefix":"SPC"}

event: baseline_created
data: {"id":"bl-20260319","name":"Release 2.0 Freeze","itemCount":245}
```

---

## 4. Frontend UI Specification

The UI is inspired by Requirement Yogi's Data Center edition. Use a **dark theme** as the default with an optional light theme toggle.

### 4.1 Global Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  TOP NAV BAR                                                     │
│  [Logo] [Documents ▼] [Search...___________] [Validate] [⚙ Git] │
├────────────┬────────────────────────────────────────────────────┤
│  LEFT      │  MAIN CONTENT AREA                                  │
│  SIDEBAR   │                                                     │
│            │  Renders one of:                                    │
│  Document  │  • Document View (item table + editor)              │
│  Tree      │  • Traceability Matrix                              │
│  ────────  │  • Coverage / Dependency Matrix                     │
│  REQ (45)  │  • Baseline Manager                                 │
│  ├─SPC(32) │  • Search Results                                   │
│  └─TST(28) │  • Settings / Admin                                 │
│            │  • Import / Export wizard                            │
│  ────────  │                                                     │
│  Baselines │                                                     │
│  [v1.0]    │                                                     │
│  [v2.0]    │                                                     │
│            │                                                     │
│  Quick     │                                                     │
│  Filters   │                                                     │
│  [Status]  │                                                     │
│  [Priority]│                                                     │
│  [Type]    │                                                     │
└────────────┴────────────────────────────────────────────────────┘
```

### 4.2 Document View (Primary View)

This is the main working view, similar to Requirement Yogi's space-level requirement list.

#### 4.2.1 Item Table

A paginated, sortable, filterable table displaying all items in a document:

| Column | Description | Sortable | Filterable |
|--------|-------------|----------|------------|
| **UID** | Item identifier (e.g., `REQ001`). Clickable → opens editor panel. | Yes | Yes (text) |
| **Level** | Hierarchical level (e.g., `2.1`). Indent reflects depth. | Yes | No |
| **Header** | Item heading/title. Rendered as bold for heading-level items. | Yes | Yes (text) |
| **Text** | Truncated requirement text (first 120 chars). Hover → tooltip. | No | Yes (full-text) |
| **Status** | Custom attribute badge (Draft / Approved / Deprecated). Color-coded. | Yes | Yes (multi-select) |
| **Priority** | Custom attribute badge (Low / Medium / High / Critical). | Yes | Yes (multi-select) |
| **Links ↑** | Count of parent links. Click → popover showing linked parent UIDs. | Yes | Yes (has/missing) |
| **Links ↓** | Count of child (reverse) links. Click → popover showing children. | Yes | Yes (has/missing) |
| **Reviewed** | ✅ / ⚠️ / ❌ icon indicating review state. | Yes | Yes (reviewed/unreviewed/suspect) |
| **Actions** | `[Edit]` `[Link]` `[Review]` `[Delete]` icon buttons. | No | No |

**Heading rows**: Items with level ending in `.0` and `normative: false` render as section headings — full-width, darker background, larger font, no action buttons.

**Inline editing**: Double-click any editable cell (header, text, status, priority) to edit inline. `Esc` cancels, `Tab` moves to next cell, `Enter` saves.

**Row coloring**:
- Unreviewed items: Subtle amber left-border.
- Suspect links (parent changed since review): Subtle red left-border.
- Inactive items: Grayed out with strikethrough on UID.
- Derived items: Italic UID with `[D]` badge.

**Drag-and-drop reorder**: Grab handle on the left edge of each row allows reordering items (updates `level` values).

#### 4.2.2 Item Detail / Editor Panel

Clicking an item UID opens a **slide-out panel** on the right (60% width) or a full-page editor:

```
┌─────────────────────────────────────────────────────────────┐
│  REQ001                                              [✕ Close]│
│  Level: 2.1    Status: [Approved ▼]    Priority: [High ▼]   │
├─────────────────────────────────────────────────────────────┤
│  HEADER                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ System shall support user authentication               ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  TEXT (Markdown)                                              │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ [B] [I] [H1] [H2] [•] [1.] [Link] [Code] [Table]     ││
│  │─────────────────────────────────────────────────────────││
│  │ The system **shall** provide user authentication via    ││
│  │ username/password or SSO integration with LDAP/SAML     ││
│  │ providers.                                              ││
│  │                                                         ││
│  │ Acceptance criteria:                                    ││
│  │ - Login form with validation                            ││
│  │ - Session timeout after 30 minutes of inactivity        ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  ┌─ ATTRIBUTES ────────────────────────────────────────────┐│
│  │ Active: [✓]   Derived: [✗]   Normative: [✓]            ││
│  │ Ref: src/auth/login.js  [Browse...]                     ││
│  │ Owner: alice@example.com                                ││
│  │ Rationale: Required for ISO 27001 compliance            ││
│  │ [+ Add Custom Attribute]                                ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  ┌─ PARENT LINKS (Traces To) ─────────────────────────────┐│
│  │ No parent (root document)                               ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  ┌─ CHILD LINKS (Traced From) ────────────────────────────┐│
│  │ • SPC001 — "Login module design"            [✓ Review]  ││
│  │ • SPC002 — "SSO integration spec"           [⚠ Suspect] ││
│  │ [+ Add Link to Child...]                                ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  ┌─ HISTORY ──────────────────────────────────────────────┐│
│  │ 2026-03-19 alice  Changed status to Approved            ││
│  │ 2026-03-15 bob    Updated text (diff available)         ││
│  │ 2026-03-10 alice  Created item                          ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  [Save]  [Review ✓]  [Delete 🗑]  [Revert]                  │
└─────────────────────────────────────────────────────────────┘
```

**Rich-text editor** (TipTap): Supports Markdown rendering with a WYSIWYG toolbar. Content is stored as Markdown in the YAML `text` field. Supports tables, code blocks, images (stored in `assets/`), and PlantUML diagrams (rendered via server-side PlantUML call).

**Link management**: The "Add Link" dialog shows a searchable dropdown of items from parent/child documents. Type-ahead search by UID or header text. Shows the target item's text preview on selection.

### 4.3 Traceability Matrix

Modeled after Requirement Yogi's traceability matrix feature.

#### 4.3.1 Matrix View

A cross-document table showing trace relationships between a parent document and a child document:

```
                  ┌──────────────────────────────────────────────┐
                  │              Parent: REQ                       │
                  │  REQ001   REQ002   REQ003   REQ004   REQ005   │
┌────────────────┼──────────────────────────────────────────────┤
│ Child: SPC     │                                               │
│ SPC001         │    ●                                          │
│ SPC002         │    ●        ●                                 │
│ SPC003         │                      ●                        │
│ SPC004         │             ●                  ●              │
│ SPC005         │                                        ●      │
│ SPC006         │                                               │ ← ORPHAN (no parent link)
└────────────────┴──────────────────────────────────────────────┘
                                                   ↑
                                            REQ004 = uncovered
```

**Cell states**:
- `●` (filled circle, green): Active reviewed link
- `◐` (half circle, amber): Suspect link (parent changed)
- `○` (hollow circle, gray): Link exists but unreviewed
- Empty: No link

**Row/column highlighting**:
- **Red row** (bottom label): Child item with no parent links (orphan)
- **Red column** (right label): Parent item with no child links (uncovered)
- Hover a cell to show a tooltip with both items' headers and link status

**Interactions**:
- Click a cell to create/remove a link
- Click a row/column header to navigate to that item's editor
- Use dropdown selectors to pick which parent/child document pair to display
- Export the matrix as Excel

#### 4.3.2 Coverage Statistics Bar

Above the matrix, show a coverage summary:

```
┌──────────────────────────────────────────────────────────────┐
│  Coverage: SPC → REQ                                         │
│  Parent Items: 42 total │ 38 covered (90.5%) │ 4 uncovered   │
│  Child Items:  35 total │ 33 linked  (94.3%) │ 2 orphans     │
│  Links: 48 total │ 40 reviewed (83.3%) │ 5 suspect │ 3 new   │
│  ████████████████████████████████████░░░░ 90.5% coverage      │
└──────────────────────────────────────────────────────────────┘
```

### 4.4 Dependency Matrix / Graph

A D3.js-powered interactive visualization showing the full document tree and item-level trace links.

#### 4.4.1 Tree Graph (Force-Directed or Hierarchical)

```
         ┌─────────┐
         │   REQ   │  (root)
         │ 42 items│
         └────┬────┘
        ┌─────┴─────┐
   ┌────┴───┐  ┌────┴───┐
   │  SPC   │  │  DES   │
   │35 items│  │28 items│
   └────┬───┘  └────┬───┘
   ┌────┴───┐  ┌────┴───┐
   │  TST   │  │  IMP   │
   │45 items│  │22 items│
   └────────┘  └────────┘
```

Clicking a document node expands it to show individual items with their links as edges. Color-code edges by review status.

#### 4.4.2 Item-Level Trace Path

Select any item to highlight its full trace chain from root requirement down to implementation/test. Show the path in a breadcrumb:

```
REQ003 → SPC007 → TST012
"User auth" → "Login module" → "Test login flow"
```

### 4.5 Baseline Manager

Baselines freeze a snapshot of all requirements at a point in time, stored in SQLite.

#### 4.5.1 Baseline List View

```
┌──────────────────────────────────────────────────────────────┐
│  BASELINES                                    [+ New Baseline]│
├──────────────────────────────────────────────────────────────┤
│  Name               Date          Items   Created By          │
│  ─────────────────────────────────────────────────────────── │
│  v2.0-release       2026-03-15    245     alice              │
│  v1.5-patch         2026-02-01    230     bob                │
│  v1.0-initial       2025-12-01    180     alice              │
│                                                              │
│  [Compare: v1.5-patch ▼] vs [v2.0-release ▼]  [View Diff]   │
└──────────────────────────────────────────────────────────────┘
```

#### 4.5.2 Baseline Diff View

Compare two baselines side-by-side:

```
┌──────────────────────────────┬───────────────────────────────┐
│  v1.5-patch (230 items)      │  v2.0-release (245 items)     │
├──────────────────────────────┼───────────────────────────────┤
│  + 15 items added            │  - 0 items removed            │
│  ~ 12 items modified         │  = 218 items unchanged        │
├──────────────────────────────┼───────────────────────────────┤
│  REQ033 (modified)           │  REQ033 (modified)            │
│  "Timeout shall be 30 min"   │  "Timeout shall be 15 min"    │
│  Status: Draft               │  Status: Approved             │
├──────────────────────────────┤───────────────────────────────┤
│  (not present)               │  REQ046 (added)               │
│                              │  "System shall support MFA"   │
└──────────────────────────────┴───────────────────────────────┘
```

### 4.6 Search & Reports

#### 4.6.1 Global Search

The search bar supports Requirement Yogi-style syntax:

| Syntax | Example | Description |
|--------|---------|-------------|
| Plain text | `authentication` | Full-text search across UID, header, text |
| UID prefix | `REQ*` | All items in REQ document |
| Exact UID | `REQ001` | Navigate directly to item |
| Field filter | `status:approved` | Filter by extended attribute |
| Combined | `priority:high status:draft REQ*` | Multiple filters |
| Unlinked | `links:none` | Items with no parent links |
| Suspect | `links:suspect` | Items with suspect links |
| Unreviewed | `reviewed:false` | Unreviewed items |
| Negation | `-status:deprecated` | Exclude items matching filter |

#### 4.6.2 Report Generator (RY Reports Equivalent)

Generate configurable tables/reports from requirements:

```
┌──────────────────────────────────────────────────────────────┐
│  REPORT BUILDER                                               │
│  ─────────────────────────────────────────────────────────── │
│  Source: [REQ ▼]  Filter: [status:approved priority:high]    │
│                                                              │
│  Columns:                                                    │
│  [✓] UID  [✓] Header  [✓] Status  [✓] Priority              │
│  [✓] Owner  [ ] Text  [✓] Child Links  [ ] Reviewed         │
│                                                              │
│  Group by: [Priority ▼]    Sort by: [Level ▼] [Asc ▼]       │
│                                                              │
│  [Preview]  [Export Excel]  [Export CSV]  [Save Report]      │
└──────────────────────────────────────────────────────────────┘
```

### 4.7 Import / Export Wizard

#### 4.7.1 Excel Import (Requirement Yogi Excel Loop)

Step-by-step wizard:

1. **Upload**: Drag-and-drop `.xlsx` / `.csv` file
2. **Column Mapping**: Map spreadsheet columns to Doorstop fields (UID, header, text, level, extended attributes). Auto-detect common column names.
3. **Preview**: Show a table of items to be created/updated. Highlight conflicts (UID already exists → update vs. skip).
4. **Options**: Choose `Create new` / `Update existing` / `Skip duplicates`
5. **Execute**: Progress bar via SSE. Summary of items created/updated/skipped.

#### 4.7.2 ReqIF Import/Export

Support Requirements Interchange Format (ReqIF/RIF) XML:

- **Export**: Convert Doorstop items to ReqIF `<SPEC-OBJECT>` elements with `<ATTRIBUTE-VALUE>` mappings. Generate `<SPEC-RELATION>` for links. Output as `.reqif` or `.reqifz` (ZIP).
- **Import**: Parse ReqIF XML, map `<SPEC-TYPE>` attributes to Doorstop fields, create items. Show a mapping dialog for unmapped attributes.

#### 4.7.3 Word Import

Allow importing structured requirements from `.docx` files:

- Parse headings as item headers/levels
- Parse paragraphs as item text
- Detect requirement patterns (e.g., "The system shall...")
- Preview before import

### 4.8 Git Integration Panel

A collapsible panel accessible from the top navigation:

```
┌──────────────────────────────────────────────────────────────┐
│  GIT STATUS                                           [↻ Refresh]│
│  Branch: main │ 3 files changed │ 0 conflicts                │
├──────────────────────────────────────────────────────────────┤
│  Modified:                                                    │
│    reqs/REQ001.yml  (text changed)                           │
│    reqs/REQ015.yml  (new item)                               │
│    specs/SPC003.yml (link added)                             │
│                                                              │
│  Commit message: [________________________________]          │
│  [Commit]  [Discard Changes]  [View Diff]                    │
├──────────────────────────────────────────────────────────────┤
│  RECENT COMMITS                                               │
│  a3f2c1d  2026-03-19  alice  "Updated auth requirements"     │
│  b7e9f3a  2026-03-18  bob    "Added MFA specs"               │
│  c1d4e5f  2026-03-17  alice  "Initial requirements import"   │
└──────────────────────────────────────────────────────────────┘
```

### 4.9 Settings / Admin Page

| Section | Settings |
|---------|----------|
| **Repository** | Path to Doorstop repo, auto-detect on startup |
| **Custom Attributes** | Define global extended attributes (name, type, allowed values, default) |
| **Requirement Types** | Define types (Functional, Non-Functional, Constraint, Interface) with color/icon |
| **Key Suggestions** | Configure auto-increment pattern per document prefix |
| **Users** | Manage users (local auth) or configure LDAP/SAML connection |
| **Theme** | Dark / Light / System toggle |
| **Notifications** | Enable/disable SSE notifications for concurrent edits |

---

## 5. Baseline Implementation (SQLite Schema)

Since Doorstop doesn't natively support baselines, implement them in SQLite:

```sql
CREATE TABLE baselines (
    id          TEXT PRIMARY KEY,     -- e.g., 'bl-20260319-v2'
    name        TEXT NOT NULL,
    description TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by  TEXT NOT NULL,
    git_commit  TEXT,                 -- SHA of the git commit at baseline time
    item_count  INTEGER DEFAULT 0
);

CREATE TABLE baseline_items (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    baseline_id     TEXT NOT NULL REFERENCES baselines(id) ON DELETE CASCADE,
    uid             TEXT NOT NULL,     -- e.g., 'REQ001'
    prefix          TEXT NOT NULL,     -- e.g., 'REQ'
    level           TEXT,
    header          TEXT,
    text            TEXT,
    active          BOOLEAN DEFAULT 1,
    derived         BOOLEAN DEFAULT 0,
    normative       BOOLEAN DEFAULT 1,
    reviewed        TEXT,
    ref             TEXT,
    links_json      TEXT,             -- JSON array of link UIDs
    extended_json   TEXT,             -- JSON object of custom attributes
    yaml_snapshot   TEXT,             -- Full YAML content (canonical snapshot)
    UNIQUE(baseline_id, uid)
);

CREATE TABLE baseline_links (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    baseline_id     TEXT NOT NULL REFERENCES baselines(id) ON DELETE CASCADE,
    child_uid       TEXT NOT NULL,
    parent_uid      TEXT NOT NULL,
    stamp           TEXT,             -- Review fingerprint
    UNIQUE(baseline_id, child_uid, parent_uid)
);

-- Search index for full-text queries
CREATE VIRTUAL TABLE items_fts USING fts5(
    uid, prefix, header, text, extended_text,
    content='', content_rowid=''
);

-- User sessions
CREATE TABLE users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    username    TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    display_name TEXT,
    email       TEXT,
    role        TEXT DEFAULT 'editor',  -- 'admin', 'editor', 'viewer'
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP,
    user_id     INTEGER REFERENCES users(id),
    action      TEXT NOT NULL,          -- 'create', 'update', 'delete', 'link', 'unlink', 'review', 'baseline'
    item_uid    TEXT,
    details_json TEXT                   -- JSON with before/after values
);
```

---

## 6. Key Feature Implementation Notes

### 6.1 Requirement Key Suggestion (RY-style)

When adding a new item, auto-suggest the next UID based on the document's pattern:

```javascript
// Server-side: analyze existing UIDs to determine next available
async function suggestNextKey(prefix) {
  const items = await bridge.getItems(prefix);
  const numbers = items.map(i => parseInt(i.uid.replace(prefix, ''), 10)).filter(n => !isNaN(n));
  const maxNum = Math.max(0, ...numbers);
  const digits = getDocumentConfig(prefix).digits || 3;
  return `${prefix}${String(maxNum + 1).padStart(digits, '0')}`;
}
```

### 6.2 Suspect Link Detection

A link is "suspect" when the parent item has been modified since the link was last reviewed. Doorstop tracks this via fingerprint stamps on links:

```javascript
// In the Python bridge, check link stamps
function isLinkSuspect(link, parentItem) {
  if (!link.stamp) return true;  // Never reviewed
  return link.stamp !== parentItem.reviewed;  // Fingerprint mismatch
}
```

### 6.3 Real-time Collaboration via SSE

The backend maintains an SSE connection pool. When any client modifies an item:

1. The change is persisted via the Doorstop bridge
2. An SSE event is broadcast to all other connected clients
3. The frontend updates the affected rows/cells in real-time
4. If another user is editing the same item, show a warning banner

```javascript
// Backend SSE manager
class SSEManager {
  constructor() { this.clients = new Map(); }

  addClient(userId, res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
    this.clients.set(userId, res);
    res.on('close', () => this.clients.delete(userId));
  }

  broadcast(event, data, excludeUser) {
    for (const [userId, res] of this.clients) {
      if (userId !== excludeUser) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    }
  }
}
```

### 6.4 Validation Indicator

Run validation periodically (or on-demand) and display a global indicator in the top navigation:

- **Green** ✅: All items valid, all links reviewed
- **Amber** ⚠️: Some warnings (unreviewed items, missing non-critical links)
- **Red** ❌: Validation errors (broken links, orphan items in non-root docs)

Clicking the indicator opens a validation report panel with categorized issues.

### 6.5 Extended Attributes as Requirement Yogi "Properties"

Map Requirement Yogi's concept of "properties" and "external properties" to Doorstop's extended attributes:

| RY Concept | Doorstop Mapping |
|------------|-----------------|
| Requirement Key | Item UID (prefix + number) |
| Inline Property (text) | `text` field |
| Requirement Type | Extended attribute `type` with configured values |
| Dependencies | Doorstop links (parent/child) |
| Estimates | Extended attribute `estimate` (numeric) |
| External Properties | Extended attributes with any key/value |
| Jira Link | Extended attribute `jira_key` (e.g., `PROJ-123`) |

---

## 7. Non-Functional Requirements

| Requirement | Target |
|-------------|--------|
| **Startup time** | < 3 seconds for repos with < 1000 items |
| **Item load** | < 500ms to render a 200-item document table |
| **Search latency** | < 200ms using FTS5 index |
| **Matrix render** | < 2 seconds for 200×200 matrix |
| **Concurrent users** | Support 10+ simultaneous editors via SSE |
| **Max items** | Tested with up to 10,000 items across all documents |
| **Export** | < 10 seconds for 1000-item Excel export |
| **Import** | < 30 seconds for 500-item Excel import with progress |
| **Browser support** | Chrome, Firefox, Edge (latest 2 versions) |
| **Accessibility** | WCAG 2.1 AA keyboard navigation for all primary actions |

---

## 8. Project Structure

```
doorstop-web/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── .env.example                  # REPO_PATH, PORT, SECRET_KEY, PYTHON_PATH
│
├── bridge/
│   ├── doorstop_bridge.py        # Main bridge script
│   ├── requirements.txt          # doorstop, pyyaml
│   └── test_bridge.py            # Bridge unit tests
│
├── src/
│   ├── server/
│   │   ├── index.ts              # Express app entry point
│   │   ├── routes/
│   │   │   ├── documents.ts      # /api/v1/documents/*
│   │   │   ├── items.ts          # /api/v1/items/*
│   │   │   ├── links.ts          # /api/v1/items/*/links
│   │   │   ├── traceability.ts   # /api/v1/traceability/*
│   │   │   ├── baselines.ts      # /api/v1/baselines/*
│   │   │   ├── search.ts         # /api/v1/search
│   │   │   ├── importExport.ts   # /api/v1/import/*, /api/v1/export/*
│   │   │   ├── git.ts            # /api/v1/git/*
│   │   │   ├── validate.ts       # /api/v1/validate/*
│   │   │   └── events.ts         # /api/v1/events (SSE)
│   │   ├── services/
│   │   │   ├── doorstopBridge.ts  # Python bridge client
│   │   │   ├── gitService.ts      # simple-git wrapper
│   │   │   ├── baselineService.ts # SQLite baseline operations
│   │   │   ├── searchService.ts   # FTS5 indexing & queries
│   │   │   ├── importService.ts   # Excel/ReqIF/Word import
│   │   │   ├── exportService.ts   # Excel/ReqIF/HTML export
│   │   │   ├── sseManager.ts      # SSE connection pool
│   │   │   └── auditService.ts    # Audit logging
│   │   ├── middleware/
│   │   │   ├── auth.ts            # Passport.js authentication
│   │   │   ├── validation.ts      # Request validation (Zod)
│   │   │   └── errorHandler.ts    # Global error handler
│   │   └── db/
│   │       ├── schema.sql         # SQLite schema
│   │       └── database.ts        # better-sqlite3 connection
│   │
│   └── client/
│       ├── index.html
│       ├── main.tsx               # React entry point
│       ├── App.tsx                # Router + layout
│       ├── stores/
│       │   ├── documentStore.ts   # Zustand store for documents/items
│       │   ├── uiStore.ts         # Theme, sidebar, panel state
│       │   └── authStore.ts       # Auth state
│       ├── components/
│       │   ├── layout/
│       │   │   ├── TopNav.tsx
│       │   │   ├── Sidebar.tsx
│       │   │   └── MainContent.tsx
│       │   ├── documents/
│       │   │   ├── DocumentTree.tsx
│       │   │   ├── ItemTable.tsx        # TanStack Table
│       │   │   ├── ItemRow.tsx
│       │   │   ├── ItemEditor.tsx       # Slide-out editor panel
│       │   │   ├── RichTextEditor.tsx   # TipTap wrapper
│       │   │   ├── InlineEdit.tsx       # Inline cell editing
│       │   │   └── LinkManager.tsx      # Add/remove/review links
│       │   ├── traceability/
│       │   │   ├── TraceMatrix.tsx      # Matrix grid
│       │   │   ├── MatrixCell.tsx       # Individual link cell
│       │   │   ├── CoverageBar.tsx      # Coverage statistics
│       │   │   └── TraceGraph.tsx       # D3.js dependency graph
│       │   ├── baselines/
│       │   │   ├── BaselineList.tsx
│       │   │   ├── BaselineCreate.tsx
│       │   │   └── BaselineDiff.tsx
│       │   ├── search/
│       │   │   ├── SearchBar.tsx
│       │   │   ├── SearchResults.tsx
│       │   │   └── ReportBuilder.tsx
│       │   ├── importExport/
│       │   │   ├── ImportWizard.tsx
│       │   │   ├── ColumnMapper.tsx
│       │   │   ├── ImportPreview.tsx
│       │   │   └── ExportDialog.tsx
│       │   ├── git/
│       │   │   ├── GitPanel.tsx
│       │   │   ├── CommitDialog.tsx
│       │   │   └── DiffViewer.tsx
│       │   ├── validation/
│       │   │   ├── ValidationBadge.tsx
│       │   │   └── IssueList.tsx
│       │   └── common/
│       │       ├── Badge.tsx
│       │       ├── Modal.tsx
│       │       ├── Tooltip.tsx
│       │       ├── ProgressBar.tsx
│       │       └── ConfirmDialog.tsx
│       ├── hooks/
│       │   ├── useSSE.ts          # SSE event listener hook
│       │   ├── useDebounce.ts
│       │   └── useKeyboard.ts    # Keyboard shortcuts
│       ├── api/
│       │   └── client.ts          # Axios/fetch wrapper for all API calls
│       └── styles/
│           └── globals.css        # Tailwind base + dark theme CSS vars
│
├── tests/
│   ├── server/                    # Vitest server tests
│   ├── client/                    # Vitest + Testing Library
│   └── e2e/                       # Playwright end-to-end tests
│
├── docker/
│   ├── Dockerfile                 # Multi-stage: Python + Node.js
│   └── docker-compose.yml         # App + optional Git server
│
└── docs/
    ├── API.md                     # Full API reference
    ├── DEPLOYMENT.md              # Deployment guide
    └── ARCHITECTURE.md            # Architecture decision records
```

---

## 9. Deployment

### 9.1 Docker

```dockerfile
FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM python:3.11-slim
RUN pip install doorstop
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y nodejs git
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY bridge/ ./bridge/
COPY package.json ./

ENV REPO_PATH=/data/requirements
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/server/index.js"]
```

### 9.2 docker-compose.yml

```yaml
version: '3.8'
services:
  doorstop-web:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./requirements-repo:/data/requirements   # Mount your Git repo
      - app-data:/app/data                        # SQLite database
    environment:
      - REPO_PATH=/data/requirements
      - SECRET_KEY=change-me-in-production
      - NODE_ENV=production
    restart: unless-stopped

volumes:
  app-data:
```

### 9.3 Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `REPO_PATH` | `.` | Path to the Git repository containing Doorstop documents |
| `PORT` | `3000` | HTTP port |
| `SECRET_KEY` | (required) | Session/JWT secret |
| `PYTHON_PATH` | `python3` | Path to Python interpreter |
| `DB_PATH` | `./data/doorstop-web.db` | SQLite database file |
| `LOG_LEVEL` | `info` | Logging level |
| `AUTH_MODE` | `local` | `local` or `ldap` |
| `LDAP_URL` | — | LDAP server URL (if AUTH_MODE=ldap) |

---

## 10. Development Setup

```bash
# 1. Clone this repo
git clone https://github.com/your-org/doorstop-web.git
cd doorstop-web

# 2. Install Node.js dependencies
npm install

# 3. Install Python dependencies
pip install doorstop

# 4. Initialize a sample Doorstop repo (or point to existing one)
mkdir -p sample-repo && cd sample-repo && git init
doorstop create REQ ./reqs
doorstop create SPC ./specs --parent REQ
doorstop create TST ./tests --parent SPC
# Add sample items
doorstop add REQ && doorstop add REQ && doorstop add REQ
doorstop add SPC && doorstop add SPC
doorstop add TST
cd ..

# 5. Configure environment
cp .env.example .env
# Edit .env: set REPO_PATH=./sample-repo

# 6. Initialize SQLite database
npm run db:init

# 7. Start development server (concurrent frontend + backend)
npm run dev
# Frontend: http://localhost:5173 (Vite dev server)
# Backend:  http://localhost:3000 (Express API)
```

---

## 11. Acceptance Criteria

### Phase 1 — Core (MVP)
- [ ] Connect to a Doorstop repository and list all documents in the sidebar
- [ ] Display items in a sortable, paginated table with level-based indentation
- [ ] Create, edit, and delete items via the UI (persisted to YAML files)
- [ ] Rich-text Markdown editor for item text (TipTap)
- [ ] Create and remove traceability links between items
- [ ] Mark items and links as reviewed
- [ ] Global full-text search across all documents
- [ ] Validation status indicator with issue listing
- [ ] Dark theme UI

### Phase 2 — Traceability & Baselines
- [ ] Traceability matrix view (parent × child grid)
- [ ] Coverage statistics with progress bars
- [ ] D3.js dependency graph visualization
- [ ] Baseline creation (snapshot to SQLite)
- [ ] Baseline diff view (side-by-side comparison)
- [ ] Suspect link detection and visual indicators

### Phase 3 — Import/Export & Collaboration
- [ ] Excel export (per document or filtered)
- [ ] Excel import with column mapping wizard
- [ ] ReqIF export/import
- [ ] Word document import
- [ ] SSE-based real-time updates for concurrent editing
- [ ] Git commit/status panel
- [ ] Audit log viewer

### Phase 4 — Advanced
- [ ] Custom report builder with configurable columns and filters
- [ ] User authentication (local + LDAP)
- [ ] Role-based access control (admin / editor / viewer)
- [ ] Keyboard shortcuts (Ctrl+N new item, Ctrl+S save, Ctrl+K search)
- [ ] Print-friendly published document output (HTML/PDF)
- [ ] API documentation (OpenAPI/Swagger)
- [ ] Docker deployment with pre-built image

---

## 12. Design Language

### Color Palette (Dark Theme)

| Token | Hex | Usage |
|-------|-----|-------|
| `--bg-primary` | `#0F1419` | Main background |
| `--bg-secondary` | `#1A2332` | Sidebar, panels |
| `--bg-tertiary` | `#243044` | Cards, table rows (alt) |
| `--bg-hover` | `#2D3F56` | Hover states |
| `--text-primary` | `#E8EAED` | Primary text |
| `--text-secondary` | `#9AA0A6` | Secondary/muted text |
| `--accent-blue` | `#4A9EFF` | Links, primary actions |
| `--accent-teal` | `#2DD4BF` | Success, reviewed |
| `--accent-amber` | `#FBBF24` | Warnings, suspect |
| `--accent-red` | `#F87171` | Errors, orphans, delete |
| `--accent-purple` | `#A78BFA` | Baselines, special |
| `--border` | `#2D3F56` | Borders, dividers |

### Typography

| Element | Font | Size | Weight |
|---------|------|------|--------|
| Headings | Inter | 18–24px | 600 |
| Body | Inter | 14px | 400 |
| Table cells | Inter | 13px | 400 |
| Code/UID | JetBrains Mono | 13px | 500 |
| Badges | Inter | 11px | 600 |

### Component Style Guide

- **Badges**: Pill-shaped, semi-transparent background matching status color. E.g., `Approved` → green bg, `Draft` → gray bg, `Deprecated` → red bg.
- **Buttons**: Primary → filled accent-blue. Secondary → outlined. Destructive → filled accent-red.
- **Tables**: Alternating row colors (`bg-primary` / `bg-tertiary`). Sticky header. Hover highlight.
- **Panels**: Rounded corners (8px). Subtle drop shadow. Slide-in animation (200ms ease).
- **Icons**: Lucide React icon set throughout.

---

*End of Coding Prompt Specification*
