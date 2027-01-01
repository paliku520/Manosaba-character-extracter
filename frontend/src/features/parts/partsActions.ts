import { call, electron } from '../../bridge/api';
import type {
  CompositeDonePayload,
  PreviewErrorPayload,
  PreviewReadyPayload,
  PreviewThumbPayload,
  PreviewThumbsReadyPayload,
} from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import {
  clearProgress,
  setAppInfoFields,
  setAppLoading,
  setAppPreviewMode,
  setErrorStatus,
  setStatus,
  switchTab,
} from '../../store/appStore';
import { partsStore, emptyPreview, resetPartsPatch, type SketchAlign } from '../../store/partsStore';
import { charDisplayName, charlistStore } from '../../store/charlistStore';
import { toast } from '../../components/toast/toastStore';
import { isExcludedClipMask, SPEAR_PARTS } from './partUtils';
import { clearLightboxNow, closeLightbox } from '../preview/lightboxActions';

/* ── 预览防抖计时器（模块级，与旧版 App.previewTimer 等价）── */

let previewTimer: number | null = null;

export function cancelScheduledPreview(): void {
  if (previewTimer !== null) {
    window.clearTimeout(previewTimer);
    previewTimer = null;
  }
}

/* ── Anan 素描本文本参数 ───────────────────────────────── */

/** 仅 Anan 角色，且选中 Arms01/Arms02 其中之一（拿素描本的手臂变体）时启用 */
export function isAnanSketchMode(): boolean {
  const s = partsStore.getState();
  if (!s.characterData) return false;
  const isAnan =
    charlistStore.getState().currentName === 'anan' || (s.characterData.name || '') === 'anan';
  if (!isAnan) return false;
  const arms = ['Arms01', 'Arms02'].filter((n) => s.selected.has(n));
  return arms.length === 1;
}

function sketchTextArg(): string {
  return isAnanSketchMode() ? (partsStore.getState().sketchText || '').trim() : '';
}
function sketchSizeArg(): number {
  return isAnanSketchMode() ? (partsStore.getState().sketchSize || 56) : 56;
}
function sketchAlignArg(): string {
  return isAnanSketchMode() ? (partsStore.getState().sketchAlign || 'center') : 'center';
}
export function sketchArgs(): [string, number, string] {
  return [sketchTextArg(), sketchSizeArg(), sketchAlignArg()];
}

/* ── 合成触发 ─────────────────────────────────────────── */

export function schedulePreview(): void {
  cancelScheduledPreview();
  previewTimer = window.setTimeout(() => {
    previewTimer = null;
    const s = partsStore.getState();
    if (!s.characterData || s.selected.size === 0) return;
    void call('composite', Array.from(s.selected), ...sketchArgs());
  }, 500);
}

export function doComposite(): void {
  const s = partsStore.getState();
  if (!s.characterData) return;
  if (s.selected.size === 0) {
    toast(translate('parts.no_selection_hint'), 'warning');
    return;
  }
  // 手动“生成合成图像”：取消待执行的自动更新防抖，立即按最新选择合成
  cancelScheduledPreview();
  console.log(translate('log.js_composite_start', { count: s.selected.size }));
  void call('composite', Array.from(s.selected), ...sketchArgs());
}

/** composite_done 事件处理 */
export function handleCompositeDone(r: CompositeDonePayload): void {
  clearProgress();
  if (!r.ok) {
    if (r.error && r.error !== 'no_data' && r.error !== 'empty') {
      toast(translate('dialog.composite_error_msg', { msg: r.error }), 'error');
    }
    return;
  }
  const prev = partsStore.getState().preview;
  partsStore.setState({
    preview: { ...prev, dataUrl: r.data_url ?? null, size: r.size ?? null },
  });
  setStatus(translate('app.status.composite_done'));
  // 长矛彩蛋：合成完成才允许点击预览中的人物结束
  const spear = partsStore.getState().spear;
  if (spear.active) partsStore.setState({ spear: { ...spear, previewReady: true } });
}

/* ── 清空预览 / 部件页复位 ─────────────────────────────── */

export function clearPreview(): void {
  closeLightbox(); // 预览已清空：同步收起放大叠加层
  partsStore.setState({ preview: emptyPreview() });
}

/** 清空部件页 UI（切换角色 / 清空缓存）：占位提示 select 或 loading */
export function clearPartsUI(placeholder: 'select' | 'loading' = 'select'): void {
  spearTeardown();
  cancelScheduledPreview();
  partsStore.setState(resetPartsPatch(placeholder));
}

/* ── 部件选择 ─────────────────────────────────────────── */

export function selectPart(name: string, checked: boolean): void {
  const s = partsStore.getState();
  if (s.spear.active) return; // 长矛彩蛋锁定期间禁止改选部件
  const next = new Set(s.selected);
  if (checked) next.add(name);
  else next.delete(name);
  partsStore.setState({ selected: next });
  const total = s.characterData ? s.characterData.transform_data.length : 0;
  console.log(translate('log.js_selected', { count: next.size, total }));
  if (s.autoUpdate) schedulePreview();
}

export function selectAll(checked: boolean): void {
  const s = partsStore.getState();
  if (s.spear.active) return;
  if (!s.characterData) return;
  const next = new Set<string>();
  if (checked) s.characterData.transform_data.forEach((p) => next.add(p.name));
  partsStore.setState({ selected: next });
  console.log(
    translate('log.js_selected', { count: next.size, total: s.characterData.transform_data.length }),
  );
  if (s.autoUpdate && checked) schedulePreview();
}

export function deselectGroup(category: string): void {
  const s = partsStore.getState();
  if (s.spear.active) return;
  if (!s.characterData) return;
  const next = new Set(s.selected);
  let removed = 0;
  s.characterData.transform_data.forEach((p) => {
    if (p.category === category && next.delete(p.name)) removed++;
  });
  if (removed > 0) {
    partsStore.setState({ selected: next });
    console.log(
      translate('log.js_selected', { count: next.size, total: s.characterData.transform_data.length }),
    );
    if (s.autoUpdate) schedulePreview();
  }
}

/** 快速勾选 ClippingMask 部件：用后端 mask_mapping 权威的 masked 列表（仅追加，不清除现有选择） */
export function selectClipMaskParts(): void {
  const s = partsStore.getState();
  if (s.spear.active) return;
  if (!s.characterData) return;
  const list = s.characterData.clipping_mask_parts || [];
  const next = new Set(s.selected);
  let added = 0;
  list.forEach((name) => {
    if (isExcludedClipMask(name)) return;
    if (!next.has(name)) added++;
    next.add(name);
  });
  if (added === 0) return;
  partsStore.setState({ selected: next });
  console.log(
    translate('log.js_selected', { count: next.size, total: s.characterData.transform_data.length }),
  );
  if (s.autoUpdate) schedulePreview();
  toast(translate('parts.clip_selected', { count: added }), 'success');
}

export function toggleGroup(category: string): void {
  const s = partsStore.getState();
  partsStore.setState({
    collapsedGroups: { ...s.collapsedGroups, [category]: !s.collapsedGroups[category] },
  });
}

export function setPartsSearch(q: string): void {
  partsStore.setState({ search: q });
}

export function setAutoUpdate(v: boolean): void {
  partsStore.setState({ autoUpdate: v });
  if (v && partsStore.getState().selected.size > 0) schedulePreview();
}

/* ── 素描本文本 ───────────────────────────────────────── */

export function setSketchText(text: string): void {
  partsStore.setState({ sketchText: text });
  if (isAnanSketchMode() && partsStore.getState().selected.size > 0) schedulePreview();
}

export function setSketchSize(size: number): void {
  partsStore.setState({ sketchSize: size });
  if (isAnanSketchMode() && partsStore.getState().selected.size > 0) schedulePreview();
}

export function setSketchAlign(align: SketchAlign): void {
  partsStore.setState({ sketchAlign: align });
  if (isAnanSketchMode() && partsStore.getState().selected.size > 0) schedulePreview();
}

/* ── 预览画质（设置同款接口；两处入口的 onApply 由调用方执行）── */

export async function persistPreviewQuality(quality: number): Promise<void> {
  const r = await call('set_preview_quality', quality);
  setAppInfoFields({ preview_quality: r.preview_quality });
}

/* ── 无组件精灵预览模式 ────────────────────────────────── */

export function enterPreviewMode(name: string): void {
  partsStore.setState({
    previewMode: true,
    previewData: [],
    previewThumbs: {},
    previewThumbDims: {},
    previewSel: new Set<string>(),
    spriteProgress: { visible: false, pct: 0 },
    placeholder: 'none',
  });
  setAppPreviewMode(true);
  setAppLoading(true); // 预览提取进行中：期间再次点击会先确认取消
  void call('preview_bundle', name);
}

export function showSpritePreviewProgress(p: { current: number; total: number }): void {
  const pct = p && p.total > 0 ? Math.round((p.current / p.total) * 100) : 0;
  partsStore.setState({ spriteProgress: { visible: true, pct } });
  void electron()?.taskbar.progress(pct / 100);
}

export function hideSpritePreviewProgress(): void {
  const sp = partsStore.getState().spriteProgress;
  if (!sp.visible) return;
  partsStore.setState({ spriteProgress: { visible: false, pct: 0 } });
  void electron()?.taskbar.flash();
}

export function togglePreviewSel(name: string): void {
  const s = partsStore.getState();
  const next = new Set(s.previewSel);
  if (next.has(name)) next.delete(name);
  else next.add(name);
  partsStore.setState({ previewSel: next });
}

export function previewSelectAll(): void {
  const s = partsStore.getState();
  partsStore.setState({ previewSel: new Set(s.previewData.map((x) => x.name)) });
}

export function previewClearSel(): void {
  partsStore.setState({ previewSel: new Set<string>() });
}

export function setPreviewThumbDim(name: string, w: number, h: number): void {
  const s = partsStore.getState();
  if (!w) return;
  if (s.previewThumbDims[name] && s.previewThumbDims[name][0] === w && s.previewThumbDims[name][1] === h) return;
  partsStore.setState({ previewThumbDims: { ...s.previewThumbDims, [name]: [w, h] } });
}

/** preview_ready 事件处理 */
export function handlePreviewReady(d: PreviewReadyPayload): void {
  clearProgress();
  console.log(translate('log.preview_ready', { name: d.name, count: d.count }));
  partsStore.setState({
    previewMode: true,
    previewData: d.sprites || [],
    previewThumbs: {},
    previewThumbDims: {},
    previewSel: new Set<string>(),
    characterData: null,
    spriteProgress: { visible: true, pct: 0 },
  });
  setAppPreviewMode(true);
  setStatus(translate('app.status.extract_done', { name: d.name, count: d.count }));
  toast(translate('app.status.extract_done', { name: d.name, count: d.count }), 'success');
  switchTab('parts');
  showSpritePreviewProgress({ current: 0, total: 1 });
  void call('get_preview_thumbnails');
}

/** preview_thumb 事件处理（流式填充单张缩略图） */
export function handlePreviewThumb(d: PreviewThumbPayload): void {
  if (!d || !d.name || !d.data_url) return;
  const s = partsStore.getState();
  partsStore.setState({ previewThumbs: { ...s.previewThumbs, [d.name]: d.data_url } });
}

/** preview_thumbs_ready 事件处理 */
export function handlePreviewThumbsReady(_d: PreviewThumbsReadyPayload): void {
  clearProgress();
  hideSpritePreviewProgress();
  const name = charDisplayName(charlistStore.getState().currentName || '');
  const count = partsStore.getState().previewData.length;
  setStatus(translate('app.status.extract_done', { name, count }), false);
  toast(translate('log.preview_ready', { name, count }), 'success');
}

/** preview_error 事件处理（旧版未处理；补上避免加载失败后界面卡在提取态） */
export function handlePreviewError(r: PreviewErrorPayload): void {
  clearProgress();
  setErrorStatus();
  setStatus(translate('app.status.analyze_failed'));
  toast(translate('dialog.process_error_msg', { msg: (r && r.message) || '' }), 'error');
  partsStore.setState({
    previewMode: false,
    previewData: [],
    previewThumbs: {},
    previewThumbDims: {},
    previewSel: new Set<string>(),
    spriteProgress: { visible: false, pct: 0 },
    placeholder: 'select',
  });
  setAppPreviewMode(false);
}

/* ── noah 长矛彩蛋（右键侧边栏 leia 触发；锁定界面并强制选择指定组件）── */

export function spearEasterAvailable(): boolean {
  const s = partsStore.getState();
  return (
    !!s.characterData &&
    charlistStore.getState().currentName === 'noah' &&
    !s.previewMode &&
    !s.spear.active
  );
}

export function startSpearEaster(): void {
  if (!spearEasterAvailable()) return;
  partsStore.setState({ spear: { active: true, previewReady: false } });
  // 光标变为长矛（body.spear-lock 全局强制，热点在矛尖 1,2）
  document.body.classList.add('spear-lock');
  // 锁定在 noah 组件选择界面
  switchTab('parts');
  const s = partsStore.getState();
  const next = new Set<string>();
  (s.characterData?.transform_data ?? []).forEach((p) => {
    if (SPEAR_PARTS.includes(p.name)) next.add(p.name);
  });
  partsStore.setState({ selected: next });
  // 立即生成人物预览（供用户点击结束彩蛋）
  if (next.size > 0) void call('composite', Array.from(next), ...sketchArgs());
}

export function finishSpearEaster(): void {
  if (!partsStore.getState().spear.active) return;
  const audio = new Audio('assets/EasterEgg/simple_spear/balloon_pop.ogg');
  audio.volume = 1;
  void audio.play().catch(() => {});
  clearPreview();
  partsStore.setState({ selected: new Set<string>(), spear: { active: false, previewReady: false } });
  document.body.classList.remove('spear-lock');
}

/** 防御性解除（切换角色 / 清缓存等场景） */
export function spearTeardown(): void {
  const spear = partsStore.getState().spear;
  if (spear.active || spear.previewReady) {
    partsStore.setState({ spear: { active: false, previewReady: false } });
  }
  document.body.classList.remove('spear-lock');
}

/** 立即收起放大查看器（不等待淡出） */
export function clearLightbox(): void {
  clearLightboxNow();
}
