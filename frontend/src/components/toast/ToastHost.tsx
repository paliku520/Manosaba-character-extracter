import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  dismissToast,
  MAX_TOASTS,
  TOAST_BOTTOM,
  TOAST_COLORS,
  TOAST_GAP,
  toastStore,
  type ToastItem,
} from './toastStore';

/** 单条 toast：挂载后双 rAF 触发滑入过渡（与旧版实现一致） */
function ToastView({
  item,
  bottom,
  onMeasure,
}: {
  item: ToastItem;
  bottom: number;
  onMeasure: (id: number, height: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const color = TOAST_COLORS[item.type] ?? TOAST_COLORS.info;

  useEffect(() => {
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);

  useLayoutEffect(() => {
    if (ref.current) onMeasure(item.id, ref.current.offsetHeight);
  }, [item.id, item.message, onMeasure]);

  const cls = 'toast' + (item.leaving ? ' hide' : shown ? ' show' : '');
  return (
    <div ref={ref} className={cls} style={{ bottom: `${bottom}px`, borderColor: color }}>
      <span className="toast-msg">{item.message}</span>
      <button
        className="toast-close"
        type="button"
        aria-label="close"
        onClick={() => dismissToast(item.id)}
      >
        ✕
      </button>
      <div className="toast-progress" style={{ background: color }} />
    </div>
  );
}

/**
 * Toast 宿主：堆叠布局与旧版一致——最新的在最底部，旧的往上叠，
 * 通过过渡 bottom 实现平滑位移；最多同时显示 MAX_TOASTS 条。
 */
export function ToastHost() {
  const items = toastStore.useStore((s) => s.items);
  const [heights, setHeights] = useState<Record<number, number>>({});

  const onMeasure = (id: number, height: number) => {
    setHeights((prev) => (prev[id] === height ? prev : { ...prev, [id]: height }));
  };

  // 清理已被移除条目的高度记录
  useEffect(() => {
    setHeights((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      const alive = new Set(items.map((it) => it.id));
      let changed = false;
      const next: Record<number, number> = {};
      for (const k of keys) {
        const id = Number(k);
        if (alive.has(id)) next[id] = prev[id];
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [items]);

  // 最新加入的在最底部，旧的往上堆叠
  const bottoms: Record<number, number> = {};
  let bottom = TOAST_BOTTOM;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    bottoms[it.id] = bottom;
    bottom += (heights[it.id] ?? 0) + TOAST_GAP;
  }

  return (
    <div id="toast-root">
      {items.slice(-MAX_TOASTS).map((it) => (
        <ToastView key={it.id} item={it} bottom={bottoms[it.id] ?? TOAST_BOTTOM} onMeasure={onMeasure} />
      ))}
    </div>
  );
}
