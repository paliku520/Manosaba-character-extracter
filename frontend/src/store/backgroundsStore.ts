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
}

export const backgroundsStore = createStore<BackgroundsState>({
  bundles: [],
  selected: new Set<string>(),
  category: '',
  busy: false,
  directory: '',
  preview: null,
});

export type BackgroundErrors = BackgroundError[];
