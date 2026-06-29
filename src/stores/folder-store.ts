import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { Folder, CreateFolderInput } from '@/types';

interface FolderState {
  folders: Folder[];
  isLoading: boolean;

  loadFolders: () => Promise<void>;
  createFolder: (input: CreateFolderInput) => Promise<Folder>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
}

export const useFolderStore = create<FolderState>((set) => ({
  folders: [],
  isLoading: false,

  loadFolders: async () => {
    set({ isLoading: true });
    try {
      const folders = await bridge.listFolders();
      set({ folders, isLoading: false });
    } catch (e) {
      console.error('loadFolders error:', e);
      set({ isLoading: false });
    }
  },

  createFolder: async (input) => {
    const folder = await bridge.createFolder(input);
    set((state) => ({ folders: [...state.folders, folder] }));
    return folder;
  },

  renameFolder: async (id, name) => {
    await bridge.renameFolder(id, name);
    set((state) => ({
      folders: state.folders.map((f) => (f.id === id ? { ...f, name } : f)),
    }));
  },

  deleteFolder: async (id) => {
    await bridge.deleteFolder(id);
    set((state) => ({
      folders: state.folders.filter((f) => f.id !== id),
    }));
  },
}));
