import { createStore } from './createStore';
import type { CharacterData, SpriteInfo } from '../bridge/types';

export type SketchAlign = 'left' | 'center' | 'right';

export interface PreviewState {
  dataUrl: string | null;
  /** 当前预览图显示尺寸 [w, h]（composite_done.size） */
  size: [number, number] | null;
  /** 当前缩放倍率（1 = 100%，最小值为适配值 min(1, fit)，最大 4） */
  zoom: number;
  /** 最近一次根据容器尺寸算出的适配缩放 */
  fit: number;
}

export interface SpriteProgress {
  visible: boolean;
  pct: number;
}

export interface SpearState {
  active: boolean;
  previewReady: boolean;
}

export interface PartsState {
  characterData: CharacterData | null;
  selected: Set<string>;
  /** 部件名 → 缩略图 data URL（thumbnails_ready 整表下发） */
  thumbnails: Record<string, string>;
  /** 部件区占位提示：select=请选择角色 / loading=正在读取角色数据 / none=隐藏 */
  placeholder: 'select' | 'loading' | 'none';
  search: string;
  /** 分组折叠状态：category → true 表示折叠 */
  collapsedGroups: Record<string, boolean>;
  autoUpdate: boolean;

  /* 无组件角色精灵预览模式 */
  previewMode: boolean;
  previewData: SpriteInfo[];
  previewThumbs: Record<string, string>;
  /** 流式缩略图加载后图片实际像素尺寸（覆盖 size 文案，与旧版一致） */
  previewThumbDims: Record<string, [number, number]>;
  previewSel: Set<string>;
  spriteProgress: SpriteProgress;

  /* Anan 素描本自定义文字 */
  sketchText: string;
  sketchSize: number;
  sketchAlign: SketchAlign;

  /* 当前选中的预设名（'' = 未选） */
  presetName: string;

  /* 实时预览（合成结果） */
  preview: PreviewState;

  /* 长矛彩蛋锁定状态 */
  spear: SpearState;
}

export const emptyPreview = (): PreviewState => ({ dataUrl: null, size: null, zoom: 1, fit: 1 });

const initialState: PartsState = {
  characterData: null,
  selected: new Set<string>(),
  thumbnails: {},
  placeholder: 'select',
  search: '',
  collapsedGroups: {},
  autoUpdate: true,
  previewMode: false,
  previewData: [],
  previewThumbs: {},
  previewThumbDims: {},
  previewSel: new Set<string>(),
  spriteProgress: { visible: false, pct: 0 },
  sketchText: '',
  sketchSize: 56,
  sketchAlign: 'center',
  presetName: '',
  preview: emptyPreview(),
  spear: { active: false, previewReady: false },
};

export const partsStore = createStore<PartsState>(initialState);

/** 切换角色/清空缓存时复位部件页状态（保留 combo 设置：autoUpdate / sketchSize / sketchAlign） */
export function resetPartsPatch(placeholder: PartsState['placeholder']): Partial<PartsState> {
  return {
    characterData: null,
    selected: new Set<string>(),
    thumbnails: {},
    placeholder,
    search: '',
    collapsedGroups: {},
    previewMode: false,
    previewData: [],
    previewThumbs: {},
    previewThumbDims: {},
    previewSel: new Set<string>(),
    spriteProgress: { visible: false, pct: 0 },
    presetName: '',
    preview: emptyPreview(),
    spear: { active: false, previewReady: false },
  };
}
