import { useImageStore } from '@/stores/image-store';
import { t } from '@/lib/i18n';
import { ImageCategoryIcon } from '@/components/ui/CategoryIcon';


const CATEGORY_LABEL_KEYS: Record<string, string> = {
  business_license: 'image.catBusinessLicense',
  id_card: 'image.catIdCard',
  passport: 'image.catPassport',
  certificate: 'image.catCertificate',
  contract: 'image.catContract',
  receipt: 'image.catReceipt',
  other: 'image.catOther',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImageOverview() {
  const { images } = useImageStore();

  const totalCount = images.length;
  const totalSize = images.reduce((sum, e) => sum + e.file_size, 0);

  const categoryGroups = images.reduce((acc, img) => {
    acc[img.category] = (acc[img.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <>
      <div className="detail-top">
        <div className="detail-user">
          <div className="detail-avatar">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff8f4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>
            </svg>
          </div>
          <div>
            <h4>{t('image.overview')}</h4>
            <p>{t('image.overviewDesc')}</p>
          </div>
        </div>
      </div>

      <div className="detail-content">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
          <div className="setting-card">
            <strong style={{ color: 'var(--green)', fontSize: '24px' }}>{totalCount}</strong>
            <p>{t('image.totalImages')}</p>
          </div>
          <div className="setting-card">
            <strong style={{ color: 'var(--blue)', fontSize: '24px' }}>{formatBytes(totalSize)}</strong>
            <p>{t('image.totalSize')}</p>
          </div>
        </div>

        {Object.keys(categoryGroups).length > 0 ? (
          <div className="detail-block">
            <label>{t('image.byCategory')}</label>
            <div style={{ display: 'grid', gap: '6px' }}>
              {Object.entries(categoryGroups).map(([cat, count]) => (
                <div key={cat} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 12px', borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)', background: 'var(--surface)',
                }}>
                  <span style={{ fontSize: '13px', fontFamily: 'Poppins, sans-serif', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <ImageCategoryIcon category={cat} size={14} /> {t(CATEGORY_LABEL_KEYS[cat] || 'image.catOther')}
                  </span>
                  <span className="badge">{count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <span>{t('image.noItems')}</span>
            <span className="hint">{t('image.addFirst')}</span>
          </div>
        )}
      </div>
    </>
  );
}
