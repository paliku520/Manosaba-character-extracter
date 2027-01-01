import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useT } from '../../i18n/i18n';
import { showModal } from '../../components/modal/modalStore';
import { nameplateStore } from '../../store/nameplateStore';
import {
  NP_PALETTE,
  colorLabel,
  hexToHsl,
  hexToRgb,
  parseColor,
  planeBackgroundCss,
  planeColorAt,
  rgbToHex,
} from './nameplateColors';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function NameplateColorModal({ close }: { close: () => void }) {
  const t = useT();
  const draft = (nameplateStore.getState().headColor || '#FFFFFF').toUpperCase();

  const [color, setColor] = useState(draft);
  const colorRef = useRef(draft);
  const pvRef = useRef<HTMLSpanElement>(null);
  const hxRef = useRef<HTMLInputElement>(null);
  const rRef = useRef<HTMLInputElement>(null);
  const gRef = useRef<HTMLInputElement>(null);
  const bRef = useRef<HTMLInputElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);

  // 光标定位：拖动取色时直接用指针原始坐标（xy），只有颜色由外部改变（选角色色 / 输 hex /
  // 打开模态）才从颜色反推，避免纯黑/纯白或色相 0≡360 时光标横跳。
  const moveCursor = (xy?: { x: number; y: number }) => {
    const cur = cursorRef.current;
    if (!cur) return;
    let x: number;
    let y: number;
    if (xy) {
      x = clamp01(xy.x);
      y = clamp01(xy.y);
    } else {
      const hsl = hexToHsl(colorRef.current);
      x = clamp01(hsl.h / 360);
      y = hsl.l >= 50 ? (100 - hsl.l) / 100 : 1 - hsl.l / 100;
    }
    cur.style.left = (x * 100).toFixed(2) + '%';
    cur.style.top = (y * 100).toFixed(2) + '%';
  };

  /** 把当前颜色回写到 R/G/B 三个数值框 */
  const syncRgbInputs = () => {
    const c = hexToRgb(colorRef.current);
    if (rRef.current) rRef.current.value = String(c.r);
    if (gRef.current) gRef.current.value = String(c.g);
    if (bRef.current) bRef.current.value = String(c.b);
  };

  // keep: '' = 全部回写（点色板/初始化）；'hex' = 不回写 hex 框；'rgb' = 不回写 R/G/B 框
  // （正在输入的框不回写，否则光标会跳位）
  const apply = (next: string, keep?: '' | 'hex' | 'rgb', xy?: { x: number; y: number }) => {
    colorRef.current = next;
    setColor(next);
    if (pvRef.current) pvRef.current.style.background = next;
    if (keep !== 'hex' && hxRef.current) hxRef.current.value = next;
    if (keep !== 'rgb') syncRgbInputs();
    moveCursor(xy);
  };

  useEffect(() => {
    apply(draft, '');
    const id = window.setTimeout(() => hxRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 取色板：按下并拖动连续取色（坐标超界时颜色贴到端色、光标停在边缘）
  const pick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const plane = planeRef.current;
    if (!plane) return;
    const r = plane.getBoundingClientRect();
    const w = plane.clientWidth;
    const h = plane.clientHeight;
    if (!w || !h) return;
    const x = (e.clientX - r.left - plane.clientLeft) / w;
    const y = (e.clientY - r.top - plane.clientTop) / h;
    apply(planeColorAt(x, y), '', { x, y });
  };

  const onRgbInput = () => {
    const parts = [rRef.current?.value || '', gRef.current?.value || '', bRef.current?.value || ''].map(
      (s) => s.trim(),
    );
    if (!parts.every((s) => /^\d{1,3}$/.test(s))) return;
    const n = parts.map(Number);
    if (n.some((v) => v > 255)) return;
    apply(rgbToHex(n[0], n[1], n[2]), 'rgb');
  };

  const initRgb = hexToRgb(draft);

  return (
    <>
      <div className="modal-body">
        <div className="np-color-modal">
          <div className="np-color-top">
            <span
              className="np-color-preview"
              id="npm-preview"
              ref={pvRef}
              style={{ background: draft }}
            />
            <input
              type="text"
              className="np-input np-color-hex"
              id="npm-hex"
              ref={hxRef}
              maxLength={18}
              defaultValue={draft}
              placeholder="#FFFFFF"
              spellCheck={false}
              autoComplete="off"
              data-tip={t('np.color_input_hint')}
              onInput={(e) => {
                const v = parseColor(e.currentTarget.value);
                if (v) apply(v, 'hex');
              }}
            />
          </div>
          <div className="np-color-rgb">
            <label className="np-rgb-field">
              R
              <input
                type="text"
                className="np-input np-rgb-input"
                id="npm-r"
                ref={rRef}
                maxLength={3}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                defaultValue={String(initRgb.r)}
                onInput={onRgbInput}
                onBlur={syncRgbInputs}
              />
            </label>
            <label className="np-rgb-field">
              G
              <input
                type="text"
                className="np-input np-rgb-input"
                id="npm-g"
                ref={gRef}
                maxLength={3}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                defaultValue={String(initRgb.g)}
                onInput={onRgbInput}
                onBlur={syncRgbInputs}
              />
            </label>
            <label className="np-rgb-field">
              B
              <input
                type="text"
                className="np-input np-rgb-input"
                id="npm-b"
                ref={bRef}
                maxLength={3}
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                defaultValue={String(initRgb.b)}
                onInput={onRgbInput}
                onBlur={syncRgbInputs}
              />
            </label>
          </div>
          <div className="np-color-grid" id="npm-roles">
            {NP_PALETTE.map((c) => (
              <button
                key={c.id || 'white'}
                type="button"
                className={
                  'np-color-item' +
                  (c.color.toUpperCase() === color.toUpperCase() ? ' selected' : '')
                }
                data-color={c.color}
                data-id={c.id}
                data-tip={colorLabel(c.id)}
                onClick={() => apply(c.color, '')}
              >
                <span className="np-swatch" style={{ background: c.color }} />
              </button>
            ))}
          </div>
          <div
            className="np-color-plane np-color-plane-lg"
            id="npm-plane"
            ref={planeRef}
            style={{ backgroundImage: planeBackgroundCss() }}
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
              pick(e);
            }}
            onPointerMove={(e) => {
              let captured = false;
              try {
                captured = e.currentTarget.hasPointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
              if (captured) pick(e);
            }}
          >
            <span className="np-color-cursor" id="npm-cursor" ref={cursorRef} />
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.cancel')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            nameplateStore.setState({ headColor: colorRef.current });
            close();
          }}
        >
          {t('dialog.ok')}
        </button>
      </div>
    </>
  );
}

/** 打开首字颜色模态：角色主题色 + 坐标取色板 + hex / RGB 输入 */
export function openNameplateColorModal(): void {
  showModal({
    titleKey: 'np.head_color',
    className: 'np-color-modal-wrap',
    content: ({ close }) => <NameplateColorModal close={close} />,
  });
}

// 供样式/调试引用（保持与旧版一致的色板导出）
export const NP_HEAD_COLOR_PALETTE = NP_PALETTE;
