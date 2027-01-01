import { call } from '../../bridge/api';
import type {
  BackgroundCompletePayload,
  BackgroundError,
  BackgroundProgressPayload,
} from '../../bridge/types';
import { hasTranslation, translate } from '../../i18n/i18n';
import {
  appStore,
  clearProgress,
  setBackgroundBusy,
  setExportCount,
  setStatus,
  showProgress,
} from '../../store/appStore';
import { backgroundsStore } from '../../store/backgroundsStore';
import { showModal } from '../../components/modal/modalStore';
import { offerOpen } from '../../components/modal/offerOpen';
import { toast } from '../../components/toast/toastStore';

/** 素材分类显示名（i18n 缺失时回退为原始分类键） */
export function groupLabel(group: string): string {
  const key = 'background.groups.' + group;
  return hasTranslation(key) ? translate(key) : group;
}

function setBusy(busy: boolean): void {
  backgroundsStore.setState({ busy });
  setBackgroundBusy(busy);
  // 角色导航/加载共用全局状态栏与进度区
  if (busy) showProgress({ current: 0, total: 1, phase: 'background' });
  else clearProgress();
}

async function startJob(
  operation: 'scan' | 'preview' | 'export' | 'prewarm',
  request: () => Promise<unknown>,
): Promise<void> {
  if (backgroundsStore.getState().busy || appStore.getState().loading) {
    toast(translate('background.busy'), 'warning');
    return;
  }
  setBusy(true);
  setStatus(translate('background.' + operation + '_progress'), true);
  try {
    const result = (await request()) as { ok?: boolean; error?: string } | null | undefined;
    if (!result || !result.ok) throw new Error((result && result.error) || translate('background.failed'));
  } catch (error) {
    setBusy(false);
    setStatus(translate('background.failed'));
    toast(String((error as Error).message || error), 'error');
  }
}

export async function loadBackgroundsDialog(): Promise<void> {
  if (backgroundsStore.getState().busy || appStore.getState().loading) {
    toast(translate('background.busy'), 'warning');
    return;
  }
  const path = await call('select_directory');
  if (path) await startJob('scan', () => call('load_backgrounds', path));
}

export function loadBackgroundDirectory(path: string): Promise<void> {
  return startJob('scan', () => call('load_backgrounds', path));
}

export function prewarmBackgrounds(): Promise<void> {
  return startJob('prewarm', () => call('prewarm_backgrounds'));
}

export function exportBackgrounds(): Promise<void> {
  const ids = Array.from(backgroundsStore.getState().selected);
  return startJob('export', () => call('export_backgrounds', ids));
}

export function previewBackground(id: string): void {
  if (backgroundsStore.getState().busy) return;
  void startJob('preview', () => call('preview_background', id));
}

/** 取消当前背景任务；返回 false 表示调用失败（调用方恢复取消按钮可用） */
export async function cancelBackgrounds(): Promise<boolean> {
  try {
    await call('cancel_backgrounds');
    return true;
  } catch (error) {
    toast(String(error), 'error');
    return false;
  }
}

export function toggleBackgroundSelected(id: string, checked: boolean): void {
  const s = backgroundsStore.getState();
  const next = new Set(s.selected);
  if (checked) next.add(id);
  else next.delete(id);
  backgroundsStore.setState({ selected: next });
}

export function selectBackgrounds(ids: string[]): void {
  const s = backgroundsStore.getState();
  const next = new Set(s.selected);
  ids.forEach((id) => next.add(id));
  backgroundsStore.setState({ selected: next });
}

export function clearBackgroundSelection(): void {
  if (backgroundsStore.getState().selected.size === 0) return;
  backgroundsStore.setState({ selected: new Set<string>() });
}

export function setBackgroundCategory(category: string): void {
  backgroundsStore.setState({ category });
}

function showBackgroundErrors(errors: BackgroundError[] | undefined): void {
  if (!errors || !errors.length) return;
  showModal({
    title: translate('background.errors', { count: errors.length }),
    body: (
      <div className="desc background-errors">
        {errors.map((e) => e.id + ': ' + e.message).join('\n')}
      </div>
    ),
    footer: ({ close }) => (
      <button className="btn sm primary" type="button" onClick={close}>
        {translate('dialog.ok')}
      </button>
    ),
  });
}

/* ── 后端事件处理 ─────────────────────────────────────── */

export function handleBackgroundProgress(p: BackgroundProgressPayload): void {
  if (!backgroundsStore.getState().busy) return;
  showProgress({ current: p.current, total: p.total, phase: 'background' });
}

export function handleBackgroundComplete(result: BackgroundCompletePayload): void {
  setBusy(false);
  if (result.cancelled) {
    setStatus(translate('app.status.cancelled'), false);
    toast(translate('background.cancelled'), 'info');
    return;
  }
  if (result.error) {
    setStatus(translate('background.failed'));
    toast(result.error, 'error');
    return;
  }

  const op = result.operation;
  if (op === 'scan') {
    const bundles = result.bundles || [];
    backgroundsStore.setState({
      bundles,
      selected: new Set<string>(),
      category: bundles.some((item) => item.group === 'mainbackground') ? 'mainbackground' : '',
      preview: null,
      directory: result.directory || '',
    });
    setStatus(translate('background.loaded', { count: result.count || 0 }), false);
    showBackgroundErrors(result.errors);
  } else if (op === 'preview') {
    backgroundsStore.setState({
      preview: {
        id: result.id || '',
        name: result.name || '',
        size: result.size || [0, 0],
        count: result.count ?? 0,
        data_url: result.data_url || '',
      },
    });
    setStatus(translate('app.status.ready'), false);
  } else if (op === 'export') {
    if (typeof result.export_count === 'number') setExportCount(result.export_count);
    const message = translate('background.export_done', { count: result.count || 0 });
    setStatus(message);
    toast(message, result.errors && result.errors.length ? 'warning' : 'success');
    showBackgroundErrors(result.errors);
    if (result.count && !(result.errors && result.errors.length)) {
      offerOpen(translate('background.export'), message, result.output_dir);
    }
  } else if (op === 'prewarm') {
    const message = translate('background.prewarm_done', {
      count: result.count || 0,
      total: result.total || 0,
    });
    setStatus(message);
    toast(message, result.errors && result.errors.length ? 'warning' : 'success');
    showBackgroundErrors(result.errors);
  }
}
