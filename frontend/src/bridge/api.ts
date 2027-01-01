import type {
  ApiMethod,
  ApiSchema,
  AppearancePayload,
  GpuInfo,
  OpenFileOptions,
  PresetExportFileResult,
  PresetFileResult,
  SysInfo,
} from './types';

/** preload 的 window.pywebview.api（Proxy：任意方法名都返回 (...args) => Promise） */
export interface PyWebviewApi {
  [method: string]: (...args: unknown[]) => Promise<unknown>;
}

/** preload 暴露的 Electron 专属能力（window.__electron） */
export interface ElectronApi {
  openLogConsole(): Promise<Ok>;
  restart(): Promise<Ok>;
  sysInfo(): Promise<SysInfo>;
  gpuInfo(): Promise<GpuInfo | null>;
  getPathForFile(file: File): string;
  openFile(opts?: OpenFileOptions): Promise<string | null>;
  onMaximizedChanged(cb: (maximized: boolean) => void): void;
  taskbar: {
    progress(value: number): Promise<Ok>;
    flash(): Promise<Ok>;
  };
  preset: {
    importFile(): Promise<PresetFileResult>;
    exportFile(defaultName: string, text: string): Promise<PresetExportFileResult>;
  };
  logConsole: {
    onEvent(cb: (ev: unknown) => void): void;
    clear(): Promise<Ok>;
    save(text: string): Promise<{ ok: boolean; path?: string; error?: string; canceled?: boolean }>;
  };
  appearance: {
    broadcast(data: AppearancePayload): Promise<Ok>;
    onUpdate(cb: (data: AppearancePayload) => void): void;
  };
}

interface Ok {
  ok: boolean;
}

interface MceWindow extends Window {
  pywebview?: { api?: PyWebviewApi };
  __electron?: ElectronApi;
}

const mceWindow = (): MceWindow => window as unknown as MceWindow;

/** 是否存在 Electron preload 注入的桥（普通浏览器里打开 dev server 时为 false） */
export function hasBridge(): boolean {
  const w = mceWindow();
  return !!(w.pywebview && w.pywebview.api);
}

/** 类型化的后端 / 主进程调用：call('get_app_info')、call('set_theme', 'light') … */
export function call<K extends ApiMethod>(
  method: K,
  ...args: Parameters<ApiSchema[K]>
): ReturnType<ApiSchema[K]> {
  const api = mceWindow().pywebview?.api;
  if (!api) {
    return Promise.reject(new Error('bridge unavailable')) as ReturnType<ApiSchema[K]>;
  }
  return api[method](...args) as ReturnType<ApiSchema[K]>;
}

/** 尚未写入 ApiSchema 的方法（迁移过渡期使用；迁完后应替换为 call） */
export async function rawCall<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
  const api = mceWindow().pywebview?.api;
  if (!api) throw new Error('bridge unavailable');
  return (await api[method](...args)) as T;
}

/** Electron 专属能力（非 Electron 环境返回 null） */
export function electron(): ElectronApi | null {
  return mceWindow().__electron ?? null;
}
