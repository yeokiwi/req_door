import React, { useState } from 'react';
import { CheckCircle, XCircle, AlertCircle, Loader } from 'lucide-react';
import { Modal } from '../common/Modal';

interface ValidationBadgeProps {
  valid: boolean | null;
  issues?: string[];
  loading?: boolean;
}

export function ValidationBadge({ valid, issues = [], loading = false }: ValidationBadgeProps) {
  const [showIssues, setShowIssues] = useState(false);

  if (loading) return <Loader size={16} className="animate-spin text-text-secondary" />;
  if (valid === null) return null;

  return (
    <>
      <button
        onClick={() => setShowIssues(true)}
        className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-bg-hover transition-colors"
        title={valid ? 'All valid' : `${issues.length} issues`}
      >
        {valid ? (
          <CheckCircle size={16} className="text-accent-teal" />
        ) : issues.some((i) => i.toLowerCase().includes('error')) ? (
          <XCircle size={16} className="text-accent-red" />
        ) : (
          <AlertCircle size={16} className="text-accent-amber" />
        )}
        {!valid && (
          <span className="text-xs font-medium text-accent-amber">{issues.length}</span>
        )}
      </button>

      <Modal open={showIssues} onClose={() => setShowIssues(false)} title="Validation Issues" size="lg">
        {issues.length === 0 ? (
          <p className="text-accent-teal">All requirements are valid!</p>
        ) : (
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {issues.map((issue, i) => (
              <div
                key={i}
                className={`text-sm px-3 py-2 rounded font-mono ${
                  issue.toLowerCase().includes('error')
                    ? 'bg-red-500/10 text-accent-red'
                    : 'bg-amber-500/10 text-accent-amber'
                }`}
              >
                {issue}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
