/**
 * 后端 / Electron 桥接类型定义。
 *
 * 数据来源：
 *  - Python 后端 `run.py` 的 `JsApi`（经 backend.py stdio JSON-RPC 暴露）
 *  - Electron preload 的 MAIN_ONLY 白名单（窗口控制 / 对话框，主进程直接处理）
 *  - preload 暴露的 `window.__electron`（日志控制台、任务栏、预设文件、系统信息等）
 *
 * 迁移约定：新迁移一个模块时，把该模块用到的后端方法补进 `ApiSchema`、把事件补进
 * `BackendEvents`，保持类型完整，不要退回到 any。
 */

export type Theme = 'dark' | 'light';

/* ── get_app_info 返回值 ─────────────────────────────── */

export interface AppInfo {
  version: string;
  langs: string[];
  current_lang: string;
  mode: string;
  modes: string[];
  lang_names: Record<string, string>;
  translations: Record<string, string>;
  output_dir: string;
  bundle_count: number;
  frozen: boolean;
  theme: Theme;
  accent: string;
  export_count: number;
  show_original_name: boolean;
  no_spoiler: boolean;
  preview_quality: number;
  disable_hardware_accel: boolean;
  export_original_quality: boolean;
  disable_animations: boolean;
  auto_find_characters: boolean;
  show_release_notes: boolean;
  debug: boolean;
}

export interface LangTableResult {
  current_lang: string;
  lang_names: Record<string, string>;
  translations: Record<string, string>;
}

export interface MaximizeResult {
  ok?: boolean;
  maximized: boolean;
}

export interface OkResult {
  ok: boolean;
}

export interface SysInfo {
  cpuModel: string;
  cpuCores: number;
  cpuSpeedGHz: number;
  totalMemGB: number;
  gpuName: string;
  gpuVramGB: number;
  osType: string;
  osRelease: string;
  osArch: string;
}

export interface GpuInfo {
  name: string;
  vramGB: number;
}

export interface OpenFileOptions {
  filters?: Array<{ name: string; extensions: string[] }>;
  defaultPath?: string;
  title?: string;
}

export interface PresetImportResult {
  cancelled?: boolean;
  error?: string;
  path?: string;
  name?: string;
  text?: string;
}

export interface PresetExportResult {
  ok?: boolean;
  canceled?: boolean;
  path?: string;
  error?: string;
}

export interface AppearancePayload {
  theme?: Theme;
  accent?: string;
  lang?: string;
  disableAnimations?: boolean;
}

/* ── 后端事件负载（按 run.py 的 emit 结构逐步补全） ───── */

export interface ProgressPayload {
  current: number;
  total: number;
  phase?: string;
}

export interface StatusPayload {
  text: string;
}

export interface ResMonitorPayload {
  mem_mb: number;
  cpu: number;
}

export interface LoadCompletePayload {
  success: boolean;
  cancelled?: boolean;
  cancelled_reason?: string;
  bundles?: Record<string, string>;
  count?: number;
  errors?: string[];
}

export interface CacheClearedPayload {
  temp_dir: string;
}

export interface OutputClearedPayload {
  output_dir: string;
}

export interface LogClearedPayload {
  ok: boolean;
  count: number;
  path: string;
}

/** 已知事件名 → 负载类型；未列出的模块在迁移时补充 */
export interface BackendEvents {
  status: StatusPayload;
  progress: ProgressPayload;
  res_monitor: ResMonitorPayload;
  load_complete: LoadCompletePayload;
  cache_cleared: CacheClearedPayload;
  output_cleared: OutputClearedPayload;
  log_cleared: LogClearedPayload;
  [event: string]: unknown;
}

/* ── window.pywebview.api 方法表 ─────────────────────── */

export interface ApiSchema {
  /* 主进程直连（preload MAIN_ONLY） */
  window_minimize(): Promise<OkResult>;
  window_maximize(): Promise<MaximizeResult>;
  window_is_maximized(): Promise<MaximizeResult>;
  window_move(dx: number, dy: number): Promise<OkResult>;
  window_resize(dir: string, dx: number, dy: number): Promise<OkResult>;
  window_drag_start(): Promise<{ ok: boolean; maximized: boolean }>;
  quit_app(): Promise<void>;
  select_directory(): Promise<string | null>;
  select_output_dir(): Promise<string | null>;

  /* 应用信息 / 设置 */
  get_app_info(): Promise<AppInfo>;
  set_lang(code: string): Promise<LangTableResult>;
  set_theme(theme: Theme): Promise<{ theme: Theme }>;
  set_accent(accent: string): Promise<{ accent: string }>;
  set_show_original_name(enable: boolean): Promise<{ show_original_name: boolean }>;
  set_no_spoiler(enable: boolean): Promise<{ no_spoiler: boolean }>;
  set_preview_quality(quality: number): Promise<{ preview_quality: number }>;
  set_disable_hardware_accel(enable: boolean): Promise<{ disable_hardware_accel: boolean }>;
  set_export_original_quality(enable: boolean): Promise<{ export_original_quality: boolean }>;
  set_disable_animations(enable: boolean): Promise<{ disable_animations: boolean }>;
  set_auto_find_characters(enable: boolean): Promise<{ auto_find_characters: boolean }>;
  set_show_release_notes(enable: boolean): Promise<{ show_release_notes: boolean }>;
  set_debug(enable: boolean): Promise<{ debug: boolean }>;
  save_native_settings(
    window?: { width: number; height: number; maximized: boolean } | null,
    lastDirectory?: string | null,
  ): Promise<OkResult>;
  set_output_dir(path: string): Promise<unknown>;
  open_output(): Promise<unknown>;
  open_path(path: string): Promise<unknown>;
  open_url(url: string): Promise<unknown>;

  /* 角色加载 / 提取 / 导出（结果主要经事件回传） */
  load_directory(path: string): Promise<unknown>;
  cancel_load(): Promise<unknown>;
  cancel_character_load(): Promise<unknown>;
  select_character(name: string): Promise<unknown>;
  preview_bundle(name: string): Promise<unknown>;
  get_preview_thumbnails(): Promise<unknown>;
  export_preview(name: string, selectedNames?: string[] | null): Promise<unknown>;
  export_sprites(name: string, hasComponents: boolean): Promise<unknown>;
  start_composite_mode(name: string): Promise<unknown>;
  get_thumbnails(): Promise<unknown>;
  composite(
    selectedNames: string[],
    sketchText?: string,
    sketchSize?: number,
    sketchAlign?: string,
  ): Promise<unknown>;
  preview_part(name: string): Promise<unknown>;
  save_composite(): Promise<unknown>;

  /* 预设 */
  list_presets(name: string): Promise<unknown>;
  save_preset(...args: unknown[]): Promise<unknown>;
  delete_preset(name: string, presetName: string): Promise<unknown>;
  import_preset(...args: unknown[]): Promise<unknown>;

  /* 名片合成 */
  get_nameplate_info(): Promise<unknown>;
  prepare_nameplate(bundlePath?: string, withFonts?: boolean): Promise<unknown>;
  cancel_nameplate_prepare(): Promise<unknown>;
  import_nameplate_font(path: string): Promise<unknown>;
  render_nameplate(params: unknown): Promise<unknown>;
  save_nameplate(params?: unknown): Promise<unknown>;

  /* 背景 / 小素材 */
  load_backgrounds(path: string): Promise<unknown>;
  preview_background(backgroundId: string): Promise<unknown>;
  prewarm_backgrounds(): Promise<unknown>;
  export_backgrounds(selectedIds: string[]): Promise<unknown>;
  cancel_backgrounds(): Promise<unknown>;

  /* 维护 / 更新 / 日志 */
  clear_cache(keepPreview?: boolean): Promise<unknown>;
  clear_output(): Promise<unknown>;
  clear_log(): Promise<unknown>;
  check_update(silent?: boolean): Promise<unknown>;
  log_js(level: string, message: string): Promise<void>;
}

export type ApiMethod = keyof ApiSchema;
