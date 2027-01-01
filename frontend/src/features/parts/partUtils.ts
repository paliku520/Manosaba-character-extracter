import type { CharacterData } from '../../bridge/types';

/** 自然排序：字母段按字典序，数字段按数值比较（如 ArmL02 < ArmL10） */
export function naturalCmp(a: string, b: string): number {
  const pa = a.match(/\d+|\D+/g) || [];
  const pb = b.match(/\d+|\D+/g) || [];
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xIsNum = /^\d+$/.test(x);
    const yIsNum = /^\d+$/.test(y);
    if (xIsNum && yIsNum) {
      const diff = parseInt(x, 10) - parseInt(y, 10);
      if (diff !== 0) return diff;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/** 排序键：第一个下划线之前的字符串（如 Eyes01_Normal_Open -> Eyes01） */
export function partPrefix(name: string): string {
  const i = name.indexOf('_');
  return i === -1 ? name : name.slice(0, i);
}

/** 部件排序：先按前缀（首字母+数字）排序，同前缀再按完整名自然排序（原地排序，与旧版一致） */
export function sortParts(data: CharacterData): void {
  data.transform_data.sort((p1, p2) => {
    const c = naturalCmp(partPrefix(p1.name), partPrefix(p2.name));
    return c !== 0 ? c : naturalCmp(p1.name, p2.name);
  });
}

/** 排除项：HairClippingMask* 需用户自行勾选（不纳入快速勾选） */
export function isExcludedClipMask(name: unknown): boolean {
  return typeof name === 'string' && name.indexOf('HairClippingMask') === 0;
}

/** noah 长矛彩蛋强制选择的组件（右键 leia 触发；仅取实际存在的部件） */
export const SPEAR_PARTS = [
  'ArmL02',
  'ArmR01',
  'Body',
  'Cheeks_Normal',
  'ClippingMask_Effect_Root_01',
  'ClippingMask_Effect_Root_02',
  'ClippingMask_Effect_Root_03',
  'ClippingMask_Effect_Root_04',
  'ClippingMask_Eyes',
  'ClippingMask_Facial_01',
  'ClippingMask_Facial_02',
  'Eyes_Fearful_Open',
  'Mouth_Normal_Closed',
  'Pale01',
];
