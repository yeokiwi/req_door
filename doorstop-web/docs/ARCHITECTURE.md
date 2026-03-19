# Architecture Decision Records

## Overview

Doorstop Web is a three-tier web application:
1. **Browser** (React 18 SPA)
2. **Node.js Backend** (Express.js REST API)
3. **Doorstop** (Python library via bridge process)

## Key Decisions

### ADR-001: Python Bridge via child_process
We use `child_process.spawn` to communicate with the Doorstop Python library via JSON over stdin/stdout. This avoids reimplementing Doorstop's validation and file management logic in Node.js, ensuring 100% compatibility with the Doorstop data format.

### ADR-002: SQLite for Baselines
Doorstop has no native baseline support. We store baseline snapshots in SQLite using `better-sqlite3` (synchronous API). This provides fast reads and atomic writes without an external database dependency.

### ADR-003: Server-Sent Events for Real-time Updates
SSE (one-way streaming from server to client) is sufficient for the collaborative editing use case. When a user edits an item, the server broadcasts the change to all other connected clients, who then refetch the affected data.

### ADR-004: TipTap for Rich Text
TipTap (built on ProseMirror) provides WYSIWYG editing while storing content as Markdown text in Doorstop's YAML files. This preserves compatibility with the Doorstop CLI.

### ADR-005: TanStack Table for Item Lists
TanStack Table v8 provides efficient virtualization, sorting, and filtering for large requirement tables without requiring a paid grid component.

### ADR-006: Dark Theme First
The dark theme matches the aesthetic of modern developer tools (VS Code, GitHub dark mode) that the target users are familiar with. A light theme toggle is provided for accessibility.
