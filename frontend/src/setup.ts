import { call, hasBridge } from './bridge/api';

/**
 * 将前端 console 输出转发到 Python 控制台（后端标记为 [JS] 来源，与 Python 日志区分）。
 * 必须在业务代码大量输出日志之前安装。
 */
export function installConsoleForward(): void {
  if (!hasBridge()) return;
  const levelMap: Record<string, string> = {
    log: 'info',
    info: 'info',
    warn: 'warning',
    error: 'error',
    debug: 'debug',
  };

  (['log', 'info', 'warn', 'error', 'debug'] as const).forEach((method) => {
    const orig = console[method];
    console[method] = (...args: unknown[]) => {
      try {
        const msg = args
          .map((a) => {
            if (typeof a === 'string') return a;
            try {
              return JSON.stringify(a);
            } catch {
              return String(a);
            }
          })
          .join(' ');
        void call('log_js', levelMap[method] || 'info', msg).catch(() => {});
      } catch {
        /* 转发失败不影响本地输出 */
      }
      orig.apply(console, args);
    };
  });
}

/**
 * 全局守卫：
 *  - 禁用原生图片拖拽（拖动 logo / 部件缩略图会拖出半透明“拖影”，观感像 bug；
 *    预览图平移是自实现 mousedown 拖拽，不依赖 HTML5 拖拽）。
 */
export function installGlobalGuards(): void {
  document.addEventListener('dragstart', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === 'IMG') e.preventDefault();
  });
}
