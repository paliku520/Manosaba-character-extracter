import { createStore } from './createStore';
import { call, electron } from '../bridge/api';
import type { AppInfo, ProgressPayload, Theme } from '../bridge/types';
import { partsStore } from './partsStore';

export type TabId = 'info' | 'parts' | 'hierarchy' | 'backgrounds' | 'about';
export const TAB_IDS: readonly TabId[] = ['info', 'parts', 'hierarchy', 'backgrounds', 'about'];

export type BootPhase = 'loading' | 'ready' | 'no-bridge' | 'error';
export type SplashPhase = 'visible' | 'hiding' | 'gone';

export interface StatusState {
  text: string;
  busy: boolean;
  error: boolean;
}

export interface ProgressState {
  visible: boolean;
  pct: number;
  /** 后端进度阶段：load / extract / export / composite / preview / preview_thumbs … */
  phase: string;
}

export interface ResState {
  mem: number;
  cpu: number;
  fps: number;
  winWidth: number;
  winHeight: number;
}

/**
 * 应用外壳状态（对应旧版 core.js 的 App 全局对象中与外壳相关的部分）。
 * 角色列表 / 部件 / 预览 / 背景 / 名片等领域状态在各自迁移时新增独立 store。
 */
export interface AppShellState {
  boot: BootPhase;
  bootError: string;
  splash: SplashPhase;
  splashPct: number;
  info: AppInfo | null;
  theme: Theme;
  accent: string;
  disableAnimations: boolean;
  activeTab: TabId;
  status: StatusState;
  progress: ProgressState;
  /** 有后端进度任务进行中（旧版 App.loading） */
  loading: boolean;
  maximized: boolean;
  debug: boolean;
  res: ResState;
  /** 无组件精灵预览模式（清除缓存时保留 preview 缓存） */
  previewMode: boolean;
  /** 累计导出计数（后端 settings.json 权威值，事件回传更新） */
  exportCount: number;
  /** 背景素材任务进行中（共用状态栏/进度，期间禁止发起角色/缓存操作） */
  backgroundBusy: boolean;
}

const initialState: AppShellState = {
  boot: 'loading',
  bootError: '',
  splash: 'visible',
  splashPct: 0,
  info: null,
  theme: 'dark',
  accent: 'default',
  disableAnimations: false,
  activeTab: 'info',
  status: { text: '', busy: false, error: false },
  progress: { visible: false, pct: 0, phase: '' },
  loading: false,
  maximized: false,
  debug: false,
  res: { mem: 0, cpu: 0, fps: 0, winWidth: 0, winHeight: 0 },
  previewMode: false,
  exportCount: 0,
  backgroundBusy: false,
};

export const appStore = createStore<AppShellState>(initialState);

/* ── 启动 / Splash ───────────────────────────────────── */

export function setSplashPct(pct: number): void {
  appStore.setState({ splashPct: Math.min(100, Math.max(0, pct)) });
}

/* ── 状态栏 ──────────────────────────────────────────── */

export function setStatus(text: string, busy = false): void {
  appStore.setState({ status: { text: text || '', busy: !!busy, error: false } });
}

export function setErrorStatus(): void {
  const s = appStore.getState().status;
  appStore.setState({ status: { ...s, error: true } });
}

/* ── 进度条 / 任务栏进度 ─────────────────────────────── */

export function showProgress(p: ProgressPayload): void {
  const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 0;
  const phase = p.phase ?? '';
  appStore.setState({ loading: true, progress: { visible: true, pct, phase } });
  // 合成（composite）不反映到任务栏
  if (phase !== 'composite') void electron()?.taskbar.progress(pct / 100);
}

export function clearProgress(): void {
  const { progress } = appStore.getState();
  appStore.setState({ loading: false, progress: { visible: false, pct: 0, phase: '' } });
  // 读条完成后任务栏闪烁（无读条时不会触发；合成不闪烁）
  if (progress.visible && progress.phase !== 'composite') void electron()?.taskbar.flash();
}

/* ── 标签页 ──────────────────────────────────────────── */

export function switchTab(tab: TabId): void {
  // 长矛彩蛋锁定期间：只能停留在组件选择界面（允许回到 parts，禁止离开）
  if (partsStore.getState().spear.active && tab !== 'parts') return;
  if (appStore.getState().activeTab === tab) return;
  appStore.setState({ activeTab: tab });
}

/* ── AppInfo / 任务状态辅助更新 ───────────────────────── */

export function setAppInfoFields(patch: Partial<AppInfo>): void {
  const info = appStore.getState().info;
  if (!info) return;
  appStore.setState({ info: { ...info, ...patch } });
}

export function setExportCount(count: number): void {
  if (typeof count === 'number' && isFinite(count)) appStore.setState({ exportCount: count });
}

export function setAppLoading(loading: boolean): void {
  if (appStore.getState().loading === loading) return;
  appStore.setState({ loading });
}

export function setBackgroundBusy(busy: boolean): void {
  if (appStore.getState().backgroundBusy === busy) return;
  appStore.setState({ backgroundBusy: busy });
}

export function setDebugMode(debug: boolean): void {
  if (appStore.getState().debug === debug) return;
  appStore.setState({ debug });
}

export function setAppPreviewMode(previewMode: boolean): void {
  if (appStore.getState().previewMode === previewMode) return;
  appStore.setState({ previewMode });
}

/* ── 窗口最大化 ──────────────────────────────────────── */

export function setMaximized(maximized: boolean): void {
  const next = !!maximized;
  if (appStore.getState().maximized === next) return;
  appStore.setState({ maximized: next });
}

/* ── 外观：主题 / 主题色 / 动画（settings.json 为唯一权威） ── */

export function applyThemeToDom(theme: Theme, accent: string): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = accent || 'default';
}

export function applyAnimationsToDom(disable: boolean): void {
  document.body.classList.toggle('no-anim', !!disable);
}

/** 广播外观给其它窗口（日志控制台等子窗口）立即应用；非 Electron 环境静默跳过 */
export function broadcastAppearance(): void {
  const { theme, accent, disableAnimations, info } = appStore.getState();
  const appearance = electron()?.appearance;
  if (!appearance) return;
  void appearance.broadcast({
    theme,
    accent,
    lang: info?.current_lang,
    disableAnimations,
  });
}

/** 应用外观到状态 + DOM + 广播（不负责持久化；持久化由调用方调用后端 set_* 接口） */
export function applyAppearance(theme: Theme, accent: string): void {
  appStore.setState({ theme, accent });
  applyThemeToDom(theme, accent);
  broadcastAppearance();
}

/** 应用禁用界面动画（纯前端 CSS，立即生效） */
export function applyAnimations(disable: boolean): void {
  appStore.setState({ disableAnimations: !!disable });
  applyAnimationsToDom(!!disable);
  broadcastAppearance();
}

/** 切换主题并持久化（供设置面板使用） */
export async function persistTheme(theme: Theme): Promise<void> {
  applyAppearance(theme, appStore.getState().accent);
  await call('set_theme', theme);
}

/** 切换主题色并持久化（供设置面板使用） */
export async function persistAccent(accent: string): Promise<void> {
  applyAppearance(appStore.getState().theme, accent);
  await call('set_accent', accent);
}
