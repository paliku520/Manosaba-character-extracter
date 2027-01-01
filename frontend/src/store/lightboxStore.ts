import { createStore } from './createStore';

export type LightboxKind = 'image' | 'composite' | 'part' | 'sprite';

export interface LightboxState {
  id: number;
  kind: LightboxKind;
  /** 图片 data URL；null 表示生成中（等待后端 part_preview_ready 填入） */
  src: string | null;
  /** 精灵预览时记录当前精灵名（供「导出当前」使用） */
  name: string | null;
  /** 缩放/平移（坐标系与旧版 lbApply 一致） */
  scale: number;
  fit: number;
  dx: number;
  dy: number;
  /** 本次拖拽是否发生过移动（用于区分点击关闭与拖拽结束） */
  moved: boolean;
  /** 图片已加载（可拖拽、可缩放） */
  loaded: boolean;
  /** 正在淡出关闭 */
  closing: boolean;
}

export const lightboxStore = createStore<{ lb: LightboxState | null }>({ lb: null });
