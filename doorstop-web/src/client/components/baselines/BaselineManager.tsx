import React, { useState, useEffect } from 'react';
import { Plus, Trash2, GitCompare, Database } from 'lucide-react';
import { baselinesApi } from '../../api/client';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import type { Baseline } from '../../api/client';

export function BaselineManager() {
  const [baselines, setBaselines] = useState<Baseline[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [diff, setDiff] = useState<{
    added: unknown[]; removed: unknown[]; modified: Array<{ before: { uid: string; text: string }; after: { uid: string; text: string } }>; unchanged: unknown[];
  } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadBaselines = async () => {
    setLoading(true);
    try {
      const data = await baselinesApi.list();
      setBaselines(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadBaselines(); }, []);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await baselinesApi.create({ name: newName.trim(), description: newDesc });
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      await loadBaselines();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    await baselinesApi.delete(id);
    await loadBaselines();
  };

  const handleDiff = async () => {
    if (!compareA || !compareB) return;
    const result = await baselinesApi.diff(compareA, compareB) as typeof diff;
    setDiff(result);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-bg-secondary shrink-0">
        <div className="flex items-center gap-2">
          <Database size={18} className="text-accent-purple" />
          <h2 className="font-semibold text-text-primary">Baselines</h2>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-accent-purple text-white rounded hover:bg-purple-400 transition-colors"
        >
          <Plus size={13} /> New Baseline
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {/* Baseline list */}
        <div className="bg-bg-secondary rounded-lg border border-border overflow-hidden mb-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-bg-tertiary border-b border-border">
                <th className="text-left px-4 py-2 text-xs font-semibold text-text-secondary">Name</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-text-secondary">Date</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-text-secondary">Items</th>
                <th className="text-left px-4 py-2 text-xs font-semibold text-text-secondary">Created By</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-8 text-text-secondary">Loading...</td></tr>
              ) : baselines.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-8 text-text-secondary">No baselines yet</td></tr>
              ) : (
                baselines.map((bl) => (
                  <tr key={bl.id} className="border-b border-border hover:bg-bg-hover transition-colors">
                    <td className="px-4 py-2.5 font-medium text-text-primary">{bl.name}</td>
                    <td className="px-4 py-2.5 text-text-secondary">
                      {new Date(bl.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5 text-text-secondary">{bl.item_count}</td>
                    <td className="px-4 py-2.5 text-text-secondary">{bl.created_by}</td>
                    <td className="px-4 py-2.5 flex items-center gap-2 justify-end">
                      <button
                        onClick={() => setDeleteId(bl.id)}
                        className="p-1 rounded text-text-secondary hover:text-accent-red hover:bg-bg-hover transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Compare */}
        {baselines.length >= 2 && (
          <div className="bg-bg-secondary rounded-lg border border-border p-4 mb-4">
            <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <GitCompare size={14} className="text-accent-purple" /> Compare Baselines
            </h3>
            <div className="flex items-center gap-3 mb-3">
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-purple"
              >
                <option value="">Select baseline A</option>
                {baselines.map((bl) => (
                  <option key={bl.id} value={bl.id}>{bl.name}</option>
                ))}
              </select>
              <span className="text-text-secondary">vs</span>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-purple"
              >
                <option value="">Select baseline B</option>
                {baselines.map((bl) => (
                  <option key={bl.id} value={bl.id}>{bl.name}</option>
                ))}
              </select>
              <button
                onClick={handleDiff}
                disabled={!compareA || !compareB}
                className="px-4 py-1.5 bg-accent-purple text-white rounded text-sm hover:bg-purple-400 transition-colors disabled:opacity-50"
              >
                View Diff
              </button>
            </div>

            {/* Diff results */}
            {diff && (
              <div className="space-y-3">
                <div className="flex gap-4 text-xs">
                  <span className="text-accent-teal">+{diff.added.length} added</span>
                  <span className="text-accent-red">-{diff.removed.length} removed</span>
                  <span className="text-accent-amber">~{diff.modified.length} modified</span>
                  <span className="text-text-secondary">={diff.unchanged.length} unchanged</span>
                </div>
                {diff.modified.map((m, i) => (
                  <div key={i} className="grid grid-cols-2 gap-2 border border-border rounded overflow-hidden text-xs">
                    <div className="p-3 bg-red-500/5 border-r border-border">
                      <div className="font-mono font-medium text-accent-red mb-1">{m.before.uid}</div>
                      <div className="text-text-secondary line-clamp-2">{m.before.text}</div>
                    </div>
                    <div className="p-3 bg-green-500/5">
                      <div className="font-mono font-medium text-accent-teal mb-1">{m.after.uid}</div>
                      <div className="text-text-secondary line-clamp-2">{m.after.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Baseline" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Name *</label>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="v2.0-release"
              className="w-full px-3 py-2 bg-bg-primary border border-border rounded text-sm focus:outline-none focus:border-accent-purple text-text-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Description</label>
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 bg-bg-primary border border-border rounded text-sm focus:outline-none focus:border-accent-purple text-text-primary resize-none"
              placeholder="Optional description..."
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 border border-border rounded text-sm text-text-secondary hover:bg-bg-hover transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={!newName.trim() || creating}
              className="px-4 py-2 bg-accent-purple text-white rounded text-sm font-medium hover:bg-purple-400 transition-colors disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Baseline'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && handleDelete(deleteId)}
        title="Delete Baseline"
        message="Are you sure you want to delete this baseline? This cannot be undone."
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
