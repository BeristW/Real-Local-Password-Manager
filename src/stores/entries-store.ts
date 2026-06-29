import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { EntryListItem, PasswordEntry, CreateEntryInput, UpdateEntryInput } from '@/types';

interface EntriesState {
  entries: EntryListItem[];
  selectedEntry: PasswordEntry | null;
  isLoading: boolean;
  searchQuery: string;
  activeFolderId: string | null;
  showFavorites: boolean;
  showRisks: boolean;

  loadEntries: (folderId?: string) => Promise<void>;
  loadAllEntries: () => Promise<void>;
  selectEntry: (id: string) => Promise<void>;
  clearSelection: () => void;
  createEntry: (input: CreateEntryInput) => Promise<PasswordEntry>;
  updateEntry: (id: string, input: UpdateEntryInput) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  togglePin: (id: string) => Promise<void>;
  setSearchQuery: (query: string) => void;
  setActiveFolderId: (id: string | null) => void;
  setShowFavorites: (show: boolean) => void;
  setShowRisks: (show: boolean) => void;
  searchResults: EntryListItem[];
  search: (query: string) => Promise<void>;
}

const toEntryListItem = (entry: PasswordEntry): EntryListItem => ({
  id: entry.id,
  title: entry.title,
  category: entry.category,
  folder_id: entry.folder_id,
  is_favorite: entry.is_favorite,
  is_pinned: entry.is_pinned,
  strength_score: entry.strength_score,
  access_count: entry.access_count,
  created_at: entry.created_at,
  updated_at: entry.updated_at,
  expires_at: entry.expires_at,
  tags: entry.tags,
});

const belongsToFolder = (folderId: string | null, item: { folder_id?: string }) =>
  !folderId || item.folder_id === folderId;

const refreshEntriesInBackground = async () => {
  try {
    const { activeFolderId } = useEntriesStore.getState();
    const entries = await bridge.listEntries(activeFolderId || undefined);
    useEntriesStore.setState({ entries });
  } catch (e) {
    console.error('background entries refresh error:', e);
  }
};

export const useEntriesStore = create<EntriesState>((set, get) => ({
  entries: [],
  selectedEntry: null,
  isLoading: false,
  searchQuery: '',
  activeFolderId: null,
  showFavorites: false,
  showRisks: false,
  searchResults: [],

  loadEntries: async (folderId) => {
    set({ isLoading: true });
    try {
      const entries = await bridge.listEntries(folderId);
      set({ entries, isLoading: false });
    } catch (e) {
      console.error('loadEntries error:', e);
      set({ isLoading: false });
    }
  },

  /** Always load ALL entries regardless of activeFolderId */
  loadAllEntries: async () => {
    try {
      const entries = await bridge.listEntries();
      set({ entries });
    } catch (e) {
      console.error('loadAllEntries error:', e);
    }
  },

  selectEntry: async (id) => {
    try {
      const entry = await bridge.getEntry(id);
      const listItem = toEntryListItem(entry);
      const { activeFolderId } = get();
      set((state) => ({
        selectedEntry: entry,
        entries: belongsToFolder(activeFolderId, listItem)
          ? state.entries.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : state.entries,
      }));
    } catch (e) {
      console.error('selectEntry error:', e);
    }
  },

  clearSelection: () => set({ selectedEntry: null }),

  createEntry: async (input) => {
    const entry = await bridge.createEntry(input);
    const listItem = toEntryListItem(entry);
    const { activeFolderId } = get();
    set((state) => ({
      entries: belongsToFolder(activeFolderId, listItem)
        ? [listItem, ...state.entries.filter((e) => e.id !== entry.id)]
        : state.entries,
      selectedEntry: entry,
    }));
    void refreshEntriesInBackground();
    return entry;
  },

  updateEntry: async (id, input) => {
    const entry = await bridge.updateEntry(id, input);
    const listItem = toEntryListItem(entry);
    const { activeFolderId } = get();
    set((state) => ({
      selectedEntry: entry,
      entries: belongsToFolder(activeFolderId, listItem)
        ? state.entries.some((e) => e.id === id)
          ? state.entries.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : [listItem, ...state.entries]
        : state.entries.filter((e) => e.id !== id),
    }));
    void refreshEntriesInBackground();
  },

  deleteEntry: async (id) => {
    await bridge.deleteEntry(id);
    set((state) => ({
      selectedEntry: state.selectedEntry?.id === id ? null : state.selectedEntry,
      entries: state.entries.filter((e) => e.id !== id),
    }));
    void refreshEntriesInBackground();
  },

  toggleFavorite: async (id) => {
    try {
      const newState = await bridge.toggleFavorite(id);
      set((state) => ({
        entries: state.entries.map((e) => e.id === id ? { ...e, is_favorite: newState } : e),
        selectedEntry: state.selectedEntry?.id === id
          ? { ...state.selectedEntry, is_favorite: newState }
          : state.selectedEntry,
      }));
    } catch (e) {
      console.error('toggleFavorite error:', e);
    }
  },

  togglePin: async (id) => {
    try {
      const newState = await bridge.togglePin(id);
      set((state) => ({
        entries: state.entries.map((e) => e.id === id ? { ...e, is_pinned: newState } : e),
        selectedEntry: state.selectedEntry?.id === id
          ? { ...state.selectedEntry, is_pinned: newState }
          : state.selectedEntry,
      }));
    } catch (e) {
      console.error('togglePin error:', e);
    }
  },

  setSearchQuery: (query) => set({ searchQuery: query }),
  setActiveFolderId: (id) => set({ activeFolderId: id }),
  setShowFavorites: (show) => set({ showFavorites: show }),
  setShowRisks: (show) => set({ showRisks: show }),

  search: async (query) => {
    if (!query.trim()) {
      set({ searchResults: [] });
      return;
    }
    try {
      const results = await bridge.searchEntries(query);
      set({ searchResults: results });
    } catch (e) {
      console.error('search error:', e);
    }
  },
}));
