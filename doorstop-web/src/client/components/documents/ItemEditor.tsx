import React, { useState, useEffect } from 'react';
import { X, Save, Trash2, CheckCircle, RotateCcw, Plus, Link as LinkIcon, Unlink, Clock } from 'lucide-react';
import { useDocumentStore } from '../../stores/documentStore';
import { itemsApi, documentsApi } from '../../api/client';
import { RichTextEditor } from './RichTextEditor';
import { Badge } from '../common/Badge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import type { Item } from '../../api/client';

interface ItemEditorProps {
  onClose: () => void;
}

export function ItemEditor({ onClose }: ItemEditorProps) {
  const { selectedItem, updateItem, deleteItem, reviewItem, currentDocument } = useDocumentStore();
  const [form, setForm] = useState<Partial<Item>>({});
  const [rlinks, setRlinks] = useState<Array<{ uid: string; prefix: string; header: string }>>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addLinkUid, setAddLinkUid] = useState('');
  const [suggestions, setSuggestions] = useState<Item[]>([]);

  useEffect(() => {
    if (selectedItem) {
      setForm({
        header: selectedItem.header,
        text: selectedItem.text,
        active: selectedItem.active,
        derived: selectedItem.derived,
        normative: selectedItem.normative,
        ref: selectedItem.ref,
        extended: { ...selectedItem.extended },
      });

      // Fetch reverse links
      itemsApi.getRlinks(selectedItem.uid).then(setRlinks).catch(() => {});
    }
  }, [selectedItem?.uid]);

  if (!selectedItem) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateItem(selectedItem.uid, form);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await deleteItem(selectedItem.uid);
    onClose();
  };

  const handleReview = async () => {
    await reviewItem(selectedItem.uid);
  };

  const handleAddLink = async () => {
    if (!addLinkUid.trim()) return;
    await itemsApi.addLink(selectedItem.uid, addLinkUid.trim());
    setAddLinkUid('');
  };

  const handleRemoveLink = async (parentUid: string) => {
    await itemsApi.removeLink(selectedItem.uid, parentUid);
  };

  const setExtended = (key: string, value: unknown) => {
    setForm((f) => ({
      ...f,
      extended: { ...(f.extended || {}), [key]: value },
    }));
  };

  const status = String(selectedItem.extended.status || '');
  const priority = String(selectedItem.extended.priority || '');

  return (
    <div className="w-[600px] border-l border-border bg-bg-secondary flex flex-col h-full slide-in-right">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-mono font-semibold text-accent-blue">{selectedItem.uid}</span>
          {selectedItem.derived && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-accent-purple/20 text-accent-purple font-medium">D</span>
          )}
          {!selectedItem.active && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-gray-500/20 text-gray-400 font-medium">Inactive</span>
          )}
        </div>
        <button onClick={onClose} className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* Meta row */}
      <div className="flex items-center gap-4 px-4 py-2 border-b border-border text-sm bg-bg-tertiary shrink-0">
        <span className="text-text-secondary">Level: <span className="text-text-primary font-mono">{selectedItem.level}</span></span>
        {status && <Badge label={status} />}
        {priority && <Badge label={priority} />}
        {selectedItem.reviewed ? (
          <span className="flex items-center gap-1 text-accent-teal text-xs"><CheckCircle size={12} /> Reviewed</span>
        ) : (
          <span className="flex items-center gap-1 text-accent-amber text-xs"><Clock size={12} /> Unreviewed</span>
        )}
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Header field */}
        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">Header</label>
          <input
            value={form.header || ''}
            onChange={(e) => setForm((f) => ({ ...f, header: e.target.value }))}
            className="w-full px-3 py-2 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
            placeholder="Item heading..."
          />
        </div>

        {/* Text */}
        <div>
          <label className="block text-xs font-medium text-text-secondary mb-1">Text (Markdown)</label>
          <RichTextEditor
            content={form.text || ''}
            onChange={(text) => setForm((f) => ({ ...f, text }))}
          />
        </div>

        {/* Attributes */}
        <div className="border border-border rounded p-3 space-y-3">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Attributes</h4>
          <div className="grid grid-cols-3 gap-3">
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.active ?? true}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                className="rounded border-border"
              />
              Active
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.derived ?? false}
                onChange={(e) => setForm((f) => ({ ...f, derived: e.target.checked }))}
                className="rounded border-border"
              />
              Derived
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.normative ?? true}
                onChange={(e) => setForm((f) => ({ ...f, normative: e.target.checked }))}
                className="rounded border-border"
              />
              Normative
            </label>
          </div>
          <div>
            <label className="block text-xs text-text-secondary mb-1">Ref</label>
            <input
              value={form.ref || ''}
              onChange={(e) => setForm((f) => ({ ...f, ref: e.target.value }))}
              className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue font-mono"
              placeholder="src/path/to/file.ts"
            />
          </div>

          {/* Extended attributes */}
          {['status', 'priority', 'owner', 'rationale', 'type'].map((key) => (
            <div key={key}>
              <label className="block text-xs text-text-secondary mb-1 capitalize">{key}</label>
              <input
                value={String(form.extended?.[key] || '')}
                onChange={(e) => setExtended(key, e.target.value)}
                className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              />
            </div>
          ))}
        </div>

        {/* Parent links */}
        <div className="border border-border rounded p-3">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
            Parent Links (Traces To)
          </h4>
          {selectedItem.links.length === 0 ? (
            <p className="text-xs text-text-secondary italic">No parent links</p>
          ) : (
            <div className="space-y-1">
              {selectedItem.links.map((link) => (
                <div key={link.uid} className="flex items-center justify-between px-2 py-1 rounded bg-bg-primary">
                  <span className="font-mono text-sm text-accent-blue">{link.uid}</span>
                  <div className="flex items-center gap-2">
                    {link.stamp ? (
                      <span className="text-xs text-accent-teal flex items-center gap-1">
                        <CheckCircle size={11} /> Reviewed
                      </span>
                    ) : (
                      <span className="text-xs text-accent-amber">Unreviewed</span>
                    )}
                    <button
                      onClick={() => handleRemoveLink(link.uid)}
                      className="p-1 rounded text-text-secondary hover:text-accent-red hover:bg-bg-hover transition-colors"
                    >
                      <Unlink size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2 mt-2">
            <input
              value={addLinkUid}
              onChange={(e) => setAddLinkUid(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddLink(); }}
              placeholder="REQ001"
              className="flex-1 px-2 py-1 bg-bg-primary border border-border rounded text-sm font-mono focus:outline-none focus:border-accent-blue"
            />
            <button
              onClick={handleAddLink}
              className="px-3 py-1 bg-accent-blue text-white rounded text-sm hover:bg-blue-400 transition-colors flex items-center gap-1"
            >
              <Plus size={12} /> Link
            </button>
          </div>
        </div>

        {/* Reverse links */}
        {rlinks.length > 0 && (
          <div className="border border-border rounded p-3">
            <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
              Child Links (Traced From)
            </h4>
            <div className="space-y-1">
              {rlinks.map((rlink) => (
                <div key={rlink.uid} className="flex items-center gap-2 px-2 py-1 rounded bg-bg-primary">
                  <span className="font-mono text-sm text-accent-blue">{rlink.uid}</span>
                  {rlink.header && (
                    <span className="text-xs text-text-secondary truncate">— {rlink.header}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-border shrink-0 bg-bg-tertiary">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-4 py-2 bg-accent-blue text-white rounded text-sm font-medium hover:bg-blue-400 transition-colors disabled:opacity-50"
        >
          <Save size={14} />
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          onClick={handleReview}
          className="flex items-center gap-1.5 px-3 py-2 border border-accent-teal text-accent-teal rounded text-sm hover:bg-accent-teal/10 transition-colors"
        >
          <CheckCircle size={14} />
          Review
        </button>
        <button
          onClick={() => setForm({
            header: selectedItem.header, text: selectedItem.text,
            active: selectedItem.active, derived: selectedItem.derived,
            normative: selectedItem.normative, ref: selectedItem.ref,
            extended: { ...selectedItem.extended },
          })}
          className="flex items-center gap-1.5 px-3 py-2 border border-border text-text-secondary rounded text-sm hover:bg-bg-hover transition-colors"
        >
          <RotateCcw size={14} />
          Revert
        </button>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="ml-auto flex items-center gap-1.5 px-3 py-2 bg-accent-red text-white rounded text-sm hover:bg-red-400 transition-colors"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>

      <ConfirmDialog
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Item"
        message={`Are you sure you want to delete ${selectedItem.uid}? This cannot be undone.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
