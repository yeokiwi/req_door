import React, { useEffect, useState } from 'react';
import { TopNav } from './components/layout/TopNav';
import { Sidebar } from './components/layout/Sidebar';
import { DocumentView } from './components/documents/DocumentView';
import { TraceMatrix } from './components/traceability/TraceMatrix';
import { BaselineManager } from './components/baselines/BaselineManager';
import { SearchResults } from './components/search/SearchResults';
import { GitPanel } from './components/git/GitPanel';
import { ImportExportView } from './components/importExport/ImportWizard';
import { useUIStore } from './stores/uiStore';
import { useAuthStore } from './stores/authStore';
import { useSSE } from './hooks/useSSE';
import { useKeyboard } from './hooks/useKeyboard';
import { X, CheckCircle, AlertCircle, Info, XCircle } from 'lucide-react';

function NotificationToast() {
  const { notifications, removeNotification } = useUIStore();

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {notifications.map((n) => (
        <div
          key={n.id}
          className={`flex items-start gap-3 px-4 py-3 rounded-lg shadow-lg border max-w-sm fade-in ${
            n.type === 'success' ? 'bg-bg-secondary border-accent-teal/40' :
            n.type === 'error' ? 'bg-bg-secondary border-accent-red/40' :
            n.type === 'warning' ? 'bg-bg-secondary border-accent-amber/40' :
            'bg-bg-secondary border-accent-blue/40'
          }`}
        >
          {n.type === 'success' ? <CheckCircle size={15} className="text-accent-teal shrink-0 mt-0.5" /> :
           n.type === 'error' ? <XCircle size={15} className="text-accent-red shrink-0 mt-0.5" /> :
           n.type === 'warning' ? <AlertCircle size={15} className="text-accent-amber shrink-0 mt-0.5" /> :
           <Info size={15} className="text-accent-blue shrink-0 mt-0.5" />}
          <p className="text-sm text-text-primary flex-1">{n.message}</p>
          <button
            onClick={() => removeNotification(n.id)}
            className="p-0.5 rounded text-text-secondary hover:text-text-primary transition-colors shrink-0"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

function LoginPage() {
  const { login, isLoading, error } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(username, password);
  };

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center">
      <div className="bg-bg-secondary border border-border rounded-xl p-8 w-full max-w-sm shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-accent-blue rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-xl">D</span>
          </div>
          <div>
            <h1 className="font-bold text-text-primary text-lg">Doorstop Web</h1>
            <p className="text-xs text-text-secondary">Requirements Management</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Username</label>
            <input
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="admin"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-secondary mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 bg-bg-primary border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="••••••••"
            />
          </div>
          {error && (
            <p className="text-xs text-accent-red">{error}</p>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 bg-accent-blue text-white rounded font-medium text-sm hover:bg-blue-400 transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <p className="text-xs text-text-secondary text-center mt-4">
          Default: admin / admin
        </p>
      </div>
    </div>
  );
}

function MainApp() {
  const { currentView, gitPanelOpen, setView } = useUIStore();
  const [searchQuery, setSearchQuery] = useState('');

  useSSE();

  useKeyboard({
    'ctrl+k': () => {
      const input = document.querySelector<HTMLInputElement>('input[placeholder*="Search"]');
      input?.focus();
    },
    'ctrl+n': () => {
      // Trigger add item - handled inside DocumentView
    },
    'escape': () => {
      // Close modals handled locally
    },
  });

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    setView('search');
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <TopNav onSearch={handleSearch} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-hidden flex">
          <div className="flex-1 overflow-hidden">
            {currentView === 'documents' && <DocumentView />}
            {currentView === 'traceability' && <TraceMatrix />}
            {currentView === 'baselines' && <BaselineManager />}
            {currentView === 'search' && <SearchResults initialQuery={searchQuery} />}
            {currentView === 'import-export' && <ImportExportView />}
            {currentView === 'settings' && (
              <div className="flex items-center justify-center h-full text-text-secondary">
                Settings panel coming soon
              </div>
            )}
          </div>
          {gitPanelOpen && <GitPanel />}
        </main>
      </div>
      <NotificationToast />
    </div>
  );
}

export function App() {
  const { user, isLoading, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="text-text-secondary">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return <MainApp />;
}
