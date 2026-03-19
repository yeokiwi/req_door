import { create } from 'zustand';
import { authApi } from '../api/client';

interface User {
  username: string;
  role: string;
  display_name: string;
  email?: string;
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: string | null;

  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  error: null,

  login: async (username: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authApi.login(username, password);
      set({ user: result.user, isLoading: false });
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false });
      throw e;
    }
  },

  logout: async () => {
    try {
      await authApi.logout();
      set({ user: null });
    } catch {
      set({ user: null });
    }
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const result = await authApi.me();
      set({ user: result.user, isLoading: false });
    } catch {
      set({ user: null, isLoading: false });
    }
  },
}));
