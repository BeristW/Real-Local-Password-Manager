import { useState } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
import { WindowControls } from '@/components/layout/WindowControls';
import * as bridge from '@/lib/tauri-bridge';
import { RotateCcw } from 'lucide-react';
import { t } from '@/lib/i18n';
import { APP_NAME } from '@/lib/brand';

export function UnlockScreen() {
  const { unlock, error, clearError } = useAuthStore();
  useUIStore((s) => s.language); // re-render on locale change
  const [password, setPassword] = useState('');
  const [shake, setShake] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }
    try {
      await unlock(password);
    } catch {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 5000);
      return;
    }
    try {
      await bridge.resetVault();
      window.location.reload();
    } catch (e) {
      console.error('Reset failed:', e);
    }
  };

  return (
    <div className="auth-screen" data-tauri-drag-region>
      <WindowControls fixed />
      <div className="auth-preview">
        {/* ─── Left: Hero Panel ─── */}
        <div className="auth-hero">
          <div className="brand-row">
            <div className="brand-icon">V</div>
            <div className="brand-copy">
              <h1>{APP_NAME}</h1>
              <p>{t('app.tagline')}</p>
            </div>
          </div>

          <div className="hero-copy">
            <h2>{t('unlock.heroTitle')}</h2>
            <p>{t('unlock.heroDesc')}</p>
          </div>

          <div className="hero-points">
            <div className="hero-card">
              <strong>{t('unlock.feature1Title')}</strong>
              <span>{t('unlock.feature1Desc')}</span>
            </div>
            <div className="hero-card">
              <strong>{t('unlock.feature2Title')}</strong>
              <span>{t('unlock.feature2Desc')}</span>
            </div>
            <div className="hero-card">
              <strong>{t('unlock.feature3Title')}</strong>
              <span>{t('unlock.feature3Desc')}</span>
            </div>
          </div>
        </div>

        {/* ─── Right: Auth Card ─── */}
        <div className="auth-side">
          <div className={`auth-card${shake ? ' shake' : ''}`}>
            <h3>{t('unlock.title')}</h3>
            <p>{t('unlock.subtitle')}</p>

            <form onSubmit={handleSubmit}>
              <div className="field">
                <label>{t('unlock.passwordLabel')}</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); clearError(); }}
                  placeholder={t('unlock.placeholder')}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit(e);
                  }}
                />
              </div>

              {error && (
                <div className="input-error-text" style={{ textAlign: 'center', marginBottom: '8px' }}>
                  {t('unlock.invalidPassword')}
                </div>
              )}

              <button type="submit" className="btn-primary">
                {t('unlock.unlock')}
              </button>
            </form>

            <div className="mini-note">
              <span>{t('unlock.localEncryption')}</span>
              <span>{t('unlock.lastUnlock')}</span>
            </div>
          </div>

          <div className="auth-footer">
            <button
              onClick={handleReset}
              className="auth-link"
              style={confirmReset ? { color: 'var(--red)' } : undefined}
            >
              <RotateCcw size={12} />
              {confirmReset ? t('unlock.confirmReset') : t('unlock.forgotPassword')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
