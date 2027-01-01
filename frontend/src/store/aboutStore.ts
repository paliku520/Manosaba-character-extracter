import { createStore } from './createStore';
import type { SysInfo } from '../bridge/types';

export interface AboutState {
  sysInfo: SysInfo | null;
}

export const aboutStore = createStore<AboutState>({ sysInfo: null });
