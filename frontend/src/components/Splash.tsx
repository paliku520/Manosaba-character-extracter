import { useMemo } from 'react';
import { i18nStore, useT } from '../i18n/i18n';
import { appStore } from '../store/appStore';

/** 启动前（后端信息未到）的兜底文案：与旧版 index.html 内联脚本一致（i18n.py 的 app.splash_subtitle / app.loading） */
const BOOT_TEXTS: Record<string, { subtitle: string; loading: string }> = {
  zh_CN: { subtitle: '立绘提取工具', loading: '正在加载...' },
  en_US: { subtitle: 'Sprite Extracter', loading: 'Loading...' },
  ja_JP: { subtitle: '立ち絵抽出ツール', loading: '読み込み中...' },
  mgl_MG: { subtitle: '', loading: 'Toim...' },
};

/** webui/assets/bg 下的背景图数量（01.webp ~ 45.webp） */
const SPLASH_BG_COUNT = 45;
const SPLASH_LAST_BG_KEY = 'mce.splashLastBg';

function queryLang(): string {
  try {
    return new URLSearchParams(location.search).get('lang') || '';
  } catch {
    return '';
  }
}

/** 随机选一张启动背景（尽量避开与上次相同；localStorage 不可用时退化为纯随机） */
function pickSplashBg(): string {
  let bg = 1 + Math.floor(Math.random() * SPLASH_BG_COUNT);
  try {
    const last = Number(localStorage.getItem(SPLASH_LAST_BG_KEY));
    if (
      Number.isInteger(last) &&
      last >= 1 &&
      last <= SPLASH_BG_COUNT &&
      SPLASH_BG_COUNT > 1 &&
      bg === last
    ) {
      bg = ((bg - 1 + 1 + Math.floor(Math.random() * (SPLASH_BG_COUNT - 1))) % SPLASH_BG_COUNT) + 1;
    }
    localStorage.setItem(SPLASH_LAST_BG_KEY, String(bg));
  } catch {
    /* ignore */
  }
  return String(bg).padStart(2, '0');
}

/**
 * 启动加载界面：随机游戏背景虚化 + 压暗遮罩 + 暗角 + 主题色光晕；
 * 底部为不定态循环滚动条（不显示百分比），加载完成（splash 变为 hiding/gone）后淡出，由 boot 流程控制。
 */
export function Splash() {
  const t = useT();
  const splash = appStore.useStore((s) => s.splash);
  const info = appStore.useStore((s) => s.info);
  const i18nLang = i18nStore.useStore((s) => s.lang);
  const bgFile = useMemo(pickSplashBg, []);

  if (splash === 'gone') return null;

  const lang = info ? info.current_lang : i18nLang || queryLang() || 'zh_CN';
  const boot = BOOT_TEXTS[lang] ?? BOOT_TEXTS.zh_CN;
  const subtitle = info ? t('app.splash_subtitle') : boot.subtitle;
  const loading = info ? t('app.loading') : boot.loading;
  const logo = lang === 'zh_CN' ? 'assets/TitleLogo_CN.png' : 'assets/TitleLogo.png';

  return (
    <div id="splash" className={splash === 'hiding' ? 'hide' : undefined}>
      <div
        className="splash-bg"
        aria-hidden="true"
        style={{ backgroundImage: `url("assets/bg/${bgFile}.webp")` }}
      />
      <div className="splash-veil" aria-hidden="true" />
      <div className="splash-glow" aria-hidden="true" />
      <div className="splash-inner">
        <img className="splash-logo" src={logo} alt="logo" draggable={false} />
        <div className="splash-rule" aria-hidden="true" />
        <div className="splash-subtitle">{subtitle}</div>
        <div className="splash-bar" aria-hidden="true">
          <div className="splash-bar-thumb" />
        </div>
        <div className="splash-text">{loading}</div>
      </div>
    </div>
  );
}
