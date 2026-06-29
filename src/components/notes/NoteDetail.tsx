import { useNoteStore } from '@/stores/note-store';
import { useTagStore } from '@/stores/tag-store';
import { useFolderStore } from '@/stores/folder-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { t } from '@/lib/i18n';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Star, X } from 'lucide-react';

export function NoteDetail() {
  const { selectedNote, updateNote, deleteNote, clearSelection, toggleFavorite } = useNoteStore();
  const { tags, removeSecureNoteTag } = useTagStore();
  const { folders } = useFolderStore();
  const confirm = useConfirm();
  const editRequestCounter = useUIStore((s) => s.editRequestCounter);

  const [isEditing, setIsEditing] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('personal');
  const [editContent, setEditContent] = useState('');
  const [editFolderId, setEditFolderId] = useState('');

  useEffect(() => {
    if (selectedNote) {
      setEditTitle(selectedNote.title);
      setEditCategory(selectedNote.category);
      setEditContent(selectedNote.content || '');
      setEditFolderId(selectedNote.folder_id || '');
      setIsEditing(false);
    }
  }, [selectedNote]);

  useEffect(() => {
    if (editRequestCounter > 0 && selectedNote) {
      setIsEditing(true);
    }
  }, [editRequestCounter, selectedNote]);

  if (!selectedNote) {
    return (
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2.5 2.5 0 0 0-2.5 2.5v15A2.5 2.5 0 0 0 6 22h12a2.5 2.5 0 0 0 2.5-2.5V8.5L14 2z"/>
              <polyline points="14 2 14 9 20.5 9"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>
            </svg>
          </div>
          <div>
            <h4>{t('entryDetail.noSelection')}</h4>
            <p>{t('entryDetail.selectFromList')}</p>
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
    await updateNote(selectedNote.id, {
      title: editTitle,
      category: editCategory,
      content: editContent || undefined,
      folder_id: editFolderId || undefined,
    });
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (await confirm(`${t('entryDetail.confirmDelete')} "${selectedNote.title}"?`, true)) {
      await deleteNote(selectedNote.id);
      clearSelection();
    }
  };

  const handleRemoveTag = async (tagId: string) => {
    await removeSecureNoteTag(selectedNote.id, tagId);
    const { selectNote } = useNoteStore.getState();
    await selectNote(selectedNote.id);
  };

  const assignedTags = tags.filter((tg) => selectedNote.tags.includes(tg.id));

  const NOTE_CATEGORIES = [
    { value: 'personal', label: t('note.catPersonal') },
    { value: 'work', label: t('note.catWork') },
    { value: 'financial', label: t('note.catFinancial') },
    { value: 'legal', label: t('note.catLegal') },
    { value: 'other', label: t('note.catOther') },
  ];

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2.5 2.5 0 0 0-2.5 2.5v15A2.5 2.5 0 0 0 6 22h12a2.5 2.5 0 0 0 2.5-2.5V8.5L14 2z"/>
              <polyline points="14 2 14 9 20.5 9"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>
            </svg>
          </div>
          <div>
            <h4>{selectedNote.title}</h4>
            <p>{NOTE_CATEGORIES.find(c => c.value === selectedNote.category)?.label || selectedNote.category}</p>
          </div>
        </div>
      </div>

      <div className="detail-actions">
        <div className="action-card" onClick={() => handleCopy(selectedNote.content || '', 'content')}>
          {t('note.copyContent')}
          {copiedField === 'content' && <span className="badge green" style={{ marginLeft: '6px' }}>{t('entryDetail.copied')}</span>}
        </div>
        <div className="action-card" onClick={() => toggleFavorite(selectedNote.id)}>
          <Star size={14} fill={selectedNote.is_favorite ? 'currentColor' : 'none'} />
          {selectedNote.is_favorite ? t('common.unfavorite') : t('common.favorite')}
        </div>
        <div className="action-card" onClick={handleDelete} style={{ color: 'var(--red)' }}>
          {t('entryDetail.delete')}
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
              <label>{t('entryDetail.category')}</label>
              <select className="form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                {NOTE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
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
              <label>{t('note.content')}</label>
              <textarea className="form-input" value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={10} style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={handleSave} disabled={!editTitle.trim()} className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
                {t('entryDetail.save')}
              </button>
              <button onClick={() => setIsEditing(false)} className="btn-secondary" style={{ padding: '10px 20px' }}>
                {t('entryDetail.cancel')}
              </button>
            </div>
          </>
        ) : (
          <>
            {selectedNote.content && (
              <div className="detail-block">
                <label>{t('note.content')}</label>
                <pre style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'monospace',
                  fontSize: '13px',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  margin: 0,
                  maxHeight: '300px',
                  overflow: 'auto',
                }}>
                  {selectedNote.content}
                </pre>
              </div>
            )}

            {assignedTags.length > 0 && (
              <div className="detail-block">
                <label>{t('entryDetail.tags')}</label>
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
              <label>{t('entryDetail.securityRecord')}</label>
              <div className="timeline">
                <div className="timeline-item">
                  <span>{t('entryDetail.created')}</span>
                  <strong>{formatDate(selectedNote.created_at)}</strong>
                </div>
                <div className="timeline-item">
                  <span>{t('entryDetail.modified')}</span>
                  <strong>{formatDate(selectedNote.updated_at)}</strong>
                </div>
                {selectedNote.folder_id && (() => {
                  const folder = folders.find(f => f.id === selectedNote.folder_id);
                  return folder ? (
                    <div className="timeline-item">
                      <span>{t('form.folder')}</span>
                      <strong>{folder.name}</strong>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>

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
