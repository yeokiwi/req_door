import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Initialize sql.js with the bundled WASM binary (top-level await works in ESM)
const SQL = await initSqlJs({
  locateFile: (file: string) =>
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
});

let _dbFilePath: string;
let _sqlDb: InstanceType<typeof SQL.Database>;
let _dbWrapper: DatabaseWrapper;

function persistDb(): void {
  const data = _sqlDb.export();
  fs.writeFileSync(_dbFilePath, Buffer.from(data));
}

/**
 * Wraps a sql.js prepared statement to expose a better-sqlite3-compatible API.
 * Each call re-executes the SQL so the Statement object is stateless.
 */
class StatementWrapper {
  private sql: string;

  constructor(sql: string) {
    this.sql = sql;
  }

  run(...args: unknown[]): { changes: number; lastInsertRowid: number } {
    _sqlDb.run(this.sql, args.length ? (args as Parameters<typeof _sqlDb.run>[1]) : undefined);
    const meta = _sqlDb.exec('SELECT last_insert_rowid(), changes()');
    persistDb();
    const row = meta[0]?.values[0];
    return {
      lastInsertRowid: (row?.[0] as number) ?? 0,
      changes: (row?.[1] as number) ?? 0,
    };
  }

  get(...args: unknown[]): unknown {
    const stmt = _sqlDb.prepare(this.sql);
    try {
      if (args.length) stmt.bind(args as Parameters<typeof stmt.bind>[0]);
      if (!stmt.step()) return undefined;
      return stmt.getAsObject();
    } finally {
      stmt.free();
    }
  }

  all(...args: unknown[]): unknown[] {
    const stmt = _sqlDb.prepare(this.sql);
    try {
      if (args.length) stmt.bind(args as Parameters<typeof stmt.bind>[0]);
      const rows: unknown[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      return rows;
    } finally {
      stmt.free();
    }
  }
}

/**
 * Wraps a sql.js Database to expose a better-sqlite3-compatible API.
 */
class DatabaseWrapper {
  prepare(sql: string): StatementWrapper {
    return new StatementWrapper(sql);
  }

  /** Execute one or more SQL statements without parameters (e.g. schema DDL). */
  exec(sql: string): void {
    _sqlDb.exec(sql);
    persistDb();
  }

  /** Execute a PRAGMA statement (value is ignored, matching better-sqlite3 behaviour). */
  pragma(str: string): void {
    _sqlDb.run(`PRAGMA ${str}`);
  }

  /** Returns a function that runs `fn` inside a BEGIN/COMMIT block. */
  transaction(fn: () => void): () => void {
    return () => {
      _sqlDb.run('BEGIN');
      try {
        fn();
        _sqlDb.run('COMMIT');
        persistDb();
      } catch (e) {
        _sqlDb.run('ROLLBACK');
        throw e;
      }
    };
  }
}

export function getDb(): DatabaseWrapper {
  if (!_dbWrapper) {
    const dbPath =
      process.env.DB_PATH || path.join(process.cwd(), 'data', 'doorstop-web.db');
    _dbFilePath = dbPath;

    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    // Load an existing on-disk database or create a fresh in-memory one
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      _sqlDb = new SQL.Database(fileBuffer);
    } else {
      _sqlDb = new SQL.Database();
    }

    _sqlDb.run('PRAGMA foreign_keys = ON');
    _dbWrapper = new DatabaseWrapper();
  }
  return _dbWrapper;
}

export function initDb(): void {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');

  // exec() handles the multi-statement schema and persists to disk
  const database = getDb();
  database.exec(schema);

  // Create default admin user if none exist
  const userCount = database
    .prepare('SELECT COUNT(*) as count FROM users')
    .get() as { count: number };

  if (userCount.count === 0) {
    const hash = bcrypt.hashSync('admin', 10);
    database
      .prepare(
        'INSERT INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, ?)',
      )
      .run('admin', hash, 'Administrator', 'admin');
    console.log('Created default admin user (username: admin, password: admin)');
  }
}
