import { useState } from 'react';
import { useUIStore, type Language } from '@/stores/ui-store';
import { useAuthStore } from '@/stores/auth-store';
import { useSettingsStore } from '@/stores/settings-store';
import * as bridge from '@/lib/tauri-bridge';
import { open, save } from '@tauri-apps/plugin-dialog';
import { t } from '@/lib/i18n';
import { APP_NAME, BACKUP_FILE_NAME } from '@/lib/brand';
import { Lock, X } from 'lucide-react';

export function SettingsPage() {
  const { setSettingsOpen, theme, setTheme, language, setLanguage } = useUIStore();
  const lock = useAuthStore((s) => s.lock);
  const { autoLockMinutes, clipboardClearSeconds, setAutoLockMinutes, setClipboardClearSeconds } = useSettingsStore();
  const [backupStatus, setBackupStatus] = useState('');

  const handleBackup = async () => {
    try {
      const dest = await save({ defaultPath: BACKUP_FILE_NAME, filters: [{ name: t('settings.databaseFilter'), extensions: ['db'] }] });
      if (dest) { await bridge.createBackup(dest); setBackupStatus(t('settings.backupSaved')); }
    } catch (e) { setBackupStatus(`${t('settings.backupFailed')}: ${e}`); }
  };

  const handleRestore = async () => {
    try {
      const src = await open({ multiple: false, filters: [{ name: t('settings.databaseFilter'), extensions: ['db'] }] });
      if (src) { await bridge.restoreBackup(src as string); setBackupStatus(t('settings.restoreSuccess')); }
    } catch (e) { setBackupStatus(`${t('settings.restoreFailed')}: ${e}`); }
  };

  return (
    <aside className="settings-drawer">
      <div className="drawer-head">
        <div>
          <h3>{t('settings.title')}</h3>
          <span>{t('settings.drawerDesc')}</span>
        </div>
        <button className="icon-btn" style={{ width: '32px', height: '32px', fontSize: '14px' }} onClick={() => setSettingsOpen(false)}>
          <X size={14} />
        </button>
      </div>

      <div className="drawer-body">
        {/* Theme */}
        <div className="setting-card">
          <strong>{t('settings.theme')}</strong>
          <p>{t('settings.themeDesc')}</p>
          <div className="segmented">
            <span className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}>
              {t('settings.light')}
            </span>
            <span className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}>
              {t('settings.dark')}
            </span>
            <span className={theme === 'system' ? 'active' : ''} onClick={() => setTheme('system')}>
              {t('settings.system')}
            </span>
          </div>
        </div>

        {/* Language */}
        <div className="setting-card">
          <strong>{t('settings.language')}</strong>
          <p>{t('settings.languageDesc')}</p>
          <div className="segmented">
            <span className={language === 'zh-CN' ? 'active' : ''} onClick={() => setLanguage('zh-CN' as Language)}>
              {t('settings.langZhCN')}
            </span>
            <span className={language === 'en-US' ? 'active' : ''} onClick={() => setLanguage('en-US' as Language)}>
              {t('settings.langEnUS')}
            </span>
          </div>
        </div>

        {/* Auto-lock */}
        <div className="setting-card">
          <strong>{t('settings.autoLock')}</strong>
          <p>{t('settings.autoLockDesc')}</p>
          <div className="range">
            <span>{t('settings.5min')}</span>
            <div className="range-bar">
              <span style={{ width: `${(autoLockMinutes / 30) * 100}%` }} />
            </div>
            <span>{t('settings.30min')}</span>
          </div>
          <div className="segmented">
            <span className={autoLockMinutes === 5 ? 'active' : ''} onClick={() => setAutoLockMinutes(5)}>5m</span>
            <span className={autoLockMinutes === 15 ? 'active' : ''} onClick={() => setAutoLockMinutes(15)}>15m</span>
            <span className={autoLockMinutes === 30 ? 'active' : ''} onClick={() => setAutoLockMinutes(30)}>30m</span>
          </div>
        </div>

        {/* Clipboard clear */}
        <div className="setting-card">
          <strong>{t('settings.clipboardClear')}</strong>
          <p>{t('settings.clipboardDesc')}</p>
          <div className="segmented">
            <span className={clipboardClearSeconds === 10 ? 'active' : ''} onClick={() => setClipboardClearSeconds(10)}>10s</span>
            <span className={clipboardClearSeconds === 30 ? 'active' : ''} onClick={() => setClipboardClearSeconds(30)}>30s</span>
            <span className={clipboardClearSeconds === 60 ? 'active' : ''} onClick={() => setClipboardClearSeconds(60)}>60s</span>
          </div>
        </div>

        {/* Backup & Restore */}
        <div className="setting-card">
          <strong>{t('settings.backup')}</strong>
          <p>{t('settings.backupDesc')}</p>
          {backupStatus && (
            <div style={{ padding: '8px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: '12px' }}>
              {backupStatus}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button className="btn-secondary" style={{ height: '36px', fontSize: '12px' }} onClick={handleBackup}>
              {t('settings.createBackup')}
            </button>
            <button className="btn-secondary" style={{ height: '36px', fontSize: '12px' }} onClick={handleRestore}>
              {t('settings.restoreBackup')}
            </button>
          </div>
        </div>

        {/* Lock now */}
        <div className="setting-card">
          <strong>{t('settings.lockNow')}</strong>
          <p>{t('settings.lockDesc')}</p>
          <button className="btn-secondary" style={{ height: '36px', fontSize: '12px', width: '100%' }}
            onClick={() => { lock(); setSettingsOpen(false); }}>
            <Lock size={14} /> {t('settings.lockNow')}
          </button>
        </div>

        {/* About */}
        <div className="setting-card">
          <strong>{t('settings.about')}</strong>
          <p style={{ fontSize: '11px' }}>
            <strong style={{ color: 'var(--text)' }}>{APP_NAME}</strong> {t('settings.version')}<br />
            {t('settings.localPasswordManager')}<br />
            AES-256-GCM / Argon2id / Tauri 2
          </p>
        </div>
      </div>
    </aside>
  );
}
