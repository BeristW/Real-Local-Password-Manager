import { useEffect } from 'react';
import { useUIStore } from '@/stores/ui-store';
import { useAuthStore } from '@/stores/auth-store';

export function useKeyboardShortcuts() {
  const setSearchOpen = useUIStore((s) => s.setSearchOpen);
  const setNewEntryOpen = useUIStore((s) => s.setNewEntryOpen);
  const setGeneratorOpen = useUIStore((s) => s.setGeneratorOpen);
  const lock = useAuthStore((s) => s.lock);
  const isLocked = useAuthStore((s) => s.isLocked);

  useEffect(() => {
    if (isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K: Open search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }

      // Ctrl+N: New entry
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        setNewEntryOpen(true);
      }

      // Ctrl+L: Lock
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') {
        e.preventDefault();
        lock();
      }

      // Ctrl+G: Generator
      if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
        e.preventDefault();
        setGeneratorOpen(true);
      }

      // Escape: Close search and other panels
      if (e.key === 'Escape') {
        setSearchOpen(false);
        useUIStore.getState().setSettingsOpen(false);
        useUIStore.getState().setGeneratorOpen(false);
        useUIStore.getState().setNewEntryOpen(false);
        useUIStore.getState().setNewApiKeyOpen(false);
        useUIStore.getState().setNewImageOpen(false);
        useUIStore.getState().setNewNoteOpen(false);
      }

      // Ctrl+,: Open settings
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        useUIStore.getState().setSettingsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLocked, setSearchOpen, setNewEntryOpen, setGeneratorOpen, lock]);
}
