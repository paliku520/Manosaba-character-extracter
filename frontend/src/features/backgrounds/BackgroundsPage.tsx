import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { call } from '../../bridge/api';
import type { BackgroundItem } from '../../bridge/types';
import { useT } from '../../i18n/i18n';
import { backgroundsStore } from '../../store/backgroundsStore';
import {
  cancelBackgrounds,
  clearBackgroundSelection,
  exportBackgrounds,
  groupLabel,
  invertBackgroundSelection,
  loadBackgroundsDialog,
  previewBackground,
  prewarmBackgrounds,
  requestThumb,
  selectBackgroundRange,
  selectBackgrounds,
  setBackgroundCategory,
  setOnlySelected,
  toggleBackgroundSelected,
} from './backgroundActions';

/** 分类侧栏排序：先按常用顺序（与文档一致），未知分类按字母排在后面 */
const GROUP_ORDER = [
  'mainbackground',
  'stills',
  'tricks',
  'evidence',
  'profiles',
  'interface',
  'stage_props',
  'stage_characters',
  'stage_backgrounds',
  'stage_effects',
  'stage_other',
  'maps',
  'effect_textures',
  'transitions',
];

interface AssetCardProps {
  item: BackgroundItem;
  selected: boolean;
  previewing: boolean;
  busy: boolean;
  thumb?: string;
  failed: boolean;
  visibleIds: string[];
  onPreview: (id: string) => void;
}

function AssetCard({
  item,
  selected,
  previewing,
  busy,
  thumb,
  failed,
  visibleIds,
  onPreview,
}: AssetCardProps) {
  const t = useT();
  const displayName = item.object_id ? item.name : item.id;
  const doPreview = () => {
    if (!busy) onPreview(item.id);
  };
  const onCheckboxClick = (e: MouseEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (busy) {
      e.preventDefault();
      return;
    }
    // 不阻止原生勾选：原生切换到的新状态与下方写入的状态一致（Shift 连选也把该卡片设为 !selected）
    if (e.shiftKey) {
      selectBackgroundRange(item.id, !selected, visibleIds);
      return;
    }
    toggleBackgroundSelected(item.id, !selected);
  };

  return (
    <div
      className={'bg-card' + (selected ? ' selected' : '') + (previewing ? ' previewing' : '')}
      data-bg-id={item.id}
      role="button"
      tabIndex={busy ? -1 : 0}
      aria-disabled={busy}
      aria-label={displayName}
      aria-pressed={selected}
      title={item.source ? displayName + ' · ' + item.source : displayName}
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest('input, label')) return;
        if (e.shiftKey) {
          e.preventDefault();
          if (!busy) selectBackgroundRange(item.id, !selected, visibleIds);
          return;
        }
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (!busy) toggleBackgroundSelected(item.id, !selected);
          return;
        }
        doPreview();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          doPreview();
        }
      }}
    >
      <div className="bg-card-media">
        {thumb ? (
          <img src={thumb} alt="" draggable={false} />
        ) : failed ? (
          <span className="bg-card-fail">{t('background.thumb_failed')}</span>
        ) : (
          <span className="bg-card-skeleton" aria-hidden="true" />
        )}
      </div>
      <div className="bg-card-foot">
        <span className="bg-card-name">{displayName}</span>
      </div>
      <label className="bg-card-check">
        <input
          type="checkbox"
          checked={selected}
          disabled={busy}
          aria-label={displayName}
          onClick={onCheckboxClick}
          onChange={() => undefined}
        />
      </label>
    </div>
  );
}

/** 素材提取页：分类侧栏 + 缩略图网格 + 预览面板（Shift 连选 / Ctrl 切换 / 拖拽框选 / 反选 / 仅看已选） */
export function BackgroundsPage() {
  const t = useT();
  const bundles = backgroundsStore.useStore((s) => s.bundles);
  const selected = backgroundsStore.useStore((s) => s.selected);
  const category = backgroundsStore.useStore((s) => s.category);
  const busy = backgroundsStore.useStore((s) => s.busy);
  const directory = backgroundsStore.useStore((s) => s.directory);
  const preview = backgroundsStore.useStore((s) => s.preview);
  const thumbs = backgroundsStore.useStore((s) => s.thumbs);
  const thumbFailed = backgroundsStore.useStore((s) => s.thumbFailed);
  const onlySelected = backgroundsStore.useStore((s) => s.onlySelected);
  const thumbEpoch = backgroundsStore.useStore((s) => s.thumbEpoch);

  const [search, setSearch] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const query = search.trim().toLowerCase();
  const searchMatched = bundles.filter(
    (item) =>
      !query || [item.id, item.name, item.source || ''].join(' ').toLowerCase().includes(query),
  );
  const visible = searchMatched.filter(
    (item) => (!category || item.group === category) && (!onlySelected || selected.has(item.id)),
  );
  const visibleIds = visible.map((item) => item.id);

  // 分类侧栏：按搜索命中的数量计数，未知分类兜底排在末尾
  const groupCounts = new Map<string, number>();
  for (const item of searchMatched) {
    groupCounts.set(item.group, (groupCounts.get(item.group) || 0) + 1);
  }
  const groups = Array.from(groupCounts.keys()).sort((a, b) => {
    const ia = GROUP_ORDER.indexOf(a);
    const ib = GROUP_ORDER.indexOf(b);
    if (ia !== ib) {
      return (ia < 0 ? GROUP_ORDER.length : ia) - (ib < 0 ? GROUP_ORDER.length : ib);
    }
    return a.localeCompare(b);
  });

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

  // 进入视口的卡片登记缩略图；离开后再次进入时顺带补回被淘汰的缓存
  const visibleKey = visibleIds.join('\n');
  useEffect(() => {
    const root = gridRef.current;
    if (!root || !visibleIds.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      visibleIds.forEach(requestThumb);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset.bgId;
          if (id) requestThumb(id);
        }
      },
      { root, rootMargin: '320px 0px' },
    );
    root.querySelectorAll<HTMLElement>('.bg-card[data-bg-id]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // visibleIds 与 visibleKey 同步变化；重新扫描（thumbEpoch）时也需要重新登记
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleKey, thumbEpoch]);

  // 拖拽框选：在网格空白处按下并拖动，命中的卡片并入已选（不清空原有选择）
  const onGridPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (busy || e.button !== 0 || e.pointerType === 'touch') return;
    const grid = gridRef.current;
    if (!grid || e.target !== grid) return;
    e.preventDefault();
    const gridRect = grid.getBoundingClientRect();
    const originX = e.clientX - gridRect.left + grid.scrollLeft;
    const originY = e.clientY - gridRect.top + grid.scrollTop;
    const startX = e.clientX;
    const startY = e.clientY;
    let box: HTMLDivElement | null = null;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!moved) {
        moved = true;
        box = document.createElement('div');
        box.className = 'bg-marquee';
        grid.appendChild(box);
      }
      if (!box) return;
      const curX = ev.clientX - gridRect.left + grid.scrollLeft;
      const curY = ev.clientY - gridRect.top + grid.scrollTop;
      box.style.left = Math.min(originX, curX) + 'px';
      box.style.top = Math.min(originY, curY) + 'px';
      box.style.width = Math.abs(curX - originX) + 'px';
      box.style.height = Math.abs(curY - originY) + 'px';
    };

    const finish = (apply: boolean) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (!box) return;
      const boxRect = box.getBoundingClientRect();
      box.remove();
      box = null;
      if (!apply || !moved) return;
      const hits: string[] = [];
      grid.querySelectorAll<HTMLElement>('.bg-card').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (
          r.left < boxRect.right &&
          r.right > boxRect.left &&
          r.top < boxRect.bottom &&
          r.bottom > boxRect.top
        ) {
          const id = el.dataset.bgId;
          if (id) hits.push(id);
        }
      });
      if (hits.length) selectBackgrounds(hits);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) finish(true);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) finish(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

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
            onClick={() => selectBackgrounds(visibleIds)}
          >
            {t('background.select_visible')}
          </button>
          <button
            id="bg-invert"
            className="btn sm"
            type="button"
            disabled={busy || visible.length === 0}
            onClick={() => invertBackgroundSelection(visibleIds)}
          >
            {t('background.invert_selection')}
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
          <button
            id="bg-only-selected"
            className={'btn sm toggle' + (onlySelected ? ' active' : '')}
            type="button"
            aria-pressed={onlySelected}
            disabled={busy || (selected.size === 0 && !onlySelected)}
            onClick={() => setOnlySelected(!onlySelected)}
          >
            {t('background.only_selected')}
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
        {bundles.length > 0 ? (
          <nav id="bg-categories" className="background-categories" aria-label={t('background.category')}>
            <button
              type="button"
              className={'bg-cat' + (!category ? ' active' : '')}
              disabled={busy}
              aria-current={!category ? 'true' : undefined}
              onClick={() => setBackgroundCategory('')}
            >
              <span className="bg-cat-name">{t('background.all_categories')}</span>
              <span className="bg-cat-count">{searchMatched.length}</span>
            </button>
            {groups.map((group) => (
              <button
                key={group}
                type="button"
                className={'bg-cat' + (category === group ? ' active' : '')}
                disabled={busy}
                aria-current={category === group ? 'true' : undefined}
                onClick={() => setBackgroundCategory(group)}
              >
                <span className="bg-cat-name">{groupLabel(group)}</span>
                <span className="bg-cat-count">{groupCounts.get(group) || 0}</span>
              </button>
            ))}
          </nav>
        ) : null}
        <div id="bg-list" className="background-grid" ref={gridRef} onPointerDown={onGridPointerDown}>
          {visible.length === 0 ? (
            <p className="desc background-empty">
              {t(
                bundles.length
                  ? onlySelected
                    ? 'background.no_selected'
                    : 'background.no_matches'
                  : 'background.empty',
              )}
            </p>
          ) : null}
          {visible.map((item) => (
            <AssetCard
              key={item.id}
              item={item}
              selected={selected.has(item.id)}
              previewing={preview?.id === item.id}
              busy={busy}
              thumb={thumbs[item.id]}
              failed={thumbFailed.has(item.id)}
              visibleIds={visibleIds}
              onPreview={previewBackground}
            />
          ))}
        </div>
        <aside className="background-preview">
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
        </aside>
      </div>
    </>
  );
}
