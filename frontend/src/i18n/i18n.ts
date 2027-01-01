import { createStore } from '../store/createStore';

export interface I18nState {
  lang: string;
  langNames: Record<string, string>;
  translations: Record<string, string>;
  /** 每次语言/翻译表更新 +1，useT 依赖它触发组件重渲染 */
  revision: number;
}

export const i18nStore = createStore<I18nState>({
  lang: 'zh_CN',
  langNames: {},
  translations: {},
  revision: 0,
});

/**
 * 无后端时的最小兜底文案（普通浏览器打开 Vite dev server 的 no-bridge 页面等）。
 * 正常运行时所有文案都由后端 get_app_info / set_lang 返回。
 */
const FALLBACK: Record<string, string> = {
  'app.subtitle': 'Extracter',
  'app.splash_subtitle': '立绘提取工具',
  'app.loading': '正在加载...',
  'app.init_failed': '初始化失败：{msg}',
  'app.status.ready': '就绪',
  'app.no_bridge_hint':
    '未检测到应用后端。请通过 start.bat 启动程序（或运行打包后的 MCE.exe）；在普通浏览器中直接打开页面无法连接 Python 后端。',
};

/** 设置翻译数据（来自 get_app_info / set_lang），并同步 <html lang>（CSS 按语言切换字体） */
export function setI18n(
  translations: Record<string, string> | null | undefined,
  lang: string | null | undefined,
  langNames?: Record<string, string>,
): void {
  const prev = i18nStore.getState();
  i18nStore.setState({
    lang: lang || prev.lang,
    translations: translations || prev.translations,
    langNames: langNames || prev.langNames,
    revision: prev.revision + 1,
  });
  if (lang) document.documentElement.lang = lang;
}

export function getLang(): string {
  return i18nStore.getState().lang;
}

export function getLangNames(): Record<string, string> {
  return i18nStore.getState().langNames;
}

export function hasTranslation(key: string): boolean {
  return key in i18nStore.getState().translations;
}

/** 取翻译文本，支持 {name} 占位符（与旧版 I18N.t 行为一致） */
export function translate(key: string, params?: Record<string, unknown>): string {
  const { translations } = i18nStore.getState();
  let tpl = key in translations ? translations[key] : (FALLBACK[key] ?? key);
  if (params) {
    tpl = tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
  }
  return tpl;
}

/** React Hook：返回随语言切换自动刷新文案的 t() */
export function useT(): (key: string, params?: Record<string, unknown>) => string {
  i18nStore.useStore((s) => s.revision);
  return translate;
}
