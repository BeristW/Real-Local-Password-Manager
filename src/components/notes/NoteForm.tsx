import { useNoteStore } from '@/stores/note-store';
import { useUIStore } from '@/stores/ui-store';
import { useEntriesStore } from '@/stores/entries-store';
import { useState } from 'react';
import { X, FileText, Tag } from 'lucide-react';
import { t } from '@/lib/i18n';

const NOTE_CATEGORIES = [
  { value: 'personal', labelKey: 'note.catPersonal' },
  { value: 'work', labelKey: 'note.catWork' },
  { value: 'financial', labelKey: 'note.catFinancial' },
  { value: 'legal', labelKey: 'note.catLegal' },
  { value: 'other', labelKey: 'note.catOther' },
];

export function NewNoteDialog() {
  const { newNoteOpen, setNewNoteOpen } = useUIStore();
  const { createNote } = useNoteStore();
  const activeFolderId = useEntriesStore((s) => s.activeFolderId);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('personal');
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const resetAndClose = () => {
    setTitle('');
    setCategory('personal');
    setContent('');
    setIsLoading(false);
    setNewNoteOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsLoading(true);
    try {
      await createNote({
        title: title.trim(),
        category,
        content: content || undefined,
        folder_id: activeFolderId || undefined,
      });
      resetAndClose();
    } catch (e) {
      console.error('createNote error:', e);
      setIsLoading(false);
    }
  };

  if (!newNoteOpen) return null;

  return (
    <div className="form-dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}>
      <div className="form-dialog">
        <div className="form-dialog-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--accent)' }} />
            <h2>{t('note.newNote')}</h2>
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
              placeholder={t('note.titlePlaceholder')}
              autoFocus
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Tag size={12} /> {t('entryDetail.category')}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="form-input"
            >
              {NOTE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{t(c.labelKey)}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label><FileText size={12} /> {t('note.content')}</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder={t('note.contentPlaceholder')}
              className="form-input"
              style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}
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
