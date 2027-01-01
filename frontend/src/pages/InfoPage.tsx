import { useT } from '../i18n/i18n';
import { appStore } from '../store/appStore';
import { NameplateCard } from '../features/nameplate/NameplateCard';

/**
 * 首页（对应旧版 info.js）：欢迎语 / 快速上手 / 提示 + 名片合成卡片。
 */
export function InfoPage() {
  const t = useT();
  const info = appStore.useStore((s) => s.info);
  const version = info?.version ?? '';

  return (
    <div id="info-content" className="info-content">
      <div className="info-hero">
        <div className="hero-icon">
          <svg
            viewBox="0 0 24 24"
            width="28"
            height="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="6" cy="6" r="3" />
            <circle cx="6" cy="18" r="3" />
            <path d="M8.2 8.2 20 20M8.2 15.8 20 4" />
          </svg>
        </div>
        <h2>{t('info.welcome_title', { version })}</h2>
        <p className="lead">{t('info.welcome_lead')}</p>
        <div className="guide-card">
          <h3>{t('info.guide_title')}</h3>
          <ol>
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n}>
                <span className="step">{n}</span>
                {t(`info.guide_step${n}`)}
              </li>
            ))}
          </ol>
        </div>
        <div className="guide-card">
          <h3>{t('info.tips_title')}</h3>
          <ul>
            {[1, 2, 3].map((n) => (
              <li key={n}>{t(`info.tip${n}`)}</li>
            ))}
          </ul>
        </div>
        {/* 名片合成卡片 */}
        <div id="np-mount">
          <NameplateCard />
        </div>
      </div>
    </div>
  );
}
