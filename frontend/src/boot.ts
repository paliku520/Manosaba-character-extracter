import { call, electron, hasBridge } from './bridge/api';
import type { AppInfo } from './bridge/types';
import { setI18n, translate } from './i18n/i18n';
import {
  appStore,
  applyAnimationsToDom,
  applyThemeToDom,
  setExportCount,
  setMaximized,
  setSplashPct,
  setStatus,
} from './store/appStore';
import { toast } from './components/toast/toastStore';
import { showPrereleaseNotice, showSpoilerNotice } from './components/StartupNotices';
import { loadSysInfo } from './features/about/aboutActions';

let started = false;

function hideSplash(): void {
  // 进度条满后停顿一下，再缓慢淡出（与旧版 hideSplash 时序一致）
  window.setTimeout(() => {
    appStore.setState({ splash: 'hiding' });
    window.setTimeout(() => appStore.setState({ splash: 'gone' }), 650);
  }, 600);
}

function showStartupNotices(info: AppInfo): void {
  const isPrerelease = /(pre|rc|beta|alpha)/i.test(info.version || '');
  if (isPrerelease) showPrereleaseNotice(info.version);
  showSpoilerNotice(); // 首次启动或未勾选「不再提示」时展示
}

/**
 * 启动流程（对应旧版 core.js 的 init）：
 * 拉取 get_app_info → 应用 i18n / 主题 / 动画 / 标题 → 显示外壳 → 淡出 Splash → 启动提示。
 */
export async function bootApp(): Promise<void> {
  if (started) return;
  started = true;

  if (!hasBridge()) {
    // 唯一启动链路：start.bat / 打包版 → Electron(main.js) → preload 桥 → backend.py
    appStore.setState({ boot: 'no-bridge', splash: 'gone' });
    return;
  }

  try {
    setSplashPct(15);
    const info = await call('get_app_info');
    setSplashPct(45);

    appStore.setState({
      info,
      theme: info.theme === 'light' ? 'light' : 'dark',
      accent: info.accent || 'default',
      disableAnimations: !!info.disable_animations,
      debug: !!info.debug,
      previewMode: false,
    });
    setExportCount(typeof info.export_count === 'number' ? info.export_count : 0);
    setI18n(info.translations, info.current_lang, info.lang_names);
    setSplashPct(60);

    document.title = 'Manosaba Character Extracter v' + info.version;
    applyThemeToDom(appStore.getState().theme, appStore.getState().accent);
    applyAnimationsToDom(appStore.getState().disableAnimations);

    setSplashPct(80);
    appStore.setState({ boot: 'ready' });
    setStatus(translate('app.status.ready'), false);

    // 主进程可能已按记忆状态在页面加载前最大化（收不到那次事件），启动后主动同步一次；
    // 之后的原生最大化/还原（双击标题栏、Aero Snap）由 onMaximizedChanged 推送。
    void call('window_is_maximized')
      .then((r) => {
        if (r && 'maximized' in r) setMaximized(!!r.maximized);
      })
      .catch(() => {});
    electron()?.onMaximizedChanged((maximized) => setMaximized(maximized));

    // 系统信息（CPU/GPU/内存/OS）供关于页展示
    void loadSysInfo();

    // 静默检查更新（结果事件 update_result → 更新弹窗/提示）
    void call('check_update', true).catch(() => {});

    setSplashPct(100);
    hideSplash();
    showStartupNotices(info);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appStore.setState({ boot: 'error', bootError: msg, splash: 'gone' });
    toast(translate('app.init_failed', { msg }), 'error');
  }
}
