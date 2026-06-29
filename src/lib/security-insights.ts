import type { ApiKeyListItem, EntryListItem } from '@/types';
import { t } from '@/lib/i18n';

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD_ROTATION_DAYS = 90;
const API_KEY_ROTATION_DAYS = 90;
const EXPIRY_WARNING_DAYS = 14;

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

export interface SecurityInsight {
  id: string;
  title: string;
  description: string;
  count: number;
  level: RiskLevel;
  filter?: 'risk' | 'needsRotation' | 'expired' | 'all';
  module?: 'passwords' | 'api_keys';
}

export interface DuplicatePasswordCluster {
  id: string;
  itemIds: string[];
  label: string;
  level: RiskLevel;
}

export interface CategorySuggestion {
  entryId: string;
  title: string;
  currentCategory: string;
  suggestedCategory: string;
  reason: string;
}

export interface ApiKeyRisk {
  id: string;
  title: string;
  level: RiskLevel;
  reasons: string[];
}

function daysUntil(date?: string): number | null {
  if (!date) return null;
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return null;
  return Math.ceil((time - Date.now()) / DAY);
}

function daysSince(date?: string): number | null {
  if (!date) return null;
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return null;
  return Math.floor((Date.now() - time) / DAY);
}

function containsAny(value: string, words: string[]) {
  const normalized = value.toLowerCase();
  return words.some((word) => normalized.includes(word));
}

export function buildDuplicateClusters(
  reusedGroups: string[][],
  entries: EntryListItem[]
): DuplicatePasswordCluster[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  return reusedGroups
    .filter((group) => group.length > 1)
    .map((group, index) => {
      const titles = group
        .map((id) => byId.get(id)?.title)
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');

      return {
        id: `duplicate-${index}`,
        itemIds: group,
      label: titles || `${group.length} ${t('dashboard.entriesLabel')}`,
        level: group.length >= 4 ? 'critical' : 'high',
      };
    });
}

export function suggestCategory(entry: EntryListItem): CategorySuggestion | null {
  const haystack = `${entry.title} ${entry.category} ${entry.tags.join(' ')}`;
  const current = entry.category.toLowerCase();
  const suggestions = [
    {
      category: 'banking',
      words: ['bank', 'banking', 'paypal', 'stripe', 'visa', 'mastercard', 'finance', 'alipay'],
      reason: t('dashboard.categoryReasonFinancial'),
    },
    {
      category: 'email',
      words: ['mail', 'email', 'gmail', 'outlook', 'icloud', 'smtp', 'imap'],
      reason: t('dashboard.categoryReasonEmail'),
    },
    {
      category: 'api',
      words: ['api', 'token', 'key', 'secret', 'openai', 'github token', 'access key'],
      reason: t('dashboard.categoryReasonApi'),
    },
    {
      category: 'server',
      words: ['server', 'ssh', 'root', 'vps', 'host', 'cloud', 'aws', 'azure'],
      reason: t('dashboard.categoryReasonServer'),
    },
    {
      category: 'social',
      words: ['twitter', 'x.com', 'facebook', 'instagram', 'tiktok', 'discord', 'wechat'],
      reason: t('dashboard.categoryReasonSocial'),
    },
    {
      category: 'work',
      words: ['work', 'office', 'jira', 'slack', 'notion', 'figma', 'confluence', 'enterprise'],
      reason: t('dashboard.categoryReasonWork'),
    },
  ];

  const hit = suggestions.find((item) => current !== item.category && containsAny(haystack, item.words));
  if (!hit) return null;

  return {
    entryId: entry.id,
    title: entry.title,
    currentCategory: entry.category,
    suggestedCategory: hit.category,
    reason: hit.reason,
  };
}

export function buildApiKeyRisks(apiKeys: ApiKeyListItem[]): ApiKeyRisk[] {
  return apiKeys
    .map((key) => {
      const reasons: string[] = [];
      const expiresIn = daysUntil(key.expires_at);
      const staleFor = daysSince(key.updated_at);

      if (expiresIn !== null && expiresIn < 0) reasons.push(t('dashboard.apiRiskExpired'));
      else if (expiresIn !== null && expiresIn <= EXPIRY_WARNING_DAYS) reasons.push(t('dashboard.apiRiskExpiresIn').replace('{{days}}', String(expiresIn)));

      if (staleFor !== null && staleFor >= API_KEY_ROTATION_DAYS) reasons.push(t('dashboard.apiRiskNotRotated').replace('{{days}}', String(staleFor)));
      if (!key.organization) reasons.push(t('dashboard.apiRiskMissingOrg'));
      if (!key.expires_at) reasons.push(t('dashboard.apiRiskNoExpiry'));

      const level: RiskLevel = reasons.some((r) => r === t('dashboard.apiRiskExpired')) ? 'critical'
        : reasons.length >= 3 ? 'high'
        : reasons.length >= 2 ? 'medium'
        : 'low';

      return { id: key.id, title: key.title, level, reasons };
    })
    .filter((risk) => risk.reasons.length > 0)
    .sort((a, b) => riskWeight(b.level) - riskWeight(a.level));
}

export function buildSecurityInsights(
  entries: EntryListItem[],
  apiKeys: ApiKeyListItem[],
  duplicateClusters: DuplicatePasswordCluster[]
): SecurityInsight[] {
  const weak = entries.filter((entry) => entry.strength_score > 0 && entry.strength_score < 60).length;
  const expired = entries.filter((entry) => {
    const remaining = daysUntil(entry.expires_at);
    return remaining !== null && remaining < 0;
  }).length;
  const expiringSoon = entries.filter((entry) => {
    const remaining = daysUntil(entry.expires_at);
    return remaining !== null && remaining >= 0 && remaining <= EXPIRY_WARNING_DAYS;
  }).length;
  const stale = entries.filter((entry) => {
    const staleFor = daysSince(entry.updated_at);
    return staleFor !== null && staleFor >= PASSWORD_ROTATION_DAYS;
  }).length;
  const missingTotp = entries.filter((entry) => {
    const important = entry.strength_score > 0 && entry.strength_score < 80
      || containsAny(`${entry.title} ${entry.category}`, ['bank', 'email', 'work', 'server', 'admin']);
    return important && !entry.tags.some((tag) => tag.toLowerCase().includes('2fa'));
  }).length;
  const apiRisks = buildApiKeyRisks(apiKeys);
  const duplicateCount = duplicateClusters.reduce((sum, cluster) => sum + cluster.itemIds.length, 0);

  return [
    {
      id: 'duplicates',
      title: t('dashboard.insightDuplicatesTitle'),
      description: t('dashboard.insightDuplicatesDesc'),
      count: duplicateCount,
      level: duplicateCount > 0 ? 'critical' : 'low',
      filter: 'risk',
      module: 'passwords',
    },
    {
      id: 'weak-passwords',
      title: t('dashboard.insightWeakTitle'),
      description: t('dashboard.insightWeakDesc'),
      count: weak,
      level: weak > 0 ? 'high' : 'low',
      filter: 'risk',
      module: 'passwords',
    },
    {
      id: 'expiring-soon',
      title: t('dashboard.insightExpiringTitle'),
      description: t('dashboard.insightExpiringDesc').replace('{{days}}', String(EXPIRY_WARNING_DAYS)),
      count: expiringSoon,
      level: expiringSoon > 0 ? 'medium' : 'low',
      filter: 'expired',
      module: 'passwords',
    },
    {
      id: 'expired',
      title: t('dashboard.insightExpiredTitle'),
      description: t('dashboard.insightExpiredDesc'),
      count: expired,
      level: expired > 0 ? 'critical' : 'low',
      filter: 'expired',
      module: 'passwords',
    },
    {
      id: 'stale-passwords',
      title: t('dashboard.insightStaleTitle'),
      description: t('dashboard.insightStaleDesc').replace('{{days}}', String(PASSWORD_ROTATION_DAYS)),
      count: stale,
      level: stale > 0 ? 'medium' : 'low',
      filter: 'needsRotation',
      module: 'passwords',
    },
    {
      id: 'missing-2fa',
      title: t('dashboard.insightMissing2faTitle'),
      description: t('dashboard.insightMissing2faDesc'),
      count: missingTotp,
      level: missingTotp > 0 ? 'medium' : 'low',
      filter: 'risk',
      module: 'passwords',
    },
    {
      id: 'api-key-risk',
      title: t('dashboard.insightApiRiskTitle'),
      description: t('dashboard.insightApiRiskDesc'),
      count: apiRisks.filter((risk) => risk.level !== 'low').length,
      level: apiRisks.some((risk) => risk.level === 'critical') ? 'critical'
        : apiRisks.some((risk) => risk.level === 'high') ? 'high'
        : apiRisks.some((risk) => risk.level === 'medium') ? 'medium'
        : 'low',
      filter: 'needsRotation',
      module: 'api_keys',
    },
  ];
}

export function riskWeight(level: RiskLevel) {
  switch (level) {
    case 'critical': return 4;
    case 'high': return 3;
    case 'medium': return 2;
    case 'low': return 1;
  }
}
