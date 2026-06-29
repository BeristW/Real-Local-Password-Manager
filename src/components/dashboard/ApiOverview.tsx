import { useApiKeyStore } from '@/stores/api-store';
import { t } from '@/lib/i18n';

export function ApiOverview() {
  const { apiKeys } = useApiKeyStore();

  const totalCount = apiKeys.length;
  const favoriteCount = apiKeys.filter((e) => e.is_favorite).length;

  const orgGroups = apiKeys.reduce((acc, k) => {
    const org = k.organization || t('apiKey.ungrouped');
    acc[org] = (acc[org] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="15" r="4"/><path d="M11.3 12.5L21 3"/><path d="M18 6l3 3"/><path d="M15 9l3 3"/>
            </svg>
          </div>
          <div>
            <h4>{t('apiKey.overview')}</h4>
            <p>{t('apiKey.overviewDesc')}</p>
          </div>
        </div>
      </div>

      <div className="detail-content">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <div className="setting-card">
            <strong style={{ color: 'var(--green)', fontSize: '24px' }}>{totalCount}</strong>
            <p>{t('apiKey.totalKeys')}</p>
          </div>
          <div className="setting-card">
            <strong style={{ color: 'var(--amber)', fontSize: '24px' }}>{favoriteCount}</strong>
            <p>{t('apiKey.favorites')}</p>
          </div>
        </div>

        {Object.keys(orgGroups).length > 0 ? (
          <div className="detail-block">
            <label>{t('apiKey.byOrg')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {Object.entries(orgGroups).map(([org, count]) => (
                <div key={org} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 12px', borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)', background: 'var(--surface)',
                }}>
                  <span style={{ fontSize: '13px', fontFamily: 'Poppins, sans-serif' }}>{org}</span>
                  <span className="badge">{count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <span>{t('apiKey.noItems')}</span>
            <span className="hint">{t('apiKey.addFirst')}</span>
          </div>
        )}
      </div>
    </>
  );
}
