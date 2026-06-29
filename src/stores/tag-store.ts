import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { Tag, CreateTagInput } from '@/types';

interface TagState {
  tags: Tag[];
  isLoading: boolean;

  loadTags: () => Promise<void>;
  createTag: (input: CreateTagInput) => Promise<Tag>;
  deleteTag: (id: string) => Promise<void>;
  // Password entry tags
  assignTag: (entryId: string, tagId: string) => Promise<void>;
  removeTag: (entryId: string, tagId: string) => Promise<void>;
  // API key tags
  assignApiKeyTag: (apiKeyId: string, tagId: string) => Promise<void>;
  removeApiKeyTag: (apiKeyId: string, tagId: string) => Promise<void>;
  // Image tags
  assignImageTag: (imageId: string, tagId: string) => Promise<void>;
  removeImageTag: (imageId: string, tagId: string) => Promise<void>;
  // Secure note tags
  assignSecureNoteTag: (noteId: string, tagId: string) => Promise<void>;
  removeSecureNoteTag: (noteId: string, tagId: string) => Promise<void>;
}

export const useTagStore = create<TagState>((set) => ({
  tags: [],
  isLoading: false,

  loadTags: async () => {
    set({ isLoading: true });
    try {
      const tags = await bridge.listTags();
      set({ tags, isLoading: false });
    } catch (e) {
      console.error('loadTags error:', e);
      set({ isLoading: false });
    }
  },

  createTag: async (input) => {
    const tag = await bridge.createTag(input);
    set((state) => ({ tags: [...state.tags, tag] }));
    return tag;
  },

  deleteTag: async (id) => {
    await bridge.deleteTag(id);
    set((state) => ({ tags: state.tags.filter((t) => t.id !== id) }));
  },

  assignTag: async (entryId, tagId) => {
    await bridge.assignTag(entryId, tagId);
  },

  removeTag: async (entryId, tagId) => {
    await bridge.removeTag(entryId, tagId);
  },

  assignApiKeyTag: async (apiKeyId, tagId) => {
    await bridge.assignApiKeyTag(apiKeyId, tagId);
  },

  removeApiKeyTag: async (apiKeyId, tagId) => {
    await bridge.removeApiKeyTag(apiKeyId, tagId);
  },

  assignImageTag: async (imageId, tagId) => {
    await bridge.assignImageTag(imageId, tagId);
  },

  removeImageTag: async (imageId, tagId) => {
    await bridge.removeImageTag(imageId, tagId);
  },

  assignSecureNoteTag: async (noteId, tagId) => {
    await bridge.assignSecureNoteTag(noteId, tagId);
  },

  removeSecureNoteTag: async (noteId, tagId) => {
    await bridge.removeSecureNoteTag(noteId, tagId);
  },
}));
