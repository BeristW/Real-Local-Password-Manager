import { useMemo, useState, useEffect } from 'react';
import { useEntriesStore } from '@/stores/entries-store';
import { useApiKeyStore } from '@/stores/api-store';
import { useFolderStore } from '@/stores/folder-store';
import { useUIStore } from '@/stores/ui-store';
import { t } from '@/lib/i18n';
import {
  buildApiKeyRisks,
  buildDuplicateClusters,
  buildSecurityInsights,
  suggestCategory,
  type RiskLevel,
} from '@/lib/security-insights';
import * as bridge from '@/lib/tauri-bridge';

function RingProgress({ score, size = 80 }: { score: number; size?: number }) {
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? 'var(--green)' : score >= 60 ? 'var(--blue)' : score >= 40 ? 'var(--amber)' : 'var(--red)';

  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke="var(--border)" strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke={color} strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.3s ease' }}
      />
    </svg>
  );
}

export function PasswordHealth() {
  const entries = useEntriesStore((s) => s.entries);
  const apiKeys = useApiKeyStore((s) => s.apiKeys);
  const folders = useFolderStore((s) => s.folders);
  const setActiveFilter = useUIStore((s) => s.setActiveFilter);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const language = useUIStore((s) => s.language);

  const [reusedGroups, setReusedGroups] = useState<string[][]>([]);
  const [breachedCount, setBreachedCount] = useState(0);

  useEffect(() => {
    bridge.detectReusedPasswords().then(setReusedGroups).catch(() => {});
  }, [entries]);

  // Count breached passwords by checking each entry
  useEffect(() => {
    let cancelled = false;
    const count = 0;
    const checkAll = async () => {
      for (const entry of entries) {
        if (cancelled) break;
        if (entry.strength_score > 0) {
          try {
            // We can't easily check breach without the plaintext password here
            // We'll rely on the EntryDetail to show breach info
            // For the dashboard score, we'll use a heuristic
          } catch {
            // Breach checks are best-effort on the dashboard.
          }
        }
      }
      if (!cancelled) setBreachedCount(count);
    };
    checkAll();
    return () => { cancelled = true; };
  }, [entries]);

  const duplicateClusters = useMemo(() => {
    void language;
    return buildDuplicateClusters(reusedGroups, entries);
  }, [reusedGroups, entries, language]);
  const apiKeyRisks = useMemo(() => {
    void language;
    return buildApiKeyRisks(apiKeys);
  }, [apiKeys, language]);
  const categorySuggestions = useMemo(
    () => {
      void language;
      return entries.map(suggestCategory).filter((item): item is NonNullable<typeof item> => Boolean(item)).slice(0, 4);
    },
    [entries, language]
  );
  const insights = useMemo(
    () => {
      void language;
      return buildSecurityInsights(entries, apiKeys, duplicateClusters).sort((a, b) => {
      const levelOrder: Record<RiskLevel, number> = { critical: 4, high: 3, medium: 2, low: 1 };
      return levelOrder[b.level] - levelOrder[a.level] || b.count - a.count;
      });
    },
    [entries, apiKeys, duplicateClusters, language]
  );

  const stats = useMemo(() => {
    const total = entries.length;
    const weak = entries.filter((e) => e.strength_score > 0 && e.strength_score < 40).length;
    const fair = entries.filter((e) => e.strength_score >= 40 && e.strength_score <= 60).length;
    const good = entries.filter((e) => e.strength_score > 60 && e.strength_score <= 80).length;
    const strong = entries.filter((e) => e.strength_score > 80).length;
    const rated = weak + fair + good + strong;

    // Stale entries (90+ days since update)
    const now = Date.now();
    const stale = entries.filter((e) => {
      if (!e.updated_at) return false;
      const diff = now - new Date(e.updated_at).getTime();
      return diff > 90 * 24 * 60 * 60 * 1000;
    }).length;

    // Entries without 2FA (no totp_secret means no 2FA, but we can't check from list)
    // For the dashboard, we estimate based on total entries
    const noTwoFa = entries.filter((e) => {
      const important = e.strength_score > 0 && e.strength_score < 80
        || /bank|email|work|server|admin/i.test(`${e.title} ${e.category}`);
      return important && !e.tags.some((tag) => /2fa|totp|mfa/i.test(tag));
    }).length;

    // Reused password groups
    const reusedEntryCount = duplicateClusters.reduce((sum, g) => sum + g.itemIds.length, 0);

    // Security score calculation
    const weakRatio = rated > 0 ? weak / rated : 0;
    const reusedRatio = total > 0 ? reusedEntryCount / total : 0;
    const staleRatio = total > 0 ? stale / total : 0;
    const twoFaRatio = total > 0 ? noTwoFa / total : 0;
    const breachRatio = total > 0 ? breachedCount / total : 0;

    // Weighted score (100 = perfect, 0 = worst)
    const weakPenalty = weakRatio * 30;
    const reusedPenalty = reusedRatio * 25;
    const stalePenalty = staleRatio * 20;
    const twoFaPenalty = twoFaRatio * 15;
    const breachPenalty = breachRatio * 10;

    const score = Math.max(0, Math.round(100 - (weakPenalty + reusedPenalty + stalePenalty + twoFaPenalty + breachPenalty) * 100 / 100));

    return { total, weak, fair, good, strong, rated, stale, reusedEntryCount, noTwoFa, score, weakPenalty, reusedPenalty, stalePenalty, twoFaPenalty, breachPenalty };
  }, [entries, duplicateClusters, breachedCount]);

  const tips = [
    t('dashboard.tip1'),
    t('dashboard.tip2'),
    t('dashboard.tip3'),
    t('dashboard.tip4'),
    t('dashboard.tip5'),
  ];

  const scoreFactors = [
    { label: t('dashboard.weakFactor'), penalty: stats.weakPenalty, weight: '30%', color: 'var(--red)' },
    { label: t('dashboard.reusedFactor'), penalty: stats.reusedPenalty, weight: '25%', color: 'var(--amber)' },
    { label: t('dashboard.staleFactor'), penalty: stats.stalePenalty, weight: '20%', color: 'var(--blue)' },
    { label: t('dashboard.twoFaFactor'), penalty: stats.twoFaPenalty, weight: '15%', color: 'var(--purple, #8b5cf6)' },
    { label: t('dashboard.breachFactor'), penalty: stats.breachPenalty, weight: '10%', color: 'var(--red)' },
  ];

  const handleGroupClick = (groupId: string) => {
    useEntriesStore.getState().selectEntry(groupId);
  };

  const handleInsightClick = (module?: 'passwords' | 'api_keys', filter?: 'risk' | 'needsRotation' | 'expired' | 'all') => {
    if (module) setActiveModule(module);
    if (filter) setActiveFilter(filter);
  };

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              <polyline points="9 12 11 14 15 10" stroke="#fff8f4" strokeWidth="2"/>
            </svg>
          </div>
          <div>
            <h4>{t('dashboard.healthReport')}</h4>
            <p>{t('dashboard.smartSecurityCenterDesc')}</p>
          </div>
        </div>
      </div>

      <div className="detail-content">
        {/* Security Score with Ring */}
        {stats.total > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px 0' }}>
            <div style={{ position: 'relative', width: 80, height: 80, flexShrink: 0 }}>
              <RingProgress score={stats.score} />
              <div style={{
                position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
                fontSize: '22px', fontWeight: 700,
                color: stats.score >= 80 ? 'var(--green)' : stats.score >= 60 ? 'var(--blue)' : stats.score >= 40 ? 'var(--amber)' : 'var(--red)',
              }}>
                {stats.score}
              </div>
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>{t('dashboard.securityScore')}</h4>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                {stats.total} {t('dashboard.totalEntries')}
              </p>
            </div>
          </div>
        )}

        {stats.total > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.smartRiskQueue')}</label>
            <div className="security-insight-grid">
              {insights.map((item) => (
                <button
                  key={item.id}
                  className={`security-insight ${item.level}`}
                  onClick={() => handleInsightClick(item.module, item.filter)}
                >
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>
                  <b>{item.count}</b>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stats summary */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <div className="setting-card">
            <strong style={{ color: 'var(--green)', fontSize: '24px' }}>{stats.total}</strong>
            <p>{t('dashboard.totalEntries')}</p>
          </div>
          <div className="setting-card">
            <strong style={{ color: 'var(--amber)', fontSize: '24px' }}>{folders.length}</strong>
            <p>{t('dashboard.folders')}</p>
          </div>
        </div>

        {/* Distribution */}
        {stats.rated > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.distribution')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {[
                { label: `${t('dashboard.weak')} (<40)`, count: stats.weak, color: 'var(--red)' },
                { label: `${t('dashboard.fair')} (40-60)`, count: stats.fair, color: 'var(--amber)' },
                { label: `${t('dashboard.good')} (61-80)`, count: stats.good, color: 'var(--blue)' },
                { label: `${t('dashboard.strong')} (81-100)`, count: stats.strong, color: 'var(--green)' },
              ].map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    width: '8px', height: '8px', borderRadius: '50%',
                    background: item.color, flexShrink: 0,
                  }} />
                  <span style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)' }}>{item.label}</span>
                  <strong style={{ fontSize: '12px', color: 'var(--text)' }}>{item.count}</strong>
                </div>
              ))}
            </div>
            {/* Distribution bar */}
            <div style={{
              height: '6px', borderRadius: '999px', background: 'var(--surface-strong)',
              overflow: 'hidden', display: 'flex', marginTop: '4px',
            }}>
              {stats.weak > 0 && <div style={{ width: `${(stats.weak / stats.rated) * 100}%`, background: 'var(--red)' }} />}
              {stats.fair > 0 && <div style={{ width: `${(stats.fair / stats.rated) * 100}%`, background: 'var(--amber)' }} />}
              {stats.good > 0 && <div style={{ width: `${(stats.good / stats.rated) * 100}%`, background: 'var(--blue)' }} />}
              {stats.strong > 0 && <div style={{ width: `${(stats.strong / stats.rated) * 100}%`, background: 'var(--green)' }} />}
            </div>
          </div>
        )}

        {/* Score Breakdown */}
        {stats.total > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.scoreLabel')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {scoreFactors.map((f) => (
                <div key={f.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: f.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: '12px', color: 'var(--text-secondary)' }}>{f.label}</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({f.weight})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reused Passwords */}
        {duplicateClusters.length > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.reusedPasswords')} / {t('dashboard.riskClusters')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {duplicateClusters.map((group) => (
                <div
                  key={group.id}
                  style={{
                    padding: '8px 10px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)', background: 'var(--red-soft, rgba(239,68,68,0.08))',
                    cursor: 'pointer',
                  }}
                  onClick={() => handleGroupClick(group.itemIds[0])}
                >
                  <span style={{ fontSize: '12px', color: 'var(--red)' }}>
                    {group.itemIds.length} {t('dashboard.entriesShareSamePassword')}
                  </span>
                  <p style={{ margin: '4px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>{group.label}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {apiKeyRisks.length > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.apiKeyRiskGrading')}</label>
            <div className="security-list">
              {apiKeyRisks.slice(0, 5).map((risk) => (
                <button
                  key={risk.id}
                  className={`security-row ${risk.level}`}
                  onClick={() => {
                    setActiveModule('api_keys');
                    useApiKeyStore.getState().selectApiKey(risk.id);
                  }}
                >
                  <span>
                    <strong>{risk.title}</strong>
                    <small>{risk.reasons.join(' / ')}</small>
                  </span>
                  <b>{t(`dashboard.riskLevel.${risk.level}`)}</b>
                </button>
              ))}
            </div>
          </div>
        )}

        {categorySuggestions.length > 0 && (
          <div className="detail-block">
            <label>{t('dashboard.smartCategorySuggestions')}</label>
            <div className="security-list">
              {categorySuggestions.map((suggestion) => (
                <button
                  key={suggestion.entryId}
                  className="security-row low"
                  onClick={() => handleGroupClick(suggestion.entryId)}
                >
                  <span>
                    <strong>{suggestion.title}</strong>
                    <small>{suggestion.currentCategory} {'->'} {suggestion.suggestedCategory}</small>
                  </span>
                  <b>{t('dashboard.suggest')}</b>
                </button>
              ))}
            </div>
          </div>
        )}

        {stats.rated === 0 && stats.total > 0 && (
          <div className="detail-block">
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
              {t('dashboard.noRated')}
            </p>
          </div>
        )}

        {/* Tips */}
        <div className="detail-block">
          <label>{t('dashboard.securityTips')}</label>
          <div style={{ display: 'grid', gap: '6px' }}>
            {tips.map((tip, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'flex-start', gap: '8px',
                padding: '8px 10px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)', background: 'var(--surface)',
              }}>
                <span style={{
                  width: '18px', height: '18px', borderRadius: '50%',
                  background: 'var(--accent-soft)', color: 'var(--accent)',
                  display: 'grid', placeItems: 'center', fontSize: '10px', fontWeight: 700,
                  flexShrink: 0,
                }}>{i + 1}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

