import { useState, useEffect, useMemo } from 'react';
import { Edit3, Pin, RotateCcw, Star, Trash2 } from 'lucide-react';
import { useApiKeyStore } from '@/stores/api-store';
import { useUIStore } from '@/stores/ui-store';
import { formatDate } from '@/lib/utils';
import type { ApiKeyListItem } from '@/types';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ApiKeyIcon } from '@/components/ui/CategoryIcon';

const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

export function ApiKeyList() {
  const { apiKeys, selectedApiKey, selectApiKey, toggleFavorite, showFavorites } =
    useApiKeyStore();
  const { showTrash, activeFilter, activeSort } = useUIStore();

  const [trashItems, setTrashItems] = useState<ApiKeyListItem[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const confirm = useConfirm();

  const filteredItems = useMemo(() => {
    let list = showFavorites ? apiKeys.filter((e) => e.is_favorite) : [...apiKeys];

    switch (activeFilter) {
      case 'favorite':
        list = list.filter((e) => e.is_favorite);
        break;
      case 'expired':
        list = list.filter((e) => e.expires_at && new Date(e.expires_at) < new Date());
        break;
      case 'needsRotation':
        list = list.filter((e) => !!e.updated_at && Date.now() - new Date(e.updated_at).getTime() > NINETY_DAYS);
        break;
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
  }, [apiKeys, showFavorites, activeFilter, activeSort]);

  useEffect(() => {
    if (showTrash) {
      setTrashLoading(true);
      bridge.listApiKeyTrash().then((items) => { setTrashItems(items); setTrashLoading(false); }).catch(() => setTrashLoading(false));
    }
  }, [showTrash]);

  const handleRestore = async (id: string) => {
    if (!await confirm(t('trash.confirmRestore'))) return;
    await bridge.restoreApiKey(id);
    setTrashItems((prev) => prev.filter((e) => e.id !== id));
  };

  const handlePermanentDelete = async (id: string) => {
    if (!await confirm(t('trash.confirmPermanentDelete'), true)) return;
    await bridge.permanentDeleteApiKey(id);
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
              <div className="vault-icon"><ApiKeyIcon /></div>
              <div className="vault-main">
                <strong>{item.title}</strong>
                <span>{item.organization || t('apiKey.defaultName')}</span>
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
            onClick={() => selectApiKey(item.id)}
            className={`vault-row fade-in${selectedApiKey?.id === item.id ? ' active' : ''}`}
          >
            <div className="vault-icon"><ApiKeyIcon /></div>
            <div className="vault-main">
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                {item.is_pinned && <Pin size={12} style={{ color: 'var(--accent)' }} />}
                {item.title}
              </strong>
              <span>{item.organization || t('apiKey.defaultName')}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{formatDate(item.updated_at)}</span>
            </div>
            <div className="vault-meta">
              <span className="tiny">{t('apiKey.organization')}</span>
              <strong style={{ fontSize: '12px' }}>{item.organization || '-'}</strong>
            </div>
            <div className="row-actions">
              <span onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}>
                <Star size={14} fill={item.is_favorite ? 'currentColor' : 'none'} />
              </span>
              <span onClick={(e) => {
                e.stopPropagation();
                selectApiKey(item.id);
                useUIStore.getState().requestEdit();
              }} title={t('entryDetail.edit')}><Edit3 size={14} /></span>
            </div>
          </div>
        ))}

        {filteredItems.length === 0 && (
          <div className="empty-state">
            <span>{showFavorites ? t('entryList.noFavorites') : t('apiKey.noItems')}</span>
            <span className="hint">{t('apiKey.addFirst')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
