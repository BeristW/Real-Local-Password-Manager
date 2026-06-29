import { useApiKeyStore } from '@/stores/api-store';
import { useUIStore } from '@/stores/ui-store';
import { useEntriesStore } from '@/stores/entries-store';
import { useState } from 'react';
import { X, Plug, Globe, Building, Key, FileText, Calendar } from 'lucide-react';
import { t } from '@/lib/i18n';

export function NewApiKeyDialog() {
  const { newApiKeyOpen, setNewApiKeyOpen } = useUIStore();
  const { createApiKey } = useApiKeyStore();
  const activeFolderId = useEntriesStore((s) => s.activeFolderId);

  const [title, setTitle] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [organization, setOrganization] = useState('');
  const [notes, setNotes] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const resetAndClose = () => {
    setTitle('');
    setApiKey('');
    setBaseUrl('');
    setOrganization('');
    setNotes('');
    setExpiresAt('');
    setIsLoading(false);
    setNewApiKeyOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsLoading(true);
    try {
      await createApiKey({
        title: title.trim(),
        api_key: apiKey || undefined,
        base_url: baseUrl || undefined,
        organization: organization || undefined,
        notes: notes || undefined,
        folder_id: activeFolderId || undefined,
        expires_at: expiresAt || undefined,
      });
      resetAndClose();
    } catch (e) {
      console.error('createApiKey error:', e);
      setIsLoading(false);
    }
  };

  if (!newApiKeyOpen) return null;

  return (
    <div className="form-dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}>
      <div className="form-dialog">
        <div className="form-dialog-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plug size={18} style={{ color: 'var(--accent)' }} />
            <h2>{t('apiKey.newApiKey')}</h2>
          </div>
          <button className="modal-close" onClick={resetAndClose}>
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-dialog-body">
          <div className="form-field">
            <label>{t('form.title')} *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('apiKey.titlePlaceholder')}
              autoFocus
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Key size={12} /> {t('apiKey.apiKeyValue')}</label>
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              type="password"
              placeholder="sk-..."
              className="form-input"
              style={{ fontFamily: 'monospace' }}
            />
          </div>

          <div className="form-field">
            <label><Globe size={12} /> {t('apiKey.baseUrl')} <span style={{ opacity: 0.6 }}>({t('form.optional')})</span></label>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Building size={12} /> {t('apiKey.organization')} <span style={{ opacity: 0.6 }}>({t('form.optional')})</span></label>
            <input
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="OpenAI"
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Calendar size={12} /> {t('apiKey.expiresAt')} <span style={{ opacity: 0.6 }}>({t('form.optional')})</span></label>
            <input
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              type="date"
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><FileText size={12} /> {t('form.notes')}</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder={t('form.notesPlaceholder')}
              className="form-input"
            />
          </div>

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
              disabled={!title.trim() || isLoading}
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 20px', opacity: !title.trim() || isLoading ? 0.5 : 1, cursor: !title.trim() || isLoading ? 'not-allowed' : 'pointer' }}
            >
              {isLoading ? t('form.creating') : t('entryDetail.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
