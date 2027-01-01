import { showModal } from './modalStore';
import { translate } from '../../i18n/i18n';

/**
 * 确认框（对应旧版 MCE.confirmDialog）：resolve(true) 表示点了确定，
 * 取消 / ✕ / Esc 均 resolve(false)。
 */
export function confirmDialog(
  title: string,
  message: string,
  okLabel?: string,
  cancelLabel?: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    let confirmed = false;
    showModal({
      title,
      body: <div className="desc">{message}</div>,
      footer: ({ close }) => (
        <>
          <button className="btn sm" type="button" onClick={close}>
            {cancelLabel || translate('dialog.cancel')}
          </button>
          <button
            className="btn sm primary"
            type="button"
            onClick={() => {
              confirmed = true;
              close();
            }}
          >
            {okLabel || translate('dialog.ok')}
          </button>
        </>
      ),
      onClose: () => resolve(confirmed),
    });
  });
}
