import { getDb } from '../db/database.js';

export interface AuditEntry {
  id: number;
  timestamp: string;
  user_id: number | null;
  username: string;
  action: string;
  item_uid: string | null;
  details_json: string | null;
}

export function logAudit(
  username: string,
  action: string,
  itemUid?: string,
  details?: unknown,
  userId?: number
): void {
  const db = getDb();
  try {
    db.prepare(
      'INSERT INTO audit_log (username, user_id, action, item_uid, details_json) VALUES (?, ?, ?, ?, ?)'
    ).run(
      username,
      userId || null,
      action,
      itemUid || null,
      details ? JSON.stringify(details) : null
    );
  } catch (e) {
    console.error('Audit log error:', e);
  }
}

export function getAuditLog(limit = 100, itemUid?: string): AuditEntry[] {
  const db = getDb();
  if (itemUid) {
    return db.prepare(
      'SELECT * FROM audit_log WHERE item_uid = ? ORDER BY timestamp DESC LIMIT ?'
    ).all(itemUid, limit) as AuditEntry[];
  }
  return db.prepare(
    'SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT ?'
  ).all(limit) as AuditEntry[];
}
