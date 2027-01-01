import { useEffect, useRef } from 'react';
import type { BackendEvents } from './types';

type Handler<T> = (payload: T) => void;

interface PywebviewEventsHost {
  __pywebview?: {
    events?: Record<string, (payload: unknown) => void>;
  };
}

const bus = new Map<string, Set<Handler<unknown>>>();
let installed = false;

function eventsObject(): Record<string, (payload: unknown) => void> {
  const w = window as unknown as PywebviewEventsHost;
  w.__pywebview = w.__pywebview || {};
  w.__pywebview.events = w.__pywebview.events || {};
  return w.__pywebview.events;
}

function ensureInstalled(): void {
  if (installed) return;
  installed = true;
  // 触发一次，保证 preload 创建的 __pywebview.events 对象存在（不存在则兜底创建）
  eventsObject();
}

/** 本地分发：按事件名通知所有订阅者（一个订阅者抛错不影响其它订阅者） */
function dispatch(event: string, payload: unknown): void {
  const set = bus.get(event);
  if (!set) return;
  for (const handler of Array.from(set)) {
    try {
      handler(payload);
    } catch (err) {
      console.error(`[events] handler for "${event}" failed`, err);
    }
  }
}

/**
 * 订阅后端事件（preload 的 `window.__pywebview.events.<event>(payload)`）。
 * 与旧版「每个事件只能挂一个处理函数」不同，这里支持同一事件多个订阅者；
 * 返回取消订阅函数。
 */
export function onEvent<T = unknown>(event: string, handler: Handler<T>): () => void {
  ensureInstalled();
  let set = bus.get(event);
  if (!set) {
    set = new Set<Handler<unknown>>();
    bus.set(event, set);
    // preload 在事件到达时动态读取 events[event] 并调用，因此按事件名挂一个分发器即可
    eventsObject()[event] = (payload: unknown) => dispatch(event, payload);
  }
  set.add(handler as Handler<unknown>);
  return () => {
    const current = bus.get(event);
    if (!current) return;
    current.delete(handler as Handler<unknown>);
    if (current.size === 0) {
      bus.delete(event);
      delete eventsObject()[event];
    }
  };
}

/** 在 React 组件中订阅后端事件（自动在卸载时取消订阅，回调始终取最新闭包） */
export function useBackendEvent<K extends keyof BackendEvents>(
  event: K,
  handler: Handler<BackendEvents[K]>,
): void {
  const name = event as string;
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => onEvent<BackendEvents[K]>(name, (payload) => ref.current(payload)), [name]);
}
