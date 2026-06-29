import { useEffect, useState, Component, type ReactNode } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useEntriesStore } from '@/stores/entries-store';
import { useApiKeyStore } from '@/stores/api-store';
import { useImageStore } from '@/stores/image-store';
import { useFolderStore } from '@/stores/folder-store';
import { useTagStore } from '@/stores/tag-store';
import { useUIStore } from '@/stores/ui-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useAutoLock } from '@/hooks/useAutoLock';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { SetupScreen } from '@/components/auth/SetupScreen';
import { UnlockScreen } from '@/components/auth/UnlockScreen';
import { AppShell } from '@/components/layout/AppShell';
import { Shield, Loader2 } from 'lucide-react';
import { t } from '@/lib/i18n';
import { APP_NAME } from '@/lib/brand';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message + '\n' + error.stack };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ color: 'white', padding: '40px', background: '#1a1a2e', fontFamily: 'monospace', minHeight: '100vh' }}>
          <h1 style={{ color: '#ff6b6b' }}>{t('app.runtimeError')}</h1>
          <pre style={{ background: '#16213e', padding: '16px', borderRadius: '8px', whiteSpace: 'pre-wrap' }}>
            {this.state.error}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ConfirmProvider>
        <AppInner />
      </ConfirmProvider>
    </ErrorBoundary>
  );
}

function AppInner() {
  const { isSetup, isLocked, checkSetup, initialData } = useAuthStore();
  const loadEntries = useEntriesStore((s) => s.loadEntries);
  const loadApiKeys = useApiKeyStore((s) => s.loadApiKeys);
  const loadImages = useImageStore((s) => s.loadImages);
  const loadFolders = useFolderStore((s) => s.loadFolders);
  const loadTags = useTagStore((s) => s.loadTags);
  const { loadSettings, autoLockMinutes } = useSettingsStore();
  const theme = useUIStore((s) => s.theme);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (theme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.add(isDark ? 'dark' : 'light');
    } else if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    const init = async () => {
      try {
        await Promise.all([checkSetup(), loadSettings()]);
      } catch (e) {
        setInitError(String(e));
      }
      setIsInitializing(false);
    };
    init();
  }, [checkSetup, loadSettings]);

  useEffect(() => {
    if (!isLocked && isSetup) {
      Promise.all([
        loadEntries(),
        loadApiKeys(),
        loadImages(),
        loadFolders(),
        loadTags(),
      ]).catch(console.error);
    }
  }, [isLocked, isSetup, initialData, loadEntries, loadApiKeys, loadImages, loadFolders, loadTags]);

  useAutoLock(autoLockMinutes);
  useKeyboardShortcuts();

  if (initError) {
    return (
      <div style={{ color: 'white', padding: '40px', background: '#1a1a2e', fontFamily: 'monospace', minHeight: '100vh' }}>
        <h1 style={{ color: '#ff6b6b' }}>{t('app.initError')}</h1>
        <pre>{initError}</pre>
      </div>
    );
  }

  if (isInitializing) {
    return <LoadingScreen />;
  }

  if (!isSetup) {
    return <SetupScreen />;
  }

  if (isLocked) {
    return <UnlockScreen />;
  }

  return <AppShell />;
}

function LoadingScreen() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div style={{ textAlign: 'center' }} className="fade-in">
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '16px', marginBottom: '16px', background: 'var(--accent-soft)' }}>
          <Shield style={{ width: '32px', height: '32px', color: 'var(--accent)' }} />
        </div>
        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text)', marginBottom: '16px' }}>{APP_NAME}</h1>
        <Loader2 style={{ width: '24px', height: '24px', color: 'var(--accent)', margin: '0 auto', animation: 'spin 0.7s linear infinite' }} />
        <p style={{ color: 'var(--muted)', marginTop: '16px', fontSize: '14px' }}>{t('app.loading')}</p>
      </div>
    </div>
  );
}
