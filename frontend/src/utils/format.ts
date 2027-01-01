/** 数字格式化（与旧版 core.js 的 fmt 一致：整数原样、小数保留 1 位） */
export function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n).toFixed(1);
}
