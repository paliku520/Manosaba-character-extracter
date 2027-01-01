import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { TabId } from '../store/appStore';
import { TAB_IDS } from '../store/appStore';
import { appStore } from '../store/appStore';
import { InfoPage } from '../pages/InfoPage';
import { PartsPage } from '../features/parts/PartsPage';
import { HierarchyPage } from '../features/hierarchy/HierarchyPage';
import { BackgroundsPage } from '../features/backgrounds/BackgroundsPage';
import { AboutPage } from '../features/about/AboutPage';

/** 各标签页内容（全部保持挂载，仅通过 active 类切换显隐，保留页内局部状态） */
const PAGES: Record<TabId, ReactNode> = {
  info: <InfoPage />,
  parts: <PartsPage />,
  hierarchy: <HierarchyPage />,
  backgrounds: <BackgroundsPage />,
  about: <AboutPage />,
};

/** 标签页面板容器：切换方向决定滑入动画（data-dir=left/right） */
export function TabPanels() {
  const active = appStore.useStore((s) => s.activeTab);
  const [dirs, setDirs] = useState<Partial<Record<TabId, 'left' | 'right'>>>({});
  const prevRef = useRef<TabId>(active);

  useLayoutEffect(() => {
    if (prevRef.current === active) return;
    const from = TAB_IDS.indexOf(prevRef.current);
    const to = TAB_IDS.indexOf(active);
    prevRef.current = active;
    setDirs((d) => ({ ...d, [active]: to > from ? 'right' : 'left' }));
  }, [active]);

  return (
    <>
      {TAB_IDS.map((tab) => (
        <section
          key={tab}
          id={`tab-${tab}`}
          className={'tab-panel' + (active === tab ? ' active' : '')}
          data-dir={dirs[tab]}
        >
          {PAGES[tab]}
        </section>
      ))}
    </>
  );
}
