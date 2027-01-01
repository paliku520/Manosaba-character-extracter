import { useMemo, useState } from 'react';
import { fmtNum } from '../../utils/format';
import { copyText } from '../../utils/clipboard';
import { useT } from '../../i18n/i18n';
import { appStore } from '../../store/appStore';
import { partsStore } from '../../store/partsStore';
import { charlistStore } from '../../store/charlistStore';
import { useCharName } from '../../hooks/useCharName';
import { Dropdown } from '../../components/Dropdown';
import type { PartItem } from '../../bridge/types';
import {
  deselectGroup,
  selectAll,
  selectClipMaskParts,
  selectPart,
  setPartsSearch,
  toggleGroup,
} from './partsActions';
import {
  currentPresetName,
  deletePreset,
  isBuiltinSelected,
  onPresetSelect,
  openExportPresetModal,
  openImportPresetModal,
  openSavePresetModal,
  presetOptionLabel,
} from './PresetModals';
import { PreviewPane } from './PreviewPane';
import { SpritePreviewPanel } from './SpritePreviewPanel';
import { openPartLightbox } from '../preview/lightboxActions';
import { showMemeEaster } from '../easter/meme';

function PartRow({ p, thumb, checked }: { p: PartItem; thumb?: string; checked: boolean }) {
  const spearActive = partsStore.useStore((s) => s.spear.active);
  const pos = p.position || { x: 0, y: 0 };
  const sz = p.sprite_size || [0, 0];
  const alpha = p.color && typeof p.color.a === 'number' ? p.color.a : 1;
  const meta =
    'x:' + fmtNum(pos.x) + '  y:' + fmtNum(pos.y) + '  order:' + p.sorting_order + '  ' + sz[0] + '×' + sz[1];

  return (
    <div
      className="part-item"
      onContextMenu={(e) => {
        if (spearActive) return;
        e.preventDefault();
        e.stopPropagation();
        openPartLightbox(p.name);
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => selectPart(p.name, e.target.checked)}
      />
      <span className="part-thumb">
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <span className="noimg">…</span>}
      </span>
      <span className="part-info">
        <span className="part-name">{p.name}</span>
        <span className="part-sub">
          <span className="part-meta">{meta}</span>
          <span className="part-alpha">{'α ' + Number(alpha).toFixed(2)}</span>
        </span>
      </span>
    </div>
  );
}

/** 部件选择页（含无组件精灵预览面板、预设栏、已选列表与实时预览） */
export function PartsPage() {
  const t = useT();
  const charName = useCharName();
  const data = partsStore.useStore((s) => s.characterData);
  const selected = partsStore.useStore((s) => s.selected);
  const thumbnails = partsStore.useStore((s) => s.thumbnails);
  const placeholder = partsStore.useStore((s) => s.placeholder);
  const search = partsStore.useStore((s) => s.search);
  const collapsedGroups = partsStore.useStore((s) => s.collapsedGroups);
  const previewMode = partsStore.useStore((s) => s.previewMode);
  const presetName = partsStore.useStore((s) => s.presetName);
  const currentName = charlistStore.useStore((s) => s.currentName);
  const lang = appStore.useStore((s) => s.info?.current_lang);
  const [countHover, setCountHover] = useState(false);

  const presets = data && Array.isArray(data.presets) ? data.presets : [];
  const presetOptions = presets.map((p) => ({ value: p.name, label: presetOptionLabel(p.name) }));
  const builtin = useMemo(() => isBuiltinSelected(presetName), [presetName, presets]); // eslint-disable-line react-hooks/exhaustive-deps

  // 部件分组（保持 transform_data 的排序顺序；分组键按字典序）
  const groups = useMemo(() => {
    const map: Record<string, PartItem[]> = {};
    (data?.transform_data ?? []).forEach((p) => {
      (map[p.category] = map[p.category] || []).push(p);
    });
    return map;
  }, [data]);

  const query = search.trim().toLowerCase();

  // 简体中文 + nanoka：部件标题卡变为可点击彩蛋入口
  const nanokaEaster = !!data && lang === 'zh_CN' && currentName === 'nanoka';
  const countText = data ? `${data.count} ${t('parts.total')}` : '';

  const selectedNames = data
    ? data.transform_data.filter((p) => selected.has(p.name)).map((p) => p.name)
    : [];

  return (
    <>
      <SpritePreviewPanel />
      <div id="parts-layout" className="parts-layout" hidden={previewMode}>
        <div className="parts-col">
          <div className="parts-toolbar">
            <div className="parts-title">
              <span id="parts-name" className="parts-name">
                {data ? charName(data.name) : '—'}
              </span>
              <span
                id="parts-count"
                className={'pill' + (nanokaEaster ? ' parts-easter' : '')}
                onMouseEnter={() => nanokaEaster && setCountHover(true)}
                onMouseLeave={() => setCountHover(false)}
                onClick={() => nanokaEaster && showMemeEaster()}
              >
                {nanokaEaster && countHover ? '超级拼装' : countText}
              </span>
            </div>
            <div className="parts-toolbar-actions">
              <button
                type="button"
                id="btn-select-all"
                className="btn sm icon-cc"
                onClick={() => selectAll(true)}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" fill="none" />
                  <path
                    d="m9.5 12.2 2 2 3.5-4.4"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
                <span>{t('parts.select_all')}</span>
              </button>
              <button
                type="button"
                id="btn-deselect-all"
                className="btn sm icon-cc"
                onClick={() => selectAll(false)}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" strokeWidth="2" fill="none" />
                  <path
                    d="m9.5 9.5 5 5m0-5-5 5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
                <span>{t('parts.deselect_all')}</span>
              </button>
              <button
                type="button"
                id="btn-select-clip"
                className="btn sm icon-only"
                data-tip={t('parts.select_clip')}
                aria-label={t('parts.select_clip')}
                onClick={() => selectClipMaskParts()}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <path d="M6 2v14a2 2 0 0 0 2 2h14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18 22V8a2 2 0 0 0-2-2H2" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span
                className="clip-hint"
                role="note"
                tabIndex={0}
                aria-label="ClippingMask 提示"
                data-tip={t('parts.clip_importance')}
              >
                <span className="ch-q" aria-hidden="true">
                  ?
                </span>
              </span>
            </div>
            <div className="parts-preset-bar" hidden={!data}>
              <div id="preset-slot" className="preset-slot">
                <Dropdown
                  options={presetOptions}
                  value={presetName}
                  placeholder={t('parts.preset_placeholder')}
                  disabled={presetOptions.length === 0}
                  buttonTip={presets.length ? presetOptionLabel(currentPresetName()) : undefined}
                  onChange={(v) => onPresetSelect(v)}
                />
              </div>
              <div className="preset-actions">
                <button
                  type="button"
                  id="btn-preset-save"
                  className="btn sm"
                  disabled={!data || selected.size === 0}
                  onClick={() => openSavePresetModal()}
                >
                  {t('parts.preset_save')}
                </button>
                <button
                  type="button"
                  id="btn-preset-import"
                  className="btn sm"
                  onClick={() => openImportPresetModal()}
                >
                  {t('parts.preset_import')}
                </button>
                <button
                  type="button"
                  id="btn-preset-export"
                  className="btn sm"
                  disabled={!presetName}
                  onClick={() => openExportPresetModal()}
                >
                  {t('parts.preset_export')}
                </button>
                <button
                  type="button"
                  id="btn-preset-delete"
                  className="btn sm ghost"
                  disabled={!presetName || builtin}
                  data-tip={builtin ? t('parts.preset_builtin_readonly') : undefined}
                  onClick={() => void deletePreset()}
                >
                  {t('parts.preset_delete')}
                </button>
              </div>
            </div>
            <div className="parts-search-wrap">
              <svg viewBox="0 0 24 24" width="15" height="15">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
                <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                id="parts-search"
                className="search"
                type="text"
                placeholder={t('parts.search_hint')}
                value={search}
                onChange={(e) => setPartsSearch(e.target.value)}
              />
            </div>
          </div>

          <div id="parts-list" className="parts-list">
            {Object.keys(groups)
              .sort()
              .map((cat) => {
                const allParts = groups[cat];
                const parts = query
                  ? allParts.filter((p) => p.name.toLowerCase().includes(query))
                  : allParts;
                if (query && parts.length === 0) return null;
                // 搜索时自动展开匹配到的分组，保证结果可见
                const collapsed = !query && !!collapsedGroups[cat];
                return (
                  <div key={cat} className={'part-group' + (collapsed ? ' collapsed' : '')}>
                    <div className="part-group-header" onClick={() => toggleGroup(cat)}>
                      <span className="part-caret">
                        <svg viewBox="0 0 16 16" width="12" height="12">
                          <path
                            d="M4 6l4 4 4-4"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                          />
                        </svg>
                      </span>
                      <span>{cat}</span>
                      <button
                        type="button"
                        className="part-deselect"
                        onClick={(e) => {
                          e.stopPropagation();
                          deselectGroup(cat);
                        }}
                      >
                        {t('parts.deselect_group')}
                      </button>
                      <span className="g-count">{allParts.length}</span>
                    </div>
                    {parts.map((p) => (
                      <PartRow
                        key={p.name}
                        p={p}
                        thumb={thumbnails[p.name]}
                        checked={selected.has(p.name)}
                      />
                    ))}
                  </div>
                );
              })}
          </div>
          <div id="parts-empty" className="empty-state" hidden={placeholder === 'none'}>
            <div className="empty-icon">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </div>
            <p id="parts-empty-hint" hidden={placeholder !== 'select'}>
              {t('parts.empty_hint')}
            </p>
            <p id="parts-loading-hint" hidden={placeholder !== 'loading'}>
              {t('parts.loading_hint')}
            </p>
          </div>
        </div>

        <div className="preview-col">
          <div className="panel selected-panel">
            <div className="panel-header">
              <span>{t('parts.selected_list_title')}</span>
              <span id="sel-count" className="pill">
                {selected.size}
              </span>
            </div>
            <ul id="selected-list" className="selected-list">
              {selectedNames.length === 0 ? (
                <li className="selected-empty">{t('parts.no_selection_hint')}</li>
              ) : (
                selectedNames.map((name) => (
                  <li key={name} data-tip={t('app.click_to_copy')} onClick={() => copyText(name)}>
                    {name}
                  </li>
                ))
              )}
            </ul>
          </div>
          <PreviewPane />
        </div>
      </div>
    </>
  );
}
