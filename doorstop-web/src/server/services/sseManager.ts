import { Response } from 'express';

class SSEManager {
  private clients: Map<string, Response> = new Map();

  addClient(clientId: string, res: Response): void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write('data: {"type":"connected"}\n\n');
    this.clients.set(clientId, res);

    res.on('close', () => {
      this.clients.delete(clientId);
    });
  }

  broadcast(event: string, data: unknown, excludeClient?: string): void {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const [clientId, res] of this.clients) {
      if (clientId !== excludeClient) {
        try {
          res.write(payload);
        } catch {
          this.clients.delete(clientId);
        }
      }
    }
  }

  sendToClient(clientId: string, event: string, data: unknown): void {
    const res = this.clients.get(clientId);
    if (res) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  }

  clientCount(): number {
    return this.clients.size;
  }
}

export const sseManager = new SSEManager();
