/**
 * 后端 / Electron 桥接类型定义。
 *
 * 数据来源：
 *  - Python 后端 `run.py` 的 `JsApi`（经 backend.py stdio JSON-RPC 暴露）
 *  - Electron preload 的 MAIN_ONLY 白名单（窗口控制 / 对话框，主进程直接处理）
 *  - preload 暴露的 `window.__electron`（日志控制台、任务栏、预设文件、系统信息等）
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

/** window.__electron.preset.importFile 结果 */
export interface PresetFileResult {
  cancelled?: boolean;
  error?: string;
  path?: string;
  name?: string;
  text?: string;
}

export interface PresetExportFileResult {
  ok?: boolean;
  canceled?: boolean;
  cancelled?: boolean;
  path?: string;
  error?: string;
}

export interface AppearancePayload {
  theme?: Theme;
  accent?: string;
  lang?: string;
  disableAnimations?: boolean;
}

/* ── 角色 / 数据 ─────────────────────────────────────── */

export interface PartPosition {
  x: number;
  y: number;
  z?: number;
}

export interface PartColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** data_ready.transform_data 的元素（run.py _data_summary） */
export interface PartItem {
  name: string;
  sprite_name: string;
  sprite_size: [number, number];
  position: PartPosition;
  sorting_order: number;
  color: PartColor;
  category: string;
}

export interface HierarchyNode {
  name: string;
  level: number;
  has_sprite?: boolean;
  sorting_order?: number;
  position?: { x?: number; y?: number };
  children?: HierarchyNode[];
}

export interface PresetPart {
  name: string;
  sorting_order: number;
}

export interface PresetSketch {
  text?: string;
  size?: number;
  align?: string;
}

export interface Preset {
  name: string;
  builtin?: boolean;
  parts?: PresetPart[];
  sketch?: PresetSketch;
  updated?: string;
}

export interface CharacterData {
  name: string;
  count: number;
  transform_data: PartItem[];
  hierarchy: HierarchyNode[];
  clipping_mask_parts: string[];
  presets: Preset[];
}

export interface SpriteInfo {
  name: string;
  size: [number, number];
}

/* ── 名片 ────────────────────────────────────────────── */

export interface NameplateFont {
  name: string;
  file: string;
  path: string;
}

export interface NameplateInfo {
  ready: boolean;
  assets: Record<string, unknown>;
  fonts: NameplateFont[];
  fonts_dir: string;
  system_font: string;
  last_directory: string;
  layout: Record<string, unknown>;
}

export interface NameplateParams {
  surname: string;
  given: string;
  font: string;
  color: string;
  head_color: string;
}

/* ── 背景素材 ────────────────────────────────────────── */

export interface BackgroundItem {
  id: string;
  name: string;
  group: string;
  source?: string;
  object_id?: string;
  asset_type?: string;
  size?: [number, number];
  bundle_path?: string;
}

export interface BackgroundThumbnail {
  id: string;
  data_url: string;
}

export interface BackgroundError {
  id: string;
  message: string;
}

/* ── 预设接口返回 ────────────────────────────────────── */

export interface PresetSaveResult {
  success: boolean;
  error?: string;
  preset?: Preset;
  presets?: Preset[];
}

export interface PresetDeleteResult {
  success: boolean;
  error?: string;
  presets?: Preset[];
}

export interface PresetImportApiResult {
  success: boolean;
  error?: string;
  preset?: Preset;
  count?: number;
  skipped?: unknown[];
  presets?: Preset[];
  name?: string;
  game?: string;
  character?: string;
  current?: string;
}

/* ── 事件负载 ────────────────────────────────────────── */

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

export interface AnalyzeCompletePayload {
  name: string;
  has_components?: boolean;
  error?: string;
  bundle_path?: string;
}

export interface AnalyzeErrorPayload {
  name: string;
  message: string;
}

export interface PreviewReadyPayload {
  name: string;
  count: number;
  sprites: SpriteInfo[];
}

export interface PreviewThumbPayload {
  name: string;
  data_url: string;
}

export interface PreviewThumbsReadyPayload {
  count: number;
}

export interface PreviewErrorPayload {
  name: string;
  message: string;
}

export interface DataErrorPayload {
  name?: string;
  message: string;
}

export interface ExportResultPayload {
  name: string;
  count?: number;
  output_dir?: string;
  export_count?: number;
  message?: string;
}

export interface CompositeDonePayload {
  ok: boolean;
  data_url?: string;
  size?: [number, number];
  full_size?: [number, number];
  error?: string;
}

export interface PartPreviewReadyPayload {
  ok: boolean;
  name: string;
  data_url?: string;
  size?: [number, number];
  full_size?: [number, number];
  error?: string;
}

export interface SaveCompletePayload {
  ok: boolean;
  path?: string;
  dir?: string;
  export_count?: number;
  error?: string;
}

export interface UpdateResultPayload {
  status: 'available' | 'latest' | 'error';
  current: string;
  latest?: string;
  url?: string;
  notes?: string;
  message?: string;
  silent?: boolean;
}

export interface BackgroundProgressPayload {
  operation: string;
  current: number;
  total: number;
}

export interface BackgroundCompletePayload {
  operation: 'scan' | 'preview' | 'export' | 'prewarm' | string;
  cancelled?: boolean;
  error?: string;
  /* scan */
  bundles?: BackgroundItem[];
  count?: number;
  directory?: string;
  total?: number;
  errors?: BackgroundError[];
  /* preview */
  id?: string;
  name?: string;
  size?: [number, number];
  data_url?: string;
  /* thumbnails */
  thumbnails?: BackgroundThumbnail[];
  /* export */
  output_dir?: string;
  export_count?: number;
}

export interface NameplateAssetsPayload {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
  manual?: boolean;
  start?: string;
  searched?: string[];
  hint?: { rel?: string; file?: string };
  bundle?: string;
  size?: [number, number];
  fonts_extracted?: NameplateFont[];
  fonts?: NameplateFont[];
  fonts_dir?: string;
}

export interface NameplateRenderedPayload {
  ok: boolean;
  data_url?: string;
  size?: [number, number];
  full_size?: [number, number];
  error?: string;
  assets?: Record<string, unknown>;
}

export interface NameplateSavedPayload {
  ok: boolean;
  path?: string;
  dir?: string;
  export_count?: number;
  error?: string;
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

/** 已知事件名 → 负载类型 */
export interface BackendEvents {
  status: StatusPayload;
  progress: ProgressPayload;
  res_monitor: ResMonitorPayload;
  load_complete: LoadCompletePayload;
  analyze_complete: AnalyzeCompletePayload;
  analyze_error: AnalyzeErrorPayload;
  preview_ready: PreviewReadyPayload;
  preview_thumb: PreviewThumbPayload;
  preview_thumbs_ready: PreviewThumbsReadyPayload;
  preview_error: PreviewErrorPayload;
  data_ready: CharacterData;
  data_error: DataErrorPayload;
  thumbnails_ready: Record<string, string>;
  export_complete: ExportResultPayload;
  export_error: ExportResultPayload;
  composite_done: CompositeDonePayload;
  part_preview_ready: PartPreviewReadyPayload;
  save_complete: SaveCompletePayload;
  cache_cleared: CacheClearedPayload;
  output_cleared: OutputClearedPayload;
  log_cleared: LogClearedPayload;
  update_result: UpdateResultPayload;
  background_progress: BackgroundProgressPayload;
  background_complete: BackgroundCompletePayload;
  nameplate_assets: NameplateAssetsPayload;
  nameplate_rendered: NameplateRenderedPayload;
  nameplate_saved: NameplateSavedPayload;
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
  set_output_dir(path: string): Promise<{ output_dir: string }>;
  open_output(): Promise<unknown>;
  open_path(path: string): Promise<unknown>;
  open_url(url: string): Promise<unknown>;

  /* 角色加载 / 提取 / 导出 */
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
  list_presets(name: string): Promise<{ name: string; presets: Preset[] }>;
  save_preset(
    name: string,
    presetName: string,
    selectedNames: string[],
    sketchText?: string,
    sketchSize?: number,
    sketchAlign?: string,
  ): Promise<PresetSaveResult>;
  delete_preset(name: string, presetName: string): Promise<PresetDeleteResult>;
  import_preset(
    character: string,
    presetName: string,
    orders: number[] | null,
    parts: PresetPart[] | null,
    game: string,
    overwrite: boolean,
    sketch: PresetSketch | null,
  ): Promise<PresetImportApiResult>;

  /* 名片合成 */
  get_nameplate_info(): Promise<NameplateInfo>;
  prepare_nameplate(bundlePath?: string, withFonts?: boolean): Promise<unknown>;
  cancel_nameplate_prepare(): Promise<unknown>;
  import_nameplate_font(path: string): Promise<unknown>;
  render_nameplate(params: NameplateParams): Promise<unknown>;
  save_nameplate(params?: NameplateParams): Promise<unknown>;

  /* 背景 / 小素材 */
  load_backgrounds(path: string): Promise<OkResult & { error?: string }>;
  preview_background(backgroundId: string): Promise<OkResult & { error?: string }>;
  preview_thumbnails(ids: string[], maxSide?: number): Promise<OkResult & { error?: string }>;
  prewarm_backgrounds(): Promise<OkResult & { error?: string }>;
  export_backgrounds(selectedIds: string[]): Promise<OkResult & { error?: string }>;
  cancel_backgrounds(): Promise<OkResult>;

  /* 维护 / 更新 / 日志 */
  clear_cache(keepPreview?: boolean): Promise<unknown>;
  clear_output(): Promise<unknown>;
  clear_log(): Promise<unknown>;
  check_update(silent?: boolean): Promise<unknown>;
  log_js(level: string, message: string): Promise<void>;
}

export type ApiMethod = keyof ApiSchema;
