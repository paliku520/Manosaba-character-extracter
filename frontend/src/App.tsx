import { useEffect } from 'react';
import { bootApp } from './boot';
import { appStore } from './store/appStore';
import { useT } from './i18n/i18n';
import { useShellEvents } from './hooks/useShellEvents';
import { useResMonitor } from './hooks/useResMonitor';
import { useDragDrop, DropOverlay } from './hooks/useDragDrop';
import { useSpearGuards } from './hooks/useSpearGuards';
import { Splash } from './components/Splash';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { Tabs } from './components/Tabs';
import { TabPanels } from './components/TabPanels';
import { ResizeHandles } from './components/ResizeHandles';
import { ToastHost } from './components/toast/ToastHost';
import { ModalHost } from './components/modal/ModalHost';
import { TooltipLayer } from './components/TooltipLayer';
import { NoBridge } from './components/NoBridge';
import { Lightbox } from './features/preview/Lightbox';

export default function App() {
  const t = useT();
  const boot = appStore.useStore((s) => s.boot);
  const bootError = appStore.useStore((s) => s.bootError);

  useEffect(() => {
    void bootApp();
  }, []);
  useShellEvents();
  useResMonitor();
  useDragDrop();
  useSpearGuards();

  if (boot === 'no-bridge') return <NoBridge />;

  if (boot === 'error') {
    return (
      <div className="no-bridge">
        <h2>{t('app.title')}</h2>
        <p>{t('app.init_failed', { msg: bootError })}</p>
      </div>
    );
  }

  return (
    <>
      <Splash />
      {boot === 'ready' && (
        <>
          <TitleBar />
          <div id="app">
            <Sidebar />
            <main id="main">
              <Tabs />
              <TabPanels />
            </main>
          </div>
          <ModalHost />
          <ToastHost />
          <TooltipLayer />
          <ResizeHandles />
          <DropOverlay />
          <Lightbox />
        </>
      )}
    </>
  );
}
