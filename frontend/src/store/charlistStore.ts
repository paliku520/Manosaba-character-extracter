import { createStore } from './createStore';
import { appStore } from './appStore';
import { i18nStore } from '../i18n/i18n';

export interface CharlistState {
  /** 角色名（bundle 文件名） → bundle 路径 */
  bundles: Record<string, string>;
  currentName: string | null;
}

export const charlistStore = createStore<CharlistState>({
  bundles: {},
  currentName: null,
});

/** 角色类型：常规(0) < 看守/典狱长(1) < 魔女化(2) < 残骸(3)；同类型内按英文 A-Z */
export function charTypeRank(name: string): number {
  if (name === 'jailer' || name === 'warden') return 1;
  if (name.indexOf('creature') === 0) return 2;
  if (name === 'jailerb' || name === 'jailerc') return 3;
  return 0;
}

/** 角色列表排序后的名字数组 */
export function sortedCharNames(bundles: Record<string, string>): string[] {
  return Object.keys(bundles).sort((a, b) => {
    const ra = charTypeRank(a);
    const rb = charTypeRank(b);
    if (ra !== rb) return ra - rb;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

/** 当前语言下的本地化角色名（char.* 键缺失时回退原始文件名）；「显示原始文件名」开启时直接用原名 */
export function charDisplayName(name: string, showOriginal?: boolean): string {
  if (!name) return name;
  const showOrig =
    showOriginal === undefined ? !!appStore.getState().info?.show_original_name : showOriginal;
  if (showOrig) return name;
  const key = 'char.' + name;
  const translations = i18nStore.getState().translations;
  return key in translations ? translations[key] : name;
}
