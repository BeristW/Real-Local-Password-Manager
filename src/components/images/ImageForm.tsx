import { useImageStore } from '@/stores/image-store';
import { useUIStore } from '@/stores/ui-store';
import { useState } from 'react';
import { X, Upload, Image, FileText, Tag } from 'lucide-react';
import { t } from '@/lib/i18n';
import { open } from '@tauri-apps/plugin-dialog';

const CATEGORIES = [
  { value: 'business_license', labelKey: 'image.catBusinessLicense' },
  { value: 'id_card', labelKey: 'image.catIdCard' },
  { value: 'passport', labelKey: 'image.catPassport' },
  { value: 'certificate', labelKey: 'image.catCertificate' },
  { value: 'contract', labelKey: 'image.catContract' },
  { value: 'receipt', labelKey: 'image.catReceipt' },
  { value: 'other', labelKey: 'image.catOther' },
];

export function NewImageDialog() {
  const { newImageOpen, setNewImageOpen } = useUIStore();
  const { createImage } = useImageStore();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('other');
  const [sourcePath, setSourcePath] = useState('');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const resetAndClose = () => {
    setTitle('');
    setCategory('other');
    setSourcePath('');
    setNotes('');
    setIsLoading(false);
    setError('');
    setNewImageOpen(false);
  };

  const handleSelectFile = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{
          name: 'Images',
          extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'pdf'],
        }],
      });
      if (selected) {
        setSourcePath(selected as string);
        const fileName = (selected as string).split(/[/\\]/).pop() || '';
        const nameWithoutExt = fileName.replace(/\.[^.]+$/, '');
        if (!title) setTitle(nameWithoutExt);
      }
    } catch (e) {
      console.error('File select error:', e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('image.titleRequired'));
      return;
    }
    if (!sourcePath) {
      setError(t('image.fileRequired'));
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await createImage({
        title: title.trim(),
        category,
        source_path: sourcePath,
        notes: notes || undefined,
      });
      resetAndClose();
    } catch (e) {
      console.error('createImage error:', e);
      setError(String(e));
      setIsLoading(false);
    }
  };

  if (!newImageOpen) return null;

  return (
    <div className="form-dialog-overlay" onClick={(e) => { if (e.target === e.currentTarget) resetAndClose(); }}>
      <div className="form-dialog">
        <div className="form-dialog-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Image size={18} style={{ color: 'var(--accent)' }} />
            <h2>{t('image.newImage')}</h2>
          </div>
          <button className="modal-close" onClick={resetAndClose}>
            <X size={14} />
          </button>
        </div>

        {error && (
          <div style={{ margin: '12px 20px 0', padding: '8px 12px', background: 'var(--red-soft)', color: 'var(--red)', borderRadius: 'var(--radius-md)', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-dialog-body">
          <div className="form-field">
            <label>{t('image.selectFile')} *</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                value={sourcePath}
                readOnly
                placeholder={t('image.selectFilePlaceholder')}
                className="form-input"
                style={{ flex: 1, background: 'var(--bg-soft)' }}
              />
              <button type="button" onClick={handleSelectFile}
                className="btn-secondary"
                style={{ height: 'auto', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                <Upload size={14} /> {t('image.browse')}
              </button>
            </div>
          </div>

          <div className="form-field">
            <label>{t('form.title')} *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('image.titlePlaceholder')}
              autoFocus
              className="form-input"
            />
          </div>

          <div className="form-field">
            <label><Tag size={12} /> {t('image.category')}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="form-input"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{t(c.labelKey)}</option>
              ))}
            </select>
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
              disabled={!title.trim() || !sourcePath || isLoading}
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 20px', opacity: !title.trim() || !sourcePath || isLoading ? 0.5 : 1, cursor: !title.trim() || !sourcePath || isLoading ? 'not-allowed' : 'pointer' }}
            >
              {isLoading ? t('form.creating') : t('image.import')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
