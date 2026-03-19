import React, { useState } from 'react';
import { Upload, Download, ChevronRight } from 'lucide-react';
import { useDocumentStore } from '../../stores/documentStore';

export function ImportExportView() {
  const { documents, currentDocument } = useDocumentStore();
  const [importPrefix, setImportPrefix] = useState(currentDocument || '');
  const [exportPrefix, setExportPrefix] = useState(currentDocument || '');
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<'create' | 'update' | 'skip'>('create');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    created: number; updated: number; skipped: number; errors: string[];
  } | null>(null);

  const handleExport = () => {
    if (!exportPrefix) return;
    window.open(`/api/v1/export/${exportPrefix}?format=${exportFormat}`);
  };

  const handleImport = async () => {
    if (!importFile || !importPrefix) return;
    setImporting(true);
    setImportResult(null);

    const formData = new FormData();
    formData.append('file', importFile);
    formData.append('mode', importMode);

    try {
      const res = await fetch(`/api/v1/import/${importPrefix}`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const result = await res.json();
      setImportResult(result);
    } catch (e) {
      setImportResult({ created: 0, updated: 0, skipped: 0, errors: [(e as Error).message] });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border bg-bg-secondary shrink-0">
        <h2 className="font-semibold text-text-primary">Import / Export</h2>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-6">
        {/* Export */}
        <div className="bg-bg-secondary rounded-lg border border-border p-4">
          <h3 className="font-semibold text-text-primary mb-3 flex items-center gap-2">
            <Download size={15} className="text-accent-blue" /> Export Requirements
          </h3>
          <div className="grid grid-cols-3 gap-3 mb-3">
            <div>
              <label className="block text-xs text-text-secondary mb-1">Document</label>
              <select
                value={exportPrefix}
                onChange={(e) => setExportPrefix(e.target.value)}
                className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              >
                {documents.map((d) => (
                  <option key={d.prefix} value={d.prefix}>{d.prefix}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-text-secondary mb-1">Format</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'xlsx' | 'csv')}
                className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              >
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV (.csv)</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={handleExport}
                disabled={!exportPrefix}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-accent-blue text-white rounded text-sm hover:bg-blue-400 transition-colors disabled:opacity-50"
              >
                <Download size={13} /> Export
              </button>
            </div>
          </div>
        </div>

        {/* Import */}
        <div className="bg-bg-secondary rounded-lg border border-border p-4">
          <h3 className="font-semibold text-text-primary mb-3 flex items-center gap-2">
            <Upload size={15} className="text-accent-teal" /> Import Requirements
          </h3>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-text-secondary mb-1">Target Document</label>
                <select
                  value={importPrefix}
                  onChange={(e) => setImportPrefix(e.target.value)}
                  className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-teal"
                >
                  {documents.map((d) => (
                    <option key={d.prefix} value={d.prefix}>{d.prefix}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-secondary mb-1">Conflict Mode</label>
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'create' | 'update' | 'skip')}
                  className="w-full px-2 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-teal"
                >
                  <option value="create">Create new (ignore UID)</option>
                  <option value="update">Update existing</option>
                  <option value="skip">Skip duplicates</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-text-secondary mb-1">File (.xlsx or .csv)</label>
              <input
                type="file"
                accept=".xlsx,.csv"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-text-secondary file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-accent-teal/20 file:text-accent-teal file:font-medium cursor-pointer"
              />
            </div>

            <button
              onClick={handleImport}
              disabled={!importFile || !importPrefix || importing}
              className="flex items-center gap-1.5 px-4 py-2 bg-accent-teal text-bg-primary rounded text-sm font-medium hover:bg-teal-300 transition-colors disabled:opacity-50"
            >
              <Upload size={13} />
              {importing ? 'Importing...' : 'Import'}
            </button>

            {importResult && (
              <div className="bg-bg-primary rounded border border-border p-3">
                <h4 className="text-sm font-medium text-text-primary mb-2">Import Result</h4>
                <div className="flex gap-4 text-sm mb-2">
                  <span className="text-accent-teal">✓ {importResult.created} created</span>
                  <span className="text-accent-amber">~ {importResult.updated} updated</span>
                  <span className="text-text-secondary">○ {importResult.skipped} skipped</span>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="space-y-1">
                    {importResult.errors.map((e, i) => (
                      <p key={i} className="text-xs text-accent-red">{e}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
