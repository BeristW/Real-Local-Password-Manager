import { useApiKeyStore } from '@/stores/api-store';
import { useTagStore } from '@/stores/tag-store';
import { useFolderStore } from '@/stores/folder-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { t } from '@/lib/i18n';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { open } from '@tauri-apps/plugin-shell';
import { Eye, EyeOff, Star, X } from 'lucide-react';

export function ApiKeyDetail() {
  const { selectedApiKey, updateApiKey, deleteApiKey, clearSelection, toggleFavorite } = useApiKeyStore();
  const { tags, removeApiKeyTag } = useTagStore();
  const { folders } = useFolderStore();
  const confirm = useConfirm();
  const editRequestCounter = useUIStore((s) => s.editRequestCounter);

  const [isEditing, setIsEditing] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState('');
  const [editApiKey, setEditApiKey] = useState('');
  const [editBaseUrl, setEditBaseUrl] = useState('');
  const [editOrganization, setEditOrganization] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editFolderId, setEditFolderId] = useState('');
  const [editExpiresAt, setEditExpiresAt] = useState('');

  useEffect(() => {
    if (selectedApiKey) {
      setEditTitle(selectedApiKey.title);
      setEditApiKey(selectedApiKey.api_key || '');
      setEditBaseUrl(selectedApiKey.base_url || '');
      setEditOrganization(selectedApiKey.organization || '');
      setEditNotes(selectedApiKey.notes || '');
      setEditFolderId(selectedApiKey.folder_id || '');
      setEditExpiresAt(selectedApiKey.expires_at || '');
      setIsEditing(false);
      setShowKey(false);
    }
  }, [selectedApiKey]);

  // Listen for edit requests from list rows
  useEffect(() => {
    if (editRequestCounter > 0 && selectedApiKey) {
      setIsEditing(true);
    }
  }, [editRequestCounter, selectedApiKey]);

  if (!selectedApiKey) {
    return (
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="15" r="4"/><path d="M11.3 12.5L21 3"/><path d="M18 6l3 3"/><path d="M15 9l3 3"/>
            </svg>
          </div>
          <div>
            <h4>{t('entryDetail.noSelection') || 'No selection'}</h4>
            <p>{t('entryDetail.selectFromList') || 'Select an item from the list'}</p>
          </div>
        </div>
      </div>
    );
  }

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard access can be denied by the OS or browser shell.
    }
  };

  const handleSave = async () => {
    await updateApiKey(selectedApiKey.id, {
      title: editTitle,
      api_key: editApiKey || undefined,
      base_url: editBaseUrl || undefined,
      organization: editOrganization || undefined,
      notes: editNotes || undefined,
      folder_id: editFolderId || undefined,
      expires_at: editExpiresAt || undefined,
    });
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (await confirm(`${t('entryDetail.confirmDelete')} "${selectedApiKey.title}"?`, true)) {
      await deleteApiKey(selectedApiKey.id);
      clearSelection();
    }
  };

  const handleRemoveTag = async (tagId: string) => {
    await removeApiKeyTag(selectedApiKey.id, tagId);
    const { selectApiKey } = useApiKeyStore.getState();
    await selectApiKey(selectedApiKey.id);
  };

  const assignedTags = tags.filter((tg) => selectedApiKey.tags.includes(tg.id));
  const maskedKey = selectedApiKey.api_key
    ? '*'.repeat(Math.min(selectedApiKey.api_key.length, 32))
    : '';

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="15" r="4"/><path d="M11.3 12.5L21 3"/><path d="M18 6l3 3"/><path d="M15 9l3 3"/>
            </svg>
          </div>
          <div>
            <h4>{selectedApiKey.title}</h4>
            <p>{selectedApiKey.organization || t('apiKey.defaultName')} · {selectedApiKey.base_url || t('apiKey.noUrl')}</p>
          </div>
        </div>
        {selectedApiKey.expires_at && new Date(selectedApiKey.expires_at) < new Date() && (
          <div className="alert" style={{ borderColor: 'rgba(199, 92, 74, 0.2)', background: 'var(--red-soft)' }}>
            {t('apiKey.expired') || 'This API key has expired. Please rotate or update the expiration date.'}
          </div>
        )}
      </div>

      <div className="detail-actions">
        <div className="action-card" onClick={() => handleCopy(selectedApiKey.api_key || '', 'api_key')}>
          {t('apiKey.copyKey') || 'Copy key'}
        </div>
        <div className="action-card" onClick={() => toggleFavorite(selectedApiKey.id)}>
          <Star size={14} fill={selectedApiKey.is_favorite ? 'currentColor' : 'none'} />
          {selectedApiKey.is_favorite ? t('common.unfavorite') : t('common.favorite')}
        </div>
        <div className="action-card" onClick={handleDelete} style={{ color: 'var(--red)' }}>
          {t('entryDetail.delete') || 'Delete'}
        </div>
      </div>

      <div className="detail-content">
        {isEditing ? (
          <>
            <div className="detail-block">
              <label>{t('form.title')} *</label>
              <input className="form-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('apiKey.apiKeyValue')}</label>
              <input className="form-input" type="password" value={editApiKey} onChange={(e) => setEditApiKey(e.target.value)} style={{ fontFamily: 'monospace' }} />
            </div>
            <div className="detail-block">
              <label>{t('apiKey.baseUrl')}</label>
              <input className="form-input" value={editBaseUrl} onChange={(e) => setEditBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" />
            </div>
            <div className="detail-block">
              <label>{t('apiKey.organization')}</label>
              <input className="form-input" value={editOrganization} onChange={(e) => setEditOrganization(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('form.folder')}</label>
              <select className="form-input" value={editFolderId} onChange={(e) => setEditFolderId(e.target.value)}>
                <option value="">{t('form.noFolder')}</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div className="detail-block">
              <label>{t('apiKey.expiresAt')}</label>
              <input className="form-input" type="date" value={editExpiresAt} onChange={(e) => setEditExpiresAt(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('form.notes')}</label>
              <textarea className="form-input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={3} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={handleSave} disabled={!editTitle.trim()} className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
                {t('entryDetail.save') || 'Save'}
              </button>
              <button onClick={() => setIsEditing(false)} className="btn-secondary" style={{ padding: '10px 20px' }}>
                {t('entryDetail.cancel') || 'Cancel'}
              </button>
            </div>
          </>
        ) : (
          <>
            {selectedApiKey.api_key && (
              <div className="detail-block">
                <label>{t('apiKey.apiKeyValue') || 'API Key'}</label>
                <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                  onClick={() => handleCopy(selectedApiKey.api_key!, 'api_key')}>
                  <code style={{ flex: 1, fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {showKey ? selectedApiKey.api_key : maskedKey}
                  </code>
                  <span onClick={(e) => { e.stopPropagation(); setShowKey(!showKey); }}
                    style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: '12px' }}>
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </span>
                  {copiedField === 'api_key' && <span className="badge green">{t('entryDetail.copied')}</span>}
                </div>
              </div>
            )}

            {selectedApiKey.base_url && (
              <div className="detail-block">
                <label>{t('apiKey.baseUrl') || 'Base URL'}</label>
                <div className="detail-value" style={{ cursor: 'pointer', color: 'var(--blue)' }}
                  onClick={() => {
                    const url = selectedApiKey.base_url!;
                    open(url.match(/^https?:\/\//) ? url : `https://${url}`);
                  }}>
                  {selectedApiKey.base_url}
                </div>
              </div>
            )}

            {selectedApiKey.organization && (
              <div className="detail-block">
                <label>{t('apiKey.organization') || 'Organization'}</label>
                <div className="detail-value">{selectedApiKey.organization}</div>
              </div>
            )}

            {assignedTags.length > 0 && (
              <div className="detail-block">
                <label>{t('entryDetail.tags') || 'Tags'}</label>
                <div className="tag-row">
                  {assignedTags.map((tag) => (
                    <span key={tag.id} className="tag work"
                      style={{ color: tag.color, background: `${tag.color}20` }}
                      onClick={() => handleRemoveTag(tag.id)}>
                      {tag.name} <X size={12} />
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-block">
              <label>{t('entryDetail.securityRecord') || 'Security record'}</label>
              <div className="timeline">
                <div className="timeline-item">
                  <span>{t('entryDetail.created') || 'Created'}</span>
                  <strong>{formatDate(selectedApiKey.created_at)}</strong>
                </div>
                <div className="timeline-item">
                  <span>{t('entryDetail.modified') || 'Modified'}</span>
                  <strong>{formatDate(selectedApiKey.updated_at)}</strong>
                </div>
                {selectedApiKey.expires_at && (
                  <div className="timeline-item">
                    <span>{t('apiKey.expiresAt') || 'Expires'}</span>
                    <strong style={new Date(selectedApiKey.expires_at) < new Date() ? { color: 'var(--red)' } : undefined}>
                      {new Date(selectedApiKey.expires_at).toLocaleDateString()}
                    </strong>
                  </div>
                )}
                {selectedApiKey.folder_id && (() => {
                  const folder = folders.find(f => f.id === selectedApiKey.folder_id);
                  return folder ? (
                    <div className="timeline-item">
                      <span>{t('form.folder') || 'Folder'}</span>
                      <strong>{folder.name}</strong>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>

            {selectedApiKey.notes && (
              <div className="detail-block">
                <label>{t('entryDetail.notes') || 'Notes'}</label>
                <div className="detail-value">{selectedApiKey.notes}</div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <button onClick={() => setIsEditing(true)} className="btn-secondary" style={{ height: '34px', fontSize: '12px' }}>
                {t('entryDetail.editEntry') || 'Edit'}
              </button>
              <button onClick={clearSelection} className="btn-ghost" style={{ height: '34px', fontSize: '12px' }}>
                {t('entryDetail.close') || 'Close'}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
