import { useEffect, useRef } from 'react';
import { useDocumentStore } from '../stores/documentStore';
import { useUIStore } from '../stores/uiStore';

interface SSEEvent {
  type: string;
  data: unknown;
}

export function useSSE() {
  const clientId = useRef<string>(crypto.randomUUID());
  const eventSource = useRef<EventSource | null>(null);
  const { fetchItems, currentDocument } = useDocumentStore();
  const { addNotification } = useUIStore();

  useEffect(() => {
    const url = `/api/v1/events?clientId=${clientId.current}`;
    eventSource.current = new EventSource(url);

    eventSource.current.addEventListener('item_updated', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      addNotification(`Item ${data.uid} updated by ${data.user}`, 'info');
      if (currentDocument) {
        fetchItems(currentDocument);
      }
    });

    eventSource.current.addEventListener('item_created', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      if (currentDocument && data.prefix === currentDocument) {
        fetchItems(currentDocument);
      }
    });

    eventSource.current.addEventListener('item_deleted', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      addNotification(`Item ${data.uid} deleted by ${data.user}`, 'warning');
      if (currentDocument) {
        fetchItems(currentDocument);
      }
    });

    eventSource.current.addEventListener('baseline_created', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      addNotification(`Baseline "${data.name}" created (${data.itemCount} items)`, 'success');
    });

    eventSource.current.onerror = () => {
      // Auto-reconnect handled by browser
    };

    return () => {
      eventSource.current?.close();
    };
  }, [currentDocument]);

  return clientId.current;
}
