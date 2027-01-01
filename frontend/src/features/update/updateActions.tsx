import { useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import { call } from '../../bridge/api';
import type { UpdateResultPayload } from '../../bridge/types';
import { translate, useT } from '../../i18n/i18n';
import { appStore, clearProgress, setAppInfoFields, setStatus } from '../../store/appStore';
import { showModal } from '../../components/modal/modalStore';
import { toast } from '../../components/toast/toastStore';
import { renderReleaseNotes } from './releaseNotes';

function UpdateDialogContent({ r, close }: { r: UpdateResultPayload; close: () => void }) {
  const t = useT();
  // 弹窗打开后再勾选「不再显示」只持久化设置，不立即隐藏当前说明（与旧版一致）
  const [notesVisible] = useState(() => appStore.getState().info?.show_release_notes !== false);
  const [hideChecked, setHideChecked] = useState(false);
  const notes = (r.notes || '').trim();

  // 说明内的链接统一交给后端在系统浏览器打开
  const openLink = (e: ReactMouseEvent | ReactKeyboardEvent) => {
    const el = (e.target as Element | null)?.closest?.('.rn-link');
    const url = el?.getAttribute('data-url');
    if (url) {
      e.preventDefault();
      void call('open_url', url);
    }
  };

  return (
    <>
      <div className="modal-body">
        <div className="desc">
          {t('dialog.update_available_msg', { new: r.latest, current: r.current })}
        </div>
        {notesVisible ? (
          <>
            <div className="update-notes-title">{t('dialog.release_notes_title')}</div>
            {notes ? (
              <div
                className="update-notes"
                onClick={openLink}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openLink(e);
                }}
                // renderReleaseNotes 内部先整体 HTML 转义再套固定标签，无注入风险
                dangerouslySetInnerHTML={{ __html: renderReleaseNotes(notes) }}
              />
            ) : (
              <div className="update-notes is-empty">{t('dialog.release_notes_empty')}</div>
            )}
            <label className="form-row update-notes-hide">
              <input
                type="checkbox"
                checked={hideChecked}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setHideChecked(checked);
                  const val = !checked;
                  setAppInfoFields({ show_release_notes: val });
                  void call('set_show_release_notes', val);
                }}
              />
              <span>{t('dialog.release_notes_hide')}</span>
            </label>
          </>
        ) : null}
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.close')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            if (r.url) void call('open_url', r.url);
            close();
          }}
        >
          {t('dialog.open_release')}
        </button>
      </div>
    </>
  );
}

/** 更新弹窗：版本信息 +（可在设置中关闭 / 弹窗内关闭的）Release 更新内容 + 前往下载 */
export function showUpdateDialog(r: UpdateResultPayload): void {
  showModal({
    titleKey: 'dialog.update_available_title',
    content: ({ close }) => <UpdateDialogContent r={r} close={close} />,
  });
}

/** update_result 事件处理 */
export function handleUpdateResult(r: UpdateResultPayload): void {
  if (!r.silent) clearProgress();
  if (r.status === 'available') {
    showUpdateDialog(r);
    if (!r.silent) setStatus(translate('app.status.ready'));
  } else if (!r.silent && r.status === 'latest') {
    setStatus(translate('app.status.ready'));
    toast(translate('dialog.update_latest_msg', { current: r.current }), 'success');
  } else if (!r.silent && r.status === 'error') {
    setStatus(translate('app.status.ready'));
    toast(translate('dialog.update_check_error_msg', { msg: r.message || '' }), 'error');
  }
}
