import { useSyncExternalStore } from 'react';

export type StoreListener = () => void;

export interface Store<T extends object> {
  /** 读取当前状态快照 */
  getState: () => T;
  /** 浅合并更新；字段值未变化时不触发订阅通知 */
  setState: (patch: Partial<T> | ((state: T) => Partial<T>)) => void;
  /** 手动订阅（供非组件代码使用） */
  subscribe: (listener: StoreListener) => () => void;
  /**
   * 组件内订阅：selector 必须返回稳定引用或原始值
   * （直接返回 state 里的对象切片可以，不要在 selector 里新建对象/数组）。
   */
  useStore: <S>(selector: (state: T) => S) => S;
}

/**
 * 极简外部状态容器：零依赖、可在 React 外部读写（后端事件、桥接回调可直接调用 setState）。
 * 用于替代旧版 `window.MCE.App` 全局可变对象：状态按领域拆分成多个 store，
 * 组件通过 `useStore(selector)` 精确订阅需要的切片。
 */
export function createStore<T extends object>(initialState: T): Store<T> {
  let state = initialState;
  const listeners = new Set<StoreListener>();

  const getState = (): T => state;

  const subscribe = (listener: StoreListener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const setState = (patch: Partial<T> | ((s: T) => Partial<T>)): void => {
    const next = typeof patch === 'function' ? (patch as (s: T) => Partial<T>)(state) : patch;
    let changed = false;
    for (const key of Object.keys(next) as (keyof T)[]) {
      if (!Object.is(state[key], next[key])) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    state = { ...state, ...next };
    // 复制一份，允许监听器在回调中取消订阅
    for (const listener of Array.from(listeners)) listener();
  };

  const useStore = <S,>(selector: (s: T) => S): S =>
    useSyncExternalStore(
      subscribe,
      () => selector(state),
      () => selector(state),
    );

  return { getState, setState, subscribe, useStore };
}
