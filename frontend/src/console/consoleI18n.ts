import { call, hasBridge } from '../bridge/api';
import { i18nStore, setI18n, translate } from '../i18n/i18n';

/**
 * 内置兜底文案：后端未就绪（普通浏览器打开 dev server / 翻译表缺失）时界面仍可读；
 * 后端就绪后由 get_app_info 的翻译表覆盖（仍保留本兜底作为缺失键的回落）。
 */
const FALLBACK: Record<string, Record<string, string>> = {
  zh_CN: {
    'console.title': '日志控制台',
    'console.filter_all': '全部',
    'console.filter_debug': '调试',
    'console.filter_info': '信息',
    'console.filter_warning': '警告',
    'console.filter_error': '错误',
    'console.search_placeholder': '搜索日志…',
    'console.autoscroll': '自动滚动',
    'console.wrap': '自动换行',
    'console.copy': '复制',
    'console.save': '导出日志',
    'console.clear': '清空',
    'console.empty': '暂无日志',
    'console.no_match': '没有匹配的日志',
    'console.status': '共 {total} 行 · 显示 {shown} 行',
    'console.copied': '已复制 {count} 行到剪贴板',
    'console.copy_failed': '复制失败',
    'console.save_done': '日志已保存: {path}',
    'console.save_failed': '保存失败: {msg}',
    'console.jump_latest': '跳到最新',
  },
  en_US: {
    'console.title': 'Log Console',
    'console.filter_all': 'All',
    'console.filter_debug': 'Debug',
    'console.filter_info': 'Info',
    'console.filter_warning': 'Warning',
    'console.filter_error': 'Error',
    'console.search_placeholder': 'Search logs…',
    'console.autoscroll': 'Auto scroll',
    'console.wrap': 'Wrap lines',
    'console.copy': 'Copy',
    'console.save': 'Export log',
    'console.clear': 'Clear',
    'console.empty': 'No logs yet',
    'console.no_match': 'No matching logs',
    'console.status': '{total} lines · showing {shown}',
    'console.copied': 'Copied {count} lines',
    'console.copy_failed': 'Copy failed',
    'console.save_done': 'Log saved: {path}',
    'console.save_failed': 'Save failed: {msg}',
    'console.jump_latest': 'Jump to latest',
  },
  ja_JP: {
    'console.title': 'ログコンソール',
    'console.filter_all': 'すべて',
    'console.filter_debug': 'デバッグ',
    'console.filter_info': '情報',
    'console.filter_warning': '警告',
    'console.filter_error': 'エラー',
    'console.search_placeholder': 'ログを検索…',
    'console.autoscroll': '自動スクロール',
    'console.wrap': '折り返し',
    'console.copy': 'コピー',
    'console.save': 'ログを保存',
    'console.clear': 'クリア',
    'console.empty': 'ログがありません',
    'console.no_match': '一致するログがありません',
    'console.status': '全 {total} 行 · 表示 {shown} 行',
    'console.copied': '{count} 行をコピーしました',
    'console.copy_failed': 'コピーに失敗しました',
    'console.save_done': 'ログを保存しました: {path}',
    'console.save_failed': '保存に失敗しました: {msg}',
    'console.jump_latest': '最新へ',
  },
  mgl_MG: {
    'console.title': 'Log Console',
    'console.filter_all': 'All',
    'console.filter_debug': 'Debug',
    'console.filter_info': 'Info',
    'console.filter_warning': 'Warning',
    'console.filter_error': 'Error',
    'console.search_placeholder': 'Search logs…',
    'console.autoscroll': 'Auto scroll',
    'console.wrap': 'Wrap lines',
    'console.copy': 'Copy',
    'console.save': 'Export log',
    'console.clear': 'Clear',
    'console.empty': 'No logs yet',
    'console.no_match': 'No matching logs',
    'console.status': '{total} lines · showing {shown}',
    'console.copied': 'Copied {count} lines',
    'console.copy_failed': 'Copy failed',
    'console.save_done': 'Log saved: {path}',
    'console.save_failed': 'Save failed: {msg}',
    'console.jump_latest': 'Jump to latest',
  },
};

function fallbackOf(lang: string): Record<string, string> {
  return FALLBACK[lang] || FALLBACK.zh_CN;
}

/** URL query 注入的语言（主进程按 settings.json 的 lang 传入） */
export function queryLang(): string {
  try {
    return new URLSearchParams(location.search).get('lang') || 'zh_CN';
  } catch {
    return 'zh_CN';
  }
}

/**
 * 立即用内置兜底文案切换语言（后端不可用时也不会停在旧语言/键名），并同步窗口标题。
 */
export function applyConsoleFallback(lang: string): void {
  const fb = fallbackOf(lang);
  setI18n(fb, lang);
  document.title = translate('console.title');
}

/**
 * 拉取后端翻译表（单一数据源），与兜底文案合并（缺失键回落内置文案）。
 * 后端未就绪时静默保留兜底文案。
 */
export async function loadConsoleI18n(): Promise<void> {
  if (!hasBridge()) return;
  try {
    const info = await call('get_app_info');
    if (info && info.translations) {
      const lang = info.current_lang || i18nStore.getState().lang;
      setI18n({ ...fallbackOf(lang), ...info.translations }, lang, info.lang_names);
      document.title = translate('console.title');
    }
  } catch {
    /* 后端未就绪：保留内置兜底文案 */
  }
}

/** React Hook：返回随语言切换自动刷新文案的 t() */
export function useConsoleT(): (key: string, params?: Record<string, unknown>) => string {
  i18nStore.useStore((s) => s.revision);
  return translate;
}
