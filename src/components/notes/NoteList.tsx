import { useState, useEffect, useMemo } from 'react';
import { Edit3, Pin, RotateCcw, Star, Trash2 } from 'lucide-react';
import { useNoteStore } from '@/stores/note-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import type { SecureNoteListItem } from '@/types';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { NoteCategoryIcon } from '@/components/ui/CategoryIcon';

export function NoteList() {
  const { notes, selectedNote, selectNote, toggleFavorite, showFavorites } = useNoteStore();
  const { showTrash, activeFilter, activeSort } = useUIStore();

  const [trashItems, setTrashItems] = useState<SecureNoteListItem[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const confirm = useConfirm();

  const filteredItems = useMemo(() => {
    let list = showFavorites ? notes.filter((e) => e.is_favorite) : [...notes];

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

    list.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
    return list;
  }, [notes, showFavorites, activeFilter, activeSort]);

  useEffect(() => {
    if (showTrash) {
      setTrashLoading(true);
      bridge.listSecureNoteTrash()
        .then((items) => { setTrashItems(items); setTrashLoading(false); })
        .catch(() => setTrashLoading(false));
    }
  }, [showTrash]);

  const handleRestore = async (id: string) => {
    if (!await confirm(t('trash.confirmRestore'))) return;
    await bridge.restoreSecureNote(id);
    setTrashItems((prev) => prev.filter((e) => e.id !== id));
  };

  const handlePermanentDelete = async (id: string) => {
    if (!await confirm(t('trash.confirmPermanentDelete'), true)) return;
    await bridge.permanentDeleteSecureNote(id);
    setTrashItems((prev) => prev.filter((e) => e.id !== id));
  };

  const categoryLabel = (category: string) =>
    t(`note.cat${category.charAt(0).toUpperCase() + category.slice(1)}`) || category;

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
              <div className="vault-icon"><NoteCategoryIcon category={item.category} /></div>
              <div className="vault-main">
                <strong>{item.title}</strong>
                <span>{categoryLabel(item.category)}</span>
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
            onClick={() => selectNote(item.id)}
            className={`vault-row fade-in${selectedNote?.id === item.id ? ' active' : ''}`}
          >
            <div className="vault-icon"><NoteCategoryIcon category={item.category} /></div>
            <div className="vault-main">
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                {item.is_pinned && <Pin size={12} style={{ color: 'var(--accent)' }} />}
                {item.title}
              </strong>
              <span>{categoryLabel(item.category)}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{formatDate(item.updated_at)}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{t('entryDetail.category')}</span>
              <strong style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <NoteCategoryIcon category={item.category} size={12} /> {item.category}
              </strong>
            </div>
            <div className="row-actions">
              <span onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}>
                <Star size={14} fill={item.is_favorite ? 'currentColor' : 'none'} />
              </span>
              <span onClick={(e) => {
                e.stopPropagation();
                selectNote(item.id);
                useUIStore.getState().requestEdit();
              }} title={t('entryDetail.edit')}><Edit3 size={14} /></span>
            </div>
          </div>
        ))}

        {filteredItems.length === 0 && (
          <div className="empty-state">
            <span>{showFavorites ? t('entryList.noFavorites') : t('note.noItems')}</span>
            <span className="hint">{t('note.addFirst')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
