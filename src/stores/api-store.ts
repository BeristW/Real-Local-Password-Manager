import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { ApiKeyListItem, ApiKey, CreateApiKeyInput, UpdateApiKeyInput } from '@/types';

interface ApiKeyState {
  apiKeys: ApiKeyListItem[];
  selectedApiKey: ApiKey | null;
  isLoading: boolean;
  activeFolderId: string | null;
  showFavorites: boolean;

  loadApiKeys: (folderId?: string) => Promise<void>;
  selectApiKey: (id: string) => Promise<void>;
  clearSelection: () => void;
  createApiKey: (input: CreateApiKeyInput) => Promise<ApiKey>;
  updateApiKey: (id: string, input: UpdateApiKeyInput) => Promise<void>;
  deleteApiKey: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  togglePin: (id: string) => Promise<void>;
  setActiveFolderId: (id: string | null) => void;
  setShowFavorites: (show: boolean) => void;
}

const toApiKeyListItem = (apiKey: ApiKey): ApiKeyListItem => ({
  id: apiKey.id,
  title: apiKey.title,
  organization: apiKey.organization,
  folder_id: apiKey.folder_id,
  is_favorite: apiKey.is_favorite,
  is_pinned: apiKey.is_pinned,
  created_at: apiKey.created_at,
  updated_at: apiKey.updated_at,
  expires_at: apiKey.expires_at,
  tags: apiKey.tags,
});

const belongsToFolder = (folderId: string | null, item: { folder_id?: string }) =>
  !folderId || item.folder_id === folderId;

const refreshApiKeysInBackground = async () => {
  try {
    const { activeFolderId } = useApiKeyStore.getState();
    const apiKeys = await bridge.listApiKeys(activeFolderId || undefined);
    useApiKeyStore.setState({ apiKeys });
  } catch (e) {
    console.error('background apiKeys refresh error:', e);
  }
};

export const useApiKeyStore = create<ApiKeyState>((set, get) => ({
  apiKeys: [],
  selectedApiKey: null,
  isLoading: false,
  activeFolderId: null,
  showFavorites: false,

  loadApiKeys: async (folderId) => {
    set({ isLoading: true });
    try {
      const apiKeys = await bridge.listApiKeys(folderId);
      set({ apiKeys, isLoading: false });
    } catch (e) {
      console.error('loadApiKeys error:', e);
      set({ isLoading: false });
    }
  },

  selectApiKey: async (id) => {
    try {
      const apiKey = await bridge.getApiKey(id);
      const listItem = toApiKeyListItem(apiKey);
      const { activeFolderId } = get();
      set((state) => ({
        selectedApiKey: apiKey,
        apiKeys: belongsToFolder(activeFolderId, listItem)
          ? state.apiKeys.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : state.apiKeys,
      }));
    } catch (e) {
      console.error('selectApiKey error:', e);
    }
  },

  clearSelection: () => set({ selectedApiKey: null }),

  createApiKey: async (input) => {
    const apiKey = await bridge.createApiKey(input);
    const listItem = toApiKeyListItem(apiKey);
    const { activeFolderId } = get();
    set((state) => ({
      apiKeys: belongsToFolder(activeFolderId, listItem)
        ? [listItem, ...state.apiKeys.filter((e) => e.id !== apiKey.id)]
        : state.apiKeys,
      selectedApiKey: apiKey,
    }));
    void refreshApiKeysInBackground();
    return apiKey;
  },

  updateApiKey: async (id, input) => {
    const apiKey = await bridge.updateApiKey(id, input);
    const listItem = toApiKeyListItem(apiKey);
    const { activeFolderId } = get();
    set((state) => ({
      selectedApiKey: apiKey,
      apiKeys: belongsToFolder(activeFolderId, listItem)
        ? state.apiKeys.some((e) => e.id === id)
          ? state.apiKeys.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : [listItem, ...state.apiKeys]
        : state.apiKeys.filter((e) => e.id !== id),
    }));
    void refreshApiKeysInBackground();
  },

  deleteApiKey: async (id) => {
    await bridge.deleteApiKey(id);
    set((state) => ({
      selectedApiKey: state.selectedApiKey?.id === id ? null : state.selectedApiKey,
      apiKeys: state.apiKeys.filter((e) => e.id !== id),
    }));
    void refreshApiKeysInBackground();
  },

  toggleFavorite: async (id) => {
    try {
      const newState = await bridge.toggleApiKeyFavorite(id);
      set((state) => ({
        apiKeys: state.apiKeys.map((e) => e.id === id ? { ...e, is_favorite: newState } : e),
        selectedApiKey: state.selectedApiKey?.id === id
          ? { ...state.selectedApiKey, is_favorite: newState }
          : state.selectedApiKey,
      }));
    } catch (e) {
      console.error('toggleApiKeyFavorite error:', e);
    }
  },

  togglePin: async (id) => {
    try {
      const newState = await bridge.toggleApiKeyPin(id);
      set((state) => ({
        apiKeys: state.apiKeys.map((e) => e.id === id ? { ...e, is_pinned: newState } : e),
        selectedApiKey: state.selectedApiKey?.id === id
          ? { ...state.selectedApiKey, is_pinned: newState }
          : state.selectedApiKey,
      }));
    } catch (e) {
      console.error('toggleApiKeyPin error:', e);
    }
  },

  setActiveFolderId: (id) => set({ activeFolderId: id }),
  setShowFavorites: (show) => set({ showFavorites: show }),
}));
