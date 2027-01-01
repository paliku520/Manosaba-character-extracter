import { useEffect } from 'react';
import { appStore } from '../store/appStore';

/**
 * 调试模式资源监视（前端部分）：始终运行的轻量 rAF 帧率统计，每秒采样一次
 * FPS 与窗口分辨率写入 appStore.res；非调试模式下标题栏隐藏显示（后端内存/CPU 见 useShellEvents）。
 */
export function useResMonitor(): void {
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = 0;

    const loop = () => {
      frames += 1;
      const now = performance.now();
      if (now - last >= 1000) {
        const fps = Math.round((frames * 1000) / (now - last));
        frames = 0;
        last = now;
        const res = appStore.getState().res;
        appStore.setState({
          res: {
            ...res,
            fps,
            winWidth: window.outerWidth || window.innerWidth,
            winHeight: window.outerHeight || window.innerHeight,
          },
        });
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}
