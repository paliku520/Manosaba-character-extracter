import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/theme.css';
import './console.css';
import { electron } from '../bridge/api';
import type { AppearancePayload } from '../bridge/types';
import { ConsoleApp } from './ConsoleApp';
import { applyConsoleFallback, loadConsoleI18n, queryLang } from './consoleI18n';
import { initLogHistory, pushLogLine } from './consoleStore';

/* 日志控制台窗口入口：
 *   - 主题变量/配色来自 src/styles/theme.css（与主界面同一份），字体声明由 public/fonts.css 提供
 *   - 数据：preload 暴露的 window.__electron.logConsole.onEvent（init 回放 + 增量 line）
 *   - 外观：window.__electron.appearance.onUpdate（主窗口主题/主题色/语言/动画变更即时同步）
 */

interface LogConsoleEvent {
  type?: string;
  banner?: string;
  lines?: string[];
  text?: string;
  append?: boolean;
}

function handleLogEvent(ev: unknown): void {
  if (!ev || typeof ev !== 'object') return;
  const e = ev as LogConsoleEvent;
  if (e.type === 'init') {
    initLogHistory(e.banner || '', e.lines || []);
    return;
  }
  if (e.type === 'line') {
    pushLogLine(e.text, !!e.append);
  }
}

function applyAppearance(a: unknown): void {
  if (!a || typeof a !== 'object') return;
  const p = a as AppearancePayload;
  const root = document.documentElement;
  if (p.theme) root.dataset.theme = p.theme;
  if (p.accent) root.dataset.accent = p.accent;
  document.body.classList.toggle('no-anim', !!p.disableAnimations);
  // 语言变化：先用内置兜底文案立即切换（后端不可用也不至于停在旧语言），
  // 再拉取后端翻译表覆盖（含窗口标题）
  if (p.lang && p.lang !== root.lang) {
    root.lang = p.lang;
    applyConsoleFallback(p.lang);
    void loadConsoleI18n();
  }
}

// 先用内置兜底文案立即渲染（标题/语言不闪烁），随后由后端翻译表覆盖
applyConsoleFallback(queryLang());

const api = electron();
// 先订阅（preload 会按序回放订阅前缓存的事件：init 在前、增量日志随后），再拉取翻译表
api?.logConsole.onEvent(handleLogEvent);
// 外观订阅：preload 会在订阅时回放最后一次广播，保证打开较慢也不漏掉主窗口的改动
api?.appearance.onUpdate(applyAppearance);
void loadConsoleI18n();

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');

createRoot(container).render(
  <StrictMode>
    <ConsoleApp />
  </StrictMode>,
);
