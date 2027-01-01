import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { call } from '../../bridge/api';
import { useT } from '../../i18n/i18n';
import { aboutStore } from '../../store/aboutStore';
import { appStore, setStatus } from '../../store/appStore';
import { sysInfoRows, playKiangSound } from './aboutActions';
import { showExecutionEaster } from '../easter/execution';

const ABOUT_BG_COUNT = 45;

const svg = (size: number, children: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const ICONS = {
  scissors: svg(
    30,
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.2 8.2 20 20M8.2 15.8 20 4" />
    </>,
  ),
  tag: svg(
    15,
    <>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
      <circle cx="7.5" cy="7.5" r=".5" />
    </>,
  ),
  download: svg(15, <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />),
  refresh: svg(15, <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />),
  user: svg(
    15,
    <>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>,
  ),
  users: svg(
    15,
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>,
  ),
  play: svg(15, <polygon points="5 3 19 12 5 21 5 3" />),
  branch: svg(
    15,
    <>
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </>,
  ),
  code: svg(
    15,
    <>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </>,
  ),
  repo: svg(
    15,
    <>
      <path d="M3 6h18M3 12h18M3 18h18" />
      <circle cx="8" cy="6" r="1" />
      <circle cx="16" cy="12" r="1" />
      <circle cx="8" cy="18" r="1" />
    </>,
  ),
  bug: svg(
    15,
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />,
  ),
  heart: svg(
    15,
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z" />,
  ),
  shield: svg(15, <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />),
  external: svg(13, <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />),
};

const CONTRIBUTORS = [
  {
    initial: 'R',
    name: 'Rainfrost2907',
    roleKey: 'about.contrib_role_contributor',
    descKey: 'about.contrib_rf_desc',
    url: 'https://github.com/Rainfrost2907',
    brand: 'gh',
  },
  {
    initial: 'L',
    name: 'lingk7',
    roleKey: 'about.contrib_role_original',
    descKey: 'about.contrib_lk_desc',
    url: 'https://github.com/lingk7',
    brand: 'gh',
  },
];

function AboutOpenButton({ url, brand }: { url: string; brand?: string }) {
  const t = useT();
  return (
    <button
      type="button"
      className={'about-open' + (brand ? ' ' + brand : '')}
      data-url={url}
      data-tip={t('about.dev_click')}
      onClick={() => void call('open_url', url)}
    >
      {ICONS.external}
      {t('about.open_btn')}
    </button>
  );
}

/** 关于页背景轮播（assets/bg/01~45.webp，随机起始、每 8 秒切换） */
function AboutBackground() {
  const [bg, setBg] = useState(() => ({
    idx: Math.floor(Math.random() * ABOUT_BG_COUNT),
    visible: true,
  }));

  useEffect(() => {
    let cancelled = false;
    let swapTimer: number | null = null;
    const interval = window.setInterval(() => {
      setBg((s) => ({ ...s, visible: false }));
      swapTimer = window.setTimeout(() => {
        if (cancelled) return;
        setBg((s) => ({ idx: (s.idx + 1) % ABOUT_BG_COUNT, visible: true }));
      }, 500);
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
    };
  }, []);

  const url = 'assets/bg/' + String(bg.idx + 1).padStart(2, '0') + '.webp';
  return (
    <div className="about-bg" aria-hidden="true">
      <div
        className="about-bg-layer"
        id="about-bg-layer"
        style={{ backgroundImage: `url("${url}")`, opacity: bg.visible ? 1 : 0 }}
      />
      <div className="about-bg-overlay" />
    </div>
  );
}

/** 关于页（对应旧版 about.js 的静态内容 + 系统信息 + 背景轮播 + 彩蛋入口） */
export function AboutPage() {
  const t = useT();
  const info = appStore.useStore((s) => s.info);
  const exportCount = appStore.useStore((s) => s.exportCount);
  const sysInfo = aboutStore.useStore((s) => s.sysInfo);
  const ver = info && info.version ? 'v' + info.version : '';
  const sysRows = sysInfo ? sysInfoRows(sysInfo) : null;

  const onCheckUpdate = () => {
    setStatus(t('app.status.checking_update'), true);
    void call('check_update', false);
  };

  return (
    <>
      <AboutBackground />
      <div id="about-content" className="about-content">
        <div className="about-hero">
          <div className="about-icon" onClick={() => playKiangSound()}>
            <img src="assets/logo.ico" alt="logo" />
          </div>
          <h2>{t('about.app_name')}</h2>
          <p className="about-version-line">
            <span className="about-ver">
              {ICONS.tag}
              {t('about.version_label', { version: ver })}
            </span>
          </p>
          <div className="about-export-badge">
            <span className="about-export-icon">{ICONS.download}</span>
            <div className="about-export-body">
              <span className="about-export-label">{t('about.export_count')}</span>
              <span className="about-export-num" id="about-export-count">
                {exportCount}
              </span>
            </div>
          </div>
          <button id="btn-about-update" className="btn sm ghost" type="button" onClick={onCheckUpdate}>
            {ICONS.refresh}
            {t('about.update_btn')}
          </button>
        </div>
        <p className="about-desc">{t('about.description')}</p>
        <div className="about-grid">
          <div className="about-section">
            <h3>
              {ICONS.user}
              {t('about.dev_title')}
            </h3>
            <div className="about-row">{t('about.dev_name')}</div>
            <div className="about-link">
              {ICONS.play}
              <span className="about-link-label">
                {t('about.dev_bilibili')}: {t('about.dev_click')} →
              </span>
              <AboutOpenButton url="https://space.bilibili.com/511874938" brand="bili" />
            </div>
            <div className="about-link">
              {ICONS.branch}
              <span className="about-link-label">
                {t('about.dev_github')}: {t('about.dev_click')} →
              </span>
              <AboutOpenButton url="https://github.com/paliku520" brand="gh" />
            </div>
          </div>
          <div className="about-section">
            <h3>
              {ICONS.code}
              {t('about.links_title')}
            </h3>
            <div className="about-link">
              {ICONS.repo}
              <span className="about-link-label">{t('about.links_repo')}</span>
              <AboutOpenButton url="https://github.com/paliku520/Manosaba-character-extracter" />
            </div>
            <div className="about-link">
              {ICONS.bug}
              <span className="about-link-label">{t('about.links_issues')}</span>
              <AboutOpenButton url="https://github.com/paliku520/Manosaba-character-extracter/issues" />
            </div>
          </div>
          <div className="about-section wide">
            <h3>
              {ICONS.users}
              {t('about.contrib_title')}
            </h3>
            <div className="about-contrib-grid">
              {CONTRIBUTORS.map((c) => (
                <div className="about-contrib" key={c.name}>
                  <div className="about-contrib-avatar" aria-hidden="true">
                    {c.initial}
                  </div>
                  <div className="about-contrib-info">
                    <span className="about-contrib-name">{c.name}</span>
                    <span className="about-contrib-role">{t(c.roleKey)}</span>
                    <span className="about-contrib-desc">{t(c.descKey)}</span>
                  </div>
                  <AboutOpenButton url={c.url} brand={c.brand} />
                </div>
              ))}
            </div>
          </div>
          <div className="about-section">
            <h3>
              {ICONS.code}
              {t('about.sys_title')}
            </h3>
            <div className="about-sys" id="about-sys">
              {sysRows ? (
                sysRows.map((x, i) => (
                  <div className="about-sys-row" key={i}>
                    {x}
                  </div>
                ))
              ) : (
                t('about.sys_loading')
              )}
            </div>
          </div>
          <div className="about-section">
            <h3>
              {ICONS.heart}
              {t('about.thanks_title')}
            </h3>
            <p
              className="about-thanks"
              id="about-thanks-easter"
              onClick={() => showExecutionEaster()}
            >
              {t('about.thanks_text')}
            </p>
          </div>
          <div className="about-section wide">
            <h3>
              {ICONS.shield}
              {t('about.disclaimer_title')}
            </h3>
            <div className="about-disclaimer-body">
              <p>{t('about.disclaimer_p1')}</p>
              <p>{t('about.disclaimer_p2')}</p>
              <p>{t('about.disclaimer_p3')}</p>
              <p>{t('about.disclaimer_p4')}</p>
              <p>{t('about.disclaimer_p5')}</p>
            </div>
          </div>
        </div>
        <p className="about-copy">{t('about.copyright')}</p>
        <p className="about-note">{t('about.license_note')}</p>
      </div>
    </>
  );
}

// 引用了 ICONS.scissors 供样式参考；保持与旧版图标集合完整
export const ABOUT_SCISSORS_ICON = ICONS.scissors;
