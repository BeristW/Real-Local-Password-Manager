import { useNoteStore } from '@/stores/note-store';
import { t } from '@/lib/i18n';

export function NoteOverview() {
  const { notes } = useNoteStore();

  const totalCount = notes.length;
  const favoriteCount = notes.filter((e) => e.is_favorite).length;

  const categoryGroups = notes.reduce((acc, n) => {
    const cat = n.category || 'other';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const CATEGORY_LABELS: Record<string, string> = {
    personal: t('note.catPersonal'),
    work: t('note.catWork'),
    financial: t('note.catFinancial'),
    legal: t('note.catLegal'),
    other: t('note.catOther'),
  };

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2.5 2.5 0 0 0-2.5 2.5v15A2.5 2.5 0 0 0 6 22h12a2.5 2.5 0 0 0 2.5-2.5V8.5L14 2z"/>
              <polyline points="14 2 14 9 20.5 9"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>
            </svg>
          </div>
          <div>
            <h4>{t('note.overview')}</h4>
            <p>{t('note.overviewDesc')}</p>
          </div>
        </div>
      </div>

      <div className="detail-content">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <div className="setting-card">
            <strong style={{ color: 'var(--green)', fontSize: '24px' }}>{totalCount}</strong>
            <p>{t('note.totalNotes')}</p>
          </div>
          <div className="setting-card">
            <strong style={{ color: 'var(--amber)', fontSize: '24px' }}>{favoriteCount}</strong>
            <p>{t('apiKey.favorites')}</p>
          </div>
        </div>

        {Object.keys(categoryGroups).length > 0 ? (
          <div className="detail-block">
            <label>{t('note.byCategory')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {Object.entries(categoryGroups).map(([cat, count]) => (
                <div key={cat} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 12px', borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)', background: 'var(--surface)',
                }}>
                  <span style={{ fontSize: '13px', fontFamily: 'Poppins, sans-serif' }}>
                    {CATEGORY_LABELS[cat] || cat}
                  </span>
                  <span className="badge">{count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <span>{t('note.noItems')}</span>
            <span className="hint">{t('note.addFirst')}</span>
          </div>
        )}
      </div>
    </>
  );
}
