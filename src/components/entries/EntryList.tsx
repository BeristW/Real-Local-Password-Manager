import { useState, useCallback, useEffect, useMemo } from 'react';
import { CheckSquare, Edit3, Pin, RotateCcw, Star, Trash2, X } from 'lucide-react';
import { useEntriesStore } from '@/stores/entries-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate, getStrengthLabel } from '@/lib/utils';
import type { EntryListItem } from '@/types';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { EntryCategoryIcon } from '@/components/ui/CategoryIcon';

function getStrengthLevel(score: number): 'good' | 'warn' | 'bad' {
  if (score >= 60) return 'good';
  if (score >= 40) return 'warn';
  return 'bad';
}

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

export function EntryList() {
  const { entries, selectedEntry, selectEntry, toggleFavorite, showFavorites, showRisks, activeFolderId, deleteEntry, loadEntries } =
    useEntriesStore();
  const { showTrash, activeFilter, activeSort } = useUIStore();
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [trashEntries, setTrashEntries] = useState<EntryListItem[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const confirm = useConfirm();

  const filteredEntries = useMemo(() => {
    let list = showFavorites
      ? entries.filter((e) => e.is_favorite)
      : showRisks
        ? entries.filter((e) => e.strength_score > 0 && e.strength_score < 60)
        : [...entries];

    switch (activeFilter) {
      case 'risk':
        list = list.filter((e) => e.strength_score > 0 && e.strength_score < 60);
        break;
      case 'favorite':
        list = list.filter((e) => e.is_favorite);
        break;
      case 'needsRotation':
        list = list.filter((e) => !!e.updated_at && Date.now() - new Date(e.updated_at).getTime() > THIRTY_DAYS);
        break;
      case 'expired':
        list = list.filter((e) => e.expires_at && new Date(e.expires_at) < new Date());
        break;
    }

    switch (activeSort) {
      case 'updated':
        list.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        break;
      case 'strength':
        list.sort((a, b) => (a.strength_score || 100) - (b.strength_score || 100));
        break;
      case 'alpha':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
    }

    list.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
    return list;
  }, [entries, showFavorites, showRisks, activeFilter, activeSort]);

  useEffect(() => {
    if (showTrash) {
      setTrashLoading(true);
      bridge.listTrash().then((items) => { setTrashEntries(items); setTrashLoading(false); }).catch(() => setTrashLoading(false));
    }
  }, [showTrash]);

  const handleRestore = async (id: string) => {
    if (!await confirm(t('trash.confirmRestore'))) return;
    await bridge.restoreEntry(id);
    setTrashEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handlePermanentDelete = async (id: string) => {
    if (!await confirm(t('trash.confirmPermanentDelete'), true)) return;
    await bridge.permanentDeleteEntry(id);
    setTrashEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleCancelMultiSelect = () => {
    setMultiSelect(false);
    setSelectedIds(new Set());
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!await confirm(`${t('entryList.batchDeleteConfirm')} ${selectedIds.size} ${t('entryList.batchDeleteConfirmSuffix')}`, true)) return;
    for (const id of selectedIds) {
      await deleteEntry(id);
    }
    setSelectedIds(new Set());
    setMultiSelect(false);
    await loadEntries(activeFolderId || undefined);
  };

  if (showTrash) {
    return (
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>{t('trash.title')}</h3>
            <p>{trashEntries.length} {t('entryList.entries')}</p>
          </div>
        </div>
        <div className="list-body">
          {trashLoading && <div className="empty-state"><p>{t('app.loading')}</p></div>}
          {!trashLoading && trashEntries.map((entry) => (
            <div key={entry.id} className="vault-row fade-in">
              <div className="vault-icon"><EntryCategoryIcon category={entry.category} /></div>
              <div className="vault-main">
                <strong>{entry.title}</strong>
                <span>{entry.category}</span>
              </div>
              <div className="vault-meta">
                <span className="tiny">{formatDate(entry.updated_at)}</span>
              </div>
              <div className="row-actions">
                <span onClick={() => handleRestore(entry.id)} title={t('trash.restore')}><RotateCcw size={14} /></span>
                <span onClick={() => handlePermanentDelete(entry.id)} title={t('trash.permanentDelete')} style={{ color: 'var(--red)' }}><Trash2 size={14} /></span>
              </div>
            </div>
          ))}
          {!trashLoading && trashEntries.length === 0 && (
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
        {multiSelect ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '13px' }}>
              <input
                type="checkbox"
                checked={selectedIds.size === filteredEntries.length && filteredEntries.length > 0}
                onChange={() => {
                  if (selectedIds.size === filteredEntries.length) setSelectedIds(new Set());
                  else setSelectedIds(new Set(filteredEntries.map(e => e.id)));
                }}
              />
              {t('entryList.selected')}: {selectedIds.size}
            </label>
            <button className="btn-secondary" style={{ height: '30px', fontSize: '12px', padding: '0 10px', color: 'var(--red)' }}
              disabled={selectedIds.size === 0} onClick={handleBatchDelete}>
              <Trash2 size={14} /> {t('entryList.batchDelete')}
            </button>
            <button className="btn-ghost" style={{ height: '30px', fontSize: '12px', padding: '0 10px' }}
              onClick={handleCancelMultiSelect}>
              <X size={14} /> {t('entryList.cancel')}
            </button>
          </div>
        ) : (
          <>
            <div>
              <h3>
                {showFavorites ? t('entryList.favoritesTitle') : activeFolderId ? t('entryList.folderTitle') : t('entryList.allItemsTitle')}
              </h3>
              <p>{filteredEntries.length} {t('entryList.entries')}</p>
            </div>
            <div className="panel-tools">
              <button
                className="icon-btn"
                onClick={() => setMultiSelect(true)}
                title={t('entryList.multiSelectMode')}
              >
                <CheckSquare size={14} />
              </button>
            </div>
          </>
        )}
      </div>

      <div className="list-body">
        {filteredEntries.map((entry) => (
          <VaultRow
            key={entry.id}
            entry={entry}
            isSelected={selectedEntry?.id === entry.id}
            multiSelect={multiSelect}
            isMultiSelected={selectedIds.has(entry.id)}
            onClick={() => {
              if (multiSelect) toggleSelect(entry.id);
              else selectEntry(entry.id);
            }}
            onToggleFavorite={() => toggleFavorite(entry.id)}
            onEdit={() => {
              selectEntry(entry.id);
              useUIStore.getState().requestEdit();
            }}
          />
        ))}

        {filteredEntries.length === 0 && (
          <div className="empty-state">
            <span>{showFavorites ? t('entryList.noFavorites') : t('entryList.noEntries')}</span>
            <span className="hint">{t('entryList.addFirstEntry')}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function VaultRow({
  entry,
  isSelected,
  multiSelect,
  isMultiSelected,
  onClick,
  onToggleFavorite,
  onEdit,
}: {
  entry: EntryListItem;
  isSelected: boolean;
  multiSelect: boolean;
  isMultiSelected: boolean;
  onClick: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
}) {
  const level = entry.strength_score > 0 ? getStrengthLevel(entry.strength_score) : 'good';
  const badgeLabel = entry.strength_score > 0 ? getStrengthLabel(entry.strength_score) : '';
  const activeClass = (isSelected && !multiSelect) || isMultiSelected ? ' active' : '';

  return (
    <div onClick={onClick} className={`vault-row${activeClass}`}>
      <div className="vault-icon"><EntryCategoryIcon category={entry.category} /></div>
      <div className="vault-main">
        <strong>{entry.title}</strong>
        <span>{entry.category}</span>
      </div>
      <div className="vault-meta">
        {badgeLabel && (
          <span className={`score ${level}`}>{entry.strength_score} / {badgeLabel}</span>
        )}
        <span className="tiny">{formatDate(entry.updated_at)}</span>
      </div>
      <div className="vault-meta">
        <span className="tiny" style={{ display: 'inline-flex', gap: '4px', justifyContent: 'flex-end' }}>
          {entry.is_pinned && <Pin size={12} />}
          {entry.is_favorite && <Star size={12} fill="currentColor" />}
        </span>
        <strong style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <EntryCategoryIcon category={entry.category} size={12} /> {entry.category}
        </strong>
      </div>
      <div className="row-actions">
        <span onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}>
          <Star size={14} fill={entry.is_favorite ? 'currentColor' : 'none'} />
        </span>
        <span onClick={(e) => { e.stopPropagation(); onEdit(); }} title={t('entryDetail.edit')}><Edit3 size={14} /></span>
      </div>
    </div>
  );
}
