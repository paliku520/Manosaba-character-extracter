import { useEffect, useState } from 'react';
import { call, electron } from '../../bridge/api';
import type { Theme } from '../../bridge/types';
import { translate, useT } from '../../i18n/i18n';
import {
  appStore,
  applyAnimations,
  applyAppearance,
  broadcastAppearance,
  setAppInfoFields,
  setDebugMode,
  setStatus,
} from '../../store/appStore';
import { setI18n } from '../../i18n/i18n';
import { Dropdown } from '../../components/Dropdown';
import { TipIcon } from '../../components/TipIcon';
import { confirmDialog } from '../../components/modal/confirm';
import { showModal } from '../../components/modal/modalStore';
import { toast } from '../../components/toast/toastStore';

const ACCENTS: Array<[string, string]> = [
  ['default', 'settings.accent_default'],
  ['alisa', 'settings.accent_alisa'],
  ['anan', 'settings.accent_anan'],
  ['coco', 'settings.accent_coco'],
  ['ema', 'settings.accent_ema'],
  ['hanna', 'settings.accent_hanna'],
  ['hiro', 'settings.accent_hiro'],
  ['jailer', 'settings.accent_jailer'],
  ['leia', 'settings.accent_leia'],
  ['margo', 'settings.accent_margo'],
  ['meruru', 'settings.accent_meruru'],
  ['miria', 'settings.accent_miria'],
  ['nanoka', 'settings.accent_nanoka'],
  ['noah', 'settings.accent_noah'],
  ['sherry', 'settings.accent_sherry'],
  ['warden', 'settings.accent_warden'],
  ['yuki', 'settings.accent_yuki'],
];

const ACCENT_COLORS: Record<string, string> = {
  default: '#35d07f',
  alisa: '#EA4D3E',
  anan: '#9D97F9',
  coco: '#F77449',
  ema: '#FF8FB4',
  hanna: '#A7CB1E',
  hiro: '#F84F5A',
  jailer: '#C5C9D4',
  leia: '#FDB95B',
  margo: '#B87BF0',
  meruru: '#E2BFB8',
  miria: '#EFD28D',
  nanoka: '#84909A',
  noah: '#65E4EB',
  sherry: '#89B5FA',
  warden: '#B3B1C5',
  yuki: '#C3D4ED',
};

/** 语言切换：后端持久化 → 应用翻译表 → 广播外观 → 提示就绪（各界面由 useT 自动刷新） */
export async function changeLanguage(code: string): Promise<void> {
  try {
    const r = await call('set_lang', code);
    setI18n(r.translations, r.current_lang, r.lang_names);
    setAppInfoFields({ current_lang: r.current_lang, lang_names: r.lang_names });
    broadcastAppearance();
    setStatus(translate('app.status.ready'), false);
    toast(translate('app.status.ready'), 'success');
  } catch (e) {
    console.error('[lang] set_lang failed: ' + (e instanceof Error ? e.message : e));
  }
}

function SettingsContent({ close }: { close: () => void }) {
  const t = useT();
  const info = appStore.useStore((s) => s.info);
  const theme = appStore.useStore((s) => s.theme);
  const accent = appStore.useStore((s) => s.accent);
  const [tab, setTab] = useState(0);
  const [outDir, setOutDir] = useState(info?.output_dir || '');

  useEffect(() => {
    setOutDir(appStore.getState().info?.output_dir || '');
  }, [info?.output_dir]);

  if (!info) return null;

  const themeOptions = [
    { value: 'dark', label: t('settings.theme_dark') },
    { value: 'light', label: t('settings.theme_light') },
  ];
  const langOptions = (info.langs || []).map((code) => ({
    value: code,
    label: (info.lang_names && info.lang_names[code]) || code,
  }));
  const accentOptions = ACCENTS.map(([v, key]) => ({
    value: v,
    label: t(key),
    swatch: ACCENT_COLORS[v] || '#888',
  }));

  const onThemeChange = (v: string) => {
    const next = v === 'light' ? 'light' : 'dark';
    applyAppearance(next as Theme, accent);
    void call('set_theme', next);
  };
  const onAccentChange = (v: string) => {
    applyAppearance(theme, v);
    setAppInfoFields({ accent: v });
    void call('set_accent', v);
  };

  const outCommit = async (value: string) => {
    const r = await call('set_output_dir', value.trim());
    setAppInfoFields({ output_dir: r.output_dir });
    setOutDir(r.output_dir);
    toast(t('app.status.settings_saved', { path: r.output_dir }), 'success');
  };
  const onBrowseOutput = async () => {
    const p = await call('select_output_dir');
    if (!p) return;
    await outCommit(p);
  };

  const onClearCache = async () => {
    const ok = await confirmDialog(t('left.clear_cache_confirm_title'), t('left.clear_cache_confirm_msg'));
    if (ok) void call('clear_cache');
  };
  const onClearOutput = async () => {
    const ok = await confirmDialog(
      t('settings.clear_output_confirm_title'),
      t('settings.clear_output_confirm_msg', { path: info.output_dir }),
    );
    if (ok) void call('clear_output');
  };
  const onClearLog = async () => {
    const ok = await confirmDialog(t('settings.clear_log_confirm_title'), t('settings.clear_log_confirm_msg'));
    if (ok) void call('clear_log');
  };

  return (
    <>
      <div className="modal-body">
        <div className="settings-notebook">
          <div className="sn-tabs">
            {['settings.section_appearance', 'settings.section_display', 'settings.section_data'].map((k, i) => (
              <button
                key={k}
                type="button"
                className={'sn-tab' + (tab === i ? ' active' : '')}
                onClick={() => setTab(i)}
              >
                {t(k)}
              </button>
            ))}
          </div>
          <div className="sn-panels">
            {/* 外观：主题 / 主题色 / 语言 */}
            <div className={'sn-panel' + (tab === 0 ? ' active' : '')}>
              <div className="settings-section">
                <div className="settings-section-title">{t('settings.section_appearance')}</div>
                <div className="form-row">
                  <label>{t('settings.theme_label')}</label>
                  <Dropdown options={themeOptions} value={theme} onChange={onThemeChange} />
                </div>
                <div className="form-row">
                  <label>{t('settings.accent_label')}</label>
                  <Dropdown
                    options={accentOptions}
                    value={accent}
                    onChange={onAccentChange}
                    ariaLabel={t('settings.accent_label')}
                  />
                </div>
                <div className="form-row">
                  <label>
                    <span>{t('lang.label')}</span>
                    <TipIcon tipKey="settings.lang_ai_note" />
                  </label>
                  <Dropdown
                    options={langOptions}
                    value={info.current_lang}
                    onChange={(v) => void changeLanguage(v)}
                    ariaLabel={t('lang.label')}
                  />
                </div>
              </div>
            </div>

            {/* 显示：原始文件名 / 调试 / 硬件加速 / 动画 / 更新内容 */}
            <div className={'sn-panel' + (tab === 1 ? ' active' : '')}>
              <div className="settings-section">
                <div className="settings-section-title">{t('settings.section_display')}</div>
                <div className="form-row" id="original-name-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-show-original"
                      checked={!!info.show_original_name}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_show_original_name', checked).then((r) =>
                          setAppInfoFields({ show_original_name: !!r.show_original_name }),
                        );
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.original_name_label')}</span>
                  </label>
                </div>
                <div className="form-row" id="debug-monitor-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-debug-monitor"
                      checked={info.debug}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_debug', checked).then((r) => {
                          const dbg = !!r.debug;
                          setAppInfoFields({ debug: dbg });
                          setDebugMode(dbg);
                          // Electron 模式：开启调试时弹出日志控制台窗口
                          if (dbg) void electron()?.openLogConsole();
                        });
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.debug_label')}</span>
                  </label>
                </div>
                <div className="form-row" id="hw-accel-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-hw-accel"
                      checked={!!info.disable_hardware_accel}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_disable_hardware_accel', checked).then(async (r) => {
                          setAppInfoFields({ disable_hardware_accel: !!r.disable_hardware_accel });
                          const yes = await confirmDialog(
                            t('settings.hw_accel_restart_title'),
                            t('settings.hw_accel_restart_msg'),
                            t('settings.hw_accel_restart_now'),
                            t('settings.hw_accel_restart_later'),
                          );
                          if (yes) void electron()?.restart();
                        });
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.hw_accel_label')}</span>
                    <TipIcon tipKey="settings.hw_accel_hint" />
                  </label>
                </div>
                <div className="form-row" id="anim-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-anim"
                      checked={!!info.disable_animations}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_disable_animations', checked).then((r) => {
                          const v = !!r.disable_animations;
                          setAppInfoFields({ disable_animations: v });
                          applyAnimations(v);
                        });
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.disable_animations_label')}</span>
                    <TipIcon tipKey="settings.disable_animations_hint" />
                  </label>
                </div>
                <div className="form-row" id="release-notes-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-release-notes"
                      checked={info.show_release_notes !== false}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_show_release_notes', checked).then((r) =>
                          setAppInfoFields({ show_release_notes: !!r.show_release_notes }),
                        );
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.release_notes_label')}</span>
                    <TipIcon tipKey="settings.release_notes_hint" />
                  </label>
                </div>
              </div>
            </div>

            {/* 数据：输出目录 / 自动查找 characters / 维护操作 */}
            <div className={'sn-panel' + (tab === 2 ? ' active' : '')}>
              <div className="settings-section">
                <div className="settings-section-title">{t('settings.section_data')}</div>
                <div className="form-row">
                  <label>{t('settings.output_dir_label')}</label>
                  <div className="field-row">
                    <input
                      type="text"
                      id="set-output"
                      value={outDir}
                      onChange={(e) => setOutDir(e.target.value)}
                      onBlur={(e) => {
                        if (e.target.value.trim() !== (info.output_dir || '')) void outCommit(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                    />
                    <button className="btn sm" id="set-browse" type="button" onClick={() => void onBrowseOutput()}>
                      {t('settings.browse')}
                    </button>
                    <button className="btn sm ghost" id="set-restore" type="button" onClick={() => void outCommit('')}>
                      {t('settings.restore_default')}
                    </button>
                  </div>
                </div>
                <div className="form-row" id="auto-find-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      id="set-auto-find"
                      checked={!!info.auto_find_characters}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        void call('set_auto_find_characters', checked).then((r) =>
                          setAppInfoFields({ auto_find_characters: !!r.auto_find_characters }),
                        );
                      }}
                    />
                    <span className="slider" />
                    <span>{t('settings.auto_find_characters_label')}</span>
                    <TipIcon tipKey="settings.auto_find_characters_hint" />
                  </label>
                </div>
                <div className="form-row" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  <button
                    className="btn sm"
                    id="set-check-update"
                    type="button"
                    onClick={() => {
                      setStatus(t('app.status.checking_update'), true);
                      void call('check_update', false);
                    }}
                  >
                    {t('left.check_update')}
                  </button>
                  <button className="btn sm ghost" id="set-clear-cache" type="button" onClick={() => void onClearCache()}>
                    {t('settings.clear_cache_btn')}
                  </button>
                  <button className="btn sm ghost" id="set-clear-output" type="button" onClick={() => void onClearOutput()}>
                    {t('settings.clear_output_btn')}
                  </button>
                  <button className="btn sm ghost" id="set-clear-log" type="button" onClick={() => void onClearLog()}>
                    {t('settings.clear_log_btn')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.close')}
        </button>
      </div>
    </>
  );
}

/** 打开设置面板（外观 / 显示 / 数据三个笔记本页签） */
export function openSettings(): void {
  showModal({
    titleKey: 'settings.title',
    className: 'settings-modal',
    content: ({ close }) => <SettingsContent close={close} />,
  });
}
