import { spawn, ChildProcess } from 'child_process';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';
import { EventEmitter } from 'events';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface DoorstopItem {
  uid: string;
  level: string;
  text: string;
  header: string;
  active: boolean;
  derived: boolean;
  normative: boolean;
  reviewed: string | null;
  links: Array<{ uid: string; stamp: string | null }>;
  ref: string;
  extended: Record<string, unknown>;
}

export interface DoorstopDocument {
  prefix: string;
  path: string;
  parent: string | null;
  count: number;
  sep?: string;
  digits?: number;
}

export interface BridgeResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

class DoorstopBridge extends EventEmitter {
  private repoPath: string;
  private process: ChildProcess | null = null;
  private pending: Map<number, { resolve: (v: BridgeResult) => void; reject: (e: Error) => void }> = new Map();
  private requestId = 0;
  private started = false;
  private bridgePath: string;

  constructor(repoPath: string) {
    super();
    this.repoPath = repoPath;
    this.bridgePath = path.resolve(process.cwd(), 'bridge', 'doorstop_bridge.py');
  }

  async start(): Promise<void> {
    if (this.started) return;
    const pythonPath = process.env.PYTHON_PATH || 'python3';

    this.process = spawn(pythonPath, [this.bridgePath], {
      cwd: this.repoPath,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const rl = readline.createInterface({ input: this.process.stdout! });

    rl.on('line', (line) => {
      try {
        const result: BridgeResult = JSON.parse(line);
        const id = this.requestId;
        // Find the oldest pending request
        const firstKey = this.pending.keys().next().value;
        if (firstKey !== undefined) {
          const handlers = this.pending.get(firstKey)!;
          this.pending.delete(firstKey);
          handlers.resolve(result);
        }
      } catch {
        // ignore parse errors
      }
    });

    this.process.stderr!.on('data', (data) => {
      console.error('[Bridge STDERR]', data.toString());
    });

    this.process.on('exit', (code) => {
      this.started = false;
      this.process = null;
      this.emit('exit', code);
    });

    this.started = true;
  }

  async send<T = unknown>(command: Record<string, unknown>): Promise<BridgeResult<T>> {
    if (!this.started || !this.process) {
      await this.start();
    }

    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      this.pending.set(id, { resolve: resolve as (v: BridgeResult) => void, reject });

      const payload = JSON.stringify({ ...command, root: this.repoPath }) + '\n';
      this.process!.stdin!.write(payload);

      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`Bridge timeout for action: ${command.action}`));
        }
      }, 30000);
    });
  }

  async listDocuments(): Promise<BridgeResult<DoorstopDocument[]>> {
    return this.send({ action: 'list_documents' });
  }

  async getItems(prefix: string): Promise<BridgeResult<DoorstopItem[]>> {
    return this.send({ action: 'get_items', prefix });
  }

  async getItem(uid: string): Promise<BridgeResult<DoorstopItem>> {
    return this.send({ action: 'get_item', uid });
  }

  async addItem(prefix: string, data: Partial<DoorstopItem> & { level?: string }): Promise<BridgeResult<{ uid: string }>> {
    return this.send({ action: 'add_item', prefix, ...data });
  }

  async editItem(uid: string, data: Partial<DoorstopItem>): Promise<BridgeResult<{ uid: string; status: string }>> {
    return this.send({ action: 'edit_item', uid, ...data });
  }

  async deleteItem(uid: string): Promise<BridgeResult<{ uid: string; status: string }>> {
    return this.send({ action: 'delete_item', uid });
  }

  async linkItems(child: string, parent: string): Promise<BridgeResult<{ child: string; parent: string; status: string }>> {
    return this.send({ action: 'link_items', child, parent });
  }

  async unlinkItems(child: string, parent: string): Promise<BridgeResult<{ child: string; parent: string; status: string }>> {
    return this.send({ action: 'unlink_items', child, parent });
  }

  async validate(): Promise<BridgeResult<{ valid: boolean; issues: string[] }>> {
    return this.send({ action: 'validate' });
  }

  async validateDocument(prefix: string): Promise<BridgeResult<{ valid: boolean; issues: string[] }>> {
    return this.send({ action: 'validate_document', prefix });
  }

  async reviewItem(uid: string): Promise<BridgeResult<{ uid: string; status: string }>> {
    return this.send({ action: 'review_item', uid });
  }

  async getTree(): Promise<BridgeResult<{ root: string; documents: DoorstopDocument[] }>> {
    return this.send({ action: 'get_tree' });
  }

  async createDocument(prefix: string, path: string, parent?: string, sep?: string, digits?: number): Promise<BridgeResult<{ prefix: string; path: string }>> {
    return this.send({ action: 'create_document', prefix, path, parent, sep, digits });
  }

  async getTraceability(parentPrefix?: string, childPrefix?: string): Promise<BridgeResult<unknown[]>> {
    return this.send({ action: 'get_traceability', parent_prefix: parentPrefix, child_prefix: childPrefix });
  }

  stop(): void {
    if (this.process) {
      this.process.stdin!.end();
      this.process.kill();
      this.process = null;
      this.started = false;
    }
  }
}

let bridgeInstance: DoorstopBridge | null = null;

export function getBridge(): DoorstopBridge {
  const repoPath = process.env.REPO_PATH || process.cwd();
  if (!bridgeInstance) {
    bridgeInstance = new DoorstopBridge(repoPath);
  }
  return bridgeInstance;
}

export function resetBridge(): void {
  if (bridgeInstance) {
    bridgeInstance.stop();
    bridgeInstance = null;
  }
}

export { DoorstopBridge };
