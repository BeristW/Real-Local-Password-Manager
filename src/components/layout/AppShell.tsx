import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  ChevronsUpDown,
  Copy,
  Download,
  KeyRound,
  MoreHorizontal,
  Pencil,
  RefreshCcw,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  WandSparkles,
  X,
} from 'lucide-react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { NewNoteDialog } from '@/components/notes/NoteForm';
import { SearchDialog } from '@/components/search/SearchBar';
import { NewEntryDialog } from '@/components/entries/EntryForm';
import { NewApiKeyDialog } from '@/components/api-keys/ApiKeyForm';
import { NewImageDialog } from '@/components/images/ImageForm';
import { PasswordGeneratorDialog } from '@/components/generator/PasswordGenerator';
import { SettingsPage as SettingsDrawer } from '@/components/settings/SettingsPage';
import { useEntriesStore } from '@/stores/entries-store';
import { useApiKeyStore } from '@/stores/api-store';
import { useImageStore } from '@/stores/image-store';
import { useNoteStore } from '@/stores/note-store';
import { useUIStore, type FilterType } from '@/stores/ui-store';
import { useClipboardClear } from '@/hooks/useClipboardClear';
import { useTotp } from '@/hooks/useTotp';
import { formatDate, getStrengthLabel } from '@/lib/utils';
import * as bridge from '@/lib/tauri-bridge';
import type { ActiveModule, ApiKeyListItem, EntryListItem, ImageAssetListItem, SecureNoteListItem } from '@/types';
import { useConfirm } from '@/components/ui/ConfirmDialog';

type RiskLevel = 'safe' | 'notice' | 'warning' | 'critical';
type IssueFilter = 'duplicates' | 'weak' | 'expired' | 'stale' | 'api-risk' | null;
type TransferMode = 'import' | 'export';

interface WorkspaceItem {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  updatedAt: string;
  risk: RiskLevel;
  riskLabel: string;
  favorite: boolean;
  pinned?: boolean;
  score?: number;
}

const MODULE_TITLES: Record<ActiveModule, string> = {
  passwords: '密码',
  api_keys: 'API 密钥',
  images: '图片资料',
  secure_notes: '安全笔记',
};

const MODULE_TYPES: Record<ActiveModule, string> = {
  passwords: '密码',
  api_keys: 'API 密钥',
  images: '图片',
  secure_notes: '笔记',
};

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD_ROTATION_DAYS = 90;
const API_KEY_ROTATION_DAYS = 90;

export function AppShell() {
  const activeModule = useUIStore((s) => s.activeModule);
  const activeFilter = useUIStore((s) => s.activeFilter);
  const activeSort = useUIStore((s) => s.activeSort);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const setActiveFilter = useUIStore((s) => s.setActiveFilter);
  const setActiveSort = useUIStore((s) => s.setActiveSort);
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const generatorOpen = useUIStore((s) => s.generatorOpen);
  const setGeneratorOpen = useUIStore((s) => s.setGeneratorOpen);
  const securityCenterOpen = useUIStore((s) => s.securityCenterOpen);
  const setSecurityCenterOpen = useUIStore((s) => s.setSecurityCenterOpen);
  const showTrash = useUIStore((s) => s.showTrash);
  const setShowTrash = useUIStore((s) => s.setShowTrash);

  const entriesStore = useEntriesStore();
  const apiStore = useApiKeyStore();
  const imageStore = useImageStore();
  const noteStore = useNoteStore();

  const { entries, selectedEntry, selectEntry, clearSelection: clearEntrySelection, loadEntries } = entriesStore;
  const { apiKeys, selectedApiKey, selectApiKey, clearSelection: clearApiKeySelection, loadApiKeys } = apiStore;
  const { images, selectedImage, selectImage, clearSelection: clearImageSelection, loadImages } = imageStore;
  const { notes, selectedNote, selectNote, clearSelection: clearNoteSelection, loadNotes } = noteStore;

  const [transferMode, setTransferMode] = useState<TransferMode | null>(null);
  const [transferStatus, setTransferStatus] = useState('');
  const [trashItems, setTrashItems] = useState<WorkspaceItem[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const [duplicateGroups, setDuplicateGroups] = useState<string[][]>([]);
  const [issueFilter, setIssueFilter] = useState<IssueFilter>(null);

  const reloadCurrentModule = async () => {
    if (activeModule === 'passwords') await loadEntries();
    else if (activeModule === 'api_keys') await loadApiKeys();
    else if (activeModule === 'images') await loadImages();
    else await loadNotes();
  };

  const reloadAll = async () => {
    await Promise.all([loadEntries(), loadApiKeys(), loadImages(), loadNotes()]);
  };

  useEffect(() => {
    clearEntrySelection();
    clearApiKeySelection();
    clearImageSelection();
    clearNoteSelection();
    setIssueFilter(null);
  }, [activeModule, clearEntrySelection, clearApiKeySelection, clearImageSelection, clearNoteSelection]);

  useEffect(() => {
    bridge.detectReusedPasswords().then(setDuplicateGroups).catch(() => setDuplicateGroups([]));
  }, [entries]);

  useEffect(() => {
    if (!showTrash) return;

    let cancelled = false;
    setTrashLoading(true);
    loadTrash(activeModule)
      .then((loaded) => { if (!cancelled) setTrashItems(loaded); })
      .finally(() => { if (!cancelled) setTrashLoading(false); });

    return () => { cancelled = true; };
  }, [activeModule, showTrash]);

  const duplicateIds = useMemo(() => new Set(duplicateGroups.flat()), [duplicateGroups]);
  const apiRiskIds = useMemo(() => new Set(apiKeys.filter(isApiRisk).map((item) => item.id)), [apiKeys]);

  const items = useMemo(() => {
    let filtered = buildItems(activeModule, entries, apiKeys, images, notes);

    if (issueFilter === 'duplicates') filtered = filtered.filter((item) => duplicateIds.has(item.id));
    if (issueFilter === 'weak') filtered = filtered.filter((item) => item.score !== undefined && item.score > 0 && item.score < 60);
    if (issueFilter === 'expired') filtered = filtered.filter((item) => activeModule === 'passwords' && isExpired(entries.find((entry) => entry.id === item.id)?.expires_at));
    if (issueFilter === 'stale') filtered = filtered.filter((item) => daysSince(item.updatedAt) >= PASSWORD_ROTATION_DAYS);
    if (issueFilter === 'api-risk') filtered = filtered.filter((item) => apiRiskIds.has(item.id));

    if (activeFilter === 'risk') filtered = filtered.filter((item) => item.risk === 'critical' || item.risk === 'warning');
    if (activeFilter === 'favorite') filtered = filtered.filter((item) => item.favorite);
    if (activeFilter === 'expired') filtered = filtered.filter((item) => item.risk === 'critical' || item.risk === 'notice');
    if (activeFilter === 'needsRotation') filtered = filtered.filter((item) => daysSince(item.updatedAt) >= (activeModule === 'api_keys' ? API_KEY_ROTATION_DAYS : PASSWORD_ROTATION_DAYS));
    if (activeFilter === 'recent') filtered = filtered.slice(0, 12);

    if (activeSort === 'alpha') filtered.sort((a, b) => a.title.localeCompare(b.title));
    else if (activeSort === 'strength') filtered.sort((a, b) => riskWeight(b.risk) - riskWeight(a.risk));
    else filtered.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    filtered.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    return filtered;
  }, [activeModule, activeFilter, activeSort, apiKeys, apiRiskIds, duplicateIds, entries, images, issueFilter, notes]);

  const selectedId = selectedEntry?.id ?? selectedApiKey?.id ?? selectedImage?.id ?? selectedNote?.id;
  const selectedItem = items.find((item) => item.id === selectedId) ?? items[0];

  useEffect(() => {
    if (showTrash || securityCenterOpen) return;
    if (!selectedId && items[0]) void selectItem(activeModule, items[0].id, { selectEntry, selectApiKey, selectImage, selectNote });
  }, [activeModule, items, securityCenterOpen, selectedId, selectEntry, selectApiKey, selectImage, selectNote, showTrash]);

  const riskCount = buildSecuritySummary(entries, apiKeys, duplicateGroups).reduce((sum, issue) => sum + issue.count, 0);
  const title = showTrash ? `${MODULE_TITLES[activeModule]}回收站` : securityCenterOpen ? '安全中心' : MODULE_TITLES[activeModule];

  const activateIssue = (filter: IssueFilter, module: ActiveModule) => {
    setActiveModule(module);
    setShowTrash(false);
    setSecurityCenterOpen(false);
    setActiveFilter('all');
    setIssueFilter(filter);
  };

  const clearIssueFilter = () => setIssueFilter(null);

  return (
    <div className="app-screen rlpm-static-app">
      <Header />
      <div className="rlpm-shell">
        <Sidebar />

        <main className="rlpm-main">
          <section className="rlpm-toolbar">
            <div>
              <h1>{title}</h1>
              <div className="toolbar-subtitle">
                {showTrash ? `${trashItems.length} 个待处理条目`
                  : securityCenterOpen ? '重复、弱密码、过期、长期未轮换和 API Key 风险总览'
                    : `${items.length} 个加密条目 · ${riskCount} 个需要检查`}
              </div>
            </div>
            <div className="toolbar-spacer" />
            {!securityCenterOpen && !showTrash && (
              <>
                <FilterSegments activeFilter={activeFilter} onChange={(filter) => { clearIssueFilter(); setActiveFilter(filter); }} />
                <button
                  className="selectish"
                  type="button"
                  onClick={() => setActiveSort(activeSort === 'updated' ? 'strength' : activeSort === 'strength' ? 'alpha' : 'updated')}
                >
                  <ChevronsUpDown size={15} />
                  {activeSort === 'updated' ? '最近更新' : activeSort === 'strength' ? '风险优先' : 'A-Z'}
                </button>
              </>
            )}
          </section>

          <section className="rlpm-content">
            <FeatureBar
              riskCount={riskCount}
              showTrash={showTrash}
              generatorOpen={generatorOpen}
              securityOpen={securityCenterOpen}
              onSecurity={() => { setShowTrash(false); setSecurityCenterOpen(true); }}
              onGenerator={() => setGeneratorOpen(!generatorOpen)}
              onImport={() => { setTransferStatus(''); setTransferMode('import'); }}
              onExport={() => { setTransferStatus(''); setTransferMode('export'); }}
              onTrash={() => { setSecurityCenterOpen(false); setShowTrash(!showTrash); }}
              onSettings={() => setSettingsOpen(true)}
            />

            {securityCenterOpen ? (
              <SecurityCenter
                entries={entries}
                apiKeys={apiKeys}
                duplicateGroups={duplicateGroups}
                onIssue={activateIssue}
              />
            ) : showTrash ? (
              <TrashView
                items={trashItems}
                loading={trashLoading}
                activeModule={activeModule}
                onRestore={async (id) => {
                  await restoreTrash(activeModule, id);
                  setTrashItems((prev) => prev.filter((item) => item.id !== id));
                  await reloadCurrentModule();
                }}
                onDelete={async (id) => {
                  await deleteTrash(activeModule, id);
                  setTrashItems((prev) => prev.filter((item) => item.id !== id));
                }}
              />
            ) : (
              <>
                {issueFilter && (
                  <div className="active-filter-note">
                    <AlertTriangle size={14} />
                    正在查看：{issueFilterLabel(issueFilter)}
                    <button type="button" onClick={clearIssueFilter}>清除</button>
                  </div>
                )}
                <div className="rlpm-list-header">
                  <span />
                  <span />
                  <span>条目</span>
                  <span>类型</span>
                  <span>更新</span>
                  <span>风险</span>
                </div>

                {items.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`rlpm-item-row${selectedId === item.id ? ' selected' : ''}`}
                    style={{ '--row-index': index } as CSSProperties}
                    onClick={() => selectItem(activeModule, item.id, { selectEntry, selectApiKey, selectImage, selectNote })}
                  >
                    <span className={`rail ${item.risk}`} />
                    <span className="site-icon">{initials(item.title)}</span>
                    <span className="item-copy">
                      <span className="item-title">{item.title}</span>
                      <span className="item-subtitle">{item.subtitle}</span>
                    </span>
                    <span className="badge badge-info">{item.type}</span>
                    <span className="muted">{formatDate(item.updatedAt)}</span>
                    <span className={`badge ${badgeClass(item.risk)}`}>{item.riskLabel}</span>
                  </button>
                ))}

                {items.length === 0 && (
                  <div className="rlpm-empty">
                    <KeyRound size={32} />
                    <strong>还没有条目</strong>
                    <span>创建第一个加密条目，开始使用这个本地保险库。</span>
                  </div>
                )}
              </>
            )}
          </section>
        </main>

        <aside className="rlpm-detail">
          <DetailPanel activeModule={activeModule} selectedItem={selectedItem} />
        </aside>
      </div>

      {settingsOpen && <SettingsDrawer />}
      {transferMode && (
        <TransferDialog
          mode={transferMode}
          status={transferStatus}
          onClose={() => setTransferMode(null)}
          onDone={async (message) => {
            setTransferStatus(message);
            await reloadAll();
          }}
        />
      )}
      <SearchDialog />
      <NewEntryDialog />
      <NewApiKeyDialog />
      <NewImageDialog />
      <NewNoteDialog />
      <PasswordGeneratorDialog />
    </div>
  );
}

function FeatureBar({
  riskCount,
  showTrash,
  generatorOpen,
  securityOpen,
  onSecurity,
  onGenerator,
  onImport,
  onExport,
  onTrash,
  onSettings,
}: {
  riskCount: number;
  showTrash: boolean;
  generatorOpen: boolean;
  securityOpen: boolean;
  onSecurity: () => void;
  onGenerator: () => void;
  onImport: () => void;
  onExport: () => void;
  onTrash: () => void;
  onSettings: () => void;
}) {
  return (
    <div className="feature-bar">
      <button type="button" className={`feature-action${securityOpen ? ' active' : ''}`} onClick={onSecurity}>
        <ShieldAlert size={15} />
        <span>安全中心</span>
        <b>{riskCount}</b>
      </button>
      <button type="button" className={`feature-action${generatorOpen ? ' active' : ''}`} title="密码生成器 (Ctrl+G)" onClick={onGenerator}>
        <WandSparkles size={15} />
        <span>密码生成器</span>
      </button>
      <button type="button" className="feature-action" onClick={onImport}>
        <Upload size={15} />
        <span>导入</span>
      </button>
      <button type="button" className="feature-action" onClick={onExport}>
        <Download size={15} />
        <span>导出</span>
      </button>
      <button type="button" className={`feature-action${showTrash ? ' active' : ''}`} onClick={onTrash}>
        <Trash2 size={15} />
        <span>回收站</span>
      </button>
      <button type="button" className="feature-action" onClick={onSettings}>
        <Settings size={15} />
        <span>设置</span>
      </button>
    </div>
  );
}

function FilterSegments({ activeFilter, onChange }: { activeFilter: string; onChange: (filter: FilterType) => void }) {
  const filters: Array<{ key: FilterType; label: string }> = [
    { key: 'all', label: '全部' },
    { key: 'risk', label: '风险' },
    { key: 'favorite', label: '收藏' },
    { key: 'recent', label: '最近' },
  ];

  return (
    <div className="segmented">
      {filters.map((filter) => (
        <button
          key={filter.key}
          type="button"
          className={`segment${activeFilter === filter.key ? ' active' : ''}`}
          onClick={() => onChange(filter.key)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

function TransferDialog({
  mode,
  status,
  onClose,
  onDone,
}: {
  mode: TransferMode;
  status: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const title = mode === 'import' ? '导入数据' : '导出数据';
  const desc = mode === 'import' ? '从 JSON 或 CSV 文件导入到当前保险库。' : '将当前保险库导出为 JSON 或 CSV 文件。';

  const run = async (format: 'json' | 'csv') => {
    setBusy(true);
    try {
      if (mode === 'export') {
        const path = await save({ defaultPath: `rlpm-export.${format}`, filters: [{ name: format.toUpperCase(), extensions: [format] }] });
        if (!path) return;
        const count = format === 'json' ? await bridge.exportJson(path) : await bridge.exportCsv(path);
        await onDone(`已导出 ${count} 个条目`);
      } else {
        const path = await open({ multiple: false, filters: [{ name: format.toUpperCase(), extensions: [format] }] });
        if (!path) return;
        const count = format === 'json' ? await bridge.importJson(path as string) : await bridge.importCsv(path as string);
        await onDone(`已导入 ${count} 个条目`);
      }
    } catch (e) {
      await onDone(`${mode === 'import' ? '导入' : '导出'}失败：${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="generator-overlay show" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="generator-dialog transfer-dialog">
        <div className="generator-header">
          <div className="generator-header-left">
            {mode === 'import' ? <Upload size={18} /> : <Download size={18} />}
            <h2>{title}</h2>
          </div>
          <button type="button" className="modal-close" onClick={onClose}><X size={14} /></button>
        </div>
        <div className="generator-body">
          <p className="dialog-desc">{desc}</p>
          {status && <div className="transfer-status">{status}</div>}
          <div className="transfer-grid">
            <button className="transfer-card" type="button" disabled={busy} onClick={() => run('json')}>
              <strong>{mode === 'import' ? '导入 JSON' : '导出 JSON'}</strong>
              <span>完整结构，适合备份和迁移。</span>
            </button>
            <button className="transfer-card" type="button" disabled={busy} onClick={() => run('csv')}>
              <strong>{mode === 'import' ? '导入 CSV' : '导出 CSV'}</strong>
              <span>表格格式，适合人工整理。</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SecurityCenter({
  entries,
  apiKeys,
  duplicateGroups,
  onIssue,
}: {
  entries: EntryListItem[];
  apiKeys: ApiKeyListItem[];
  duplicateGroups: string[][];
  onIssue: (filter: IssueFilter, module: ActiveModule) => void;
}) {
  const summary = buildSecuritySummary(entries, apiKeys, duplicateGroups);
  const duplicateItems = new Set(duplicateGroups.flat());
  const weakItems = entries.filter((entry) => entry.strength_score > 0 && entry.strength_score < 60);
  const expiredItems = entries.filter((entry) => isExpired(entry.expires_at));
  const staleItems = entries.filter((entry) => daysSince(entry.updated_at) >= PASSWORD_ROTATION_DAYS);
  const apiRiskItems = apiKeys.filter(isApiRisk);

  return (
    <div className="security-center-view">
      <div className="security-summary-grid">
        {summary.map((item) => (
          <button key={item.id} type="button" className={`security-summary-card ${item.level}`} onClick={() => onIssue(item.filter, item.module)}>
            <span>{item.title}</span>
            <strong>{item.count}</strong>
            <small>{item.desc}</small>
          </button>
        ))}
      </div>
      <SecuritySection title="重复密码" count={duplicateItems.size} items={entries.filter((entry) => duplicateItems.has(entry.id)).map((entry) => entry.title)} onClick={() => onIssue('duplicates', 'passwords')} />
      <SecuritySection title="弱密码" count={weakItems.length} items={weakItems.map((entry) => `${entry.title} · ${entry.strength_score}/100`)} onClick={() => onIssue('weak', 'passwords')} />
      <SecuritySection title="已过期" count={expiredItems.length} items={expiredItems.map((entry) => `${entry.title} · ${entry.expires_at ? formatDate(entry.expires_at) : '-'}`)} onClick={() => onIssue('expired', 'passwords')} />
      <SecuritySection title="长期未轮换" count={staleItems.length} items={staleItems.map((entry) => `${entry.title} · ${daysSince(entry.updated_at)} 天`)} onClick={() => onIssue('stale', 'passwords')} />
      <SecuritySection title="API Key 风险" count={apiRiskItems.length} items={apiRiskItems.map((key) => `${key.title} · ${apiRiskReason(key)}`)} onClick={() => onIssue('api-risk', 'api_keys')} />
    </div>
  );
}

function SecuritySection({ title, count, items, onClick }: { title: string; count: number; items: string[]; onClick: () => void }) {
  return (
    <section className="security-section">
      <div className="security-section-head">
        <div>
          <h3>{title}</h3>
          <span>{count > 0 ? `${count} 个条目需要处理` : '当前没有发现问题'}</span>
        </div>
        <button type="button" className="btn-secondary compact" onClick={onClick} disabled={count === 0}>查看条目</button>
      </div>
      <div className="security-section-list">
        {(items.length ? items.slice(0, 5) : ['暂无风险']).map((item) => <span key={item}>{item}</span>)}
      </div>
    </section>
  );
}

function TrashView({
  items,
  loading,
  activeModule,
  onRestore,
  onDelete,
}: {
  items: WorkspaceItem[];
  loading: boolean;
  activeModule: ActiveModule;
  onRestore: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const confirm = useConfirm();

  if (loading) {
    return <div className="rlpm-empty"><RefreshCcw size={32} /><strong>正在读取回收站</strong><span>请稍候。</span></div>;
  }

  return (
    <>
      <div className="rlpm-list-header trash-header">
        <span />
        <span />
        <span>条目</span>
        <span>类型</span>
        <span>删除前更新</span>
        <span>操作</span>
      </div>
      {items.map((item, index) => (
        <div key={item.id} className="rlpm-item-row trash-row" style={{ '--row-index': index } as CSSProperties}>
          <span className={`rail ${item.risk}`} />
          <span className="site-icon">{initials(item.title)}</span>
          <span className="item-copy">
            <span className="item-title">{item.title}</span>
            <span className="item-subtitle">{item.subtitle}</span>
          </span>
          <span className="badge badge-info">{MODULE_TYPES[activeModule]}</span>
          <span className="muted">{formatDate(item.updatedAt)}</span>
          <span className="trash-actions">
            <button type="button" className="tiny-btn" title="恢复" onClick={() => onRestore(item.id)}><RefreshCcw size={14} /></button>
            <button
              type="button"
              className="tiny-btn danger"
              title="永久删除"
              onClick={async () => {
                if (await confirm(`永久删除 "${item.title}"？此操作不可恢复。`, true)) await onDelete(item.id);
              }}
            >
              <Trash2 size={14} />
            </button>
          </span>
        </div>
      ))}
      {items.length === 0 && (
        <div className="rlpm-empty">
          <Trash2 size={32} />
          <strong>回收站为空</strong>
          <span>当前模块没有已删除条目。</span>
        </div>
      )}
    </>
  );
}

function DetailPanel({ activeModule, selectedItem }: { activeModule: ActiveModule; selectedItem?: WorkspaceItem }) {
  const { copy } = useClipboardClear();
  const selectedEntry = useEntriesStore((s) => s.selectedEntry);
  const selectedApiKey = useApiKeyStore((s) => s.selectedApiKey);
  const selectedImage = useImageStore((s) => s.selectedImage);
  const selectedNote = useNoteStore((s) => s.selectedNote);
  const requestEdit = useUIStore((s) => s.requestEdit);
  const totp = useTotp(selectedEntry?.totp_secret ? selectedEntry.id : undefined);

  if (!selectedItem) {
    return (
      <div className="detail-inner">
        <div className="rlpm-empty detail-empty">
          <ShieldAlert size={32} />
          <strong>未选择条目</strong>
          <span>从列表中选择一个条目查看详情。</span>
        </div>
      </div>
    );
  }

  const score = selectedItem.score ?? (selectedItem.risk === 'critical' ? 28 : selectedItem.risk === 'warning' ? 58 : selectedItem.risk === 'notice' ? 74 : 86);
  const subtitle = activeModule === 'passwords'
    ? selectedEntry?.url || selectedItem.subtitle
    : activeModule === 'api_keys'
      ? selectedApiKey?.organization || selectedItem.subtitle
      : activeModule === 'images'
        ? selectedImage?.file_name || selectedItem.subtitle
        : selectedNote?.category || selectedItem.subtitle;

  return (
    <div className="detail-inner">
      <div className="detail-head">
        <span className="site-icon">{initials(selectedItem.title)}</span>
        <div className="detail-title">
          <h2>{selectedItem.title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className="detail-actions">
          <button className="tiny-btn" type="button" title="复制" onClick={() => copy(copyValue(activeModule, selectedEntry, selectedApiKey, selectedImage, selectedNote), 'detail')}>
            <Copy size={15} />
          </button>
          <button className="tiny-btn" type="button" title="编辑" onClick={requestEdit}>
            <Pencil size={15} />
          </button>
          <button className="tiny-btn" type="button" title="更多">
            <MoreHorizontal size={15} />
          </button>
        </div>
      </div>

      <InlineEditPanel activeModule={activeModule} />

      <section className="score-card">
        <div className="score-top">
          <span className="muted">安全评分</span>
          <span className="score-value">{score}</span>
        </div>
        <div className="score-bar">
          <div className="score-fill" style={{ width: `${score}%` }} />
        </div>
        <div className="score-note">{scoreNote(selectedItem.risk)}</div>
      </section>

      <section className="field-list">
        {activeModule === 'passwords' && (
          <>
            <DetailField label="用户名" value={selectedEntry?.username || '-'} onCopy={() => copy(selectedEntry?.username || '', 'username')} />
            <DetailField label="密码" value={selectedEntry?.password ? '••••••••••••••••' : '-'} mono onCopy={() => copy(selectedEntry?.password || '', 'password')} />
            {selectedEntry?.totp_secret && (
              <div className="field">
                <span className="field-label">TOTP</span>
                <span className="field-value">
                  <span className="totp-wrap">
                    <span className="totp">{totp.code ? `${totp.code.slice(0, 3)} ${totp.code.slice(3)}` : '--- ---'}</span>
                    <span className="totp-ring" style={{ background: `radial-gradient(circle at center, #171717 57%, transparent 58%), conic-gradient(var(--accent) ${(totp.remaining / 30) * 100}%, var(--surface-strong) 0)` }} />
                  </span>
                </span>
                <button className="tiny-btn" type="button" onClick={() => totp.code && copy(totp.code, 'totp')}>
                  <Copy size={15} />
                </button>
              </div>
            )}
            <DetailField label="URL" value={selectedEntry?.url || '-'} onCopy={() => copy(selectedEntry?.url || '', 'url')} />
          </>
        )}

        {activeModule === 'api_keys' && (
          <>
            <DetailField label="密钥" value={selectedApiKey?.api_key ? '••••••••••••••••' : '-'} mono onCopy={() => copy(selectedApiKey?.api_key || '', 'api_key')} />
            <DetailField label="Base URL" value={selectedApiKey?.base_url || '-'} onCopy={() => copy(selectedApiKey?.base_url || '', 'base_url')} />
            <DetailField label="组织" value={selectedApiKey?.organization || '-'} />
          </>
        )}

        {activeModule === 'images' && (
          <>
            <DetailField label="文件" value={selectedImage?.file_name || '-'} />
            <DetailField label="大小" value={selectedImage ? `${Math.round(selectedImage.file_size / 1024)} KB` : '-'} />
            <DetailField label="分类" value={selectedImage?.category || '-'} />
          </>
        )}

        {activeModule === 'secure_notes' && (
          <>
            <DetailField label="分类" value={selectedNote?.category || '-'} />
            <DetailField label="内容" value={selectedNote?.content || '-'} />
          </>
        )}

        <DetailField label="更新" value={formatDate(selectedItem.updatedAt)} />
      </section>

      <section className="panel security-panel">
        <div className="panel-title">
          <span>安全中心</span>
          <span className={`badge ${badgeClass(selectedItem.risk)}`}>{selectedItem.riskLabel}</span>
        </div>
        <RiskLine level="warning" title="重复密码" desc="同一凭据不要在多个服务中复用。" action="检查" />
        <RiskLine level="critical" title="弱密码" desc="过短或常见模式需要尽快更换。" action="修复" />
        <RiskLine level="notice" title="轮换建议" desc="长期使用的凭据建议定期轮换。" action="轮换" />
      </section>
    </div>
  );
}

function InlineEditPanel({ activeModule }: { activeModule: ActiveModule }) {
  const editRequestCounter = useUIStore((s) => s.editRequestCounter);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (editRequestCounter > 0) setOpen(true);
  }, [editRequestCounter]);

  if (!open) return null;
  return <ModuleEditor activeModule={activeModule} onClose={() => setOpen(false)} />;
}

function ModuleEditor({ activeModule, onClose }: { activeModule: ActiveModule; onClose: () => void }) {
  const entry = useEntriesStore((s) => s.selectedEntry);
  const updateEntry = useEntriesStore((s) => s.updateEntry);
  const apiKey = useApiKeyStore((s) => s.selectedApiKey);
  const updateApiKey = useApiKeyStore((s) => s.updateApiKey);
  const image = useImageStore((s) => s.selectedImage);
  const updateImage = useImageStore((s) => s.updateImage);
  const note = useNoteStore((s) => s.selectedNote);
  const updateNote = useNoteStore((s) => s.updateNote);
  const [saving, setSaving] = useState(false);

  const selected = activeModule === 'passwords' ? entry : activeModule === 'api_keys' ? apiKey : activeModule === 'images' ? image : note;
  const [title, setTitle] = useState(selected?.title || '');
  const [primary, setPrimary] = useState('');
  const [secondary, setSecondary] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  useEffect(() => {
    setTitle(selected?.title || '');
    if (activeModule === 'passwords') {
      setPrimary(entry?.username || '');
      setSecondary(entry?.password || '');
      setNotes(entry?.notes || '');
      setCategory(entry?.category || 'general');
      setExpiresAt(entry?.expires_at || '');
    } else if (activeModule === 'api_keys') {
      setPrimary(apiKey?.api_key || '');
      setSecondary(apiKey?.base_url || '');
      setNotes(apiKey?.notes || '');
      setCategory(apiKey?.organization || '');
      setExpiresAt(apiKey?.expires_at || '');
    } else if (activeModule === 'images') {
      setPrimary(image?.file_name || '');
      setSecondary('');
      setNotes(image?.notes || '');
      setCategory(image?.category || 'other');
      setExpiresAt('');
    } else {
      setPrimary(note?.content || '');
      setSecondary('');
      setNotes('');
      setCategory(note?.category || 'personal');
      setExpiresAt('');
    }
  }, [activeModule, apiKey, entry, image, note, selected]);

  if (!selected) return null;

  const saveChanges = async () => {
    setSaving(true);
    try {
      if (activeModule === 'passwords' && entry) {
        await updateEntry(entry.id, { title, username: primary || undefined, password: secondary || undefined, notes: notes || undefined, category, expires_at: expiresAt || undefined });
      } else if (activeModule === 'api_keys' && apiKey) {
        await updateApiKey(apiKey.id, { title, api_key: primary || undefined, base_url: secondary || undefined, organization: category || undefined, notes: notes || undefined, expires_at: expiresAt || undefined });
      } else if (activeModule === 'images' && image) {
        await updateImage(image.id, { title, category, notes: notes || undefined });
      } else if (activeModule === 'secure_notes' && note) {
        await updateNote(note.id, { title, category, content: primary || undefined });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="inline-editor">
      <div className="inline-editor-head">
        <strong>编辑{MODULE_TITLES[activeModule]}</strong>
        <button type="button" className="tiny-btn" onClick={onClose}><X size={14} /></button>
      </div>
      <label>标题<input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {activeModule === 'passwords' && (
        <>
          <label>用户名<input className="form-input" value={primary} onChange={(e) => setPrimary(e.target.value)} /></label>
          <label>密码<input className="form-input" type="password" value={secondary} onChange={(e) => setSecondary(e.target.value)} /></label>
          <label>分类<input className="form-input" value={category} onChange={(e) => setCategory(e.target.value)} /></label>
          <label>过期日期<input className="form-input" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
          <label>备注<textarea className="form-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        </>
      )}
      {activeModule === 'api_keys' && (
        <>
          <label>API Key<input className="form-input" type="password" value={primary} onChange={(e) => setPrimary(e.target.value)} /></label>
          <label>Base URL<input className="form-input" value={secondary} onChange={(e) => setSecondary(e.target.value)} /></label>
          <label>组织<input className="form-input" value={category} onChange={(e) => setCategory(e.target.value)} /></label>
          <label>过期日期<input className="form-input" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
          <label>备注<textarea className="form-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        </>
      )}
      {activeModule === 'images' && (
        <>
          <label>分类<input className="form-input" value={category} onChange={(e) => setCategory(e.target.value)} /></label>
          <label>备注<textarea className="form-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        </>
      )}
      {activeModule === 'secure_notes' && (
        <>
          <label>分类<input className="form-input" value={category} onChange={(e) => setCategory(e.target.value)} /></label>
          <label>内容<textarea className="form-input" rows={6} value={primary} onChange={(e) => setPrimary(e.target.value)} /></label>
        </>
      )}
      <div className="inline-editor-actions">
        <button type="button" className="btn-secondary" onClick={onClose}>取消</button>
        <button type="button" className="btn-primary" disabled={!title.trim() || saving} onClick={saveChanges}>{saving ? '保存中' : '保存'}</button>
      </div>
    </section>
  );
}

function DetailField({ label, value, mono, onCopy }: { label: string; value: string; mono?: boolean; onCopy?: () => void }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <span className={`field-value${mono ? ' mono' : ''}`}>{value}</span>
      {onCopy ? (
        <button className="tiny-btn" type="button" onClick={onCopy}>
          <Copy size={15} />
        </button>
      ) : <span />}
    </div>
  );
}

function RiskLine({ level, title, desc, action }: { level: RiskLevel; title: string; desc: string; action: string }) {
  return (
    <div className="risk-line">
      <span className={`rail ${level}`} />
      <span className="risk-text">
        <strong>{title}</strong>
        <span>{desc}</span>
      </span>
      <span className={`badge ${badgeClass(level)}`}>{action}</span>
    </div>
  );
}

function buildItems(
  activeModule: ActiveModule,
  entries: EntryListItem[],
  apiKeys: ApiKeyListItem[],
  images: ImageAssetListItem[],
  notes: SecureNoteListItem[],
): WorkspaceItem[] {
  if (activeModule === 'passwords') {
    return entries.map((entry) => {
      const risk = entry.strength_score > 0 && entry.strength_score < 40 ? 'critical'
        : entry.strength_score > 0 && entry.strength_score < 60 ? 'warning'
          : isExpired(entry.expires_at) ? 'notice'
            : 'safe';
      return {
        id: entry.id,
        title: entry.title,
        subtitle: `${entry.category} · ${entry.tags.length ? `${entry.tags.length} 个标签` : '本地保险库'}`,
        type: MODULE_TYPES.passwords,
        updatedAt: entry.updated_at,
        risk,
        riskLabel: entry.strength_score > 0 ? strengthLabel(entry.strength_score) : riskLabel(risk),
        favorite: entry.is_favorite,
        pinned: entry.is_pinned,
        score: entry.strength_score || undefined,
      };
    });
  }

  if (activeModule === 'api_keys') {
    return apiKeys.map((key) => {
      const expired = isExpired(key.expires_at);
      const stale = daysSince(key.updated_at) >= API_KEY_ROTATION_DAYS;
      return {
        id: key.id,
        title: key.title,
        subtitle: key.organization || '加密 API 凭据',
        type: MODULE_TYPES.api_keys,
        updatedAt: key.updated_at,
        risk: expired ? 'critical' : stale || !key.expires_at ? 'notice' : 'safe',
        riskLabel: expired ? '已过期' : stale || !key.expires_at ? '待轮换' : '安全',
        favorite: key.is_favorite,
        pinned: key.is_pinned,
      };
    });
  }

  if (activeModule === 'images') {
    return images.map((image) => ({
      id: image.id,
      title: image.title,
      subtitle: image.file_name,
      type: MODULE_TYPES.images,
      updatedAt: image.updated_at,
      risk: 'safe',
      riskLabel: '安全',
      favorite: image.is_favorite,
    }));
  }

  return notes.map((note) => ({
    id: note.id,
    title: note.title,
    subtitle: `${note.category} · 安全笔记`,
    type: MODULE_TYPES.secure_notes,
    updatedAt: note.updated_at,
    risk: 'safe',
    riskLabel: '安全',
    favorite: note.is_favorite,
    pinned: note.is_pinned,
  }));
}

async function loadTrash(activeModule: ActiveModule): Promise<WorkspaceItem[]> {
  if (activeModule === 'passwords') return buildItems('passwords', await bridge.listTrash(), [], [], []);
  if (activeModule === 'api_keys') return buildItems('api_keys', [], await bridge.listApiKeyTrash(), [], []);
  if (activeModule === 'images') return buildItems('images', [], [], await bridge.listImageTrash(), []);
  return buildItems('secure_notes', [], [], [], await bridge.listSecureNoteTrash());
}

async function restoreTrash(activeModule: ActiveModule, id: string) {
  if (activeModule === 'passwords') return bridge.restoreEntry(id);
  if (activeModule === 'api_keys') return bridge.restoreApiKey(id);
  if (activeModule === 'images') return bridge.restoreImage(id);
  return bridge.restoreSecureNote(id);
}

async function deleteTrash(activeModule: ActiveModule, id: string) {
  if (activeModule === 'passwords') return bridge.permanentDeleteEntry(id);
  if (activeModule === 'api_keys') return bridge.permanentDeleteApiKey(id);
  if (activeModule === 'images') return bridge.permanentDeleteImage(id);
  return bridge.permanentDeleteSecureNote(id);
}

function selectItem(
  activeModule: ActiveModule,
  id: string,
  selectors: {
    selectEntry: (id: string) => Promise<void>;
    selectApiKey: (id: string) => Promise<void>;
    selectImage: (id: string) => Promise<void>;
    selectNote: (id: string) => Promise<void>;
  },
) {
  if (activeModule === 'passwords') return selectors.selectEntry(id);
  if (activeModule === 'api_keys') return selectors.selectApiKey(id);
  if (activeModule === 'images') return selectors.selectImage(id);
  return selectors.selectNote(id);
}

function copyValue(
  activeModule: ActiveModule,
  entry: ReturnType<typeof useEntriesStore.getState>['selectedEntry'],
  apiKey: ReturnType<typeof useApiKeyStore.getState>['selectedApiKey'],
  image: ReturnType<typeof useImageStore.getState>['selectedImage'],
  note: ReturnType<typeof useNoteStore.getState>['selectedNote'],
) {
  if (activeModule === 'passwords') return entry?.password || entry?.username || '';
  if (activeModule === 'api_keys') return apiKey?.api_key || '';
  if (activeModule === 'images') return image?.file_path || image?.file_name || '';
  return note?.content || '';
}

function buildSecuritySummary(entries: EntryListItem[], apiKeys: ApiKeyListItem[], duplicateGroups: string[][]) {
  const duplicateCount = new Set(duplicateGroups.flat()).size;
  const weak = entries.filter((entry) => entry.strength_score > 0 && entry.strength_score < 60).length;
  const expired = entries.filter((entry) => isExpired(entry.expires_at)).length;
  const stale = entries.filter((entry) => daysSince(entry.updated_at) >= PASSWORD_ROTATION_DAYS).length;
  const apiRisk = apiKeys.filter(isApiRisk).length;

  return [
    { id: 'duplicates', title: '重复密码', desc: '多个条目复用同一密码', count: duplicateCount, level: duplicateCount ? 'critical' : 'safe', filter: 'duplicates' as IssueFilter, module: 'passwords' as ActiveModule },
    { id: 'weak', title: '弱密码', desc: '强度低于 60 分', count: weak, level: weak ? 'warning' : 'safe', filter: 'weak' as IssueFilter, module: 'passwords' as ActiveModule },
    { id: 'expired', title: '已过期', desc: '超过设定过期日期', count: expired, level: expired ? 'critical' : 'safe', filter: 'expired' as IssueFilter, module: 'passwords' as ActiveModule },
    { id: 'stale', title: '长期未轮换', desc: `${PASSWORD_ROTATION_DAYS} 天未更新`, count: stale, level: stale ? 'notice' : 'safe', filter: 'stale' as IssueFilter, module: 'passwords' as ActiveModule },
    { id: 'api-risk', title: 'API Key 风险', desc: '过期、缺少归属或未设置过期', count: apiRisk, level: apiRisk ? 'warning' : 'safe', filter: 'api-risk' as IssueFilter, module: 'api_keys' as ActiveModule },
  ];
}

function isApiRisk(key: ApiKeyListItem) {
  return isExpired(key.expires_at) || !key.expires_at || !key.organization || daysSince(key.updated_at) >= API_KEY_ROTATION_DAYS;
}

function apiRiskReason(key: ApiKeyListItem) {
  if (isExpired(key.expires_at)) return '已过期';
  if (!key.expires_at) return '未设置过期日期';
  if (!key.organization) return '缺少组织归属';
  return `${daysSince(key.updated_at)} 天未轮换`;
}

function daysSince(date?: string) {
  if (!date) return 0;
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.floor((Date.now() - time) / DAY);
}

function isExpired(date?: string) {
  if (!date) return false;
  const time = new Date(date).getTime();
  return !Number.isNaN(time) && time < Date.now();
}

function initials(title: string) {
  return (title.trim()[0] || 'V').toUpperCase();
}

function riskWeight(risk: RiskLevel) {
  return risk === 'critical' ? 4 : risk === 'warning' ? 3 : risk === 'notice' ? 2 : 1;
}

function riskLabel(risk: RiskLevel) {
  return risk === 'critical' ? '弱' : risk === 'warning' ? '需检查' : risk === 'notice' ? '待轮换' : '安全';
}

function strengthLabel(score: number) {
  const label = getStrengthLabel(score);
  if (label === 'Very Weak') return '极弱';
  if (label === 'Weak') return '弱';
  if (label === 'Fair') return '一般';
  if (label === 'Strong') return '强';
  if (label === 'Excellent') return '优秀';
  return label;
}

function badgeClass(risk: RiskLevel) {
  return risk === 'critical' ? 'badge-danger' : risk === 'warning' ? 'badge-warning' : risk === 'notice' ? 'badge-info' : 'badge-safe';
}

function scoreNote(risk: RiskLevel) {
  if (risk === 'critical') return '需要尽快处理，当前条目的安全状态不理想。';
  if (risk === 'warning') return '可以继续使用，但建议近期检查并更新。';
  if (risk === 'notice') return '整体健康，建议按计划维护或轮换。';
  return '强度良好，当前条目状态稳定。';
}

function issueFilterLabel(filter: IssueFilter) {
  if (filter === 'duplicates') return '重复密码';
  if (filter === 'weak') return '弱密码';
  if (filter === 'expired') return '已过期';
  if (filter === 'stale') return '长期未轮换';
  if (filter === 'api-risk') return 'API Key 风险';
  return '';
}
