import {
  Braces,
  FileText,
  Image,
  KeyRound,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEntriesStore } from '@/stores/entries-store';
import { useApiKeyStore } from '@/stores/api-store';
import { useImageStore } from '@/stores/image-store';
import { useNoteStore } from '@/stores/note-store';
import { useUIStore } from '@/stores/ui-store';
import type { ActiveModule } from '@/types';

const MODULES: Array<{ key: ActiveModule; label: string; icon: ReactNode }> = [
  { key: 'passwords', label: '密码', icon: <KeyRound size={18} /> },
  { key: 'api_keys', label: 'API 密钥', icon: <Braces size={18} /> },
  { key: 'images', label: '图片资料', icon: <Image size={18} /> },
  { key: 'secure_notes', label: '安全笔记', icon: <FileText size={18} /> },
];

export function Sidebar() {
  const activeModule = useUIStore((s) => s.activeModule);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const showTrash = useUIStore((s) => s.showTrash);
  const setShowTrash = useUIStore((s) => s.setShowTrash);
  const setActiveFilter = useUIStore((s) => s.setActiveFilter);
  const securityCenterOpen = useUIStore((s) => s.securityCenterOpen);
  const setSecurityCenterOpen = useUIStore((s) => s.setSecurityCenterOpen);

  const entries = useEntriesStore((s) => s.entries);
  const entryFav = useEntriesStore((s) => s.showFavorites);
  const setEntryFav = useEntriesStore((s) => s.setShowFavorites);

  const apiKeys = useApiKeyStore((s) => s.apiKeys);
  const apiFav = useApiKeyStore((s) => s.showFavorites);
  const setApiFav = useApiKeyStore((s) => s.setShowFavorites);

  const images = useImageStore((s) => s.images);
  const imageFav = useImageStore((s) => s.showFavorites);
  const setImageFav = useImageStore((s) => s.setShowFavorites);

  const notes = useNoteStore((s) => s.notes);
  const noteFav = useNoteStore((s) => s.showFavorites);
  const setNoteFav = useNoteStore((s) => s.setShowFavorites);

  const moduleCounts: Record<ActiveModule, number> = {
    passwords: entries.length,
    api_keys: apiKeys.length,
    images: images.length,
    secure_notes: notes.length,
  };

  const currentFavorite = activeModule === 'passwords' ? entryFav
    : activeModule === 'api_keys' ? apiFav
      : activeModule === 'images' ? imageFav
        : noteFav;

  const favoriteCount = activeModule === 'passwords' ? entries.filter((item) => item.is_favorite).length
    : activeModule === 'api_keys' ? apiKeys.filter((item) => item.is_favorite).length
      : activeModule === 'images' ? images.filter((item) => item.is_favorite).length
        : notes.filter((item) => item.is_favorite).length;

  const riskCount = entries.filter((entry) => entry.strength_score > 0 && entry.strength_score < 60).length
    + apiKeys.filter((key) => key.expires_at && new Date(key.expires_at) < new Date()).length;

  const clearSmartViews = () => {
    setEntryFav(false);
    setApiFav(false);
    setImageFav(false);
    setNoteFav(false);
    setShowTrash(false);
    setSecurityCenterOpen(false);
    setActiveFilter('all');
  };

  const toggleFavorites = () => {
    setShowTrash(false);
    setSecurityCenterOpen(false);
    setActiveFilter('favorite');
    if (activeModule === 'passwords') setEntryFav(!entryFav);
    else if (activeModule === 'api_keys') setApiFav(!apiFav);
    else if (activeModule === 'images') setImageFav(!imageFav);
    else setNoteFav(!noteFav);
  };

  return (
    <aside className="rlpm-sidebar">
      <div className="nav-section-label">保险库</div>
      {MODULES.map((item) => (
        <button
          key={item.key}
          type="button"
          className={`nav-item${activeModule === item.key && !showTrash && !securityCenterOpen ? ' active' : ''}`}
          onClick={() => {
            clearSmartViews();
            setActiveModule(item.key);
          }}
        >
          {item.icon}
          <span>{item.label}</span>
          <span className="nav-count">{moduleCounts[item.key]}</span>
        </button>
      ))}

      <div className="nav-section-label">资料库</div>
      <button type="button" className={`nav-item${currentFavorite ? ' active' : ''}`} onClick={toggleFavorites}>
        <Star size={18} />
        <span>收藏</span>
        <span className="nav-count">{favoriteCount}</span>
      </button>
      <button
        type="button"
        className={`nav-item${showTrash ? ' active' : ''}`}
        onClick={() => {
          setEntryFav(false);
          setApiFav(false);
          setImageFav(false);
          setNoteFav(false);
          setSecurityCenterOpen(false);
          setShowTrash(!showTrash);
        }}
      >
        <Trash2 size={18} />
        <span>回收站</span>
        <span className="nav-count">--</span>
      </button>

      <div className="nav-section-label">检查</div>
      <button
        type="button"
        className={`nav-item${securityCenterOpen ? ' active' : ''}`}
        onClick={() => {
          setShowTrash(false);
          setSecurityCenterOpen(true);
          setActiveFilter('all');
        }}
      >
        <ShieldAlert size={18} />
        <span>安全中心</span>
        <span className="nav-count">{riskCount}</span>
      </button>

      <div className="sidebar-footer">
        <div className="vault-state"><span className="status-dot" /> 本地保险库</div>
        <div className="vault-meta">刚刚完成检查</div>
      </div>
    </aside>
  );
}
