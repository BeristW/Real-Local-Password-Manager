import { useState } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useUIStore } from '@/stores/ui-store';
import { WindowControls } from '@/components/layout/WindowControls';
import { usePasswordStrength } from '@/hooks/usePasswordStrength';
import { t } from '@/lib/i18n';
import { APP_NAME } from '@/lib/brand';
import { Eye, Lock } from 'lucide-react';

export function SetupScreen() {
  const { setup, isLoading, error, clearError } = useAuthStore();
  useUIStore((s) => s.language); // re-render on locale change
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const strength = usePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return;
    if (strength.score < 40) return;
    try {
      await setup(password, confirm);
    } catch {
      // The auth store exposes setup errors through its error state.
    }
  };

  const passwordsMatch = password === confirm || confirm === '';
  const canSubmit = password.length >= 12 && passwordsMatch && confirm.length > 0 && strength.score >= 40;

  const minCharsMet = password.length >= 12;
  const upperMet = /[A-Z]/.test(password);
  const lowerMet = /[a-z]/.test(password);
  const digitsMet = /[0-9]/.test(password);
  const specialMet = /[^A-Za-z0-9]/.test(password);

  const getStrengthColor = (score: number) => {
    if (score <= 40) return 'var(--red)';
    if (score <= 60) return 'var(--amber)';
    return 'var(--green)';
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
            <h2>{t('setup.heroTitle')}</h2>
            <p>{t('setup.heroDesc')}</p>
          </div>

          <div className="hero-points">
            <div className="hero-card">
              <strong>{t('setup.feature1Title')}</strong>
              <span>{t('setup.feature1Desc')}</span>
            </div>
            <div className="hero-card">
              <strong>{t('setup.feature2Title')}</strong>
              <span>{t('setup.feature2Desc')}</span>
            </div>
            <div className="hero-card">
              <strong>{t('setup.feature3Title')}</strong>
              <span>{t('setup.feature3Desc')}</span>
            </div>
          </div>
        </div>

        {/* ─── Right: Setup Card ─── */}
        <div className="auth-side">
          <div className="auth-card">
            <h3>{t('setup.welcome')}</h3>
            <p>{t('setup.subtitle')}</p>

            <form onSubmit={handleSubmit}>
              <div className="field">
                <label>{t('setup.masterPassword')}</label>
                <div className="input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); clearError(); }}
                    placeholder={t('setup.passwordPlaceholder')}
                    autoFocus
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="input-toggle">
                    {showPassword ? <Eye size={14} /> : <Lock size={14} />}
                  </button>
                </div>
              </div>

              {password.length > 0 && (
                <div className="meter">
                  <span style={{ width: `${strength.percentage}%`, background: getStrengthColor(strength.score) }} />
                </div>
              )}

              <div className="field">
                <label>{t('setup.confirmPassword')}</label>
                <div className="input-wrapper">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => { setConfirm(e.target.value); clearError(); }}
                    placeholder={t('setup.confirmPlaceholder')}
                    style={confirm.length > 0 && !passwordsMatch ? { borderColor: 'var(--red)' } : undefined}
                  />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="input-toggle">
                    {showConfirm ? <Eye size={14} /> : <Lock size={14} />}
                  </button>
                </div>
                {!passwordsMatch && confirm.length > 0 && (
                  <p className="input-error-text">{t('setup.passwordMismatch')}</p>
                )}
              </div>

              {error && (
                <div className="input-error-text" style={{ background: 'var(--red-soft)', borderRadius: 'var(--radius-md)', padding: '12px', marginBottom: '12px', textAlign: 'left' }}>{error}</div>
              )}

              <div className="requirements">
                <div>
                  <span className={`ok ${minCharsMet ? '' : 'unmet'}`}>{minCharsMet ? '✓' : '○'}</span>
                  <span>{t('setup.minChars')}</span>
                </div>
                <div>
                  <span className={`ok ${upperMet ? '' : 'unmet'}`}>{upperMet ? '✓' : '○'}</span>
                  <span>{t('setup.uppercase')}</span>
                </div>
                <div>
                  <span className={`ok ${lowerMet ? '' : 'unmet'}`}>{lowerMet ? '✓' : '○'}</span>
                  <span>{t('setup.lowercase')}</span>
                </div>
                <div>
                  <span className={`ok ${digitsMet ? '' : 'unmet'}`}>{digitsMet ? '✓' : '○'}</span>
                  <span>{t('setup.digits')}</span>
                </div>
                <div>
                  <span className={`ok ${specialMet ? '' : 'unmet'}`}>{specialMet ? '✓' : '○'}</span>
                  <span>{t('setup.specialChars')}</span>
                </div>
              </div>

              <button type="submit" disabled={!canSubmit || isLoading} className="btn-primary">
                {isLoading ? t('setup.creating') : t('setup.createVault')}
              </button>
            </form>
          </div>

          <div className="auth-footer">
            {t('setup.warning')}
          </div>
        </div>
      </div>
    </div>
  );
}
