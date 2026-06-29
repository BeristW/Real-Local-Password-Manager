import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
import { useEntriesStore } from '@/stores/entries-store';
import { WindowControls } from '@/components/layout/WindowControls';
import { t } from '@/lib/i18n';
import { APP_NAME } from '@/lib/brand';
import { Lock, Moon, Plus, Search, Settings, ShieldCheck, Sun } from 'lucide-react';

const NEW_LABEL_KEY = {
  passwords: 'header.newPassword',
  api_keys: 'header.newApiKey',
  images: 'header.newImage',
  secure_notes: 'header.newNote',
} as const;

export function Header() {
  const lock = useAuthStore((s) => s.lock);
  const { setSearchOpen, theme, setTheme, setSettingsOpen, activeModule } = useUIStore();
  // Subscribe to language to trigger re-render on locale change
  useUIStore((s) => s.language);
  const entries = useEntriesStore((s) => s.entries);

  // Dynamic subtitle: show actual risk count
  const riskCount = entries.filter((e) => e.strength_score > 0 && e.strength_score < 60).length;
  const subtitle = riskCount > 0
    ? `${t('header.unlocked')} - ${riskCount} ${t('header.risksPending')}`
    : t('header.unlocked');

  const cycleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  };

  const newLabel = t(NEW_LABEL_KEY[activeModule as keyof typeof NEW_LABEL_KEY] || 'header.newPassword');

  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="brand-row" data-tauri-drag-region>
        <div className="brand-icon">
          <ShieldCheck size={18} />
        </div>
        <div className="brand-copy">
          <h1>{APP_NAME}</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="searchbar" onClick={() => setSearchOpen(true)}>
        <Search size={16} />
        <span>{t('header.searchPlaceholder')}</span>
        <span className="grow"></span>
        <kbd className="kbd">Ctrl+K</kbd>
      </div>

      <div className="top-actions">
        <button
          className="icon-btn"
          onClick={cycleTheme}
          title={t('header.theme')}
        >
          {theme === 'light' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} title={t('settings.title')}>
          <Settings size={16} />
        </button>
        <button className="pill-btn" onClick={lock} title={t('header.lock')}>
          <Lock size={16} />
          {t('header.lock')}
        </button>
        <button
          className="pill-btn primary"
          onClick={() => {
            const { setNewEntryOpen, setNewApiKeyOpen, setNewImageOpen, setNewNoteOpen, activeModule: mod } = useUIStore.getState();
            if (mod === 'passwords') setNewEntryOpen(true);
            else if (mod === 'api_keys') setNewApiKeyOpen(true);
            else if (mod === 'images') setNewImageOpen(true);
            else setNewNoteOpen(true);
          }}
        >
          <Plus size={16} />
          {newLabel}
        </button>

        {/* Window control buttons (frameless mode) */}
        <WindowControls />
      </div>
    </header>
  );
}
