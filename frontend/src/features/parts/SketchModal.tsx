import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/i18n';
import { showModal } from '../../components/modal/modalStore';
import { partsStore } from '../../store/partsStore';
import { setSketchText } from './partsActions';

function SketchModal({ close }: { close: () => void }) {
  const t = useT();
  const [text, setText] = useState(() => partsStore.getState().sketchText || '');
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <>
      <div className="modal-body">
        <textarea
          ref={ref}
          className="sketch-modal-textarea"
          rows={5}
          maxLength={500}
          value={text}
          onChange={(e) => {
            // 最大行数限制：超过 5 行时截断到前 5 行
            const lines = e.target.value.split('\n');
            setText(lines.length > 5 ? lines.slice(0, 5).join('\n') : e.target.value);
          }}
        />
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.cancel')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            setSketchText(text);
            close();
          }}
        >
          {t('dialog.ok')}
        </button>
      </div>
    </>
  );
}

/** 打开素描本文本编辑模态窗口（最大 5 行；确定后提交并刷新预览） */
export function openSketchModal(): void {
  showModal({
    titleKey: 'parts.sketch_label',
    content: ({ close }) => <SketchModal close={close} />,
  });
}
