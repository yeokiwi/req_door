import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Download, Upload } from 'lucide-react';
import { useDocumentStore } from '../../stores/documentStore';
import { ItemTable } from './ItemTable';
import { ItemEditor } from './ItemEditor';
import { Modal } from '../common/Modal';
import { documentsApi } from '../../api/client';

export function DocumentView() {
  const { currentDocument, fetchItems, selectItem, deselectItem, selectedItem, addItem, documents } = useDocumentStore();
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemHeader, setNewItemHeader] = useState('');
  const [newItemText, setNewItemText] = useState('');
  const [suggestedKey, setSuggestedKey] = useState('');

  useEffect(() => {
    if (currentDocument) {
      fetchItems(currentDocument);
    }
  }, [currentDocument]);

  const handleSelectItem = async (uid: string) => {
    await selectItem(uid);
  };

  const handleOpenAddItem = async () => {
    if (currentDocument) {
      try {
        const result = await documentsApi.suggestKey(currentDocument);
        setSuggestedKey(result.suggested);
      } catch {
        setSuggestedKey('');
      }
    }
    setShowAddItem(true);
  };

  const handleAddItem = async () => {
    if (!currentDocument) return;
    await addItem(currentDocument, {
      header: newItemHeader,
      text: newItemText,
    });
    setNewItemHeader('');
    setNewItemText('');
    setShowAddItem(false);
  };

  const doc = documents.find((d) => d.prefix === currentDocument);

  if (!currentDocument) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-text-secondary">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-text-primary mb-2">Welcome to Doorstop Web</h2>
          <p className="mb-4">Select a document from the sidebar to get started.</p>
          <p className="text-sm">Or use the search bar to find specific requirements.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Document header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-bg-secondary shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold text-text-primary font-mono">{currentDocument}</h1>
          {doc && (
            <span className="text-sm text-text-secondary">
              {doc.count} items
              {doc.parent && ` • Parent: ${doc.parent}`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => currentDocument && fetchItems(currentDocument)}
            className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
            title="Refresh"
          >
            <RefreshCw size={15} />
          </button>
          <button
            onClick={() => window.open(`/api/v1/export/${currentDocument}?format=xlsx`)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-border rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            <Download size={13} /> Export
          </button>
          <button
            onClick={handleOpenAddItem}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-accent-blue text-white rounded hover:bg-blue-400 transition-colors"
          >
            <Plus size={13} /> Add Item
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <ItemTable onSelectItem={handleSelectItem} />
        </div>
        {selectedItem && (
          <ItemEditor onClose={deselectItem} />
        )}
      </div>

      {/* Add Item Modal */}
      <Modal open={showAddItem} onClose={() => setShowAddItem(false)} title="Add New Item" size="md">
        {suggestedKey && (
          <p className="text-xs text-text-secondary mb-3">
            Suggested UID: <span className="font-mono text-accent-blue">{suggestedKey}</span>
          </p>
        )}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Header</label>
            <input
              autoFocus
              value={newItemHeader}
              onChange={(e) => setNewItemHeader(e.target.value)}
              className="w-full px-3 py-2 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="Item heading..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Text</label>
            <textarea
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue resize-none"
              placeholder="Requirement text..."
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowAddItem(false)}
              className="px-4 py-2 border border-border rounded text-sm text-text-secondary hover:bg-bg-hover transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleAddItem}
              disabled={!newItemHeader.trim() && !newItemText.trim()}
              className="px-4 py-2 bg-accent-blue text-white rounded text-sm font-medium hover:bg-blue-400 transition-colors disabled:opacity-50"
            >
              Add Item
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
