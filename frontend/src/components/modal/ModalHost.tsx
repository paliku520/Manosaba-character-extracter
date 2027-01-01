import { useEffect } from 'react';
import { useT } from '../../i18n/i18n';
import { closeModal, closeTopModal, modalStore } from './modalStore';

/** 模态框宿主：渲染到 #modal-root；仅最上层模态响应 Esc；支持堆叠嵌套 */
export function ModalHost() {
  const t = useT();
  const stack = modalStore.useStore((s) => s.stack);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeTopModal();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div id="modal-root">
      {stack.map((m) => {
        const helpers = { close: () => closeModal(m.id) };
        return (
          <div className="modal-backdrop" key={m.id}>
            <div
              className={'modal' + (m.className ? ' ' + m.className : '')}
              role="dialog"
              aria-modal="true"
            >
              <div className="modal-header">
                <h3>{m.titleKey ? t(m.titleKey) : m.title}</h3>
                <button
                  className="modal-close"
                  type="button"
                  disabled={!!m.closeDisabled}
                  onClick={helpers.close}
                >
                  ✕
                </button>
              </div>
              {m.content ? (
                m.content(helpers)
              ) : (
                <>
                  <div className="modal-body">
                    {typeof m.body === 'function' ? m.body(helpers) : m.body}
                  </div>
                  {m.footer ? (
                    <div className="modal-footer">
                      {typeof m.footer === 'function' ? m.footer(helpers) : m.footer}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
