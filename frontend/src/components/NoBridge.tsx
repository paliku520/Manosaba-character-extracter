import { useT } from '../i18n/i18n';

/** 无 preload 桥时的提示（在普通浏览器打开 Vite 页面 / 直接双击 html） */
export function NoBridge() {
  const t = useT();
  return (
    <div className="no-bridge">
      <h2>{t('app.subtitle')}</h2>
      <p>{t('app.no_bridge_hint')}</p>
    </div>
  );
}
