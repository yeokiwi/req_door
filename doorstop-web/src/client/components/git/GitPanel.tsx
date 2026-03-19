import React, { useState, useEffect } from 'react';
import { RefreshCw, GitCommit, X, FileText } from 'lucide-react';
import { gitApi } from '../../api/client';
import { useUIStore } from '../../stores/uiStore';
import type { GitStatus } from '../../api/client';

export function GitPanel() {
  const { toggleGitPanel, addNotification } = useUIStore();
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [log, setLog] = useState<Array<{ hash: string; date: string; message: string; author_name: string }>>([]);
  const [commitMsg, setCommitMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [committing, setCommitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [s, l] = await Promise.all([gitApi.status(), gitApi.log(5)]);
      setStatus(s);
      setLog(l as typeof log);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCommit = async () => {
    if (!commitMsg.trim()) return;
    setCommitting(true);
    try {
      await gitApi.commit(commitMsg);
      setCommitMsg('');
      addNotification('Changes committed successfully', 'success');
      await load();
    } catch (e) {
      addNotification(`Commit failed: ${(e as Error).message}`, 'error');
    } finally {
      setCommitting(false);
    }
  };

  const allChanged = [
    ...(status?.modified || []).map((f) => ({ file: f, type: 'modified' })),
    ...(status?.created || []).map((f) => ({ file: f, type: 'created' })),
    ...(status?.deleted || []).map((f) => ({ file: f, type: 'deleted' })),
  ];

  return (
    <div className="w-80 border-l border-border bg-bg-secondary flex flex-col h-full slide-in-right">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-text-primary text-sm">Git Status</span>
          {status?.branch && (
            <span className="text-xs text-text-secondary bg-bg-tertiary px-2 py-0.5 rounded font-mono">
              {status.branch}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={load}
            className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={toggleGitPanel}
            className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Changed files */}
        <div>
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
            {allChanged.length === 0 ? 'Working tree clean' : `${allChanged.length} file(s) changed`}
          </h4>
          {allChanged.map(({ file, type }) => (
            <div key={file} className="flex items-center gap-2 py-1 text-xs">
              <FileText size={11} className={
                type === 'created' ? 'text-accent-teal' :
                type === 'deleted' ? 'text-accent-red' : 'text-accent-amber'
              } />
              <span className="font-mono text-text-secondary truncate">{file}</span>
              <span className={`ml-auto text-xs px-1 rounded ${
                type === 'created' ? 'text-accent-teal' :
                type === 'deleted' ? 'text-accent-red' : 'text-accent-amber'
              }`}>
                {type === 'created' ? 'A' : type === 'deleted' ? 'D' : 'M'}
              </span>
            </div>
          ))}
        </div>

        {/* Commit */}
        {allChanged.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Commit</h4>
            <textarea
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="Commit message..."
              rows={3}
              className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent-blue resize-none"
            />
            <button
              onClick={handleCommit}
              disabled={!commitMsg.trim() || committing}
              className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 bg-accent-blue text-white rounded text-xs font-medium hover:bg-blue-400 transition-colors disabled:opacity-50"
            >
              <GitCommit size={12} />
              {committing ? 'Committing...' : 'Commit'}
            </button>
          </div>
        )}

        {/* Recent commits */}
        <div>
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Recent Commits</h4>
          {log.map((commit) => (
            <div key={commit.hash} className="py-1.5 border-b border-border/50 last:border-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-text-secondary">{commit.hash.slice(0, 7)}</span>
                <span className="text-xs text-text-secondary">{commit.author_name}</span>
              </div>
              <p className="text-xs text-text-primary mt-0.5 line-clamp-2">{commit.message}</p>
              <span className="text-xs text-text-secondary">{new Date(commit.date).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
