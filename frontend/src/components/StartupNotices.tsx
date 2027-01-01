import { useEffect, useState } from 'react';
import { call } from '../bridge/api';
import { translate, useT } from '../i18n/i18n';
import { appStore } from '../store/appStore';
import { showModal, updateModal, type ModalHandle } from './modal/modalStore';

const SPOILER_HOLD_SEC = 5;
const DISCLAIMER_KEYS = [
  'about.disclaimer_p1',
  'about.disclaimer_p2',
  'about.disclaimer_p3',
  'about.disclaimer_p4',
  'about.disclaimer_p5',
];

/**
 * 启动剧透提示弹窗正文：内嵌完整免责声明，须停留 SPOILER_HOLD_SEC 秒后才允许关闭
 * （含 ✕ / Esc / 按钮），勾选「不再提示」并点继续后持久化到 settings.json。
 */
function SpoilerContent({
  close,
  onLockChange,
}: {
  close: () => void;
  onLockChange: (locked: boolean) => void;
}) {
  const t = useT();
  const [remaining, setRemaining] = useState(SPOILER_HOLD_SEC);
  const [never, setNever] = useState(false);

  useEffect(() => {
    onLockChange(remaining > 0);
  }, [remaining, onLockChange]);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const locked = remaining > 0;

  return (
    <>
      <div className="modal-body">
        <div className="desc">{t('dialog.spoiler_msg')}</div>
        <div className="spoiler-note-title">{t('about.disclaimer_title')}</div>
        <div className="spoiler-note">
          {DISCLAIMER_KEYS.map((key) => (
            <p key={key}>{t(key)}</p>
          ))}
        </div>
        <label className="form-row" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={never}
            onChange={(e) => setNever(e.target.checked)}
          />
          <span>{t('dialog.spoiler_never')}</span>
        </label>
      </div>
      <div className="modal-footer">
        {locked ? (
          <span className="spoiler-wait">{t('dialog.spoiler_wait', { sec: remaining })}</span>
        ) : null}
        <button
          className="btn sm"
          type="button"
          disabled={locked}
          onClick={() => void call('quit_app')}
        >
          {t('dialog.spoiler_quit')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          disabled={locked}
          onClick={() => {
            if (never) void call('set_no_spoiler', true);
            close();
          }}
        >
          {t('dialog.spoiler_continue')}
        </button>
      </div>
    </>
  );
}

/** 启动时展示剧透提示（已勾选「不再提示」时跳过） */
export function showSpoilerNotice(): void {
  if (appStore.getState().info?.no_spoiler) return;
  const lock = { locked: true };
  let handle: ModalHandle | null = null;
  handle = showModal({
    titleKey: 'dialog.spoiler_title',
    canClose: () => !lock.locked,
    closeDisabled: true,
    content: ({ close }) => (
      <SpoilerContent
        close={close}
        onLockChange={(locked) => {
          lock.locked = locked;
          if (handle) updateModal(handle.id, { closeDisabled: locked });
        }}
      />
    ),
  });
}

/** 测试版提示（版本号含 pre/rc/beta/alpha 时展示，点击确定关闭） */
export function showPrereleaseNotice(version: string): void {
  showModal({
    titleKey: 'dialog.prerelease_title',
    body: () => (
      <div className="desc">{translate('dialog.prerelease_msg', { version })}</div>
    ),
    footer: ({ close }) => (
      <button className="btn sm primary" type="button" onClick={close}>
        {translate('dialog.ok')}
      </button>
    ),
  });
}
