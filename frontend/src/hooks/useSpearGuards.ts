import { useEffect } from 'react';
import { partsStore } from '../store/partsStore';

/**
 * 长矛彩蛋锁定期间的全局拦截（对应旧版 core.js 的全局监听）：
 *  - 屏蔽右键菜单；
 *  - 除标题栏窗口控件（最小化/最大化/关闭）与（合成完成后）预览中的人物外，捕获阶段拦截所有点击。
 */
export function useSpearGuards(): void {
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (partsStore.getState().spear.active) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onClick = (e: MouseEvent) => {
      const spear = partsStore.getState().spear;
      if (!spear.active) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest('#tb-min, #tb-max, #tb-close')) return;
      if (spear.previewReady && target && target.closest('#preview-img')) return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('click', onClick, true);
    };
  }, []);
}
