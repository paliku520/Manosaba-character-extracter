import { createStore } from './createStore';
import type { NameplateInfo } from '../bridge/types';

export interface NameplateState {
  info: NameplateInfo | null;
  surname: string;
  given: string;
  /** 字体绝对路径（字体下拉值） */
  font: string;
  /** 首字颜色 #RRGGBB；'' = 跟随文字颜色（白） */
  headColor: string;
  /** 名片预览 data URL */
  preview: string;
  fullSize: [number, number] | null;
  /** 渲染请求进行中（6 秒后视为事件丢失，允许重试） */
  busy: boolean;
  busyAt: number;
  picking: boolean;
  /** 正在自动查找/提取素材（按钮变为「停止查找」） */
  searching: boolean;
  /** 素材提取区状态文本（如「正在自动查找游戏素材…」） */
  statusText: string;
}

export const nameplateStore = createStore<NameplateState>({
  info: null,
  surname: '',
  given: '',
  font: '',
  headColor: '',
  preview: '',
  fullSize: null,
  busy: false,
  busyAt: 0,
  picking: false,
  searching: false,
  statusText: '',
});
