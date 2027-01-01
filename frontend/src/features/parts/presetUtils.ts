import type { Preset, PresetPart, PresetSketch } from '../../bridge/types';
import type { PresetExportFileResult, PresetFileResult } from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import { electron } from '../../bridge/api';

/* ── 预设名校验（与后端 preset_store.validate_preset_name 一致，先在前端拦一道）── */

export const PRESET_NAME_MAX = 40;
const PRESET_NAME_BAD_CHARS = /[<>:"/\\|?*\u0000-\u001f]/;

/** 返回错误说明（'' = 合法）：empty / too_long / invalid_chars / trailing_dot_space */
export function checkPresetName(name: string): string {
  const raw = String(name || '').trim();
  if (!raw) return 'empty';
  if (raw.length > PRESET_NAME_MAX) return 'too_long';
  if (PRESET_NAME_BAD_CHARS.test(raw)) return 'invalid_chars';
  if (/[. ]$/.test(raw)) return 'trailing_dot_space';
  return '';
}

/** 后端预设错误码 → 文案（保存 / 导入共用；未知错误回退到 fallbackKey） */
export function presetErrorText(
  r: { error?: string; game?: string; character?: string } | null | undefined,
  name: string,
  fallbackKey: string,
): string {
  const err = (r && r.error) || '';
  switch (err) {
    case 'builtin':
      return translate('parts.preset_builtin_name', { name });
    case 'bad_name':
      return translate('parts.preset_name_invalid');
    case 'name_conflict':
      return translate('parts.preset_name_conflict', { name });
    case 'game_mismatch':
      return translate('parts.preset_import_game_mismatch', { name: (r && r.game) || '' });
    case 'no_game':
    case 'unknown_game':
      return translate('parts.preset_import_bad_game', { name: (r && r.game) || '' });
    case 'character_mismatch':
      return translate('parts.preset_import_char_mismatch', { name: (r && r.character) || '' });
    case 'no_character_id':
    case 'unknown_character':
      return translate('parts.preset_import_bad_character', { name: (r && r.character) || '' });
    case 'no_match':
      return translate('parts.preset_import_no_match');
    default:
      return translate(fallbackKey);
  }
}

/* ── 代码格式：<游戏标识>,<角色标识>,<排序值>…[,sketch=<URI 编码的 JSON>] ── */

export interface ParsedPresetCode {
  game: string;
  character: string;
  orders: number[];
  sketch: PresetSketch | null;
}

/** 预设 → 代码文本（排序值升序，便于阅读与对比） */
export function presetToCode(preset: Preset, game: string, characterName: string): string {
  const orders = (preset.parts || [])
    .map((p) => Number(p.sorting_order) || 0)
    .sort((a, b) => a - b);
  const segs: Array<string | number> = [game, characterName, ...orders];
  const sk = preset.sketch || {};
  const sketch: PresetSketch = { text: sk.text || '', size: sk.size || 56, align: sk.align || 'center' };
  if (sketch.text || sketch.size !== 56 || sketch.align !== 'center') {
    // 编码后逗号、空白和换行不会与旧格式的分隔符混淆
    segs.push('sketch=' + encodeURIComponent(JSON.stringify(sketch)));
  }
  return segs.join(',');
}

/** 代码文本 → {game, character, orders, sketch}；兼容没有素描参数的旧代码 */
export function parsePresetCode(text: string): ParsedPresetCode | null {
  const segs = String(text || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  let sketch: PresetSketch | null = null;
  if (segs.length && segs[segs.length - 1].startsWith('sketch=')) {
    let raw: unknown;
    try {
      raw = JSON.parse(decodeURIComponent(segs.pop()!.slice(7)));
    } catch {
      return null;
    }
    const sk = raw as Record<string, unknown> | null;
    if (
      !sk ||
      typeof sk !== 'object' ||
      Array.isArray(sk) ||
      typeof sk.text !== 'string' ||
      !Number.isInteger(sk.size) ||
      (sk.size as number) < 12 ||
      (sk.size as number) > 200 ||
      ['left', 'center', 'right'].indexOf(String(sk.align)) < 0
    ) {
      return null;
    }
    sketch = sk as PresetSketch;
  }
  if (segs.length < 2) return null;
  const orders = segs.slice(2).map((s) => Number(s));
  if (orders.some((n) => !Number.isFinite(n))) return null;
  return { game: segs[0], character: segs[1], orders: orders.map((n) => Math.trunc(n)), sketch };
}

/* ── JSON 文件格式（与 data/presets 里的文件同构）── */

export interface ParsedPresetJson {
  game: string;
  character: string;
  name: string;
  parts: PresetPart[];
  sketch: PresetSketch | null;
}

/** 预设 → JSON 文本（带 game 标识便于导入时校验） */
export function presetToJson(preset: Preset, game: string, characterName: string): string {
  return JSON.stringify(
    {
      game,
      character_name: characterName,
      name: preset.name,
      parts: (preset.parts || []).map((p) => ({ name: p.name, sorting_order: p.sorting_order })),
      sketch: preset.sketch || { text: '', size: 56, align: 'center' },
      updated: preset.updated || '',
    },
    null,
    2,
  );
}

/** JSON 文本 → {game, character, name, parts}；解析失败/无部件返回 null */
export function parsePresetJson(text: string): ParsedPresetJson | null {
  // 去掉 UTF-8 BOM：记事本等编辑器保存的 .json 会带 \uFEFF，否则 JSON.parse 直接抛错
  const src = String(text || '')
    .replace(/^\uFEFF/, '')
    .trim();
  let raw: Record<string, unknown> | null = null;
  try {
    raw = JSON.parse(src) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const parts = (Array.isArray(raw.parts) ? raw.parts : [])
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && !!(p as Record<string, unknown>).name)
    .map((p) => ({ name: String(p.name), sorting_order: Number(p.sorting_order) || 0 }));
  if (!parts.length) return null;
  return {
    game: String(raw.game || raw.mode || ''),
    character: String(raw.character_name || raw.character || ''),
    name: String(raw.name || ''),
    parts,
    sketch: raw.sketch && typeof raw.sketch === 'object' ? (raw.sketch as PresetSketch) : null,
  };
}

/* ── 文件读写（Electron 原生对话框，浏览器退回 FileReader / Blob 下载）── */

export function readFileText(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => resolve(null);
    fr.readAsText(file, 'utf-8');
  });
}

/** 选 .json：Electron 走原生对话框（主进程读盘），浏览器退回 <input type=file> */
export async function pickPresetFile(): Promise<PresetFileResult> {
  const ep = electron()?.preset;
  if (ep && ep.importFile) return ep.importFile();
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) {
        resolve({ cancelled: true });
        return;
      }
      void readFileText(f).then((text) =>
        resolve(text === null ? { error: 'read_failed' } : { name: f.name, text }),
      );
    });
    inp.click();
  });
}

/** 保存文本文件：Electron 走原生保存对话框，浏览器退回 Blob 下载 */
export async function saveTextFile(
  defaultName: string,
  text: string,
): Promise<PresetExportFileResult> {
  const ep = electron()?.preset;
  if (ep && ep.exportFile) return ep.exportFile(defaultName, text);
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, path: '' };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
