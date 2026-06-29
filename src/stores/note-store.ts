import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { SecureNoteListItem, SecureNote, CreateSecureNoteInput, UpdateSecureNoteInput } from '@/types';

interface NoteState {
  notes: SecureNoteListItem[];
  selectedNote: SecureNote | null;
  isLoading: boolean;
  activeFolderId: string | null;
  showFavorites: boolean;

  loadNotes: (folderId?: string) => Promise<void>;
  selectNote: (id: string) => Promise<void>;
  clearSelection: () => void;
  createNote: (input: CreateSecureNoteInput) => Promise<SecureNote>;
  updateNote: (id: string, input: UpdateSecureNoteInput) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  togglePin: (id: string) => Promise<void>;
  setActiveFolderId: (id: string | null) => void;
  setShowFavorites: (show: boolean) => void;
}

const toSecureNoteListItem = (note: SecureNote): SecureNoteListItem => ({
  id: note.id,
  title: note.title,
  category: note.category,
  folder_id: note.folder_id,
  is_favorite: note.is_favorite,
  is_pinned: note.is_pinned,
  created_at: note.created_at,
  updated_at: note.updated_at,
  tags: note.tags,
});

const belongsToFolder = (folderId: string | null, item: { folder_id?: string }) =>
  !folderId || item.folder_id === folderId;

const refreshNotesInBackground = async () => {
  try {
    const { activeFolderId } = useNoteStore.getState();
    const notes = await bridge.listSecureNotes(activeFolderId || undefined);
    useNoteStore.setState({ notes });
  } catch (e) {
    console.error('background notes refresh error:', e);
  }
};

export const useNoteStore = create<NoteState>((set, get) => ({
  notes: [],
  selectedNote: null,
  isLoading: false,
  activeFolderId: null,
  showFavorites: false,

  loadNotes: async (folderId) => {
    set({ isLoading: true });
    try {
      const notes = await bridge.listSecureNotes(folderId);
      set({ notes, isLoading: false });
    } catch (e) {
      console.error('loadNotes error:', e);
      set({ isLoading: false });
    }
  },

  selectNote: async (id) => {
    try {
      const note = await bridge.getSecureNote(id);
      const listItem = toSecureNoteListItem(note);
      const { activeFolderId } = get();
      set((state) => ({
        selectedNote: note,
        notes: belongsToFolder(activeFolderId, listItem)
          ? state.notes.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : state.notes,
      }));
    } catch (e) {
      console.error('selectNote error:', e);
    }
  },

  clearSelection: () => set({ selectedNote: null }),

  createNote: async (input) => {
    const note = await bridge.createSecureNote(input);
    const listItem = toSecureNoteListItem(note);
    const { activeFolderId } = get();
    set((state) => ({
      notes: belongsToFolder(activeFolderId, listItem)
        ? [listItem, ...state.notes.filter((e) => e.id !== note.id)]
        : state.notes,
      selectedNote: note,
    }));
    void refreshNotesInBackground();
    return note;
  },

  updateNote: async (id, input) => {
    const note = await bridge.updateSecureNote(id, input);
    const listItem = toSecureNoteListItem(note);
    const { activeFolderId } = get();
    set((state) => ({
      selectedNote: note,
      notes: belongsToFolder(activeFolderId, listItem)
        ? state.notes.some((e) => e.id === id)
          ? state.notes.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : [listItem, ...state.notes]
        : state.notes.filter((e) => e.id !== id),
    }));
    void refreshNotesInBackground();
  },

  deleteNote: async (id) => {
    await bridge.deleteSecureNote(id);
    set((state) => ({
      selectedNote: state.selectedNote?.id === id ? null : state.selectedNote,
      notes: state.notes.filter((e) => e.id !== id),
    }));
    void refreshNotesInBackground();
  },

  toggleFavorite: async (id) => {
    try {
      const newState = await bridge.toggleSecureNoteFavorite(id);
      set((state) => ({
        notes: state.notes.map((e) => e.id === id ? { ...e, is_favorite: newState } : e),
        selectedNote: state.selectedNote?.id === id
          ? { ...state.selectedNote, is_favorite: newState }
          : state.selectedNote,
      }));
    } catch (e) {
      console.error('toggleSecureNoteFavorite error:', e);
    }
  },

  togglePin: async (id) => {
    try {
      const newState = await bridge.toggleSecureNotePin(id);
      set((state) => ({
        notes: state.notes.map((e) => e.id === id ? { ...e, is_pinned: newState } : e),
        selectedNote: state.selectedNote?.id === id
          ? { ...state.selectedNote, is_pinned: newState }
          : state.selectedNote,
      }));
    } catch (e) {
      console.error('toggleSecureNotePin error:', e);
    }
  },

  setActiveFolderId: (id) => set({ activeFolderId: id }),
  setShowFavorites: (show) => set({ showFavorites: show }),
}));
