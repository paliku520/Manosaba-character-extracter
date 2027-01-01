import { createStore } from '../../store/createStore';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  /** 正在滑出（保留占位 350ms 后移除） */
  leaving: boolean;
}

export const TOAST_DURATION = 3500;
export const MAX_TOASTS = 4;
export const TOAST_GAP = 12;
export const TOAST_BOTTOM = 24;

export const TOAST_COLORS: Record<ToastType, string> = {
  info: '#58a6ff',
  success: '#35d07f',
  warning: '#fbbf24',
  error: '#f85149',
};

export const toastStore = createStore<{ items: ToastItem[] }>({ items: [] });

let seq = 0;
const timers = new Map<number, number>();

function removeToast(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
  toastStore.setState((s) => ({ items: s.items.filter((it) => it.id !== id) }));
}

/** 关闭一条 toast（开始滑出动画，350ms 后真正移除） */
export function dismissToast(id: number): void {
  const item = toastStore.getState().items.find((it) => it.id === id);
  if (!item || item.leaving) return;
  toastStore.setState((s) => ({
    items: s.items.map((it) => (it.id === id ? { ...it, leaving: true } : it)),
  }));
  const timer = window.setTimeout(() => removeToast(id), 350);
  timers.set(id, timer);
}

/** 弹出一条 toast（对应旧版 MCE.toast(msg, type)） */
export function toast(message: string, type: ToastType = 'info'): void {
  const { items } = toastStore.getState();
  // 超出最大数量时立即移除最旧的（含其计时器）
  if (items.length >= MAX_TOASTS) {
    const overflow = items.slice(0, items.length - MAX_TOASTS + 1);
    for (const old of overflow) {
      const timer = timers.get(old.id);
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timers.delete(old.id);
      }
    }
    toastStore.setState({ items: items.slice(overflow.length) });
  }

  const id = ++seq;
  const item: ToastItem = { id, message: String(message ?? ''), type, leaving: false };
  toastStore.setState((s) => ({ items: [...s.items, item] }));
  timers.set(id, window.setTimeout(() => dismissToast(id), TOAST_DURATION));
}
