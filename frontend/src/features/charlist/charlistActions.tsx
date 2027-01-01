import { call } from '../../bridge/api';
import type { ReactNode } from 'react';
import type { LoadCompletePayload } from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import {
  appStore,
  clearProgress,
  setAppLoading,
  setAppPreviewMode,
  setErrorStatus,
  setStatus,
  switchTab,
} from '../../store/appStore';
import { charlistStore } from '../../store/charlistStore';
import { partsStore, resetPartsPatch } from '../../store/partsStore';
import { confirmDialog } from '../../components/modal/confirm';
import { showModal } from '../../components/modal/modalStore';
import { toast } from '../../components/toast/toastStore';
import { clearPartsUI, clearPreview, enterPreviewMode } from '../parts/partsActions';
import { sortParts } from '../parts/partUtils';

/* ── 加载游戏目录 ─────────────────────────────────────── */

/** 加载游戏目录（角色 bundle）：与当前页签无关（素材加载只走「素材提取」页） */
export function loadDirectory(path: string): void {
  if (appStore.getState().backgroundBusy) {
    toast(translate('background.busy'), 'warning');
    return;
  }
  console.log(translate('log.js_load_dir', { path }));
  setStatus(translate('app.progress.loading_bundles'), true);
  void call('load_directory', path);
}

/** 无边框标题栏「加载游戏目录」按钮：选择目录后加载 */
export async function onLoadClick(): Promise<void> {
  if (partsStore.getState().spear.active) return; // 长矛彩蛋锁定期间禁止加载游戏目录
  try {
    const path = await call('select_directory');
    if (path) loadDirectory(path);
  } catch (e) {
    toast(String(e), 'error');
  }
}

/* ── 选择角色 ─────────────────────────────────────────── */

export async function onCharClick(name: string): Promise<void> {
  if (appStore.getState().backgroundBusy) {
    toast(translate('background.busy'), 'warning');
    return;
  }
  if (partsStore.getState().spear.active) return; // 长矛彩蛋锁定期间禁止切换角色
  if (appStore.getState().loading) {
    const ok = await confirmDialog(
      translate('dialog.cancel_load_title'),
      translate('dialog.cancel_load_msg'),
    );
    if (!ok) return;
    void call('cancel_character_load');
  }
  console.log(translate('log.js_select_char', { name }));
  charlistStore.setState({ currentName: name });
  clearPartsUI('loading'); // 角色加载中：占位提示显示“正在读取角色数据”
  partsStore.setState({ sketchText: '' }); // 切换角色时清空素描本自定义文字
  clearPreview();
  setStatus(translate('app.status.analyzing', { name }), true);
  setAppLoading(true); // 分析/提取进行中：期间再次点击会先确认取消，避免并发加载
  void call('select_character', name);
}

/* ── 处理方式对话框（无边框标题栏：导出 / 拼接；无组件：预览 / 导出）── */

interface ModeCardProps {
  mode: string;
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}

function ModeCard({ mode, icon, title, desc, onClick }: ModeCardProps) {
  return (
    <div className="mode-card" data-mode={mode} onClick={onClick}>
      <span className="mc-icon">{icon}</span>
      <div>
        <div className="mc-title">{title}</div>
        <div className="mc-desc">{desc}</div>
      </div>
    </div>
  );
}

const ICON_EXPORT = (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    <path d="M12 11v5m0 0 2-2m-2 2-2-2" />
  </svg>
);
const ICON_COMPOSITE = (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="m12 3 9 5-9 5-9-5 9-5Z" />
    <path d="m3 13 9 5 9-5" />
    <path d="m3 18 9 5 9-5" />
  </svg>
);
const ICON_PREVIEW = (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export function showModeDialog(name: string): void {
  showModal({
    title: translate('dialog.ask_mode_title', { name }),
    body: ({ close }) => (
      <div>
        <div className="desc">{translate('dialog.ask_mode_msg')}</div>
        <ModeCard
          mode="export"
          icon={ICON_EXPORT}
          title={translate('dialog.ask_mode_export')}
          desc={translate('dialog.ask_mode_export_hint')}
          onClick={() => {
            close();
            void call('export_sprites', name, true);
          }}
        />
        <ModeCard
          mode="composite"
          icon={ICON_COMPOSITE}
          title={translate('dialog.ask_mode_composite')}
          desc={translate('dialog.ask_mode_composite_hint')}
          onClick={() => {
            close();
            void call('start_composite_mode', name);
          }}
        />
      </div>
    ),
    footer: ({ close }) => (
      <button className="btn sm" type="button" onClick={close}>
        {translate('dialog.cancel')}
      </button>
    ),
  });
}

export function showNoComponentDialog(name: string): void {
  showModal({
    title: translate('dialog.no_component_title', { name }),
    body: ({ close }) => (
      <div>
        <div className="desc">{translate('dialog.no_component_msg')}</div>
        <ModeCard
          mode="preview"
          icon={ICON_PREVIEW}
          title={translate('dialog.no_component_preview')}
          desc={translate('dialog.no_component_preview_hint')}
          onClick={() => {
            close();
            enterPreviewMode(name);
          }}
        />
        <ModeCard
          mode="export"
          icon={ICON_EXPORT}
          title={translate('dialog.no_component_export')}
          desc={translate('dialog.no_component_export_hint')}
          onClick={() => {
            close();
            void call('export_sprites', name, false);
          }}
        />
      </div>
    ),
    footer: ({ close }) => (
      <button
        className="btn sm"
        type="button"
        onClick={() => {
          close();
          setStatus(translate('app.status.ready'), false);
        }}
      >
        {translate('dialog.cancel')}
      </button>
    ),
  });
}

/* ── 角色相关后端事件处理 ─────────────────────────────── */

export function handleLoadComplete(r: LoadCompletePayload): void {
  clearProgress();
  if (r.cancelled) {
    // 用户点击「取消加载」→ 提示已中止；被新加载请求取代时只复位状态
    setStatus(translate('app.status.cancelled'), false);
    if (r.cancelled_reason === 'user') toast(translate('left.load_cancelled'), 'info');
    return;
  }
  if (r.success) {
    charlistStore.setState({ bundles: r.bundles || {} });
    setStatus(translate('app.status.loaded', { count: r.count }), false);
    toast(translate('app.status.loaded', { count: r.count }), 'success');
    switchTab('info');
  } else {
    setErrorStatus();
    setStatus(translate('app.status.load_failed'));
    toast((r.errors || []).join('\n'), 'error');
  }
}

export function handleAnalyzeComplete(r: { name: string; has_components?: boolean; error?: string }): void {
  clearProgress();
  if (r.error) {
    setErrorStatus();
    setStatus(translate('app.status.analyze_failed'));
    toast(r.error, 'error');
    return;
  }
  // 恢复状态栏：询问对话框（含点叉号关闭）期间不再显示“正在分析”
  setStatus(translate('app.status.ready'), false);
  toast(translate('app.status.analyze_done', { name: r.name }), 'success');
  if (r.has_components) showModeDialog(r.name);
  else showNoComponentDialog(r.name);
}

export function handleAnalyzeError(r: { name: string; message: string }): void {
  clearProgress();
  setErrorStatus();
  setStatus(translate('app.status.analyze_failed'));
  toast(translate('dialog.analyze_error_msg', { name: r.name, msg: r.message }), 'error');
}

export function handleDataReady(d: Parameters<typeof sortParts>[0]): void {
  clearProgress();
  sortParts(d); // 部件按前缀（首字母+数字）排序
  partsStore.setState({
    ...resetPartsPatch('none'),
    characterData: d,
    thumbnails: {},
  });
  setAppPreviewMode(false);
  switchTab('parts');
  setStatus(translate('app.status.extract_done', { name: d.name, count: d.count }), false);
  toast(translate('app.status.extract_done', { name: d.name, count: d.count }), 'success');
  void call('get_thumbnails');
}

export function handleDataError(r: { message: string }): void {
  clearProgress();
  setErrorStatus();
  setStatus(translate('app.status.analyze_failed'));
  toast(translate('dialog.process_error_msg', { msg: r.message }), 'error');
  partsStore.setState(resetPartsPatch('select')); // 加载失败：退回“请选择角色”提示
}

export function handleThumbnailsReady(map: Record<string, string>): void {
  partsStore.setState({ thumbnails: map || {} });
}
