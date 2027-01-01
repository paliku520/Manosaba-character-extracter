import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useT } from '../../i18n/i18n';
import { lightboxStore } from '../../store/lightboxStore';
import { closeLightbox, exportFromLightbox, patchLightbox } from './lightboxActions';

const LB_MIN_RATIO = 0.5; // 最小缩放 = 适配的一半
const LB_STEP = 1.25; // 按钮每次缩放的倍率
const LB_MAX_SCALE = 16; // 绝对上限

function LbIcon({ name }: { name: 'zoomIn' | 'zoomOut' | 'fit' | 'export' | 'close' }) {
  const paths: Record<string, ReactNode> = {
    zoomIn: <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />,
    zoomOut: <path d="m20 20-3.5-3.5M8 11h6" />,
    fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
    export: <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
  };
  const base =
    name === 'zoomIn' || name === 'zoomOut'
      ? { cx: '11', cy: '11', r: '7' }
      : null;
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {base ? <circle {...base} /> : null}
      {paths[name]}
    </svg>
  );
}

/**
 * 放大预览查看器（对应旧版 preview.js 的整屏叠加层）：
 * 滚轮以光标位置缩放、左键拖拽平移、点击空白处 / Esc / 右键关闭，底部操作卡片含导出。
 */
export function Lightbox() {
  const t = useT();
  const lb = lightboxStore.useStore((s) => s.lb);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [shown, setShown] = useState(false);
  const [grabbing, setGrabbing] = useState(false);

  const lbId = lb?.id ?? null;
  const lbSrc = lb?.src ?? null;
  const kind = lb?.kind;
  const closing = !!lb?.closing;
  const loaded = !!lb?.loaded;
  const hasSrc = !!lb?.src;

  /* 入场淡入：先渲染隐藏初始态，再在下两帧加 .show 触发过渡 */
  useEffect(() => {
    if (lbId === null) {
      setShown(false);
      return;
    }
    setShown(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [lbId]);

  /* 适配：整图完整可见、居中不平移 */
  const applyFit = () => {
    const cur = lightboxStore.getState().lb;
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!cur || !stage || !img || !img.naturalWidth) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    if (sw <= 0 || sh <= 0) return;
    const fit = Math.min(sw / img.naturalWidth, sh / img.naturalHeight);
    patchLightbox({ fit, scale: fit, dx: 0, dy: 0, loaded: true });
  };

  /* 图片已缓存完成（complete）时 onLoad 可能不触发：打开/换图后主动检查一次 */
  useEffect(() => {
    if (!lbSrc) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth) applyFit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lbId, lbSrc]);

  /* 以舞台内 (cx, cy) 为中心缩放（默认舞台中心）：保持该点下的内容不动 */
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const cur = lightboxStore.getState().lb;
    const stage = stageRef.current;
    if (!cur || !stage || !cur.fit) return;
    const next = Math.max(cur.fit * LB_MIN_RATIO, Math.min(LB_MAX_SCALE, cur.scale * factor));
    if (Math.abs(next - cur.scale) < 1e-6) return;
    const k = next / cur.scale;
    const ox = (cx === undefined ? stage.clientWidth / 2 : cx) - stage.clientWidth / 2;
    const oy = (cy === undefined ? stage.clientHeight / 2 : cy) - stage.clientHeight / 2;
    patchLightbox({
      dx: cur.dx + (ox - cur.dx) * (1 - k),
      dy: cur.dy + (oy - cur.dy) * (1 - k),
      scale: next,
    });
  };

  /* Esc 关闭（捕获阶段，避免被下层模态吞掉） */
  useEffect(() => {
    if (lbId === null) return;
    const onKey = (e: KeyboardEvent) => {
      const cur = lightboxStore.getState().lb;
      if (!cur || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      closeLightbox();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [lbId]);

  /* 滚轮缩放（以光标位置为中心）：non-passive 原生监听 */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || lbId === null) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lbId]);

  /* 拖拽平移（左键；拖拽过的这一次不触发“点击关闭”） */
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const cur = lightboxStore.getState().lb;
      if (!cur) return;
      const mx = e.clientX - d.x;
      const my = e.clientY - d.y;
      const moved = cur.moved || Math.abs(mx) + Math.abs(my) > 4;
      patchLightbox({ dx: d.dx + mx, dy: d.dy + my, moved });
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setGrabbing(false);
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!lb) return null;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !loaded) return;
    const cur = lightboxStore.getState().lb;
    if (!cur) return;
    dragRef.current = { x: e.clientX, y: e.clientY, dx: cur.dx, dy: cur.dy };
    setGrabbing(true);
    patchLightbox({ moved: false });
    e.preventDefault();
  };

  const zoomLabel =
    Math.abs(lb.scale - lb.fit) < 1e-3 ? t('parts.zoom_fit') : Math.round((lb.scale / lb.fit) * 100) + '%';

  const stop = (fn: () => void) => (e: ReactMouseEvent) => {
    e.stopPropagation();
    fn();
  };

  const showExport = kind === 'composite' || kind === 'sprite';

  return (
    <div
      className={'preview-lightbox' + (shown && !closing ? ' show' : '')}
      onClick={(e) => {
        if ((e.target as Element).closest('.lightbox-bar')) return;
        const cur = lightboxStore.getState().lb;
        if (!cur) return;
        if (cur.moved) {
          patchLightbox({ moved: false });
          return;
        }
        closeLightbox();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        closeLightbox();
      }}
    >
      <div
        className={'lightbox-stage' + (grabbing ? ' grabbing' : '')}
        ref={stageRef}
        onPointerDown={onPointerDown}
      >
        <img
          ref={imgRef}
          className="lightbox-img"
          alt="preview"
          hidden={!hasSrc}
          src={lb.src ?? undefined}
          draggable={false}
          style={{
            transform: `translate(-50%, -50%) translate(${lb.dx}px, ${lb.dy}px) scale(${lb.scale})`,
          }}
          onLoad={applyFit}
        />
        {!hasSrc ? <div className="lightbox-loading">{t('parts.lightbox_loading')}</div> : null}
      </div>
      <div className="lightbox-bottom">
        <div className="lightbox-hint">{t('parts.lightbox_hint')}</div>
        <div className="lightbox-bar">
          <span className="lightbox-zoom">{zoomLabel}</span>
          <button
            type="button"
            className="btn sm ghost"
            aria-label={t('parts.lightbox_zoom_out')}
            disabled={!hasSrc}
            onClick={stop(() => zoomAt(1 / LB_STEP))}
          >
            <LbIcon name="zoomOut" />
            <span>{t('parts.lightbox_zoom_out')}</span>
          </button>
          <button
            type="button"
            className="btn sm ghost"
            aria-label={t('parts.lightbox_zoom_in')}
            disabled={!hasSrc}
            onClick={stop(() => zoomAt(LB_STEP))}
          >
            <LbIcon name="zoomIn" />
            <span>{t('parts.lightbox_zoom_in')}</span>
          </button>
          <button
            type="button"
            className="btn sm ghost"
            aria-label={t('parts.lightbox_fit')}
            disabled={!hasSrc}
            onClick={stop(() => applyFit())}
          >
            <LbIcon name="fit" />
            <span>{t('parts.lightbox_fit')}</span>
          </button>
          {showExport ? (
            <button
              type="button"
              className="btn sm primary"
              aria-label={t(kind === 'sprite' ? 'preview.lightbox_export_current' : 'parts.lightbox_export')}
              disabled={!hasSrc}
              onClick={stop(() => exportFromLightbox())}
            >
              <LbIcon name="export" />
              <span>{t(kind === 'sprite' ? 'preview.lightbox_export_current' : 'parts.lightbox_export')}</span>
            </button>
          ) : null}
          <button
            type="button"
            className="btn sm"
            aria-label={t('parts.lightbox_close')}
            onClick={stop(() => closeLightbox())}
          >
            <LbIcon name="close" />
            <span>{t('parts.lightbox_close')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
