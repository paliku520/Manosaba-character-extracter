import { useEffect } from 'react';
import { createStore } from '../store/createStore';
import { electron } from '../bridge/api';
import { appStore } from '../store/appStore';
import { partsStore } from '../store/partsStore';
import { modalStore } from '../components/modal/modalStore';
import { toast } from '../components/toast/toastStore';
import { translate, useT } from '../i18n/i18n';
import { loadDirectory } from '../features/charlist/charlistActions';
import { loadBackgroundDirectory } from '../features/backgrounds/backgroundActions';
import { importPresetFile } from '../features/parts/PresetModals';

const dragStore = createStore<{ visible: boolean }>({ visible: false });

/** 拖拽导入遮罩（把游戏目录文件夹或预设 .json 拖入窗口） */
export function DropOverlay() {
  const t = useT();
  const visible = dragStore.useStore((s) => s.visible);
  return (
    <div id="drop-overlay" hidden={!visible}>
      <div className="drop-overlay-inner">
        <svg viewBox="0 0 24 24" width="42" height="42">
          <path
            d="M12 16V4m0 0 4 4m-4-4L8 8M4 20h16"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        <span id="drop-overlay-text">{t('left.drop_overlay')}</span>
      </div>
    </div>
  );
}

/** 拖入文件的磁盘绝对路径：Electron 用 webUtils.getPathForFile（旧版回退 file.path） */
function resolveFilePath(file: File): string | null {
  let path: string | null = null;
  const el = electron();
  if (el && el.getPathForFile) {
    try {
      path = el.getPathForFile(file);
    } catch {
      path = null;
    }
  }
  if (!path) {
    const fp = (file as File & { path?: string }).path;
    if (typeof fp === 'string') path = fp;
  }
  return path || null;
}

async function handleDrop(e: DragEvent): Promise<void> {
  const item = e.dataTransfer && e.dataTransfer.items && e.dataTransfer.items[0];
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!file) return;
  // 拖入文件夹 → 加载游戏目录
  let isDir = false;
  if (item && item.webkitGetAsEntry) {
    const entry = item.webkitGetAsEntry() as FileSystemEntry | null;
    isDir = !!(entry && entry.isDirectory);
  }
  if (isDir) {
    const path = resolveFilePath(file);
    if (!path) {
      toast(translate('left.drop_unsupported'), 'warning');
      return;
    }
    // 在「素材提取」页拖入目录 → 加载素材；其余页签拖入目录 → 加载角色目录
    if (appStore.getState().activeTab === 'backgrounds') {
      void loadBackgroundDirectory(path);
      return;
    }
    loadDirectory(path);
    return;
  }
  // 拖入预设 .json → 直接打开导入模态并预填（需已加载角色数据）
  if (/\.json$/i.test(file.name || '') && partsStore.getState().characterData) {
    void importPresetFile(file);
    return;
  }
  toast(translate('left.drop_not_folder'), 'warning');
}

/**
 * 窗口级拖拽导入监听（捕获阶段无条件 preventDefault，保证 drop 事件能派发；
 * 有模态窗口打开时拖放目标交给模态内部，例如预设导入模态的 .json 拖入）。
 */
export function useDragDrop(): void {
  useEffect(() => {
    let depth = 0; // dragenter/dragleave 成对计数，避免子元素进出误隐藏
    const hasFiles = (e: DragEvent) =>
      !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
    const modalOpen = () => modalStore.getState().stack.length > 0;
    const showOverlay = () => dragStore.setState({ visible: true });
    const hideOverlay = () => dragStore.setState({ visible: false });

    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (modalOpen()) return;
      depth++;
      showOverlay();
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e) || modalOpen()) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0 || !e.relatedTarget) hideOverlay();
    };
    const onEnd = () => {
      depth = 0;
      hideOverlay();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (modalOpen()) return;
      depth = 0;
      hideOverlay();
      void handleDrop(e);
    };

    document.addEventListener('dragenter', onEnter, true);
    document.addEventListener('dragover', onOver, true);
    document.addEventListener('dragleave', onLeave, true);
    document.addEventListener('dragend', onEnd, true);
    document.addEventListener('drop', onDrop, true);
    return () => {
      document.removeEventListener('dragenter', onEnter, true);
      document.removeEventListener('dragover', onOver, true);
      document.removeEventListener('dragleave', onLeave, true);
      document.removeEventListener('dragend', onEnd, true);
      document.removeEventListener('drop', onDrop, true);
    };
  }, []);
}
