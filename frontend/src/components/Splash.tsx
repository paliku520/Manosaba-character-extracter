import { i18nStore, useT } from '../i18n/i18n';
import { appStore } from '../store/appStore';

/** 启动前（后端信息未到）的兜底文案：与旧版 index.html 内联脚本一致（i18n.py 的 app.splash_subtitle / app.loading） */
const BOOT_TEXTS: Record<string, { subtitle: string; loading: string }> = {
  zh_CN: { subtitle: '立绘提取工具', loading: '正在加载...' },
  en_US: { subtitle: 'Sprite Extracter', loading: 'Loading...' },
  ja_JP: { subtitle: '立ち絵抽出ツール', loading: '読み込み中...' },
  mgl_MG: { subtitle: '', loading: 'Toim...' },
};

function queryLang(): string {
  try {
    return new URLSearchParams(location.search).get('lang') || '';
  } catch {
    return '';
  }
}

/** 启动加载界面：进度条走满后淡出（由 boot 流程控制 splash 阶段） */
export function Splash() {
  const t = useT();
  const splash = appStore.useStore((s) => s.splash);
  const pct = appStore.useStore((s) => s.splashPct);
  const info = appStore.useStore((s) => s.info);
  const i18nLang = i18nStore.useStore((s) => s.lang);

  if (splash === 'gone') return null;

  const lang = info ? info.current_lang : i18nLang || queryLang() || 'zh_CN';
  const boot = BOOT_TEXTS[lang] ?? BOOT_TEXTS.zh_CN;
  const subtitle = info ? t('app.splash_subtitle') : boot.subtitle;
  const loading = info ? t('app.loading') : boot.loading;
  const logo = lang === 'zh_CN' ? 'assets/TitleLogo_CN.png' : 'assets/TitleLogo.png';

  return (
    <div id="splash" className={splash === 'hiding' ? 'hide' : undefined}>
      <div className="splash-inner">
        <img className="splash-logo" src={logo} alt="logo" />
        <div className="splash-subtitle">{subtitle}</div>
        <div className="splash-bar">
          <div className="splash-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="splash-text">{loading}</div>
      </div>
    </div>
  );
}
