import React, { useEffect } from 'react';
import { FileText, ChevronRight, Database, Filter, Tag, Activity } from 'lucide-react';
import { useDocumentStore } from '../../stores/documentStore';
import { useUIStore } from '../../stores/uiStore';
import type { Document } from '../../api/client';

export function Sidebar() {
  const { documents, currentDocument, fetchDocuments, setCurrentDocument, fetchItems } = useDocumentStore();
  const { sidebarOpen, setView } = useUIStore();

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleSelectDoc = (prefix: string) => {
    setCurrentDocument(prefix);
    fetchItems(prefix);
    setView('documents');
  };

  // Build tree
  const roots = documents.filter((d) => !d.parent);
  const byParent = (parent: string) => documents.filter((d) => d.parent === parent);

  function renderDoc(doc: Document, depth = 0): React.ReactNode {
    const children = byParent(doc.prefix);
    const isActive = currentDocument === doc.prefix;

    return (
      <div key={doc.prefix}>
        <button
          onClick={() => handleSelectDoc(doc.prefix)}
          style={{ paddingLeft: `${12 + depth * 12}px` }}
          className={`w-full flex items-center gap-2 py-1.5 pr-3 text-sm rounded transition-colors ${
            isActive
              ? 'bg-accent-blue/20 text-accent-blue'
              : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
          }`}
        >
          {children.length > 0 ? (
            <ChevronRight size={12} className="shrink-0" />
          ) : (
            <span className="w-3" />
          )}
          <FileText size={13} className="shrink-0" />
          <span className="font-mono font-medium">{doc.prefix}</span>
          <span className="ml-auto text-xs text-text-secondary bg-bg-tertiary px-1.5 py-0.5 rounded">
            {doc.count}
          </span>
        </button>
        {children.map((child) => renderDoc(child, depth + 1))}
      </div>
    );
  }

  if (!sidebarOpen) return null;

  return (
    <aside className="w-56 bg-bg-secondary border-r border-border flex flex-col shrink-0 overflow-hidden">
      <div className="p-3 border-b border-border">
        <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
          Documents
        </h3>
        <div className="space-y-0.5">
          {roots.map((doc) => renderDoc(doc))}
          {documents.length === 0 && (
            <p className="text-xs text-text-secondary italic px-2 py-1">
              No documents found
            </p>
          )}
        </div>
      </div>

      <div className="p-3 border-b border-border">
        <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
          Quick Filters
        </h3>
        <div className="space-y-1">
          <FilterButton label="All Items" onClick={() => {}} />
          <FilterButton label="Unreviewed" onClick={() => {}} icon={<Activity size={12} />} />
          <FilterButton label="Suspect Links" onClick={() => {}} />
          <FilterButton label="High Priority" onClick={() => {}} />
          <FilterButton label="Approved" onClick={() => {}} />
        </div>
      </div>

      <div className="p-3 mt-auto border-t border-border">
        <button
          onClick={() => setView('baselines')}
          className="w-full flex items-center gap-2 py-1.5 px-2 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded transition-colors"
        >
          <Database size={13} />
          <span>Baselines</span>
        </button>
        <button
          onClick={() => setView('import-export')}
          className="w-full flex items-center gap-2 py-1.5 px-2 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded transition-colors"
        >
          <Tag size={13} />
          <span>Import / Export</span>
        </button>
      </div>
    </aside>
  );
}

function FilterButton({ label, onClick, icon }: { label: string; onClick: () => void; icon?: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-2 py-1 px-2 text-xs text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded transition-colors"
    >
      {icon || <Filter size={11} />}
      {label}
    </button>
  );
}
