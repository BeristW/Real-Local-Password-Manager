import { create } from 'zustand';
import { load } from '@tauri-apps/plugin-store';

interface SettingsState {
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  loaded: boolean;
  loadSettings: () => Promise<void>;
  setAutoLockMinutes: (v: number) => void;
  setClipboardClearSeconds: (v: number) => void;
}

const DEFAULT_AUTO_LOCK = 5;
const DEFAULT_CLIP_CLEAR = 30;

let store: Awaited<ReturnType<typeof load>> | null = null;

async function getStore() {
  if (!store) {
    store = await load('settings.json', { defaults: { autoLockMinutes: DEFAULT_AUTO_LOCK, clipboardClearSeconds: DEFAULT_CLIP_CLEAR }, autoSave: true });
  }
  return store;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  autoLockMinutes: DEFAULT_AUTO_LOCK,
  clipboardClearSeconds: DEFAULT_CLIP_CLEAR,
  loaded: false,

  loadSettings: async () => {
    try {
      const s = await getStore();
      const autoLock = (await s.get<number>('autoLockMinutes')) ?? DEFAULT_AUTO_LOCK;
      const clipClear = (await s.get<number>('clipboardClearSeconds')) ?? DEFAULT_CLIP_CLEAR;
      set({ autoLockMinutes: autoLock, clipboardClearSeconds: clipClear, loaded: true });
    } catch (e) {
      console.error('loadSettings error:', e);
      set({ loaded: true });
    }
  },

  setAutoLockMinutes: (v) => {
    set({ autoLockMinutes: v });
    getStore().then(s => s.set('autoLockMinutes', v));
  },

  setClipboardClearSeconds: (v) => {
    set({ clipboardClearSeconds: v });
    getStore().then(s => s.set('clipboardClearSeconds', v));
  },
}));
