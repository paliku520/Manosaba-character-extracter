import { toast } from '../components/toast/toastStore';
import { translate } from '../i18n/i18n';

/** 复制文本到剪贴板（优先 Clipboard API，回退 execCommand），成功后 toast 提示 */
export function copyText(text: string): void {
  const done = () => toast(translate('app.copied', { text }), 'success');
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) done();
    } catch {
      /* ignore */
    }
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}
