import type { ReactNode } from 'react';
import { createStore } from '../../store/createStore';

export interface ModalHelpers {
  /** 关闭当前模态（会走 canClose 校验与 onClose 回调） */
  close: () => void;
}

export type ModalContent = ReactNode | ((helpers: ModalHelpers) => ReactNode);

export interface ModalOptions {
  /** 标题文本（与 titleKey 二选一；titleKey 会随语言切换自动刷新） */
  title?: ReactNode;
  titleKey?: string;
  /** 标准内容：渲染到 .modal-body 内 */
  body?: ModalContent;
  /** 标准底部按钮：渲染到 .modal-footer 内（不传则不显示底栏） */
  footer?: ModalContent;
  /** 完全自定义内容（自行渲染 .modal-body / .modal-footer），如带倒计时与内部状态的弹窗 */
  content?: (helpers: ModalHelpers) => ReactNode;
  className?: string;
  /** 关闭前校验：返回 false 时忽略本次关闭（例如强制阅读倒计时） */
  canClose?: () => boolean;
  /** 禁用右上角关闭按钮的视觉态（需在倒计时结束时主动更新） */
  closeDisabled?: boolean;
  onClose?: () => void;
}

export interface ModalEntry extends ModalOptions {
  id: number;
}

export interface ModalHandle {
  id: number;
  close: () => void;
}

export const modalStore = createStore<{ stack: ModalEntry[] }>({ stack: [] });

let seq = 0;

export function showModal(opts: ModalOptions): ModalHandle {
  const id = ++seq;
  modalStore.setState((s) => ({ stack: [...s.stack, { ...opts, id }] }));
  return { id, close: () => closeModal(id) };
}

/** 局部更新某个模态（例如关闭按钮的禁用态）；字段值未变化时不触发重渲染 */
export function updateModal(id: number, patch: Partial<ModalOptions>): void {
  modalStore.setState((s) => {
    const cur = s.stack.find((m) => m.id === id);
    if (!cur) return {};
    let changed = false;
    for (const key of Object.keys(patch) as (keyof ModalOptions)[]) {
      if (!Object.is(cur[key], patch[key])) {
        changed = true;
        break;
      }
    }
    if (!changed) return {};
    return { stack: s.stack.map((m) => (m.id === id ? { ...m, ...patch } : m)) };
  });
}

export function closeModal(id: number): void {
  const entry = modalStore.getState().stack.find((m) => m.id === id);
  if (!entry) return;
  if (entry.canClose && !entry.canClose()) return;
  modalStore.setState((s) => ({ stack: s.stack.filter((m) => m.id !== id) }));
  entry.onClose?.();
}

export function closeTopModal(): void {
  const { stack } = modalStore.getState();
  const top = stack[stack.length - 1];
  if (top) closeModal(top.id);
}
