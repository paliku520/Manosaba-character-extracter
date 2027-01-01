import { useEffect } from 'react';
import { call } from '../../bridge/api';
import { useT } from '../../i18n/i18n';
import { Dropdown } from '../../components/Dropdown';
import { toast } from '../../components/toast/toastStore';
import { nameplateStore } from '../../store/nameplateStore';
import { NP_PALETTE, colorLabel } from './nameplateColors';
import {
  cancelNameplateSearch,
  generateNameplate,
  loadNameplateInfo,
  manualPickBundle,
  nameplateParams,
  openSearchPathModal,
  usableFonts,
} from './nameplateActions';
import { openNameplateColorModal } from './NameplateColorModal';

/**
 * 首页「名片合成」卡片（对应旧版 nameplate.js）：
 * 素材未就绪时先一键提取/手动选择 bundle；就绪后填写姓名、选字体与首字颜色，手动生成预览与保存。
 */
export function NameplateCard() {
  const t = useT();
  const info = nameplateStore.useStore((s) => s.info);
  const surname = nameplateStore.useStore((s) => s.surname);
  const given = nameplateStore.useStore((s) => s.given);
  const font = nameplateStore.useStore((s) => s.font);
  const headColor = nameplateStore.useStore((s) => s.headColor);
  const preview = nameplateStore.useStore((s) => s.preview);
  const fullSize = nameplateStore.useStore((s) => s.fullSize);
  const busy = nameplateStore.useStore((s) => s.busy);
  const searching = nameplateStore.useStore((s) => s.searching);
  const statusText = nameplateStore.useStore((s) => s.statusText);

  useEffect(() => {
    void loadNameplateInfo();
  }, []);

  const ready = !!info?.ready;
  const usable = usableFonts(info?.fonts);
  const fontOptions = usable.map((f) => ({ value: f.path, label: f.name }));
  const sizeText = busy
    ? t('np.rendering')
    : fullSize
      ? t('np.size', { w: fullSize[0], h: fullSize[1] })
      : '';

  const curColor = (headColor || '#FFFFFF').toUpperCase();
  const hit = NP_PALETTE.find((c) => c.color.toUpperCase() === curColor);
  const colorName = hit ? colorLabel(hit.id) : curColor;

  return (
    <div className="guide-card np-card" id="np-card">
      <h3>{t('np.title')}</h3>
      <p className="np-desc">{t('np.desc')}</p>

      {/* 素材未就绪：自动查找（可中止）+ 手动选择；失败时弹模态给出查找位置指引 */}
      <div className="np-setup" id="np-setup" hidden={ready}>
        <div className="np-setup-hint">{t('np.need_assets')}</div>
        <div className="np-setup-actions">
          <button
            type="button"
            className={'btn sm primary' + (searching ? ' np-searching' : '')}
            id="np-btn-prepare"
            onClick={() => {
              if (searching) void cancelNameplateSearch();
              else void openSearchPathModal();
            }}
          >
            {searching ? t('np.cancel_search') : t('np.prepare')}
          </button>
          <button
            type="button"
            className="btn sm"
            id="np-btn-pick-bundle"
            onClick={() => void manualPickBundle()}
          >
            {t('np.pick_manually')}
          </button>
        </div>
        <div className="np-setup-status" id="np-setup-status" hidden={!statusText}>
          {statusText}
        </div>
      </div>

      {/* 主体 */}
      <div className="np-body" id="np-body" hidden={!ready}>
        <div className="np-form">
          <div className="np-row">
            <label className="np-field">
              <span className="np-label">{t('np.surname')}</span>
              <input
                type="text"
                id="np-surname"
                className="np-input"
                maxLength={16}
                autoComplete="off"
                spellCheck={false}
                value={surname}
                onChange={(e) => nameplateStore.setState({ surname: e.target.value })}
              />
            </label>
            <label className="np-field">
              <span className="np-label">{t('np.given')}</span>
              <input
                type="text"
                id="np-given"
                className="np-input"
                maxLength={16}
                autoComplete="off"
                spellCheck={false}
                value={given}
                onChange={(e) => nameplateStore.setState({ given: e.target.value })}
              />
            </label>
          </div>
          <div className="np-row">
            <span className="np-label">{t('np.font')}</span>
            <span className="np-slot" id="np-font-slot">
              {fontOptions.length ? (
                <Dropdown
                  options={fontOptions}
                  value={font}
                  placeholder={t('np.no_font')}
                  onChange={(v) => nameplateStore.setState({ font: v })}
                />
              ) : (
                <span className="np-empty">{t('np.fonts_empty')}</span>
              )}
            </span>
          </div>
          <div className="np-row">
            <span className="np-label">{t('np.head_color')}</span>
            <button
              type="button"
              className="np-color-btn"
              id="np-color-btn"
              onClick={() => openNameplateColorModal()}
            >
              <span className="np-swatch" id="np-color-swatch" style={{ background: curColor }} />
              <span className="np-color-name" id="np-color-name">
                {colorName}
              </span>
              <span className="cp-caret">
                <svg viewBox="0 0 16 16" width="12" height="12">
                  <path
                    d="M11.5 1.5l3 3L5.5 13.5 2 14l.5-3.5L11.5 1.5zM9.5 3.5l3 3"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </button>
          </div>
        </div>

        <div className="np-preview">
          <div className="np-stage">
            <div className="np-stage-empty" id="np-stage-empty" hidden={!!preview}>
              {t('np.empty_preview')}
            </div>
            <img id="np-img" alt="" hidden={!preview} src={preview || undefined} />
          </div>
          <div className="np-actions">
            <button
              type="button"
              className="btn sm primary"
              id="np-btn-generate"
              onClick={() => generateNameplate()}
            >
              {t('np.generate')}
            </button>
            <button
              type="button"
              className="btn sm"
              id="np-btn-save"
              onClick={() => {
                if (!nameplateStore.getState().preview) {
                  toast(t('np.nothing_to_save'), 'warning');
                  return;
                }
                void call('save_nameplate', nameplateParams());
              }}
            >
              {t('np.save')}
            </button>
            <button
              type="button"
              className="btn sm ghost"
              id="np-btn-open-output"
              onClick={() => void call('open_output')}
            >
              {t('left.open_output')}
            </button>
            <span className="np-size" id="np-size">
              {sizeText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
