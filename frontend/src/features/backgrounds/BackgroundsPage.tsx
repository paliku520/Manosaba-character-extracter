import { useState } from 'react';
import { call } from '../../bridge/api';
import { useT } from '../../i18n/i18n';
import { backgroundsStore } from '../../store/backgroundsStore';
import { Dropdown } from '../../components/Dropdown';
import {
  cancelBackgrounds,
  clearBackgroundSelection,
  exportBackgrounds,
  groupLabel,
  loadBackgroundsDialog,
  previewBackground,
  prewarmBackgrounds,
  selectBackgrounds,
  setBackgroundCategory,
  toggleBackgroundSelected,
} from './backgroundActions';

/** 素材提取页（对应旧版 backgrounds.js：分类浏览、搜索、勾选、预览、预热与导出） */
export function BackgroundsPage() {
  const t = useT();
  const bundles = backgroundsStore.useStore((s) => s.bundles);
  const selected = backgroundsStore.useStore((s) => s.selected);
  const category = backgroundsStore.useStore((s) => s.category);
  const busy = backgroundsStore.useStore((s) => s.busy);
  const directory = backgroundsStore.useStore((s) => s.directory);
  const preview = backgroundsStore.useStore((s) => s.preview);

  const [search, setSearch] = useState('');
  const [cancelPending, setCancelPending] = useState(false);

  const query = search.trim().toLowerCase();
  const visible = bundles.filter(
    (item) =>
      (!category || item.group === category) &&
      (!query || [item.id, item.name, item.source || ''].join(' ').toLowerCase().includes(query)),
  );

  // 分类下拉：按素材表里出现过的分组去重排序
  const groups = Array.from(new Set(bundles.map((item) => item.group))).sort();
  const categoryOptions = [
    { value: '', label: t('background.all_categories') },
    ...groups.map((g) => ({ value: g, label: groupLabel(g) })),
  ];

  const previewItem = preview ? bundles.find((item) => item.id === preview.id) : undefined;
  const previewLabel = preview
    ? previewItem && previewItem.object_id
      ? groupLabel(previewItem.group) + ' / ' + previewItem.name
      : preview.id
    : t('background.preview_hint');
  const previewMeta = preview
    ? t('background.preview_meta', {
        name: preview.name,
        width: preview.size[0],
        height: preview.size[1],
        count: preview.count,
      })
    : '';

  const onCancel = async () => {
    setCancelPending(true);
    const ok = await cancelBackgrounds();
    if (!ok) setCancelPending(false);
  };

  return (
    <>
      <div className="background-header">
        <h2>{t('background.tab_title')}</h2>
        <p className="desc">{t('background.description')}</p>
        <div className="background-actions">
          <button
            id="bg-load"
            className="btn primary"
            type="button"
            disabled={busy}
            onClick={() => void loadBackgroundsDialog()}
          >
            {t('background.load')}
          </button>
          <button
            id="bg-prewarm"
            className="btn"
            type="button"
            disabled={busy || bundles.length === 0}
            onClick={() => void prewarmBackgrounds()}
          >
            {t('background.prewarm')}
          </button>
          <button
            id="bg-export"
            className="btn"
            type="button"
            disabled={busy || selected.size === 0}
            onClick={() => void exportBackgrounds()}
          >
            {t('background.export')}
          </button>
          <button id="bg-open" className="btn" type="button" onClick={() => void call('open_output')}>
            {t('left.open_output')}
          </button>
          <button
            id="bg-cancel"
            className="btn"
            type="button"
            hidden={!busy}
            disabled={cancelPending}
            onClick={() => void onCancel()}
          >
            {t('dialog.cancel')}
          </button>
        </div>
        <div id="bg-directory" className="background-directory">
          {directory}
        </div>
        <div className="background-filters">
          <div id="bg-category">
            <Dropdown
              options={categoryOptions}
              value={category}
              disabled={busy}
              ariaLabel={t('background.category')}
              onChange={(v) => setBackgroundCategory(v)}
            />
          </div>
          <input
            id="bg-search"
            type="search"
            className="search"
            placeholder={t('background.search')}
            aria-label={t('background.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            id="bg-select-all"
            className="btn sm"
            type="button"
            disabled={busy || visible.length === 0}
            onClick={() => selectBackgrounds(visible.map((item) => item.id))}
          >
            {t('background.select_visible')}
          </button>
          <button
            id="bg-select-none"
            className="btn sm"
            type="button"
            disabled={busy || selected.size === 0}
            onClick={() => clearBackgroundSelection()}
          >
            {t('background.deselect')}
          </button>
        </div>
        <p id="bg-summary" className="desc" aria-live="polite">
          {t('background.summary', {
            total: bundles.length,
            visible: visible.length,
            selected: selected.size,
          })}
        </p>
      </div>
      <div className="background-content">
        <div id="bg-list" className="background-list">
          {visible.length === 0 ? (
            <p className="desc background-empty">
              {t(bundles.length ? 'background.no_matches' : 'background.empty')}
            </p>
          ) : null}
          {visible.map((item) => {
            const displayName = item.object_id ? item.name : item.id;
            const doPreview = () => {
              if (!busy) previewBackground(item.id);
            };
            return (
              <div
                key={item.id}
                className="background-row part-item"
                role="button"
                aria-label={t('background.preview') + ': ' + displayName}
                title={item.source || item.id}
                data-id={item.id}
                tabIndex={busy ? -1 : 0}
                aria-disabled={busy}
                onClick={(e) => {
                  if (e.target instanceof Element && e.target.closest('input, label')) return;
                  doPreview();
                }}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    doPreview();
                  }
                }}
              >
                <label>
                  <input
                    type="checkbox"
                    aria-label={displayName}
                    checked={selected.has(item.id)}
                    disabled={busy}
                    onChange={(e) => toggleBackgroundSelected(item.id, e.target.checked)}
                  />
                </label>
                <span>{displayName}</span>
              </div>
            );
          })}
        </div>
        <div className="background-preview">
          <p id="bg-preview-label" className="desc">
            {previewLabel}
          </p>
          <img
            id="bg-preview-image"
            alt={preview ? preview.name : ''}
            hidden={!preview}
            src={preview ? preview.data_url : undefined}
          />
          <p id="bg-preview-meta" className="desc">
            {previewMeta}
          </p>
        </div>
      </div>
    </>
  );
}
