import { getDb } from '../db/database.js';
import { getBridge } from './doorstopBridge.js';

export interface SearchResult {
  uid: string;
  prefix: string;
  header: string;
  text: string;
  extended: Record<string, unknown>;
  score?: number;
}

export async function rebuildIndex(): Promise<void> {
  const db = getDb();
  const bridge = getBridge();

  const docsResult = await bridge.listDocuments();
  if (!docsResult.ok || !docsResult.data) return;

  db.exec('DELETE FROM items_fts');

  const insert = db.prepare(
    'INSERT INTO items_fts(uid, prefix, header, text, extended_text) VALUES (?, ?, ?, ?, ?)'
  );

  for (const doc of docsResult.data) {
    const itemsResult = await bridge.getItems(doc.prefix);
    if (!itemsResult.ok || !itemsResult.data) continue;

    for (const item of itemsResult.data) {
      const extendedText = Object.entries(item.extended)
        .map(([k, v]) => `${k}:${v}`)
        .join(' ');
      try {
        insert.run(item.uid, doc.prefix, item.header, item.text, extendedText);
      } catch {
        // skip
      }
    }
  }
}

export interface SearchQuery {
  q?: string;
  prefix?: string;
  status?: string;
  priority?: string;
  type?: string;
  active?: string;
  reviewed?: string;
  links?: string;
  page?: number;
  limit?: number;
}

export async function search(query: SearchQuery): Promise<{ results: SearchResult[]; total: number }> {
  const db = getDb();
  const bridge = getBridge();

  // Parse advanced query syntax
  const rawQ = query.q || '';
  const filters: Record<string, string> = {};
  let textSearch = '';

  // Parse field:value pairs and special operators
  const parts = rawQ.split(/\s+/);
  const textParts: string[] = [];

  for (const part of parts) {
    if (part.includes(':')) {
      const [key, val] = part.split(':', 2);
      if (key.startsWith('-')) {
        filters[`NOT_${key.slice(1)}`] = val;
      } else {
        filters[key] = val;
      }
    } else if (part.endsWith('*')) {
      filters['prefix_search'] = part.slice(0, -1);
    } else if (part) {
      textParts.push(part);
    }
  }

  textSearch = textParts.join(' ');

  // Apply additional query params as filters
  if (query.prefix) filters['prefix_filter'] = query.prefix;
  if (query.status) filters['status'] = query.status;
  if (query.priority) filters['priority'] = query.priority;

  // Get all items from bridge and filter in memory for complex queries
  const docsResult = await bridge.listDocuments();
  if (!docsResult.ok || !docsResult.data) return { results: [], total: 0 };

  const allItems: SearchResult[] = [];

  for (const doc of docsResult.data) {
    if (filters['prefix_filter'] && doc.prefix !== filters['prefix_filter']) continue;
    if (filters['prefix_search'] && !doc.prefix.toLowerCase().startsWith(filters['prefix_search'].toLowerCase())) continue;

    const itemsResult = await bridge.getItems(doc.prefix);
    if (!itemsResult.ok || !itemsResult.data) continue;

    for (const item of itemsResult.data) {
      // Text search
      if (textSearch) {
        const searchable = `${item.uid} ${item.header} ${item.text}`.toLowerCase();
        if (!searchable.includes(textSearch.toLowerCase())) continue;
      }

      // Field filters
      if (filters['status'] && item.extended['status'] !== filters['status']) continue;
      if (filters['priority'] && item.extended['priority'] !== filters['priority']) continue;
      if (filters['reviewed'] === 'false' && item.reviewed) continue;
      if (filters['reviewed'] === 'true' && !item.reviewed) continue;
      if (filters['links'] === 'none' && item.links.length > 0) continue;
      if (filters['links'] === 'suspect') {
        const hasSuspect = item.links.some((l) => !l.stamp);
        if (!hasSuspect) continue;
      }

      allItems.push({
        uid: item.uid,
        prefix: doc.prefix,
        header: item.header,
        text: item.text,
        extended: item.extended,
      });
    }
  }

  const page = query.page || 1;
  const limit = query.limit || 50;
  const start = (page - 1) * limit;
  const results = allItems.slice(start, start + limit);

  return { results, total: allItems.length };
}
