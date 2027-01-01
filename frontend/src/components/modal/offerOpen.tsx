import type { ReactNode } from 'react';
import { translate } from '../../i18n/i18n';
import { call } from '../../bridge/api';
import { showModal } from './modalStore';

/** 「完成 / 成功」后询问是否打开输出位置（导出完成、保存合成图、背景导出共用） */
export function offerOpen(title: string, message: ReactNode, path: string | undefined): void {
  showModal({
    title,
    body: <div className="desc">{message}</div>,
    footer: ({ close }) => (
      <>
        <button className="btn sm" type="button" onClick={close}>
          {translate('dialog.close')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            if (path) void call('open_path', path);
            close();
          }}
        >
          {translate('dialog.open_output')}
        </button>
      </>
    ),
  });
}
