import { getDb } from '../db/database.js';
import { getBridge, DoorstopItem } from './doorstopBridge.js';
import { getCurrentCommit } from './gitService.js';
import { v4 as uuidv4 } from 'uuid';

export interface Baseline {
  id: string;
  name: string;
  description: string;
  created_at: string;
  created_by: string;
  git_commit: string;
  item_count: number;
}

export interface BaselineItem {
  uid: string;
  prefix: string;
  level: string;
  header: string;
  text: string;
  active: boolean;
  derived: boolean;
  normative: boolean;
  reviewed: string | null;
  ref: string;
  links: Array<{ uid: string; stamp: string | null }>;
  extended: Record<string, unknown>;
}

export async function listBaselines(): Promise<Baseline[]> {
  const db = getDb();
  return db.prepare('SELECT * FROM baselines ORDER BY created_at DESC').all() as Baseline[];
}

export async function getBaseline(id: string): Promise<Baseline | undefined> {
  const db = getDb();
  return db.prepare('SELECT * FROM baselines WHERE id = ?').get(id) as Baseline | undefined;
}

export async function createBaseline(name: string, description: string, createdBy: string): Promise<Baseline> {
  const db = getDb();
  const bridge = getBridge();
  const id = `bl-${Date.now()}-${uuidv4().slice(0, 8)}`;
  const gitCommit = await getCurrentCommit().catch(() => '');

  // Get all documents and their items
  const docsResult = await bridge.listDocuments();
  if (!docsResult.ok || !docsResult.data) {
    throw new Error('Failed to list documents: ' + docsResult.error);
  }

  const insertBaseline = db.prepare(
    'INSERT INTO baselines (id, name, description, created_by, git_commit) VALUES (?, ?, ?, ?, ?)'
  );
  const insertItem = db.prepare(`
    INSERT INTO baseline_items (baseline_id, uid, prefix, level, header, text, active, derived, normative, reviewed, ref, links_json, extended_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateCount = db.prepare('UPDATE baselines SET item_count = ? WHERE id = ?');

  insertBaseline.run(id, name, description, createdBy, gitCommit);

  let totalItems = 0;
  const insertAll = db.transaction(() => {
    for (const doc of docsResult.data!) {
      // We'll fetch items synchronously via a separate bridge call pattern
      // For baseline, we use a synchronous approach by pre-fetching
    }
  });

  // Fetch all items from all documents
  for (const doc of docsResult.data) {
    const itemsResult = await bridge.getItems(doc.prefix);
    if (itemsResult.ok && itemsResult.data) {
      for (const item of itemsResult.data) {
        try {
          insertItem.run(
            id,
            item.uid,
            doc.prefix,
            item.level,
            item.header,
            item.text,
            item.active ? 1 : 0,
            item.derived ? 1 : 0,
            item.normative ? 1 : 0,
            item.reviewed,
            item.ref,
            JSON.stringify(item.links),
            JSON.stringify(item.extended)
          );
          totalItems++;
        } catch {
          // Skip duplicates
        }
      }
    }
  }

  updateCount.run(totalItems, id);

  return db.prepare('SELECT * FROM baselines WHERE id = ?').get(id) as Baseline;
}

export function getBaselineItems(id: string): BaselineItem[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM baseline_items WHERE baseline_id = ? ORDER BY uid').all(id) as Array<{
    uid: string; prefix: string; level: string; header: string; text: string;
    active: number; derived: number; normative: number; reviewed: string | null;
    ref: string; links_json: string; extended_json: string;
  }>;

  return rows.map((row) => ({
    uid: row.uid,
    prefix: row.prefix,
    level: row.level,
    header: row.header,
    text: row.text,
    active: !!row.active,
    derived: !!row.derived,
    normative: !!row.normative,
    reviewed: row.reviewed,
    ref: row.ref,
    links: JSON.parse(row.links_json || '[]'),
    extended: JSON.parse(row.extended_json || '{}'),
  }));
}

export function diffBaselines(id1: string, id2: string): {
  added: BaselineItem[];
  removed: BaselineItem[];
  modified: Array<{ before: BaselineItem; after: BaselineItem }>;
  unchanged: BaselineItem[];
} {
  const items1 = getBaselineItems(id1);
  const items2 = getBaselineItems(id2);

  const map1 = new Map(items1.map((i) => [i.uid, i]));
  const map2 = new Map(items2.map((i) => [i.uid, i]));

  const added: BaselineItem[] = [];
  const removed: BaselineItem[] = [];
  const modified: Array<{ before: BaselineItem; after: BaselineItem }> = [];
  const unchanged: BaselineItem[] = [];

  for (const [uid, item2] of map2) {
    const item1 = map1.get(uid);
    if (!item1) {
      added.push(item2);
    } else {
      const changed = item1.text !== item2.text ||
        item1.header !== item2.header ||
        JSON.stringify(item1.extended) !== JSON.stringify(item2.extended) ||
        item1.level !== item2.level;
      if (changed) {
        modified.push({ before: item1, after: item2 });
      } else {
        unchanged.push(item2);
      }
    }
  }

  for (const [uid, item1] of map1) {
    if (!map2.has(uid)) {
      removed.push(item1);
    }
  }

  return { added, removed, modified, unchanged };
}

export function deleteBaseline(id: string): void {
  const db = getDb();
  db.prepare('DELETE FROM baselines WHERE id = ?').run(id);
}
