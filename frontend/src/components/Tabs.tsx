import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { i18nStore, useT } from '../i18n/i18n';
import { appStore, switchTab, type TabId } from '../store/appStore';

interface TabDef {
  id: TabId;
  key: string;
  icon: ReactNode;
}

const TABS: TabDef[] = [
  {
    id: 'info',
    key: 'info.tab_title',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none" />
        <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'parts',
    key: 'tabs.parts',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16">
        <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" fill="none" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" fill="none" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" fill="none" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" fill="none" />
      </svg>
    ),
  },
  {
    id: 'hierarchy',
    key: 'tabs.hierarchy',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path
          d="M4 5h6M14 5h6M4 12h6M14 12h6M4 19h6M14 19h6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect x="2" y="3" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="12" y="3" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="2" y="10" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="12" y="10" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="2" y="17" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <rect x="12" y="17" width="6" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </svg>
    ),
  },
  {
    id: 'backgrounds',
    key: 'background.tab_title',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16">
        <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        <path d="m3 17 5-5 4 4 4-6 5 7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'about',
    key: 'tabs.about',
    icon: (
      <svg viewBox="0 0 24 24" width="16" height="16">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" fill="none" />
        <path d="M12 11v5M12 7.5h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

/** 标签页导航：active 下划线指示条随当前 tab / 语言（文案宽度变化）/ 窗口尺寸移动 */
export function Tabs() {
  const t = useT();
  const active = appStore.useStore((s) => s.activeTab);
  const lang = i18nStore.useStore((s) => s.lang);
  const navRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  const moveIndicator = useCallback(() => {
    const nav = navRef.current;
    const ind = indicatorRef.current;
    if (!nav || !ind) return;
    const el = nav.querySelector<HTMLElement>('.tab.active');
    if (!el) return;
    ind.style.left = `${el.offsetLeft}px`;
    ind.style.width = `${el.offsetWidth}px`;
  }, []);

  useLayoutEffect(() => {
    moveIndicator();
  }, [active, lang, moveIndicator]);

  useEffect(() => {
    window.addEventListener('resize', moveIndicator);
    const nav = navRef.current;
    let ro: ResizeObserver | null = null;
    if (nav && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => moveIndicator());
      ro.observe(nav);
      nav.querySelectorAll('.tab').forEach((b) => ro!.observe(b));
    }
    // 字体加载完成后 tab 宽度会变化
    void document.fonts?.ready.then(() => moveIndicator());
    return () => {
      window.removeEventListener('resize', moveIndicator);
      ro?.disconnect();
    };
  }, [moveIndicator]);

  return (
    <nav id="tabs" className="tabs" ref={navRef}>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className={'tab' + (active === tab.id ? ' active' : '')}
          data-tab={tab.id}
          type="button"
          onClick={() => switchTab(tab.id)}
        >
          {tab.icon}
          <span>{t(tab.key)}</span>
        </button>
      ))}
      <span className="tab-indicator" ref={indicatorRef} />
    </nav>
  );
}
