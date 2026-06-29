import { useEffect, useRef, useState } from 'react';
import { useApiKeyStore } from '@/stores/api-store';
import { useEntriesStore } from '@/stores/entries-store';
import { useImageStore } from '@/stores/image-store';
import { useNoteStore } from '@/stores/note-store';
import { useUIStore } from '@/stores/ui-store';
import { t } from '@/lib/i18n';
import * as bridge from '@/lib/tauri-bridge';
import type { ActiveModule, GlobalSearchResult } from '@/types';
import { ArrowDown, ArrowRight, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react';

const SEARCH_DEBOUNCE_MS = 250;
const CACHE_TTL_MS = 30_000;

type CachedSearch = {
  expiresAt: number;
  results: GlobalSearchResult[];
};

const RESULT_MODULE: Record<GlobalSearchResult['result_type'], ActiveModule> = {
  password: 'passwords',
  api_key: 'api_keys',
  image: 'images',
  secure_note: 'secure_notes',
};

function highlightText(value: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return value;

  const index = value.toLowerCase().indexOf(trimmed.toLowerCase());
  if (index < 0) return value;

  return (
    <>
      {value.slice(0, index)}
      <mark className="search-hit">{value.slice(index, index + trimmed.length)}</mark>
      {value.slice(index + trimmed.length)}
    </>
  );
}

export function SearchDialog() {
  const { searchOpen, setSearchOpen, setActiveModule } = useUIStore();
  const { selectEntry } = useEntriesStore();
  const { selectApiKey } = useApiKeyStore();
  const { selectImage } = useImageStore();
  const { selectNote } = useNoteStore();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<Map<string, CachedSearch>>(new Map());
  const requestSeq = useRef(0);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIdx(0);
      setResults([]);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [searchOpen]);

  useEffect(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      const cached = cacheRef.current.get(normalizedQuery);
      if (cached && cached.expiresAt > Date.now()) {
        setResults(cached.results);
        return;
      }

      const seq = ++requestSeq.current;
      try {
        const searchResults = await bridge.searchAll(query, undefined, 50);
        if (seq !== requestSeq.current) return;

        cacheRef.current.set(normalizedQuery, {
          expiresAt: Date.now() + CACHE_TTL_MS,
          results: searchResults,
        });
        setResults(searchResults);
      } catch (e) {
        console.error('Search error:', e);
        if (seq === requestSeq.current) setResults([]);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = async (result: GlobalSearchResult) => {
    setActiveModule(RESULT_MODULE[result.result_type]);

    if (result.result_type === 'password') {
      await selectEntry(result.id);
    } else if (result.result_type === 'api_key') {
      await selectApiKey(result.id);
    } else if (result.result_type === 'image') {
      await selectImage(result.id);
    } else {
      await selectNote(result.id);
    }

    setSearchOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results.length > 0) {
      handleSelect(results[selectedIdx]);
    } else if (e.key === 'Escape') {
      setSearchOpen(false);
    }
  };

  useEffect(() => {
    if (listRef.current) {
      const items = listRef.current.children;
      if (items[selectedIdx]) {
        (items[selectedIdx] as HTMLElement).scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIdx]);

  if (!searchOpen) return null;

  return (
    <div className="generator-overlay show" onClick={(e) => { if (e.target === e.currentTarget) setSearchOpen(false); }}>
      <div className="search-dialog-card" onKeyDown={handleKeyDown}>
        <div className="search-dialog-header">
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIdx(0); }}
            placeholder={t('search.searchPlaceholder')}
            className="search-dialog-input"
          />
          <button onClick={() => setSearchOpen(false)} className="modal-close">
            <X size={14} />
          </button>
        </div>

        <div ref={listRef} className="search-dialog-list">
          {results.length > 0 ? (
            results.map((result, idx) => (
              <button
                key={`${result.result_type}-${result.id}`}
                onClick={() => handleSelect(result)}
                className={`search-dialog-item${idx === selectedIdx ? ' active' : ''}`}
              >
                <span className="search-dialog-item-icon">{getResultIcon(result)}</span>
                <div className="search-dialog-item-text">
                  <p className="search-dialog-item-title">{highlightText(result.title, query)}</p>
                  <p className="search-dialog-item-sub">
                    {result.category} · {getResultTypeLabel(result.result_type)}
                  </p>
                </div>
                <ArrowRight size={16} style={{ color: 'var(--text-muted)' }} />
              </button>
            ))
          ) : query.trim() ? (
            <div className="search-dialog-empty">
              <p>{t('search.noResults')}</p>
            </div>
          ) : (
            <div className="search-dialog-empty">
              <p>{t('search.typeToSearch')}</p>
            </div>
          )}
        </div>

        <div className="search-dialog-footer">
          <span><ArrowUp size={12} /><ArrowDown size={12} /> {t('search.navigate')}</span>
          <span><CornerDownLeft size={12} /> {t('search.select')}</span>
          <span>Esc {t('search.close')}</span>
        </div>
      </div>
    </div>
  );
}

function getResultIcon(result: GlobalSearchResult) {
  if (result.result_type === 'password') return 'PWD';
  if (result.result_type === 'api_key') return 'API';
  if (result.result_type === 'image') return 'IMG';
  return 'TXT';
}

function getResultTypeLabel(type: GlobalSearchResult['result_type']) {
  if (type === 'password') return t('search.typePassword');
  if (type === 'api_key') return t('search.typeApiKey');
  if (type === 'image') return t('search.typeImage');
  return t('search.typeSecureNote');
}
