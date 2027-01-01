import { useBackendEvent } from '../bridge/events';
import { translate } from '../i18n/i18n';
import {
  appStore,
  clearProgress,
  setErrorStatus,
  setExportCount,
  setStatus,
  showProgress,
  switchTab,
} from '../store/appStore';
import { toast } from '../components/toast/toastStore';
import { offerOpen } from '../components/modal/offerOpen';
import {
  clearPartsUI,
  clearPreview,
  handleCompositeDone,
  handlePreviewError,
  handlePreviewReady,
  handlePreviewThumb,
  handlePreviewThumbsReady,
  showSpritePreviewProgress,
} from '../features/parts/partsActions';
import {
  handleAnalyzeComplete,
  handleAnalyzeError,
  handleDataError,
  handleDataReady,
  handleLoadComplete,
  handleThumbnailsReady,
} from '../features/charlist/charlistActions';
import { handlePartPreviewReady } from '../features/preview/lightboxActions';
import {
  handleBackgroundComplete,
  handleBackgroundProgress,
} from '../features/backgrounds/backgroundActions';
import {
  handleNameplateAssets,
  handleNameplateRendered,
  handleNameplateSaved,
} from '../features/nameplate/nameplateActions';
import { handleUpdateResult } from '../features/update/updateActions';

/**
 * 全部后端事件订阅（对应旧版 events.js + 各模块私有 on(...) 处理器）：
 * 外壳状态 / 角色加载 / 部件与预览 / 无组件精灵预览 / 背景素材 / 名片合成 / 更新检查。
 * 各模块状态由动作函数写入对应 store，组件订阅 store 自动刷新。
 */
export function useShellEvents(): void {
  /* ── 外壳：状态栏 / 进度 / 调试资源 / 清理完成 ── */
  useBackendEvent('status', (p) => setStatus(p?.text ?? '', true));

  useBackendEvent('progress', (p) => {
    // 缩略图生成阶段 → 组件选择页面内进度条；其余 → 侧边栏底部进度条
    if (p && p.phase === 'preview_thumbs') showSpritePreviewProgress(p);
    else showProgress(p);
  });

  useBackendEvent('res_monitor', (p) => {
    const res = appStore.getState().res;
    appStore.setState({ res: { ...res, mem: p.mem_mb, cpu: p.cpu } });
  });

  useBackendEvent('cache_cleared', (r) => {
    clearProgress();
    clearPartsUI('select');
    clearPreview();
    switchTab('info');
    toast(translate('log.temp_cleared', { path: r.temp_dir }), 'success');
  });

  useBackendEvent('output_cleared', (r) => {
    clearProgress();
    toast(translate('log.output_cleared', { path: r.output_dir }), 'success');
  });

  useBackendEvent('log_cleared', (r) => {
    clearProgress();
    toast(translate('log.log_cleared', { count: r.count }), 'success');
  });

  /* ── 导出 / 保存合成图 ── */
  useBackendEvent('export_complete', (r) => {
    clearProgress();
    setStatus(translate('app.status.export_done', { name: r.name, count: r.count }), false);
    toast(translate('app.status.export_done', { name: r.name, count: r.count }), 'success');
    if (typeof r.export_count === 'number') setExportCount(r.export_count);
    offerOpen(
      translate('dialog.export_complete_title'),
      translate('dialog.export_complete_msg', {
        name: r.name,
        count: r.count,
        path: r.output_dir,
      }),
      r.output_dir,
    );
  });

  useBackendEvent('export_error', (r) => {
    clearProgress();
    setErrorStatus();
    setStatus(translate('app.status.export_done', { name: r.name, count: r.count || 0 }), false);
    toast(
      translate('dialog.export_complete_msg', {
        name: r.name,
        count: r.count || 0,
        path: r.output_dir || '',
      }) +
        '\n' +
        (r.message || ''),
      'error',
    );
    if (typeof r.export_count === 'number') setExportCount(r.export_count);
  });

  useBackendEvent('save_complete', (r) => {
    clearProgress();
    if (!r.ok) {
      toast(translate('dialog.save_error_msg', { msg: r.error }), 'error');
      return;
    }
    setStatus(translate('app.status.ready'), false);
    console.log(translate('log.js_composite_saved', { path: r.path }));
    toast(translate('dialog.save_success_msg', { path: r.path }), 'success');
    if (typeof r.export_count === 'number') setExportCount(r.export_count);
    // 打开输出目录：打开文件所在目录并在资源管理器中定位该文件（后端 open_path 对文件走 reveal）
    offerOpen(
      translate('dialog.save_success_title'),
      translate('dialog.save_success_msg', { path: r.path }),
      r.path || r.dir,
    );
  });

  /* ── 角色加载 / 分析 / 提取 ── */
  useBackendEvent('load_complete', handleLoadComplete);
  useBackendEvent('analyze_complete', handleAnalyzeComplete);
  useBackendEvent('analyze_error', handleAnalyzeError);
  useBackendEvent('data_ready', handleDataReady);
  useBackendEvent('data_error', handleDataError);
  useBackendEvent('thumbnails_ready', handleThumbnailsReady);

  /* ── 无组件精灵预览 ── */
  useBackendEvent('preview_ready', handlePreviewReady);
  useBackendEvent('preview_thumb', handlePreviewThumb);
  useBackendEvent('preview_thumbs_ready', handlePreviewThumbsReady);
  useBackendEvent('preview_error', handlePreviewError);

  /* ── 合成 / 部件放大预览 ── */
  useBackendEvent('composite_done', handleCompositeDone);
  useBackendEvent('part_preview_ready', handlePartPreviewReady);

  /* ── 背景素材 ── */
  useBackendEvent('background_progress', handleBackgroundProgress);
  useBackendEvent('background_complete', handleBackgroundComplete);

  /* ── 名片合成 ── */
  useBackendEvent('nameplate_assets', handleNameplateAssets);
  useBackendEvent('nameplate_rendered', handleNameplateRendered);
  useBackendEvent('nameplate_saved', handleNameplateSaved);

  /* ── 更新检查 ── */
  useBackendEvent('update_result', handleUpdateResult);
}
