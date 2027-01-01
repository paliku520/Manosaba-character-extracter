import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { call } from '../../bridge/api';
import { useT } from '../../i18n/i18n';
import { appStore, setAppInfoFields } from '../../store/appStore';
import { partsStore, type SketchAlign } from '../../store/partsStore';
import {
  isAnanSketchMode,
  doComposite,
  clearPreview,
  finishSpearEaster,
  schedulePreview,
  setSketchSize,
  setSketchAlign,
} from './partsActions';
import { PreviewQualityDropdown } from './PreviewQualityDropdown';
import { openSketchModal } from './SketchModal';
import { openPreviewLightbox } from '../preview/lightboxActions';

const ZOOM_MAX = 4;

function computeFit(size: [number, number] | null, container: HTMLElement | null): number {
  if (!size || !container) return 1;
  const cw = container.clientWidth - 2; // 减去预览卡片左右 border
  const ch = container.clientHeight - 2;
  if (cw <= 0 || ch <= 0) return 1;
  return Math.min(cw / size[0], ch / size[1]);
}

function minZoomOf(fit: number): number {
  return Math.min(1, fit);
}

function sliderToZoom(v: number, fit: number): number {
  const min = minZoomOf(fit);
  return min + (ZOOM_MAX - min) * (v / 100);
}

function zoomToSlider(zoom: number, fit: number): number {
  const min = minZoomOf(fit);
  const v = ((zoom - min) / (ZOOM_MAX - min)) * 100;
  return zoom > min + 0.001 ? Math.max(1, Math.ceil(v)) : 0;
}

/**
 * 实时预览面板（对应旧版 preview.js 的合成预览 / 缩放 / 平移 / 素描本控制区）。
 * 缩放/平移沿用旧版模型：图片按缩放后的像素尺寸放入滚动容器，滚轮以鼠标位置为中心缩放、左键拖动平移。
 */
export function PreviewPane() {
  const t = useT();
  const preview = partsStore.useStore((s) => s.preview);
  const autoUpdate = partsStore.useStore((s) => s.autoUpdate);
  const sketchSize = partsStore.useStore((s) => s.sketchSize);
  const sketchAlign = partsStore.useStore((s) => s.sketchAlign);
  const sketchText = partsStore.useStore((s) => s.sketchText);
  const spearActive = partsStore.useStore((s) => s.spear.active);
  const spearReady = partsStore.useStore((s) => s.spear.previewReady);
  const exportOriginal = appStore.useStore((s) => s.info?.export_original_quality !== false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const prevSizeRef = useRef<[number, number] | null>(null);
  const pendingScrollRef = useRef<{ ratio: number; mx: number; my: number } | null>(null);
  const dragRef = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const { dataUrl, size, zoom, fit } = preview;
  const ananMode = isAnanSketchMode();
  const sliderVal = zoomToSlider(zoom, fit);
  const zoomed = zoom > fit + 0.001;

  /* 尺寸变化：首次合成适配（完整显示全图），后续合成保持当前缩放级别 */
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!size || !container) {
      if (!size) prevSizeRef.current = null;
      return;
    }
    const fitNew = computeFit(size, container);
    const prevSize = prevSizeRef.current;
    prevSizeRef.current = size;
    const cur = partsStore.getState().preview;
    const minZ = minZoomOf(fitNew);
    const z = !prevSize ? minZ : Math.max(minZ, Math.min(ZOOM_MAX, cur.zoom));
    if (cur.fit !== fitNew || cur.zoom !== z) {
      partsStore.setState({ preview: { ...cur, fit: fitNew, zoom: z } });
    }
  }, [size]);

  /* 应用缩放后恢复滚动位置（以鼠标为中心缩放时保持光标下的内容点不动） */
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const pending = pendingScrollRef.current;
    if (pending) {
      pendingScrollRef.current = null;
      const ratio = pending.ratio;
      container.scrollLeft = container.scrollLeft * ratio + pending.mx * (ratio - 1);
      container.scrollTop = container.scrollTop * ratio + pending.my * (ratio - 1);
    }
  }, [zoom, size]);

  /* 容器尺寸变化：适配值更新；仍处于「适配」状态时保持完整显示 */
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const cur = partsStore.getState().preview;
      if (!cur.size) return;
      const fitNew = computeFit(cur.size, container);
      const wasFit = zoomToSlider(cur.zoom, cur.fit) <= 0;
      const minZ = minZoomOf(fitNew);
      const z = wasFit ? minZ : Math.max(minZ, Math.min(ZOOM_MAX, cur.zoom));
      if (fitNew !== cur.fit || z !== cur.zoom) {
        partsStore.setState({ preview: { ...cur, fit: fitNew, zoom: z } });
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  /* 滚轮缩放（以鼠标位置为中心）：需 non-passive 原生监听才能 preventDefault */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const cur = partsStore.getState().preview;
      if (!cur.size) return;
      e.preventDefault();
      const oldZ = cur.zoom;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const minZ = minZoomOf(cur.fit);
      const newZ = Math.max(minZ, Math.min(ZOOM_MAX, oldZ * factor));
      if (Math.abs(newZ - oldZ) < 0.001) return;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      pendingScrollRef.current = { ratio: newZ / oldZ, mx, my };
      partsStore.setState({ preview: { ...cur, zoom: newZ } });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /* 左键拖动平移 */
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      const c = scrollRef.current;
      if (!d || !c) return;
      c.scrollLeft = d.sl - (e.clientX - d.x);
      c.scrollTop = d.st - (e.clientY - d.y);
      e.preventDefault();
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setDragging(false);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  const onMouseDown = (e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    const c = scrollRef.current;
    if (!c) return;
    dragRef.current = { x: e.clientX, y: e.clientY, sl: c.scrollLeft, st: c.scrollTop };
    setDragging(true);
    e.preventDefault();
  };

  const zoomTo = (z: number, pending?: { ratio: number; mx: number; my: number } | null) => {
    const cur = partsStore.getState().preview;
    if (!cur.size) return;
    pendingScrollRef.current = pending ?? null;
    partsStore.setState({ preview: { ...cur, zoom: Math.max(minZoomOf(cur.fit), Math.min(ZOOM_MAX, z)) } });
  };

  const onSave = () => {
    if (partsStore.getState().characterData) void call('save_composite');
  };

  const onToggleAuto = (checked: boolean) => {
    partsStore.setState({ autoUpdate: checked });
    if (checked && partsStore.getState().selected.size > 0) schedulePreview();
  };

  const onToggleExportOriginal = async (checked: boolean) => {
    const r = await call('set_export_original_quality', checked);
    setAppInfoFields({ export_original_quality: r.export_original_quality });
  };

  const alignIdx = sketchAlign === 'left' ? 0 : sketchAlign === 'center' ? 1 : 2;
  const sketchTip = (sketchText || '').trim();
  const alignButtons: Array<{ align: SketchAlign; key: string }> = [
    { align: 'left', key: 'parts.align_left' },
    { align: 'center', key: 'parts.align_center' },
    { align: 'right', key: 'parts.align_right' },
  ];

  return (
    <div className="panel preview-panel">
      <div className="panel-header">
        <span>{t('parts.preview_title')}</span>
        <label className="switch" data-tip={t('parts.auto_update')}>
          <input
            type="checkbox"
            id="auto-update"
            checked={autoUpdate}
            onChange={(e) => onToggleAuto(e.target.checked)}
          />
          <span className="slider" />
          <span>{t('parts.auto_update')}</span>
        </label>
      </div>
      <div className="preview-toolbar">
        <div className="pv-actions">
          <button id="btn-composite" className="btn sm primary" type="button" onClick={() => doComposite()}>
            {t('parts.composite_btn')}
          </button>
          <button id="btn-save" className="btn sm" type="button" onClick={onSave}>
            {t('parts.save_composite')}
          </button>
          <button id="btn-clear-preview" className="btn sm ghost" type="button" onClick={() => clearPreview()}>
            {t('parts.clear_preview')}
          </button>
        </div>
        <div className="pv-settings">
          <label className="switch pq-switch" data-tip={t('settings.export_original_hint')}>
            <input
              type="checkbox"
              id="set-export-original"
              checked={exportOriginal}
              onChange={(e) => void onToggleExportOriginal(e.target.checked)}
            />
            <span className="slider" />
            <span>{t('settings.export_original_label')}</span>
          </label>
          <span className="pq-wrap">
            <span className="pq-label">{t('parts.preview_quality_label')}</span>
            <span id="preview-quality-slot">
              <PreviewQualityDropdown
                onApplied={() => {
                  const s = partsStore.getState();
                  if (s.characterData && s.selected.size > 0) doComposite();
                }}
              />
            </span>
          </span>
        </div>
        <div className="preview-zoom">
          <label className="zoom-label" htmlFor="zoom-slider">
            {t('parts.zoom')}
          </label>
          <input
            type="range"
            id="zoom-slider"
            min="0"
            max="100"
            step="1"
            value={sliderVal}
            disabled={!size}
            onChange={(e) => {
              const cur = partsStore.getState().preview;
              zoomTo(sliderToZoom(Number(e.target.value), cur.fit));
            }}
          />
          <button
            id="btn-zoom-fit"
            className="btn sm ghost"
            type="button"
            onClick={() => zoomTo(minZoomOf(partsStore.getState().preview.fit))}
          >
            {t('parts.zoom_fit')}
          </button>
          <span id="zoom-value" className="zoom-value">
            {sliderVal <= 0 ? t('parts.zoom_fit') : Math.round(zoom * 100) + '%'}
          </span>
        </div>
        <div id="sketch-input-wrap" className="sketch-input-wrap" hidden={!ananMode}>
          <button
            type="button"
            id="btn-sketch-edit"
            className={'btn sm sketch-edit-btn' + (sketchTip ? ' has-text' : '')}
            data-tip={sketchTip || undefined}
            onClick={() => openSketchModal()}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path
                d="M11.5 1.5l3 3L5.5 13.5 2 14l.5-3.5L11.5 1.5zM9.5 3.5l3 3"
                stroke="currentColor"
                strokeWidth="1.4"
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <span>{t('parts.sketch_edit')}</span>
          </button>
          <div className="sketch-controls-row">
            <label htmlFor="sketch-size">{t('parts.sketch_size')}</label>
            <input
              type="range"
              id="sketch-size"
              min="32"
              max="100"
              step="2"
              value={sketchSize}
              onChange={(e) => setSketchSize(Number(e.target.value))}
            />
            <span id="sketch-size-value" className="sketch-size-value">
              {sketchSize}
            </span>
            <div className="sketch-seg" id="sketch-align">
              <span className="seg-ind" aria-hidden="true" style={{ transform: `translateX(${alignIdx * 100}%)` }} />
              {alignButtons.map((b) => (
                <button
                  key={b.align}
                  type="button"
                  data-align={b.align}
                  className={sketchAlign === b.align ? 'active' : undefined}
                  onClick={() => setSketchAlign(b.align)}
                >
                  {t(b.key)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div
        id="preview-scroll"
        className={'preview-scroll' + (zoomed ? ' zoomed' : '') + (dragging ? ' dragging' : '')}
        ref={scrollRef}
        onMouseDown={onMouseDown}
        onContextMenu={(e) => {
          if (spearActive) return; // 长矛彩蛋锁定期间不放大
          e.preventDefault();
          openPreviewLightbox();
        }}
      >
        <div id="preview" className="preview">
          <div className="pv-stage">
            <div id="preview-empty" className="preview-empty" hidden={!!dataUrl}>
              {t('parts.no_preview')}
            </div>
            <img
              id="preview-img"
              ref={imgRef}
              alt="preview"
              hidden={!dataUrl}
              src={dataUrl ?? undefined}
              draggable={false}
              style={
                size
                  ? {
                      width: Math.round(size[0] * zoom) + 'px',
                      height: Math.round(size[1] * zoom) + 'px',
                      maxWidth: 'none',
                    }
                  : undefined
              }
              onClick={(e) => {
                // 长矛彩蛋：合成完成后点击预览中的人物结束彩蛋
                if (!spearActive || !spearReady) return;
                e.stopPropagation();
                finishSpearEaster();
              }}
            />
          </div>
        </div>
      </div>
      <div id="preview-info" className="preview-info" hidden={!size}>
        {size ? `${size[0]} × ${size[1]} px` : ''}
      </div>
    </div>
  );
}
