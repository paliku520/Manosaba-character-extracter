import { createStore } from './createStore';
import type { BackgroundError, BackgroundItem } from '../bridge/types';

export interface BackgroundPreview {
  id: string;
  name: string;
  size: [number, number];
  count: number;
  data_url: string;
}

export interface BackgroundsState {
  bundles: BackgroundItem[];
  selected: Set<string>;
  category: string;
  busy: boolean;
  directory: string;
  preview: BackgroundPreview | null;
  /** 网格缩略图（id → data URL），懒加载并限量保留 */
  thumbs: Record<string, string>;
  /** 缩略图无法生成的素材 id，避免无限重试 */
  thumbFailed: Set<string>;
  /** 仅显示已选素材 */
  onlySelected: boolean;
  /** 每次重新扫描素材后 +1，用于让网格重新登记缩略图 */
  thumbEpoch: number;
}

export const backgroundsStore = createStore<BackgroundsState>({
  bundles: [],
  selected: new Set<string>(),
  category: '',
  busy: false,
  directory: '',
  preview: null,
  thumbs: {},
  thumbFailed: new Set<string>(),
  onlySelected: false,
  thumbEpoch: 0,
});

export type BackgroundErrors = BackgroundError[];
