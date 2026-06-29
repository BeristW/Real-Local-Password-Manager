import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { Folder, Tag, UnlockResponse } from '@/types';

interface AuthState {
  isSetup: boolean;
  isLocked: boolean;
  isLoading: boolean;
  error: string | null;
  initialData: UnlockResponse | null;

  checkSetup: () => Promise<void>;
  setup: (password: string, confirm: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  lock: () => Promise<void>;
  clearError: () => void;
  setInitialData: (data: UnlockResponse) => void;
  updateFolders: (folders: Folder[]) => void;
  updateTags: (tags: Tag[]) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isSetup: false,
  isLocked: true,
  isLoading: false,
  error: null,
  initialData: null,

  checkSetup: async () => {
    try {
      const setup = await bridge.isSetup();
      set({ isSetup: setup, isLocked: setup });
    } catch (e) {
      console.error('checkSetup error:', e);
      set({ isSetup: false, isLocked: true });
    }
  },

  setup: async (password, confirm) => {
    set({ isLoading: true, error: null });
    try {
      await bridge.setupMasterPassword(password, confirm);
      // After setup, auto-unlock
      const data = await bridge.unlock(password);
      set({
        isSetup: true,
        isLocked: false,
        isLoading: false,
        initialData: data,
      });
    } catch (e: unknown) {
      set({ isLoading: false, error: String(e) });
      throw e;
    }
  },

  unlock: async (password) => {
    set({ isLoading: true, error: null });
    try {
      const data = await bridge.unlock(password);
      set({
        isLocked: false,
        isLoading: false,
        initialData: data,
      });
    } catch (e: unknown) {
      set({ isLoading: false, error: String(e) });
      throw e;
    }
  },

  lock: async () => {
    try {
      await bridge.lock();
    } catch (e) {
      console.error('lock error:', e);
    }
    set({ isLocked: true, initialData: null, error: null });
  },

  clearError: () => set({ error: null }),

  setInitialData: (data) => set({ initialData: data }),

  updateFolders: (folders) =>
    set((state) => ({
      initialData: state.initialData
        ? { ...state.initialData, folders }
        : null,
    })),

  updateTags: (tags) =>
    set((state) => ({
      initialData: state.initialData
        ? { ...state.initialData, tags }
        : null,
    })),
}));
