import { call, electron } from '../bridge/api';
import { useT } from '../i18n/i18n';
import { appStore, setMaximized } from '../store/appStore';

/** 无边框窗口自绘标题栏：拖拽/双击最大化/Aero Snap 由 CSS -webkit-app-region 原生处理 */
export function TitleBar() {
  const t = useT();
  const info = appStore.useStore((s) => s.info);
  const maximized = appStore.useStore((s) => s.maximized);
  const debug = appStore.useStore((s) => s.debug);
  const res = appStore.useStore((s) => s.res);

  const title = `${t('app.title')}${info ? ' v' + info.version : ''}`;

  let resText = '';
  if (debug) {
    const parts: string[] = [];
    parts.push(t('log.resource_mem', { mem: res.mem }));
    parts.push(t('log.resource_cpu', { cpu: res.cpu }));
    if (res.fps > 0) parts.push(t('log.resource_fps', { fps: res.fps }));
    if (res.winWidth > 0) {
      parts.push(t('log.resource_win', { width: res.winWidth, height: res.winHeight }));
    }
    resText = parts.join(' | ');
  }

  const onMaximize = async () => {
    try {
      const r = await call('window_maximize');
      if (r && 'maximized' in r) setMaximized(!!r.maximized);
    } catch (e) {
      console.warn('[titlebar] window_maximize failed', e);
    }
  };

  return (
    <div id="titlebar">
      <div className="tb-drag" id="tb-drag">
        <img className="tb-logo" src="assets/icon.ico" alt="logo" />
        <span className="tb-title" id="tb-title">
          {title}
        </span>
      </div>
      <span className="tb-res" id="tb-res" hidden={!debug || !resText}>
        {resText}
      </span>
      <div className="tb-btns">
        <button
          className="tb-btn"
          id="tb-console"
          type="button"
          data-tip={t('titlebar.console')}
          aria-label={t('titlebar.console')}
          onClick={() => void electron()?.openLogConsole()}
        >
          <svg viewBox="0 0 16 16" width="12" height="12">
            <path
              d="M2.5 4l4 4-4 4M8.5 12.5h5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </button>
        <button
          className="tb-btn"
          id="tb-min"
          type="button"
          data-tip={t('titlebar.minimize')}
          aria-label={t('titlebar.minimize')}
          onClick={() => void call('window_minimize')}
        >
          <svg viewBox="0 0 10 10" width="10" height="10">
            <path d="M1.5 5.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <button
          className="tb-btn"
          id="tb-max"
          type="button"
          data-tip={t('titlebar.maximize')}
          aria-label={t('titlebar.maximize')}
          onClick={() => void onMaximize()}
        >
          {maximized ? (
            <svg viewBox="0 0 10 10" width="10" height="10">
              <path
                d="M2.5 2.5h5v5h-5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <path d="M1.5 3.5V1.5h5" stroke="currentColor" strokeWidth="1.2" fill="none" />
            </svg>
          ) : (
            <svg viewBox="0 0 10 10" width="10" height="10">
              <rect
                x="1.5"
                y="1.5"
                width="7"
                height="7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          )}
        </button>
        <button
          className="tb-btn tb-close"
          id="tb-close"
          type="button"
          data-tip={t('titlebar.close')}
          aria-label={t('titlebar.close')}
          onClick={() => void call('quit_app')}
        >
          <svg viewBox="0 0 10 10" width="10" height="10">
            <path
              d="M1.5 1.5l7 7m0-7l-7 7"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
