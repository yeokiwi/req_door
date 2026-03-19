import { create } from 'zustand';
import { Document, Item, documentsApi, itemsApi } from '../api/client';

interface DocumentState {
  documents: Document[];
  currentDocument: string | null;
  items: Item[];
  selectedItem: Item | null;
  isLoading: boolean;
  error: string | null;
  totalItems: number;
  currentPage: number;
  filters: Record<string, string>;

  fetchDocuments: () => Promise<void>;
  setCurrentDocument: (prefix: string) => void;
  fetchItems: (prefix: string, params?: Record<string, string>) => Promise<void>;
  selectItem: (uid: string) => Promise<void>;
  deselectItem: () => void;
  updateItem: (uid: string, data: Partial<Item>) => Promise<void>;
  addItem: (prefix: string, data: Partial<Item>) => Promise<void>;
  deleteItem: (uid: string) => Promise<void>;
  reviewItem: (uid: string) => Promise<void>;
  setFilter: (key: string, value: string) => void;
  clearFilters: () => void;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  currentDocument: null,
  items: [],
  selectedItem: null,
  isLoading: false,
  error: null,
  totalItems: 0,
  currentPage: 1,
  filters: {},

  fetchDocuments: async () => {
    set({ isLoading: true, error: null });
    try {
      const docs = await documentsApi.list();
      set({ documents: docs, isLoading: false });
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false });
    }
  },

  setCurrentDocument: (prefix: string) => {
    set({ currentDocument: prefix, selectedItem: null });
  },

  fetchItems: async (prefix: string, params?: Record<string, string>) => {
    set({ isLoading: true, error: null });
    try {
      const { filters } = get();
      const mergedParams = { ...params, ...filters };
      const result = await documentsApi.getItems(prefix, mergedParams);
      set({
        items: result.items,
        totalItems: result.total,
        currentPage: result.page,
        isLoading: false,
      });
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false });
    }
  },

  selectItem: async (uid: string) => {
    try {
      const item = await itemsApi.get(uid);
      set({ selectedItem: item });
    } catch (e) {
      set({ error: (e as Error).message });
    }
  },

  deselectItem: () => {
    set({ selectedItem: null });
  },

  updateItem: async (uid: string, data: Partial<Item>) => {
    try {
      await itemsApi.update(uid, data);
      const { items, selectedItem } = get();
      set({
        items: items.map((i) => (i.uid === uid ? { ...i, ...data } : i)),
        selectedItem: selectedItem?.uid === uid ? { ...selectedItem, ...data } : selectedItem,
      });
    } catch (e) {
      set({ error: (e as Error).message });
      throw e;
    }
  },

  addItem: async (prefix: string, data: Partial<Item>) => {
    try {
      const result = await documentsApi.addItem(prefix, data);
      const newItem = await itemsApi.get(result.uid);
      const { items } = get();
      set({ items: [...items, newItem] });
    } catch (e) {
      set({ error: (e as Error).message });
      throw e;
    }
  },

  deleteItem: async (uid: string) => {
    try {
      await itemsApi.delete(uid);
      const { items, selectedItem } = get();
      set({
        items: items.filter((i) => i.uid !== uid),
        selectedItem: selectedItem?.uid === uid ? null : selectedItem,
      });
    } catch (e) {
      set({ error: (e as Error).message });
      throw e;
    }
  },

  reviewItem: async (uid: string) => {
    try {
      await itemsApi.review(uid);
      const { items, selectedItem } = get();
      const reviewed = new Date().toISOString();
      set({
        items: items.map((i) => (i.uid === uid ? { ...i, reviewed } : i)),
        selectedItem: selectedItem?.uid === uid ? { ...selectedItem, reviewed } : selectedItem,
      });
    } catch (e) {
      set({ error: (e as Error).message });
      throw e;
    }
  },

  setFilter: (key: string, value: string) => {
    const { filters } = get();
    set({ filters: { ...filters, [key]: value } });
  },

  clearFilters: () => {
    set({ filters: {} });
  },
}));
