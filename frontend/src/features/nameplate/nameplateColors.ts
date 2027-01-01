import { translate } from '../../i18n/i18n';

/** 色板：与 theme.css 的 html[data-accent="…"] 保持一致（游戏角色主题色） */
export const NP_PALETTE: Array<{ id: string; color: string }> = [
  { id: '', color: '#FFFFFF' },
  { id: 'alisa', color: '#EA4D3E' },
  { id: 'anan', color: '#9D97F9' },
  { id: 'coco', color: '#F77449' },
  { id: 'ema', color: '#FF8FB4' },
  { id: 'hanna', color: '#A7CB1E' },
  { id: 'hiro', color: '#F84F5A' },
  { id: 'leia', color: '#FDB95B' },
  { id: 'margo', color: '#B87BF0' },
  { id: 'meruru', color: '#E2BFB8' },
  { id: 'miria', color: '#EFD28D' },
  { id: 'nanoka', color: '#84909A' },
  { id: 'noah', color: '#65E4EB' },
  { id: 'sherry', color: '#89B5FA' },
  { id: 'jailer', color: '#C5C9D4' },
  { id: 'warden', color: '#B3B1C5' },
  { id: 'yuki', color: '#C3D4ED' },
];

export function colorLabel(id: string): string {
  return id || translate('np.color_default');
}

/** RGB(0..255) → #RRGGBB（大写） */
export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')
  ).toUpperCase();
}

/** #RRGGBB → {r,g,b}（0..255） */
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const s = String(hex || '').replace('#', '');
  return {
    r: parseInt(s.slice(0, 2), 16) || 0,
    g: parseInt(s.slice(2, 4), 16) || 0,
    b: parseInt(s.slice(4, 6), 16) || 0,
  };
}

/**
 * 解析用户输入的颜色 → #RRGGBB 大写；无效返回 null。
 * 支持：#RGB / #RRGGBB / RRGGBB（可省 #）/ rgb(r,g,b) / r,g,b
 */
export function parseColor(text: string): string | null {
  const raw = String(text || '').trim();
  if (!raw) return null;
  // rgb() / rgba() 与「R,G,B」两种写法统一处理
  const m = raw.match(/^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/i);
  const parts = m
    ? [m[1], m[2], m[3]]
    : raw.includes(',')
      ? raw
          .split(',')
          .map((s) => s.trim())
          .slice(0, 3)
      : null;
  if (parts) {
    if (parts.length !== 3 || !parts.every((s) => /^\d{1,3}$/.test(s))) return null;
    const n = parts.map(Number);
    if (n.some((v) => v > 255)) return null;
    return rgbToHex(n[0], n[1], n[2]);
  }
  const s = raw.replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return ('#' + s.split('').map((c) => c + c).join('')).toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return ('#' + s).toUpperCase();
  }
  return null;
}

/** HSL → #RRGGBB */
export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lum = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lum, 1 - lum);
  const f = (n: number) => lum - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map((v) => Math.round(255 * v).toString(16).padStart(2, '0'))
      .join('')
  ).toUpperCase();
}

/** #RRGGBB → {h, s, l}（用于把当前颜色反推到取色板坐标） */
export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const s = String(hex || '').replace('#', '');
  const r = parseInt(s.slice(0, 2), 16) / 255;
  const g = parseInt(s.slice(2, 4), 16) / 255;
  const b = parseInt(s.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let sat = 0;
  if (d) {
    sat = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: sat * 100, l: l * 100 };
}

/** 取色板饱和度（%）与横向色相停靠点 */
export const NP_SAT = 70;
export const NP_HUE_STOPS = [0, 22, 45, 68, 100, 160, 190, 210, 232, 262, 290, 330];

/** 取色板坐标（x/y ∈ 0..1）→ 颜色；与 CSS 背景渐变保持一致 */
export function planeColorAt(x: number, y: number): string {
  const hue = Math.round(Math.min(1, Math.max(0, x)) * 360);
  const yy = Math.min(1, Math.max(0, y));
  const l = yy <= 0.5 ? 100 - yy * 100 : (1 - yy) * 100; // 0→白 0.5→纯色 1→黑
  return hslToHex(hue, NP_SAT, l);
}

/** 取色板背景：横向色相渐变（停靠点位置 = hue/360，与 planeColorAt 一致）+ 纵向明度 */
export function planeBackgroundCss(): string {
  const stops = NP_HUE_STOPS.map(
    (h) => 'hsl(' + h + ', ' + NP_SAT + '%, 50%) ' + ((h / 360) * 100).toFixed(2) + '%',
  );
  stops.push('hsl(360, ' + NP_SAT + '%, 50%) 100%');
  const hue = 'linear-gradient(to right, ' + stops.join(', ') + ')';
  const light = 'linear-gradient(to bottom, #FFFFFF 0%, rgba(255,255,255,0) 50%, #000000 100%)';
  return light + ', ' + hue;
}
