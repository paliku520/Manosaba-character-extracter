import { call } from '../../bridge/api';
import type { PartPreviewReadyPayload } from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import { lightboxStore, type LightboxKind, type LightboxState } from '../../store/lightboxStore';
import { partsStore } from '../../store/partsStore';
import { charlistStore } from '../../store/charlistStore';
import { toast } from '../../components/toast/toastStore';

let seq = 0;
let closingTimer: number | null = null;

export function openLightbox(opts: { src?: string | null; kind?: LightboxKind; name?: string | null }): void {
  const src = opts.src ?? null;
  const kind = opts.kind ?? 'image';
  const name = opts.name ?? null;
  if (closingTimer !== null) {
    window.clearTimeout(closingTimer);
    closingTimer = null;
  }
  const id = ++seq;
  const lb: LightboxState = {
    id,
    kind,
    src,
    name,
    scale: 1,
    fit: 1,
    dx: 0,
    dy: 0,
    moved: false,
    loaded: false,
    closing: false,
  };
  lightboxStore.setState({ lb });
}

export function patchLightbox(patch: Partial<LightboxState>): void {
  const lb = lightboxStore.getState().lb;
  if (!lb) return;
  lightboxStore.setState({ lb: { ...lb, ...patch } });
}

export function closeLightbox(): void {
  const lb = lightboxStore.getState().lb;
  if (!lb || lb.closing) return;
  const id = lb.id;
  lightboxStore.setState({ lb: { ...lb, closing: true } });
  if (closingTimer !== null) window.clearTimeout(closingTimer);
  closingTimer = window.setTimeout(() => {
    closingTimer = null;
    const cur = lightboxStore.getState().lb;
    if (cur && cur.id === id) lightboxStore.setState({ lb: null });
  }, 220);
}

/** 立即卸载查看器（不等待淡出，用于重复打开前清理） */
export function clearLightboxNow(): void {
  if (closingTimer !== null) {
    window.clearTimeout(closingTimer);
    closingTimer = null;
  }
  if (lightboxStore.getState().lb) lightboxStore.setState({ lb: null });
}

/** 打开当前合成图的放大预览（右键预览区） */
export function openPreviewLightbox(): void {
  const url = partsStore.getState().preview.dataUrl;
  if (!url) return;
  openLightbox({ src: url, kind: 'composite' });
}

/** 部件放大预览：先开叠加层显示“生成中”，后端用合成逻辑把该部件画在其真实位置 */
export function openPartLightbox(name: string): void {
  if (partsStore.getState().spear.active) return;
  openLightbox({ src: null, kind: 'part' });
  void call('preview_part', name);
}

/** part_preview_ready 事件处理 */
export function handlePartPreviewReady(r: PartPreviewReadyPayload): void {
  const lb = lightboxStore.getState().lb;
  if (!lb || lb.kind !== 'part') return;
  if (!r || !r.ok) {
    closeLightbox();
    toast(translate('dialog.composite_error_msg', { msg: (r && r.error) || '' }), 'error');
    return;
  }
  if (!r.data_url) return;
  patchLightbox({ src: r.data_url, loaded: false });
}

/** 查看器内的「导出」按来源分发：合成预览 → 保存合成图；无组件精灵预览 → 导出当前这张精灵 */
export function exportFromLightbox(): void {
  const lb = lightboxStore.getState().lb;
  if (!lb) return;
  const kind = lb.kind;
  if (kind === 'sprite') {
    const name = lb.name;
    closeLightbox();
    const current = charlistStore.getState().currentName;
    if (name && current) void call('export_preview', current, [name]);
    return;
  }
  closeLightbox();
  if (kind === 'composite' && partsStore.getState().characterData) void call('save_composite');
}
