import { useState, useEffect, useRef } from 'react';
import { useEntriesStore } from '@/stores/entries-store';
import { useFolderStore } from '@/stores/folder-store';
import { useTagStore } from '@/stores/tag-store';
import { useUIStore } from '@/stores/ui-store';
import { useClipboardClear } from '@/hooks/useClipboardClear';
import { useTotp } from '@/hooks/useTotp';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { PasswordField } from '@/components/entries/EntryForm';
import { Eye, EyeOff, Star, X } from 'lucide-react';

export function EntryDetail() {
  const { selectedEntry, clearSelection, toggleFavorite, deleteEntry, updateEntry } =
    useEntriesStore();
  const { folders } = useFolderStore();
  const { tags, removeTag } = useTagStore();
  const { copy } = useClipboardClear();
  const confirm = useConfirm();
  const editRequestCounter = useUIStore((s) => s.editRequestCounter);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editFolderId, setEditFolderId] = useState('');
  const [editExpiresAt, setEditExpiresAt] = useState('');
  const [editTotpSecret, setEditTotpSecret] = useState('');
  const [saving, setSaving] = useState(false);
  const [breachCount, setBreachCount] = useState<number | null>(null);
  const [breachLoading, setBreachLoading] = useState(false);
  const detailContentRef = useRef<HTMLDivElement>(null);
  const totp = useTotp(selectedEntry?.totp_secret ? selectedEntry?.id : undefined);

  // Populate edit fields when entering edit mode
  useEffect(() => {
    if (selectedEntry && isEditing) {
      setEditTitle(selectedEntry.title);
      setEditUsername(selectedEntry.username || '');
      setEditPassword(selectedEntry.password || '');
      setEditUrl(selectedEntry.url || '');
      setEditNotes(selectedEntry.notes || '');
      setEditCategory(selectedEntry.category);
      setEditFolderId(selectedEntry.folder_id || '');
      setEditExpiresAt(selectedEntry.expires_at || '');
      setEditTotpSecret(selectedEntry.totp_secret || '');
    }
  }, [selectedEntry, isEditing]);

  // Breach check
  useEffect(() => {
    if (selectedEntry?.password) {
      setBreachLoading(true);
      setBreachCount(null);
      bridge.checkPasswordBreach(selectedEntry.password)
        .then((count) => { setBreachCount(count); setBreachLoading(false); })
        .catch(() => { setBreachCount(null); setBreachLoading(false); });
    } else {
      setBreachCount(null);
    }
  }, [selectedEntry?.id, selectedEntry?.password]);

  // Reset editing state when selection changes
  useEffect(() => {
    setIsEditing(false);
  }, [selectedEntry?.id]);

  // Listen for edit requests from list rows
  useEffect(() => {
    if (editRequestCounter > 0 && selectedEntry) {
      setIsEditing(true);
    }
  }, [editRequestCounter, selectedEntry]);

  const handleCopy = async (text: string, field: string) => {
    await copy(text, field);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDelete = async () => {
    const ok = await confirm(t('entryDetail.confirmDelete'), true);
    if (!ok) return;
    if (selectedEntry) await deleteEntry(selectedEntry.id);
  };

  const handleSave = async () => {
    if (!selectedEntry) return;
    setSaving(true);
    try {
      await updateEntry(selectedEntry.id, {
        title: editTitle,
        username: editUsername || undefined,
        password: editPassword || undefined,
        url: editUrl || undefined,
        notes: editNotes || undefined,
        category: editCategory,
        folder_id: editFolderId || undefined,
        expires_at: editExpiresAt || undefined,
        totp_secret: editTotpSecret || undefined,
      });
      setIsEditing(false);
    } catch (e) {
      console.error('Save failed:', e);
    }
    setSaving(false);
  };

  if (!selectedEntry) {
    return (
      <>
        <div className="detail-top">
          <div className="detail-user">
            <div className="detail-avatar">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff8f4" fillOpacity="0.92"/>
                <path d="M8 11V7.5a4 4 0 0 1 8 0V11" stroke="#fff8f4" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="15.5" r="1.2" fill="#b55540"/>
                <line x1="12" y1="16.7" x2="12" y2="18" stroke="#b55540" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <div>
              <h4>{t('entryDetail.noSelection')}</h4>
              <p>{t('entryDetail.selectFromList')}</p>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            {selectedEntry.category === 'website' ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff8f4" fillOpacity="0.92"/>
                <path d="M8 11V7.5a4 4 0 0 1 8 0V11" stroke="#fff8f4" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="15.5" r="1.2" fill="#b55540"/>
                <line x1="12" y1="16.7" x2="12" y2="18" stroke="#b55540" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            )}
          </div>
          <div>
            <h4>{selectedEntry.title}</h4>
            <p>{selectedEntry.category} / {selectedEntry.username || ''}</p>
          </div>
        </div>
        {selectedEntry.strength_score > 0 && selectedEntry.strength_score < 60 && (
          <div className="alert">
            {t('entryDetail.securityAlert')}
          </div>
        )}
      </div>

      <div className="detail-actions">
        <div className="action-card" onClick={() => handleCopy(selectedEntry.password || '', 'password')}>
          {t('entryDetail.copyPassword')}
          {copiedField === 'password' && <span className="badge green" style={{ marginLeft: '6px' }}>{t('entryDetail.copied')}</span>}
        </div>
        <div className="action-card" onClick={() => toggleFavorite(selectedEntry.id)}>
          <Star size={14} fill={selectedEntry.is_favorite ? 'currentColor' : 'none'} />
          {selectedEntry.is_favorite ? t('common.unfavorite') : t('common.favorite')}
        </div>
        <div className="action-card" onClick={handleDelete} style={{ color: 'var(--red)' }}>
          {t('entryDetail.delete')}
        </div>
      </div>

      <div className="detail-content" ref={detailContentRef}>
        {isEditing ? (
          <>
            <div className="detail-block">
              <label>{t('form.title')} *</label>
              <input className="form-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('entryDetail.username')}</label>
              <input className="form-input" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('entryDetail.password')}</label>
              <PasswordField value={editPassword} onChange={setEditPassword} />
            </div>
            <div className="detail-block">
              <label>{t('entryDetail.website')}</label>
              <input className="form-input" value={editUrl} onChange={(e) => setEditUrl(e.target.value)} placeholder="https://" />
            </div>
            <div className="detail-block">
              <label>{t('entryDetail.category')}</label>
              <select className="form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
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
            <div className="detail-block">
              <label>{t('form.folder')}</label>
              <select className="form-input" value={editFolderId} onChange={(e) => setEditFolderId(e.target.value)}>
                <option value="">{t('form.noFolder')}</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div className="detail-block">
              <label>{t('form.expiryDate')}</label>
              <input className="form-input" type="date" value={editExpiresAt} onChange={(e) => setEditExpiresAt(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('entryDetail.totpSecret')}</label>
              <input className="form-input" type="text" value={editTotpSecret} onChange={(e) => setEditTotpSecret(e.target.value)} placeholder={t('form.totpSecretPlaceholder')} style={{ fontFamily: 'monospace' }} />
            </div>
            <div className="detail-block">
              <label>{t('form.notes')}</label>
              <textarea className="form-input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={3} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={handleSave} disabled={!editTitle.trim() || saving} className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
                {saving ? t('entryDetail.saving') : t('entryDetail.save')}
              </button>
              <button onClick={() => setIsEditing(false)} className="btn-secondary" style={{ padding: '10px 20px' }}>
                {t('entryDetail.cancel')}
              </button>
            </div>
          </>
        ) : (
          <>
            {selectedEntry.url && (
              <div className="detail-block">
                <label>{t('entryDetail.website')}</label>
                <div className="detail-value" onClick={() => handleCopy(selectedEntry.url || '', 'url')} style={{ cursor: 'pointer' }}>
                  {selectedEntry.url}
                  {copiedField === 'url' && <span className="badge green" style={{ marginLeft: '6px' }}>{t('entryDetail.copied')}</span>}
                </div>
              </div>
            )}

            {selectedEntry.username && (
              <div className="detail-block">
                <label>{t('entryDetail.username')}</label>
                <div className="detail-value" onClick={() => handleCopy(selectedEntry.username || '', 'username')} style={{ cursor: 'pointer' }}>
                  {selectedEntry.username}
                  {copiedField === 'username' && <span className="badge green" style={{ marginLeft: '6px' }}>{t('entryDetail.copied')}</span>}
                </div>
              </div>
            )}

            {selectedEntry.password && (
              <div className="detail-block">
                <label>{t('entryDetail.password')}</label>
                <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
                  onClick={() => handleCopy(selectedEntry.password || '', 'password')}>
                  <span style={{ flex: 1 }}>{showPassword ? selectedEntry.password : '****************'}</span>
                  <span onClick={(e) => { e.stopPropagation(); setShowPassword(!showPassword); }}
                    style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: '12px' }}>
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </span>
                </div>
              </div>
            )}

            {selectedEntry.tags.length > 0 && (
              <div className="detail-block">
                <label>{t('entryDetail.tags')}</label>
                <div className="tag-row">
                  {selectedEntry.tags.map((tagId) => {
                    const tag = tags.find(tg => tg.id === tagId);
                    return (
                      <span key={tagId} className="tag work"
                        style={{ color: tag?.color, background: tag ? `${tag.color}20` : undefined }}
                        onClick={() => { removeTag(selectedEntry.id, tagId); useEntriesStore.getState().selectEntry(selectedEntry.id); }}>
                        {tag ? tag.name : tagId} <X size={12} />
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="detail-block">
              <label>{t('entryDetail.securityRecord')}</label>
              <div className="timeline">
                {selectedEntry.strength_score > 0 && (
                  <div className="timeline-item">
                    <span>{t('entryDetail.strengthScore')}</span>
                    <strong>{selectedEntry.strength_score} / 100</strong>
                  </div>
                )}
                {/* Breach status */}
                {selectedEntry.password && (
                  <div className="timeline-item">
                    <span>{t('entryDetail.breachStatus')}</span>
                    {breachLoading ? (
                      <strong style={{ color: 'var(--text-muted)' }}>{t('entryDetail.checkingBreaches')}</strong>
                    ) : breachCount !== null && breachCount > 0 ? (
                      <strong style={{ color: 'var(--red)' }}>
                        {t('entryDetail.foundInBreaches').replace('{{count}}', String(breachCount))}
                      </strong>
                    ) : breachCount !== null ? (
                      <strong style={{ color: 'var(--green)' }}>{t('entryDetail.noBreaches')}</strong>
                    ) : null}
                  </div>
                )}
                {/* TOTP code */}
                {selectedEntry.totp_secret && (
                  <div className="timeline-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <span>{t('entryDetail.totpCode')}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {totp.remaining}{t('entryDetail.totpSeconds')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                      <strong style={{ fontSize: '20px', fontFamily: 'monospace', letterSpacing: '4px', color: totp.remaining <= 5 ? 'var(--red)' : 'var(--accent)' }}>
                        {totp.code || '------'}
                      </strong>
                      <button
                        onClick={() => totp.code && handleCopy(totp.code, 'totp')}
                        style={{ padding: '2px 8px', fontSize: '11px', background: 'var(--accent-soft)', color: 'var(--accent)', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                      >
                        {copiedField === 'totp' ? t('entryDetail.copied') : t('entryDetail.copyTotp')}
                      </button>
                    </div>
                    {/* TOTP progress bar */}
                    <div style={{ width: '100%', height: '3px', background: 'var(--border)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', background: totp.remaining <= 5 ? 'var(--red)' : 'var(--accent)', width: `${(totp.remaining / 30) * 100}%`, transition: 'width 1s linear' }} />
                    </div>
                  </div>
                )}
                <div className="timeline-item">
                  <span>{t('entryDetail.created')}</span>
                  <strong>{selectedEntry.created_at ? new Date(selectedEntry.created_at).toLocaleDateString() : '-'}</strong>
                </div>
                <div className="timeline-item">
                  <span>{t('entryDetail.modified')}</span>
                  <strong>{selectedEntry.updated_at ? new Date(selectedEntry.updated_at).toLocaleDateString() : '-'}</strong>
                </div>
                {selectedEntry.folder_id && (() => {
                  const folder = folders.find(f => f.id === selectedEntry.folder_id);
                  return folder ? (
                    <div className="timeline-item">
                      <span>{t('form.folder')}</span>
                      <strong>{folder.name}</strong>
                    </div>
                  ) : null;
                })()}
                {selectedEntry.expires_at && (
                  <div className="timeline-item">
                    <span>{t('entryDetail.expiresAt')}</span>
                    <strong style={new Date(selectedEntry.expires_at) < new Date() ? { color: 'var(--red)' } : undefined}>
                      {new Date(selectedEntry.expires_at).toLocaleDateString()}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {selectedEntry.notes && (
              <div className="detail-block">
                <label>{t('entryDetail.notes')}</label>
                <div className="detail-value">{selectedEntry.notes}</div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <button onClick={() => setIsEditing(true)} className="btn-secondary" style={{ height: '34px', fontSize: '12px' }}>
                {t('entryDetail.editEntry')}
              </button>
              <button onClick={clearSelection} className="btn-ghost" style={{ height: '34px', fontSize: '12px' }}>
                {t('entryDetail.close')}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
