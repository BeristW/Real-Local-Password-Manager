import { useState } from 'react';
import { useEntriesStore } from '@/stores/entries-store';
import { useUIStore } from '@/stores/ui-store';
import { usePasswordStrength } from '@/hooks/usePasswordStrength';
import { useClipboardClear } from '@/hooks/useClipboardClear';
import {
  Eye,
  EyeOff,
  Wand2,
  Copy,
  Globe,
  User,
  Lock,
  FileText,
  Key,
  X,
} from 'lucide-react';
import { t } from '@/lib/i18n';

export function PasswordField({
  value,
  onChange,
  placeholder = 'password',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  const strength = usePasswordStrength(value);
  const { copy } = useClipboardClear();
  const setGeneratorOpen = useUIStore((s) => s.setGeneratorOpen);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ position: 'relative' }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="form-input"
          style={{ paddingRight: '100px', fontFamily: 'monospace' }}
        />
        <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: '2px' }}>
          <button
            type="button"
            onClick={() => setShow(!show)}
            style={{ padding: '4px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', borderRadius: '4px', transition: 'color 0.15s' }}
          >
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
          <button
            type="button"
            onClick={() => value && copy(value, 'password')}
            style={{ padding: '4px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', borderRadius: '4px', transition: 'color 0.15s' }}
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            onClick={() => setGeneratorOpen(true)}
            style={{ padding: '4px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', borderRadius: '4px', transition: 'color 0.15s' }}
            title={t('form.generatePassword')}
          >
            <Wand2 size={14} />
          </button>
        </div>
      </div>
      {value.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ flex: 1, height: '4px', background: 'var(--border)', borderRadius: '9999px', overflow: 'hidden' }}>
            <div
              style={{ height: '100%', borderRadius: '9999px', transition: 'width 0.3s ease', width: `${strength.percentage}%`, background: strength.color === 'bg-red-500' ? 'var(--strength-weak)' : strength.color === 'bg-orange-500' ? 'var(--strength-fair)' : strength.color === 'bg-yellow-500' ? 'var(--strength-fair)' : strength.color === 'bg-emerald-500' ? 'var(--strength-good)' : 'var(--strength-strong)' }}
            />
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{strength.label}</span>
        </div>
      )}
    </div>
  );
}

export function NewEntryDialog() {
  const { newEntryOpen, setNewEntryOpen } = useUIStore();
  const { createEntry, activeFolderId } = useEntriesStore();
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('general');
  const [expiresAt, setExpiresAt] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [loading, setLoading] = useState(false);

  if (!newEntryOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    try {
      await createEntry({
        title: title.trim(),
        username: username || undefined,
        password: password || undefined,
        url: url || undefined,
        notes: notes || undefined,
        category,
        folder_id: activeFolderId || undefined,
        expires_at: expiresAt || undefined,
        totp_secret: totpSecret || undefined,
      });
      resetAndClose();
    } catch (err) {
      console.error('Create entry failed:', err);
    }
    setLoading(false);
  };

  const resetAndClose = () => {
    setTitle('');
    setUsername('');
    setPassword('');
    setUrl('');
    setNotes('');
    setCategory('general');
    setExpiresAt('');
    setTotpSecret('');
    setNewEntryOpen(false);
  };

  return (
    <div className="form-dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}>
      <div className="form-dialog">
        {/* Header */}
        <div className="form-dialog-header">
          <h2>{t('form.newEntry')}</h2>
          <button className="modal-close" onClick={resetAndClose}>
            <X size={14} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="form-dialog-body">
          <div className="form-field">
            <label>{t('form.titleRequired')}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('form.titlePlaceholder')}
              className="form-input"
              autoFocus
            />
          </div>

          <div className="form-field">
            <label><User size={12} /> {t('form.username')}</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('form.usernamePlaceholder')}
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Lock size={12} /> {t('form.password')}</label>
            <PasswordField value={password} onChange={setPassword} />
          </div>

          <div className="form-field">
            <label><Globe size={12} /> {t('form.websiteUrl')} <span style={{ opacity: 0.6 }}>({t('form.optional')})</span></label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label>{t('form.category')}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="form-input"
            >
              <option value="general">{t('categories.general')}</option>
              <option value="website">{t('categories.website')}</option>
              <option value="email">{t('categories.email')}</option>
              <option value="banking">{t('categories.banking')}</option>
              <option value="work">{t('categories.work')}</option>
              <option value="social">{t('categories.social')}</option>
              <option value="api">{t('categories.api')}</option>
              <option value="server">{t('categories.server')}</option>
            </select>
          </div>

          <div className="form-field">
            <label>{t('form.expiryDate')}</label>
            <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} className="form-input" />
          </div>

          <div className="form-field">
            <label><Key size={12} /> {t('form.totpSecret')}</label>
            <input
              type="text"
              value={totpSecret}
              onChange={(e) => setTotpSecret(e.target.value)}
              placeholder={t('form.totpSecretPlaceholder')}
              className="form-input"
              style={{ fontFamily: 'monospace' }}
            />
          </div>

          <div className="form-field">
            <label><FileText size={12} /> {t('form.notes')}</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('form.notesPlaceholder')}
              rows={3}
              className="form-input"
            />
          </div>

          {/* Actions */}
          <div className="form-dialog-footer">
            <button
              type="button"
              onClick={resetAndClose}
              className="btn-ghost"
              style={{ height: 'auto', padding: '10px 16px' }}
            >
              {t('form.cancel')}
            </button>
            <button
              type="submit"
              disabled={!title.trim() || loading}
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 20px', opacity: (!title.trim() || loading) ? 0.5 : 1, cursor: (!title.trim() || loading) ? 'not-allowed' : 'pointer' }}
            >
              {loading ? t('form.creating') : t('form.createEntry')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
