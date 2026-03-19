import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type View = 'documents' | 'traceability' | 'graph' | 'baselines' | 'search' | 'settings' | 'git' | 'import-export';
type Theme = 'dark' | 'light' | 'system';

interface UIState {
  theme: Theme;
  sidebarOpen: boolean;
  gitPanelOpen: boolean;
  currentView: View;
  editorOpen: boolean;
  notifications: Array<{ id: string; message: string; type: 'info' | 'success' | 'warning' | 'error' }>;

  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
  toggleGitPanel: () => void;
  setView: (view: View) => void;
  openEditor: () => void;
  closeEditor: () => void;
  addNotification: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  removeNotification: (id: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      sidebarOpen: true,
      gitPanelOpen: false,
      currentView: 'documents',
      editorOpen: false,
      notifications: [],

      setTheme: (theme: Theme) => {
        set({ theme });
        const root = document.documentElement;
        if (theme === 'dark') root.classList.add('dark');
        else if (theme === 'light') root.classList.remove('dark');
        else {
          const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
          prefersDark ? root.classList.add('dark') : root.classList.remove('dark');
        }
      },

      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      toggleGitPanel: () => set((s) => ({ gitPanelOpen: !s.gitPanelOpen })),
      setView: (view: View) => set({ currentView: view }),
      openEditor: () => set({ editorOpen: true }),
      closeEditor: () => set({ editorOpen: false }),

      addNotification: (message: string, type = 'info') => {
        const id = Date.now().toString();
        set((s) => ({
          notifications: [...s.notifications, { id, message, type }],
        }));
        setTimeout(() => {
          get().removeNotification(id);
        }, 5000);
      },

      removeNotification: (id: string) => {
        set((s) => ({
          notifications: s.notifications.filter((n) => n.id !== id),
        }));
      },
    }),
    { name: 'doorstop-ui-state', partialize: (state) => ({ theme: state.theme }) }
  )
);
