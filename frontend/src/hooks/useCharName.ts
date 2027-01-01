import { appStore } from '../store/appStore';
import { i18nStore } from '../i18n/i18n';
import { useT } from '../i18n/i18n';

/**
 * 返回当前语言 / 「显示原始文件名」设置下的角色名格式化函数。
 * 同时订阅 i18n 语言与 info.show_original_name，任一变化都会触发组件重渲染。
 */
export function useCharName(): (name: string) => string {
  useT();
  const showOriginal = appStore.useStore((s) => !!s.info?.show_original_name);
  return (name: string) => {
    if (!name) return name;
    if (showOriginal) return name;
    const key = 'char.' + name;
    const translations = i18nStore.getState().translations;
    return key in translations ? translations[key] : name;
  };
}
