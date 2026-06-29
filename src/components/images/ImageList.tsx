import { useState, useEffect, useMemo } from 'react';
import { Check, Copy, Edit3, RotateCcw, Star, Trash2 } from 'lucide-react';
import { useImageStore } from '@/stores/image-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import type { ImageAssetListItem } from '@/types';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ImageCategoryIcon } from '@/components/ui/CategoryIcon';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImageList() {
  const { images, selectedImage, selectImage, toggleFavorite, showFavorites } =
    useImageStore();
  const { showTrash, activeFilter, activeSort } = useUIStore();
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);
  const [trashItems, setTrashItems] = useState<ImageAssetListItem[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const confirm = useConfirm();

  const filteredItems = useMemo(() => {
    let list = showFavorites ? images.filter((e) => e.is_favorite) : [...images];

    if (activeFilter === 'favorite') {
      list = list.filter((e) => e.is_favorite);
    }

    switch (activeSort) {
      case 'updated':
        list.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        break;
      case 'alpha':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
    }

    return list;
  }, [images, showFavorites, activeFilter, activeSort]);

  useEffect(() => {
    if (showTrash) {
      setTrashLoading(true);
      bridge.listImageTrash().then((items) => { setTrashItems(items); setTrashLoading(false); }).catch(() => setTrashLoading(false));
    }
  }, [showTrash]);

  const handleRestore = async (id: string) => {
    if (!await confirm(t('trash.confirmRestore'))) return;
    await bridge.restoreImage(id);
    setTrashItems((prev) => prev.filter((e) => e.id !== id));
  };

  const handlePermanentDelete = async (id: string) => {
    if (!await confirm(t('trash.confirmPermanentDelete'), true)) return;
    await bridge.permanentDeleteImage(id);
    setTrashItems((prev) => prev.filter((e) => e.id !== id));
  };

  if (showTrash) {
    return (
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('trash.title')}</h3>
            <p>{trashItems.length} {t('entryList.entries')}</p>
          </div>
        </div>
        <div className="list-body">
          {trashLoading && <div className="empty-state"><p>{t('app.loading')}</p></div>}
          {!trashLoading && trashItems.map((item) => (
            <div key={item.id} className="vault-row fade-in">
              <div className="vault-icon"><ImageCategoryIcon category={item.category} /></div>
              <div className="vault-main">
                <strong>{item.title}</strong>
                <span>{item.category}</span>
              </div>
              <div className="vault-meta">
                <span className="tiny">{formatDate(item.updated_at)}</span>
              </div>
              <div className="vault-meta" />
              <div className="row-actions">
                <span onClick={() => handleRestore(item.id)} title={t('trash.restore')}><RotateCcw size={14} /></span>
                <span onClick={() => handlePermanentDelete(item.id)} title={t('trash.permanentDelete')} style={{ color: 'var(--red)' }}><Trash2 size={14} /></span>
              </div>
            </div>
          ))}
          {!trashLoading && trashItems.length === 0 && (
            <div className="empty-state">
              <span>{t('trash.empty')}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3>{showFavorites ? t('entryList.favoritesTitle') : t('entryList.allItemsTitle')}</h3>
          <p>{filteredItems.length} {t('entryList.entries')}</p>
        </div>
        <div className="panel-tools">
          <span className="badge">{filteredItems.length} {t('entryList.entries')}</span>
        </div>
      </div>

      <div className="list-body">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            onClick={() => selectImage(item.id)}
            className={`vault-row fade-in${selectedImage?.id === item.id ? ' active' : ''}`}
          >
            <div className="vault-icon" style={item.thumbnail_data ? {
              overflow: 'hidden',
              padding: 0,
            } : undefined}>
              {item.thumbnail_data ? (
                <img
                  src={`data:image/jpeg;base64,${item.thumbnail_data}`}
                  alt={item.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'var(--radius-md)' }}
                />
              ) : (
                <ImageCategoryIcon category={item.category} />
              )}
            </div>
            <div className="vault-main">
              <strong>{item.title}</strong>
              <span>{item.category} · {formatFileSize(item.file_size)}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{formatDate(item.updated_at)}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{t('image.category')}</span>
              <strong style={{ fontSize: '12px' }}>{item.category}</strong>
            </div>
            <div className="row-actions">
              <span onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}>
                <Star size={14} fill={item.is_favorite ? 'currentColor' : 'none'} />
              </span>
              <span onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(item.file_name);
                setCopiedRowId(item.id);
                setTimeout(() => setCopiedRowId(null), 1500);
              }} title={t('entryDetail.copy')}>
                {copiedRowId === item.id ? <Check size={14} /> : <Copy size={14} />}
              </span>
              <span onClick={(e) => {
                e.stopPropagation();
                selectImage(item.id);
                useUIStore.getState().requestEdit();
              }} title={t('entryDetail.edit')}><Edit3 size={14} /></span>
            </div>
          </div>
        ))}

        {filteredItems.length === 0 && (
          <div className="empty-state">
            <span>{showFavorites ? t('entryList.noFavorites') : t('image.noItems')}</span>
            <span className="hint">{t('image.addFirst')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
