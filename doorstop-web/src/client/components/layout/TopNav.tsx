import React, { useState } from 'react';
import { Menu, Search, GitBranch, Settings, CheckCircle, XCircle, AlertCircle, Bell } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { validateApi } from '../../api/client';

interface TopNavProps {
  onSearch: (query: string) => void;
}

export function TopNav({ onSearch }: TopNavProps) {
  const { toggleSidebar, toggleGitPanel, setView, addNotification } = useUIStore();
  const { user, logout } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [validationState, setValidationState] = useState<'ok' | 'warn' | 'error' | null>(null);
  const [validating, setValidating] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearch(searchQuery.trim());
      setView('search');
    }
  };

  const handleValidate = async () => {
    setValidating(true);
    try {
      const result = await validateApi.validateAll();
      if (result.valid) {
        setValidationState('ok');
        addNotification('All requirements are valid!', 'success');
      } else {
        const hasErrors = result.issues.some((i) => i.toLowerCase().includes('error'));
        setValidationState(hasErrors ? 'error' : 'warn');
        addNotification(`Found ${result.issues.length} validation issue(s)`, 'warning');
      }
    } catch {
      setValidationState('error');
      addNotification('Validation failed', 'error');
    } finally {
      setValidating(false);
    }
  };

  return (
    <header className="h-12 bg-bg-secondary border-b border-border flex items-center px-4 gap-3 shrink-0 z-20">
      <button
        onClick={toggleSidebar}
        className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
        title="Toggle sidebar"
      >
        <Menu size={18} />
      </button>

      <div className="flex items-center gap-2">
        <div className="w-6 h-6 bg-accent-blue rounded flex items-center justify-center">
          <span className="text-white font-bold text-xs">D</span>
        </div>
        <span className="font-semibold text-text-primary text-sm hidden sm:block">Doorstop Web</span>
      </div>

      <nav className="flex items-center gap-1 text-sm ml-2">
        <button
          onClick={() => setView('documents')}
          className="px-3 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          Documents
        </button>
        <button
          onClick={() => setView('traceability')}
          className="px-3 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          Traceability
        </button>
        <button
          onClick={() => setView('baselines')}
          className="px-3 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
        >
          Baselines
        </button>
      </nav>

      <form onSubmit={handleSearch} className="flex-1 max-w-lg">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            placeholder="Search requirements... (e.g. status:approved, REQ*)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-4 py-1.5 bg-bg-primary border border-border rounded text-sm text-text-primary placeholder-text-secondary focus:outline-none focus:border-accent-blue"
          />
        </div>
      </form>

      <div className="flex items-center gap-2 ml-auto">
        <button
          onClick={handleValidate}
          disabled={validating}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border border-border hover:bg-bg-hover transition-colors"
          title="Validate requirements"
        >
          {validationState === 'ok' ? (
            <CheckCircle size={14} className="text-accent-teal" />
          ) : validationState === 'error' ? (
            <XCircle size={14} className="text-accent-red" />
          ) : validationState === 'warn' ? (
            <AlertCircle size={14} className="text-accent-amber" />
          ) : (
            <CheckCircle size={14} className="text-text-secondary" />
          )}
          <span className="text-text-secondary">Validate</span>
        </button>

        <button
          onClick={toggleGitPanel}
          className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="Git panel"
        >
          <GitBranch size={18} />
        </button>

        <button
          onClick={() => setView('settings')}
          className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="Settings"
        >
          <Settings size={18} />
        </button>

        {user && (
          <div className="relative group">
            <button className="flex items-center gap-2 px-2 py-1 rounded hover:bg-bg-hover transition-colors">
              <div className="w-6 h-6 rounded-full bg-accent-purple flex items-center justify-center text-white text-xs font-semibold">
                {user.display_name?.[0]?.toUpperCase() || user.username[0].toUpperCase()}
              </div>
            </button>
            <div className="absolute right-0 top-full mt-1 bg-bg-secondary border border-border rounded shadow-lg py-1 min-w-32 hidden group-hover:block z-50">
              <div className="px-3 py-1 text-xs text-text-secondary border-b border-border mb-1">
                {user.username}
              </div>
              <button
                onClick={() => logout()}
                className="w-full text-left px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
