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

/* ── 缩略图懒加载队列 ─────────────────────────────────────
   网格卡片进入视口后登记 id；前端按小批次调用 preview_thumbnails，
   后端串行执行（与预览/导出共用任务锁），因此发起用户任务前
   先暂停队列并等待当前缩略图批次结束，避免抢锁报「请等待当前任务」。 */

const THUMB_BATCH = 12;
const THUMB_MAX_SIDE = 320;
const THUMB_MAX_ATTEMPTS = 2;
const THUMB_CACHE_LIMIT = 600;
const THUMB_RETRY_DELAY = 800;
/** 单批缩略图任务的最长等待（毫秒）；超时按失败处理，避免后端异常时队列卡死 */
const THUMB_BATCH_TIMEOUT = 30000;
/** 用户任务等待当前缩略图批次的超时（毫秒） */
const THUMB_WAIT_TIMEOUT = 10000;

const thumbQueue: string[] = [];
const thumbAttempts = new Map<string, number>();
let thumbActive: string[] = [];
let thumbPaused = false;
let thumbRetryTimer: number | null = null;
let thumbWatchdog: number | null = null;
const thumbWaiters: Array<() => void> = [];

function resolveThumbWaiters(): void {
  while (thumbWaiters.length) thumbWaiters.shift()?.();
}

function markThumbsFailed(ids: string[]): void {
  if (!ids.length) return;
  const failed = new Set(backgroundsStore.getState().thumbFailed);
  ids.forEach((id) => failed.add(id));
  backgroundsStore.setState({ thumbFailed: failed });
}

/** 失败/被中断的缩略图重新入队，超过重试上限则标记为不可用；countAttempt=false 用于角色任务占用期间的无计数重试 */
function requeueThumbs(ids: string[], countAttempt = true): void {
  const failed: string[] = [];
  for (const id of ids) {
    const s = backgroundsStore.getState();
    if (s.thumbs[id] || s.thumbFailed.has(id)) continue;
    if (countAttempt) {
      const attempts = (thumbAttempts.get(id) || 0) + 1;
      thumbAttempts.set(id, attempts);
      if (attempts > THUMB_MAX_ATTEMPTS) {
        failed.push(id);
        continue;
      }
    }
    if (!thumbQueue.includes(id) && !thumbActive.includes(id)) thumbQueue.push(id);
  }
  markThumbsFailed(failed);
}

/** 登记一张卡片的缩略图请求（重复登记自动忽略；忙碌中先入队等待） */
export function requestThumb(id: string): void {
  const s = backgroundsStore.getState();
  if (s.thumbs[id] || s.thumbFailed.has(id)) return;
  if (thumbActive.includes(id) || thumbQueue.includes(id)) return;
  thumbQueue.push(id);
  scheduleThumbs();
}

function scheduleThumbRetry(): void {
  if (thumbPaused || thumbRetryTimer !== null) return;
  thumbRetryTimer = window.setTimeout(() => {
    thumbRetryTimer = null;
    scheduleThumbs();
  }, THUMB_RETRY_DELAY);
}

function scheduleThumbs(): void {
  if (thumbPaused || thumbActive.length || !thumbQueue.length) return;
  if (backgroundsStore.getState().busy || appStore.getState().loading) return;
  const ids: string[] = [];
  while (thumbQueue.length && ids.length < THUMB_BATCH) {
    const id = thumbQueue.shift() as string;
    const s = backgroundsStore.getState();
    if (s.thumbs[id] || s.thumbFailed.has(id) || thumbActive.includes(id)) continue;
    ids.push(id);
  }
  if (!ids.length) return;
  thumbActive = ids;
  if (thumbWatchdog !== null) window.clearTimeout(thumbWatchdog);
  thumbWatchdog = window.setTimeout(() => {
    thumbWatchdog = null;
    abortThumbBatch(ids, false);
  }, THUMB_BATCH_TIMEOUT);
  call('preview_thumbnails', ids, THUMB_MAX_SIDE)
    .then((result) => abortThumbBatch(ids, Boolean(result && result.ok)))
    .catch(() => abortThumbBatch(ids, false));
}

/** 后端未受理缩略图批次（通常被其他任务占用），整批重新排队稍后再试 */
function abortThumbBatch(ids: string[], accepted: boolean): void {
  if (accepted || thumbActive !== ids) return;
  if (thumbWatchdog !== null) {
    window.clearTimeout(thumbWatchdog);
    thumbWatchdog = null;
  }
  thumbActive = [];
  // 角色加载/提取占用后端时不消耗重试次数，等它结束后再继续
  requeueThumbs(ids, !appStore.getState().loading);
  resolveThumbWaiters();
  scheduleThumbRetry();
}

function clearThumbWatchdog(): void {
  if (thumbWatchdog !== null) {
    window.clearTimeout(thumbWatchdog);
    thumbWatchdog = null;
  }
}

function handleThumbnailComplete(result: BackgroundCompletePayload): void {
  const ids = thumbActive;
  thumbActive = [];
  clearThumbWatchdog();
  const s = backgroundsStore.getState();
  const thumbs = { ...s.thumbs };
  const failed = new Set(s.thumbFailed);
  for (const thumb of result.thumbnails || []) {
    if (thumb.id && thumb.data_url) thumbs[thumb.id] = thumb.data_url;
  }
  for (const e of result.errors || []) failed.add(e.id);

  const retry: string[] = [];
  for (const id of ids) {
    if (thumbs[id] || failed.has(id)) continue;
    if (result.cancelled || result.error) retry.push(id);
    else failed.add(id);
  }
  deleteOldThumbs(thumbs);
  backgroundsStore.setState({ thumbs, thumbFailed: failed });
  requeueThumbs(retry);
  resolveThumbWaiters();
  if (thumbPaused) return;
  if (retry.length) scheduleThumbRetry();
  else scheduleThumbs();
}

/** 控制前端缩略图缓存上限：超出后丢弃最早缓存的条目（离开视口后按需重新拉取） */
function deleteOldThumbs(thumbs: Record<string, string>): void {
  const keys = Object.keys(thumbs);
  for (let i = 0; i < keys.length - THUMB_CACHE_LIMIT; i++) delete thumbs[keys[i]];
}

/** 暂停缩略图队列并等待当前批次结束（用户任务开始前调用） */
function waitThumbIdle(): Promise<void> {
  thumbPaused = true;
  if (thumbRetryTimer !== null) {
    window.clearTimeout(thumbRetryTimer);
    thumbRetryTimer = null;
  }
  if (!thumbActive.length) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let timer = 0;
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    timer = window.setTimeout(() => {
      const index = thumbWaiters.indexOf(done);
      if (index >= 0) thumbWaiters.splice(index, 1);
      resolve();
    }, THUMB_WAIT_TIMEOUT);
    thumbWaiters.push(done);
  });
}

function resumeThumbs(): void {
  thumbPaused = false;
  scheduleThumbs();
}

function resetThumbs(): void {
  thumbQueue.length = 0;
  thumbAttempts.clear();
  thumbActive = [];
  clearThumbWatchdog();
  if (thumbRetryTimer !== null) {
    window.clearTimeout(thumbRetryTimer);
    thumbRetryTimer = null;
  }
  resolveThumbWaiters();
  const epoch = backgroundsStore.getState().thumbEpoch + 1;
  backgroundsStore.setState({ thumbs: {}, thumbFailed: new Set<string>(), thumbEpoch: epoch });
}

/* ── 任务控制 ─────────────────────────────────────────── */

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
  await waitThumbIdle();
  try {
    const result = (await request()) as { ok?: boolean; error?: string } | null | undefined;
    if (!result || !result.ok) throw new Error((result && result.error) || translate('background.failed'));
  } catch (error) {
    setBusy(false);
    setStatus(translate('background.failed'));
    toast(String((error as Error).message || error), 'error');
    resumeThumbs();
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

/* ── 多选操作 ─────────────────────────────────────────── */

/** Shift 连选的起点（最近一次普通勾选/取消勾选的素材） */
let selectionAnchor: string | null = null;

export function toggleBackgroundSelected(id: string, checked: boolean): void {
  const s = backgroundsStore.getState();
  const next = new Set(s.selected);
  if (checked) next.add(id);
  else next.delete(id);
  selectionAnchor = id;
  backgroundsStore.setState({ selected: next });
}

export function selectBackgrounds(ids: string[]): void {
  if (!ids.length) return;
  const s = backgroundsStore.getState();
  const next = new Set(s.selected);
  ids.forEach((id) => next.add(id));
  backgroundsStore.setState({ selected: next });
}

/** Shift 连选：把起点到目标之间的可见项统一设为 checked（起点不在可见列表时退化为单项切换） */
export function selectBackgroundRange(targetId: string, checked: boolean, visibleIds: string[]): void {
  const start = selectionAnchor ? visibleIds.indexOf(selectionAnchor) : -1;
  const end = visibleIds.indexOf(targetId);
  if (start < 0 || end < 0) {
    toggleBackgroundSelected(targetId, checked);
    return;
  }
  const [lo, hi] = start <= end ? [start, end] : [end, start];
  const next = new Set(backgroundsStore.getState().selected);
  for (let i = lo; i <= hi; i++) {
    if (checked) next.add(visibleIds[i]);
    else next.delete(visibleIds[i]);
  }
  backgroundsStore.setState({ selected: next });
}

/** 反选当前可见列表 */
export function invertBackgroundSelection(visibleIds: string[]): void {
  const next = new Set(backgroundsStore.getState().selected);
  for (const id of visibleIds) {
    if (next.has(id)) next.delete(id);
    else next.add(id);
  }
  backgroundsStore.setState({ selected: next });
}

export function clearBackgroundSelection(): void {
  selectionAnchor = null;
  if (backgroundsStore.getState().selected.size === 0) return;
  backgroundsStore.setState({ selected: new Set<string>() });
}

export function setBackgroundCategory(category: string): void {
  backgroundsStore.setState({ category });
}

export function setOnlySelected(onlySelected: boolean): void {
  backgroundsStore.setState({ onlySelected });
}

/* ── 事件处理 ─────────────────────────────────────────── */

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

export function handleBackgroundProgress(p: BackgroundProgressPayload): void {
  if (!backgroundsStore.getState().busy) return;
  showProgress({ current: p.current, total: p.total, phase: 'background' });
}

export function handleBackgroundComplete(result: BackgroundCompletePayload): void {
  if (result.operation === 'thumbnails') {
    handleThumbnailComplete(result);
    return;
  }
  setBusy(false);
  try {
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
      selectionAnchor = null;
      resetThumbs();
      backgroundsStore.setState({
        bundles,
        selected: new Set<string>(),
        category: bundles.some((item) => item.group === 'mainbackground') ? 'mainbackground' : '',
        preview: null,
        directory: result.directory || '',
        onlySelected: false,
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
  } finally {
    resumeThumbs();
  }
}
