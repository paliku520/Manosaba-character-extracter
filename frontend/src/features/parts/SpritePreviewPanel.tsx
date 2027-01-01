import { call } from '../../bridge/api';
import { useT } from '../../i18n/i18n';
import { partsStore } from '../../store/partsStore';
import { charlistStore } from '../../store/charlistStore';
import { useCharName } from '../../hooks/useCharName';
import { toast } from '../../components/toast/toastStore';
import {
  previewSelectAll,
  previewClearSel,
  showSpritePreviewProgress,
  togglePreviewSel,
  setPreviewThumbDim,
} from './partsActions';
import { PreviewQualityDropdown } from './PreviewQualityDropdown';
import { openLightbox } from '../preview/lightboxActions';

/** 无组件角色精灵预览面板（复用部件选择 tab；流式缩略图 + 勾选导出 + 右键放大） */
export function SpritePreviewPanel() {
  const t = useT();
  const charName = useCharName();
  const previewMode = partsStore.useStore((s) => s.previewMode);
  const previewData = partsStore.useStore((s) => s.previewData);
  const previewThumbs = partsStore.useStore((s) => s.previewThumbs);
  const previewThumbDims = partsStore.useStore((s) => s.previewThumbDims);
  const previewSel = partsStore.useStore((s) => s.previewSel);
  const progress = partsStore.useStore((s) => s.spriteProgress);
  const spearActive = partsStore.useStore((s) => s.spear.active);

  const currentName = charlistStore.useStore((s) => s.currentName) || '';
  const displayName = charName(currentName);
  const total = previewData.length;
  const countText = total ? t('preview.selected_count', { count: previewSel.size, total }) : '';

  // 按文件名升序（自然排序，n_n.png 数字感知）
  const list = [...previewData].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );

  const onExportSelected = () => {
    if (previewSel.size === 0) {
      toast(t('parts.no_selection_hint'), 'warning');
      return;
    }
    void call('export_preview', currentName, Array.from(previewSel));
  };

  return (
    <div id="preview-panel" className="sprite-preview-panel" hidden={!previewMode}>
      <div className="sprite-preview-banner">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none" />
          <path d="M12 9v4M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>{t('preview.banner')}</span>
      </div>
      <div className="sprite-preview-toolbar">
        <div className="sprite-preview-title">
          <span id="preview-name" className="parts-name">
            {displayName || '—'}
          </span>
          <span id="preview-count" className="pill">
            {countText}
          </span>
        </div>
        <div className="parts-toolbar-actions">
          <button
            id="btn-prev-select-all"
            className="btn sm"
            type="button"
            onClick={() => previewSelectAll()}
          >
            {t('preview.select_all')}
          </button>
          <button
            id="btn-prev-clear"
            className="btn sm"
            type="button"
            onClick={() => previewClearSel()}
          >
            {t('preview.clear')}
          </button>
          <button
            id="btn-prev-export-sel"
            className="btn sm primary"
            type="button"
            disabled={previewSel.size === 0}
            onClick={onExportSelected}
          >
            {t('preview.export_selected')}
          </button>
          <button
            id="btn-prev-export-all"
            className="btn sm"
            type="button"
            onClick={() => void call('export_preview', currentName, null)}
          >
            {t('preview.export_all')}
          </button>
        </div>
        <span className="pq-wrap">
          <span className="pq-label">{t('parts.preview_quality_label')}</span>
          <span id="preview-quality-slot-nc">
            <PreviewQualityDropdown
              onApplied={() => {
                if (!partsStore.getState().previewMode) return;
                partsStore.setState({ previewThumbs: {}, previewThumbDims: {} });
                showSpritePreviewProgress({ current: 0, total: 1 });
                void call('get_preview_thumbnails');
              }}
            />
          </span>
        </span>
      </div>
      <div id="sprite-preview-progress" className="sprite-preview-progress" hidden={!progress.visible}>
        <div className="sprite-preview-progress-track">
          <div
            id="sprite-preview-progress-bar"
            className="sprite-preview-progress-bar"
            style={{ width: `${progress.pct}%` }}
          />
        </div>
        <span id="sprite-preview-progress-label" className="sprite-preview-progress-label">
          {t('preview.loading_thumbs')} {progress.pct}%
        </span>
      </div>
      <div id="preview-grid" className="sprite-preview-grid" hidden={list.length === 0}>
        {list.map((s) => {
          const url = previewThumbs[s.name];
          const dims = previewThumbDims[s.name];
          const sizeText = dims
            ? `${dims[0]}×${dims[1]}`
            : s.size && s.size[0]
              ? `${s.size[0]}×${s.size[1]}`
              : '';
          const selected = previewSel.has(s.name);
          return (
            <div
              key={s.name}
              className={'sprite-preview-item' + (selected ? ' selected' : '')}
              data-name={s.name}
              onClick={() => togglePreviewSel(s.name)}
              onContextMenu={(e) => {
                if (spearActive) return;
                if (!url) return;
                e.preventDefault();
                e.stopPropagation();
                openLightbox({ src: url, kind: 'sprite', name: s.name });
              }}
            >
              <div className="sprite-preview-thumb">
                {url ? (
                  <img
                    src={url}
                    alt={s.name}
                    draggable={false}
                    onLoad={(e) => setPreviewThumbDim(s.name, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
                  />
                ) : null}
              </div>
              <div className="sprite-preview-meta">
                <div className="sprite-preview-name" data-tip={s.name}>
                  {s.name}
                </div>
                <div className="sprite-preview-size">{sizeText}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div id="sprite-preview-empty" className="empty-state" hidden={list.length > 0}>
        <div className="empty-icon">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
        </div>
        <p>{t('preview.empty')}</p>
      </div>
    </div>
  );
}
