import { create } from 'zustand';
import type { ActiveModule } from '@/types';
import { getLocale, setLocale, subscribeLocale } from '@/lib/i18n';

export type Language = 'zh-CN' | 'en-US';
export type FilterType = 'all' | 'risk' | 'favorite' | 'recent' | 'needsRotation' | 'expired';
export type SortType = 'updated' | 'strength' | 'alpha';

const STORAGE_KEY = 'rlpm-ui';

interface UIPersisted {
  theme: 'light' | 'dark' | 'system';
  sidebarOpen: boolean;
  viewMode: 'list' | 'board';
  activeModule: ActiveModule;
  language: Language;
}

function loadPersisted(): Partial<UIPersisted> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function savePersisted(state: Partial<UIPersisted>) {
  try {
    const existing = loadPersisted();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...state }));
  } catch { /* ignore */ }
}

interface UIState {
  sidebarOpen: boolean;
  searchOpen: boolean;
  newEntryOpen: boolean;
  newApiKeyOpen: boolean;
  newImageOpen: boolean;
  newNoteOpen: boolean;
  generatorOpen: boolean;
  settingsOpen: boolean;
  securityCenterOpen: boolean;
  showTrash: boolean;
  theme: 'light' | 'dark' | 'system';
  activeModule: ActiveModule;
  viewMode: 'list' | 'board';
  language: Language;
  editRequestCounter: number;
  activeFilter: FilterType;
  activeSort: SortType;

  toggleSidebar: () => void;
  setSearchOpen: (open: boolean) => void;
  setNewEntryOpen: (open: boolean) => void;
  setNewApiKeyOpen: (open: boolean) => void;
  setNewImageOpen: (open: boolean) => void;
  setNewNoteOpen: (open: boolean) => void;
  setGeneratorOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setSecurityCenterOpen: (open: boolean) => void;
  setShowTrash: (v: boolean) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setActiveModule: (module: ActiveModule) => void;
  setViewMode: (mode: 'list' | 'board') => void;
  setLanguage: (lang: Language) => void;
  requestEdit: () => void;
  setActiveFilter: (filter: FilterType) => void;
  setActiveSort: (sort: SortType) => void;
}

const persisted = loadPersisted();

export const useUIStore = create<UIState>((set) => {
  // Subscribe to external locale changes (e.g. from i18n module)
  subscribeLocale(() => {
    set({ language: getLocale() });
  });

  return {
    sidebarOpen: persisted.sidebarOpen ?? true,
    searchOpen: false,
    newEntryOpen: false,
    newApiKeyOpen: false,
    newImageOpen: false,
    newNoteOpen: false,
    generatorOpen: false,
    settingsOpen: false,
    securityCenterOpen: false,
    showTrash: false,
    theme: persisted.theme ?? ('dark' as 'light' | 'dark' | 'system'),
    activeModule: persisted.activeModule ?? ('passwords' as ActiveModule),
    viewMode: persisted.viewMode ?? ('list' as 'list' | 'board'),
    language: getLocale(),
    editRequestCounter: 0,
    activeFilter: 'all' as FilterType,
    activeSort: 'updated' as SortType,

    toggleSidebar: () => set((s) => {
      const next = !s.sidebarOpen;
      savePersisted({ sidebarOpen: next });
      return { sidebarOpen: next };
    }),
    setSearchOpen: (open) => set({ searchOpen: open }),
    setNewEntryOpen: (open) => set({ newEntryOpen: open }),
    setNewApiKeyOpen: (open) => set({ newApiKeyOpen: open }),
    setNewImageOpen: (open) => set({ newImageOpen: open }),
    setNewNoteOpen: (open) => set({ newNoteOpen: open }),
    setGeneratorOpen: (open) => set({ generatorOpen: open }),
    setSettingsOpen: (open) => set({ settingsOpen: open }),
    setSecurityCenterOpen: (open) => set({ securityCenterOpen: open }),
    setShowTrash: (v) => set({ showTrash: v }),
    setTheme: (theme) => {
      savePersisted({ theme });
      set({ theme });
    },
    setActiveModule: (module) => set({ activeModule: module, showTrash: false, activeFilter: 'all' as FilterType, activeSort: 'updated' as SortType }),
    setViewMode: (mode) => {
      savePersisted({ viewMode: mode });
      set({ viewMode: mode });
    },
    setLanguage: (lang) => {
      setLocale(lang);
      set({ language: lang });
    },
    requestEdit: () => set((s) => ({ editRequestCounter: s.editRequestCounter + 1 })),
    setActiveFilter: (filter) => set({ activeFilter: filter }),
    setActiveSort: (sort) => set({ activeSort: sort }),
  };
});
