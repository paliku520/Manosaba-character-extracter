/**
 * 角色列表头像解析：头像素材由 scripts/extract_char_avatars.py 从游戏目录提取，
 * 输出到 webui/assets/chars/<角色键>.webp（128×128 webp，随项目分发）。
 *
 * - 主要角色 / 看守 / 典狱长：Profile_* 头像（15 张）+ 月代雪立绘裁头；
 * - 魔女化（creature*，13 个）：各自 bundle 的魔女化立绘裁头部；
 * - 残骸（jailerb / jailerc）：各自 bundle 的立绘裁头部；
 * - 未知角色：key 为 null，由界面用主题色 + 名字首字占位兜底。
 */

export interface CharAvatarInfo {
  /** 头像文件键（assets/chars/<key>.webp）；null 表示没有头像，用主题色 + 首字占位 */
  key: string | null;
  /** 角色主题色（与 theme.css 中 html[data-accent="..."] 的角色主题色一致）；null 表示无专属主题色 */
  color: string | null;
}

/** 角色主题色（抄自 theme.css 的 --accent 角色主题色；creature* 沿用本体颜色） */
export const CHAR_COLORS: Record<string, string> = {
  alisa: '#EA4D3E',
  anan: '#9D97F9',
  coco: '#F77449',
  ema: '#FF8FB4',
  hanna: '#A7CB1E',
  hiro: '#F84F5A',
  jailer: '#C5C9D4',
  leia: '#FDB95B',
  margo: '#B87BF0',
  meruru: '#E2BFB8',
  miria: '#EFD28D',
  nanoka: '#84909A',
  noah: '#65E4EB',
  sherry: '#89B5FA',
  warden: '#B3B1C5',
  yuki: '#C3D4ED',
  jailerb: '#D9737F',
  jailerc: '#8C93A8',
};

/** 有独立头像文件（webui/assets/chars/<key>.webp）的角色键：全部 31 名角色 */
const AVATAR_KEYS = new Set([
  'alisa',
  'anan',
  'coco',
  'ema',
  'hanna',
  'hiro',
  'jailer',
  'leia',
  'margo',
  'meruru',
  'miria',
  'nanoka',
  'noah',
  'sherry',
  'warden',
  'yuki',
  'jailerb',
  'jailerc',
  'creaturealisa',
  'creatureanan',
  'creaturecoco',
  'creatureema',
  'creaturehanna',
  'creaturehiro',
  'creatureleia',
  'creaturemargo',
  'creaturemeruru',
  'creaturemiria',
  'creaturenanoka',
  'creaturenoah',
  'creaturesherry',
]);

const CREATURE_PREFIX = 'creature';

/** 解析某角色的头像信息（未知角色退化为占位） */
export function resolveCharAvatar(name: string): CharAvatarInfo {
  const creature = name.startsWith(CREATURE_PREFIX) && name.length > CREATURE_PREFIX.length;
  const base = creature ? name.slice(CREATURE_PREFIX.length) : name;
  // 魔女化优先用自身头像；缺失时退回本体头像
  const key = AVATAR_KEYS.has(name)
    ? name
    : creature && AVATAR_KEYS.has(base)
      ? base
      : null;
  return {
    key,
    color: CHAR_COLORS[name] ?? CHAR_COLORS[base] ?? null,
  };
}

/** 头像地址（相对 webui 根目录；与 assets/logo.ico 一样按页面相对路径加载） */
export function charAvatarUrl(key: string): string {
  return `assets/chars/${key}.webp`;
}
