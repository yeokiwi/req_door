import React, { useState, useEffect } from 'react';
import { Search, ChevronRight } from 'lucide-react';
import { searchApi } from '../../api/client';
import { useDocumentStore } from '../../stores/documentStore';
import { useUIStore } from '../../stores/uiStore';
import { Badge } from '../common/Badge';
import type { SearchResult } from '../../api/client';

interface SearchResultsProps {
  initialQuery?: string;
}

export function SearchResults({ initialQuery = '' }: SearchResultsProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const { setCurrentDocument, fetchItems, selectItem } = useDocumentStore();
  const { setView } = useUIStore();

  useEffect(() => {
    if (initialQuery) {
      doSearch(initialQuery);
    }
  }, [initialQuery]);

  const doSearch = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const result = await searchApi.search({ q: q.trim(), limit: '100' });
      setResults(result.results);
      setTotal(result.total);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch(query);
  };

  const handleNavigate = async (result: SearchResult) => {
    setCurrentDocument(result.prefix);
    await fetchItems(result.prefix);
    await selectItem(result.uid);
    setView('documents');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border bg-bg-secondary shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-3 items-center">
          <div className="relative flex-1 max-w-xl">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search requirements... (e.g. status:approved priority:high REQ*)"
              className="w-full pl-9 pr-4 py-2 bg-bg-primary border border-border rounded text-sm text-text-primary placeholder-text-secondary focus:outline-none focus:border-accent-blue"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-accent-blue text-white rounded text-sm hover:bg-blue-400 transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="text-center py-12 text-text-secondary">Searching...</div>
        ) : results.length === 0 && query ? (
          <div className="text-center py-12 text-text-secondary">
            No results for <span className="text-text-primary">"{query}"</span>
          </div>
        ) : (
          <>
            {total > 0 && (
              <p className="text-xs text-text-secondary mb-3">
                {total} result{total !== 1 ? 's' : ''} found
              </p>
            )}
            <div className="space-y-2">
              {results.map((result) => (
                <button
                  key={result.uid}
                  onClick={() => handleNavigate(result)}
                  className="w-full text-left bg-bg-secondary border border-border rounded-lg p-3 hover:border-accent-blue hover:bg-bg-hover transition-colors group"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-semibold text-accent-blue text-sm">{result.uid}</span>
                    {result.extended.status && (
                      <Badge label={String(result.extended.status)} />
                    )}
                    {result.extended.priority && (
                      <Badge label={String(result.extended.priority)} />
                    )}
                    <ChevronRight size={14} className="ml-auto text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  {result.header && (
                    <p className="text-sm text-text-primary font-medium mb-1">{result.header}</p>
                  )}
                  {result.text && (
                    <p className="text-xs text-text-secondary line-clamp-2">{result.text}</p>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
