import React, { useState, useEffect } from 'react';
import { traceabilityApi } from '../../api/client';
import { useDocumentStore } from '../../stores/documentStore';
import { ProgressBar } from '../common/ProgressBar';
import { Download } from 'lucide-react';

export function TraceMatrix() {
  const { documents } = useDocumentStore();
  const [parentPrefix, setParentPrefix] = useState('');
  const [childPrefix, setChildPrefix] = useState('');
  const [matrix, setMatrix] = useState<{
    parentItems: Array<{ uid: string; header: string }>;
    rows: Array<{ uid: string; header: string; links: Array<{ uid: string; stamp: string | null; reviewed: boolean }> }>;
    stats: {
      parentTotal: number; parentCovered: number; parentUncovered: number;
      childTotal: number; childLinked: number; childOrphans: number; coveragePercent: number;
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const pairs = documents.filter((d) => d.parent);

  useEffect(() => {
    if (pairs.length > 0 && !parentPrefix) {
      setParentPrefix(pairs[0].parent || '');
      setChildPrefix(pairs[0].prefix);
    }
  }, [documents]);

  useEffect(() => {
    if (parentPrefix && childPrefix) {
      setLoading(true);
      traceabilityApi
        .getMatrix(parentPrefix, childPrefix)
        .then(setMatrix)
        .catch(() => setMatrix(null))
        .finally(() => setLoading(false));
    }
  }, [parentPrefix, childPrefix]);

  function CellIcon({ link }: { link: { uid: string; stamp: string | null; reviewed: boolean } | undefined }) {
    if (!link) return <span className="text-bg-hover">·</span>;
    if (link.reviewed && link.stamp) return <span className="text-accent-teal" title="Reviewed">●</span>;
    if (link.stamp) return <span className="text-accent-amber" title="Suspect">◐</span>;
    return <span className="text-text-secondary" title="Unreviewed">○</span>;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Controls */}
      <div className="px-4 py-3 border-b border-border bg-bg-secondary shrink-0">
        <div className="flex items-center gap-4">
          <h2 className="font-semibold text-text-primary">Traceability Matrix</h2>
          <div className="flex items-center gap-2">
            <label className="text-xs text-text-secondary">Parent:</label>
            <select
              value={parentPrefix}
              onChange={(e) => setParentPrefix(e.target.value)}
              className="px-2 py-1 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
            >
              {documents.map((d) => (
                <option key={d.prefix} value={d.prefix}>{d.prefix}</option>
              ))}
            </select>
            <span className="text-text-secondary">→</span>
            <label className="text-xs text-text-secondary">Child:</label>
            <select
              value={childPrefix}
              onChange={(e) => setChildPrefix(e.target.value)}
              className="px-2 py-1 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
            >
              {documents.map((d) => (
                <option key={d.prefix} value={d.prefix}>{d.prefix}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => window.open(`/api/v1/export/${childPrefix}?format=xlsx`)}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-sm border border-border rounded text-text-secondary hover:bg-bg-hover transition-colors"
          >
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      {/* Coverage bar */}
      {matrix && (
        <div className="px-4 py-3 bg-bg-tertiary border-b border-border shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-text-primary">
              Coverage: {childPrefix} → {parentPrefix}
            </span>
            <span className="text-sm font-semibold text-accent-teal">
              {matrix.stats.coveragePercent.toFixed(1)}%
            </span>
          </div>
          <ProgressBar value={matrix.stats.coveragePercent} showPercent={false} />
          <div className="flex gap-6 mt-2 text-xs text-text-secondary">
            <span>Parent: {matrix.stats.parentTotal} total · <span className="text-accent-teal">{matrix.stats.parentCovered} covered</span> · <span className="text-accent-red">{matrix.stats.parentUncovered} uncovered</span></span>
            <span>Child: {matrix.stats.childTotal} total · <span className="text-accent-teal">{matrix.stats.childLinked} linked</span> · <span className="text-accent-red">{matrix.stats.childOrphans} orphans</span></span>
          </div>
        </div>
      )}

      {/* Matrix */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-48 text-text-secondary">Loading matrix...</div>
        ) : !matrix ? (
          <div className="flex items-center justify-center h-48 text-text-secondary">Select documents to view traceability</div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-bg-tertiary">
                <th className="sticky left-0 z-20 bg-bg-tertiary px-3 py-2 text-left font-semibold text-text-secondary border-b border-r border-border w-48">
                  {childPrefix} \ {parentPrefix}
                </th>
                {matrix.parentItems.map((parent) => (
                  <th
                    key={parent.uid}
                    className="px-2 py-2 text-center font-mono font-medium text-text-secondary border-b border-border min-w-16"
                    title={parent.header}
                  >
                    {parent.uid}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row, i) => {
                const isOrphan = row.links.length === 0;
                return (
                  <tr
                    key={row.uid}
                    className={`${i % 2 === 0 ? 'bg-bg-primary' : 'bg-bg-tertiary/20'} hover:bg-bg-hover transition-colors`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-3 py-1.5 border-b border-r border-border font-mono font-medium ${
                        isOrphan ? 'text-accent-red bg-red-500/10' : 'text-text-primary bg-bg-secondary'
                      }`}
                      title={row.header}
                    >
                      <span>{row.uid}</span>
                      {isOrphan && <span className="ml-1 text-accent-red text-xs">← orphan</span>}
                    </td>
                    {matrix.parentItems.map((parent) => {
                      const link = row.links.find((l) => l.uid === parent.uid);
                      return (
                        <td
                          key={parent.uid}
                          className="text-center py-1.5 border-b border-border cursor-pointer hover:bg-accent-blue/10 transition-colors text-lg leading-none"
                          title={link ? `${row.uid} → ${parent.uid}` : 'No link'}
                        >
                          <CellIcon link={link} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-t border-border bg-bg-secondary text-xs text-text-secondary flex items-center gap-4 shrink-0">
        <span><span className="text-accent-teal">●</span> Reviewed</span>
        <span><span className="text-accent-amber">◐</span> Suspect</span>
        <span><span className="text-text-secondary">○</span> Unreviewed</span>
        <span>· No link</span>
        <span><span className="text-accent-red">Red row</span> = orphan child</span>
        <span><span className="text-accent-red">Red col</span> = uncovered parent</span>
      </div>
    </div>
  );
}
