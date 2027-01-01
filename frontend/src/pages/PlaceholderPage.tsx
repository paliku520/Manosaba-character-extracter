import { useT } from '../i18n/i18n';

/** 迁移占位提示：该页面对应的旧实现位置见 legacyHint */
export function PlaceholderPage({ titleKey, legacyHint }: { titleKey: string; legacyHint: string }) {
  const t = useT();
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <svg
          viewBox="0 0 24 24"
          width="34"
          height="34"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      </div>
      <p>{t('app.feature_pending', { feature: t(titleKey) })}</p>
      <p style={{ fontSize: 11, opacity: 0.75 }}>{legacyHint}</p>
    </div>
  );
}
