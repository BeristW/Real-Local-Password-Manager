import { useImageStore } from '@/stores/image-store';
import { useTagStore } from '@/stores/tag-store';
import { useFolderStore } from '@/stores/folder-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { t } from '@/lib/i18n';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Star, X } from 'lucide-react';
import { ImageCategoryIcon } from '@/components/ui/CategoryIcon';

const CATEGORIES = [
  { value: 'business_license', labelKey: 'image.catBusinessLicense' },
  { value: 'id_card', labelKey: 'image.catIdCard' },
  { value: 'passport', labelKey: 'image.catPassport' },
  { value: 'certificate', labelKey: 'image.catCertificate' },
  { value: 'contract', labelKey: 'image.catContract' },
  { value: 'receipt', labelKey: 'image.catReceipt' },
  { value: 'other', labelKey: 'image.catOther' },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImageDetail() {
  const { selectedImage, updateImage, deleteImage, clearSelection } = useImageStore();
  const { tags, removeImageTag } = useTagStore();
  const { folders } = useFolderStore();
  const confirm = useConfirm();
  const editRequestCounter = useUIStore((s) => s.editRequestCounter);

  const [isEditing, setIsEditing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editFolderId, setEditFolderId] = useState('');

  useEffect(() => {
    if (selectedImage) {
      setEditTitle(selectedImage.title);
      setEditCategory(selectedImage.category);
      setEditNotes(selectedImage.notes || '');
      setEditFolderId(selectedImage.folder_id || '');
      setIsEditing(false);
    }
  }, [selectedImage]);

  // Listen for edit requests from list rows
  useEffect(() => {
    if (editRequestCounter > 0 && selectedImage) {
      setIsEditing(true);
    }
  }, [editRequestCounter, selectedImage]);

  if (!selectedImage) {
    return (
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>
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

  const handleSave = async () => {
    await updateImage(selectedImage.id, {
      title: editTitle,
      category: editCategory,
      notes: editNotes || undefined,
      folder_id: editFolderId || undefined,
    });
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (await confirm(`${t('entryDetail.confirmDelete')} "${selectedImage.title}"?`, true)) {
      await deleteImage(selectedImage.id);
      clearSelection();
    }
  };

  const handleRemoveTag = async (tagId: string) => {
    await removeImageTag(selectedImage.id, tagId);
    const { selectImage } = useImageStore.getState();
    await selectImage(selectedImage.id);
  };

  const assignedTags = tags.filter((tg) => selectedImage.tags.includes(tg.id));

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>
            </svg>
          </div>
          <div>
            <h4>{selectedImage.title}</h4>
            <p>{selectedImage.file_name} · {formatFileSize(selectedImage.file_size)}</p>
          </div>
        </div>
      </div>

      <div className="detail-actions">
        <div className="action-card" onClick={() => selectedImage.thumbnail_data && setShowPreview(true)}>
          {t('image.fullPreview')}
        </div>
        <div className="action-card" onClick={() => updateImage(selectedImage.id, { is_favorite: !selectedImage.is_favorite })}>
          <Star size={14} fill={selectedImage.is_favorite ? 'currentColor' : 'none'} />
          {selectedImage.is_favorite ? t('common.unfavorite') : t('common.favorite')}
        </div>
        <div className="action-card" onClick={handleDelete} style={{ color: 'var(--red)' }}>
          {t('entryDetail.delete')}
        </div>
      </div>

      <div className="detail-content">
        {selectedImage.thumbnail_data && (
          <div className="detail-block">
            <label>{t('image.preview')}</label>
            <div style={{
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              background: 'var(--bg-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              border: '1px solid var(--border)',
            }} onClick={() => setShowPreview(true)}>
              <img
                src={`data:${selectedImage.mime_type || 'image/jpeg'};base64,${selectedImage.thumbnail_data}`}
                alt={selectedImage.title}
                style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain' }}
              />
            </div>
          </div>
        )}

        {isEditing ? (
          <>
            <div className="detail-block">
              <label>{t('form.title')} *</label>
              <input className="form-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div className="detail-block">
              <label>{t('image.category')}</label>
              <select className="form-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{t(c.labelKey)}</option>)}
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
              <label>{t('form.notes')}</label>
              <textarea className="form-input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={3} />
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
            <div className="detail-block">
              <label>{t('image.category')}</label>
              <div className="detail-value">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <ImageCategoryIcon category={selectedImage.category} size={14} />
                  {(() => { const c = CATEGORIES.find((c) => c.value === selectedImage.category); return c ? t(c.labelKey) : selectedImage.category; })()}
                </span>
              </div>
            </div>

            <div className="detail-block">
              <label>{t('image.fileInfo')}</label>
              <div className="detail-value">
                {selectedImage.file_name} · {formatFileSize(selectedImage.file_size)}{selectedImage.mime_type ? ` · ${selectedImage.mime_type}` : ''}
              </div>
            </div>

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
                  <strong>{formatDate(selectedImage.created_at)}</strong>
                </div>
                <div className="timeline-item">
                  <span>{t('entryDetail.modified')}</span>
                  <strong>{formatDate(selectedImage.updated_at)}</strong>
                </div>
                {selectedImage.folder_id && (() => {
                  const folder = folders.find(f => f.id === selectedImage.folder_id);
                  return folder ? (
                    <div className="timeline-item">
                      <span>{t('form.folder')}</span>
                      <strong>{folder.name}</strong>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>

            {selectedImage.notes && (
              <div className="detail-block">
                <label>{t('entryDetail.notes')}</label>
                <div className="detail-value">{selectedImage.notes}</div>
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

      {showPreview && selectedImage.thumbnail_data && (
        <div onClick={() => setShowPreview(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', backdropFilter: 'blur(8px)' }}>
          <img
            src={`data:${selectedImage.mime_type || 'image/jpeg'};base64,${selectedImage.thumbnail_data}`}
            alt={selectedImage.title}
            style={{ maxWidth: '95vw', maxHeight: '95vh', objectFit: 'contain' }}
          />
        </div>
      )}
    </>
  );
}
