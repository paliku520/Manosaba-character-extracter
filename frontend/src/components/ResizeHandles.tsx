import { useEffect, useRef } from 'react';
import { call } from '../bridge/api';
import { appStore } from '../store/appStore';

const HANDLES: Array<{ dir: string; cls: string }> = [
  { dir: 't', cls: 'rh-n' },
  { dir: 'b', cls: 'rh-s' },
  { dir: 'r', cls: 'rh-e' },
  { dir: 'l', cls: 'rh-w' },
  { dir: 'tl', cls: 'rh-nw' },
  { dir: 'tr', cls: 'rh-ne' },
  { dir: 'bl', cls: 'rh-sw' },
  { dir: 'br', cls: 'rh-se' },
];

/** 无边框窗口 8 个边缘/角落缩放手柄（screen 坐标增量交给主进程 setBounds） */
export function ResizeHandles() {
  const maximized = appStore.useStore((s) => s.maximized);
  const dragRef = useRef<{ dir: string; sx: number; sy: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const st = dragRef.current;
      if (!st) return;
      const dx = e.screenX - st.sx;
      const dy = e.screenY - st.sy;
      st.sx = e.screenX;
      st.sy = e.screenY;
      void call('window_resize', st.dir, dx, dy);
    };
    const onUp = () => {
      dragRef.current = null;
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  // 最大化时隐藏手柄（与旧版 setMaxState 行为一致）
  if (maximized) return null;

  return (
    <div id="resize-handles">
      {HANDLES.map((h) => (
        <div
          key={h.dir}
          className={'rh ' + h.cls}
          data-dir={h.dir}
          onMouseDown={(e) => {
            if (e.button !== 0 || appStore.getState().maximized) return;
            dragRef.current = { dir: h.dir, sx: e.screenX, sy: e.screenY };
            e.preventDefault();
            e.stopPropagation();
          }}
        />
      ))}
    </div>
  );
}
