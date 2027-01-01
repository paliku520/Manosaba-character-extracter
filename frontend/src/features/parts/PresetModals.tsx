import { useEffect, useMemo, useRef, useState } from 'react';
import { call } from '../../bridge/api';
import type { Preset, PresetPart, PresetSketch } from '../../bridge/types';
import { translate, useT } from '../../i18n/i18n';
import { appStore } from '../../store/appStore';
import { partsStore, type PartsState } from '../../store/partsStore';
import { charlistStore } from '../../store/charlistStore';
import { confirmDialog } from '../../components/modal/confirm';
import { showModal } from '../../components/modal/modalStore';
import { toast } from '../../components/toast/toastStore';
import { copyText } from '../../utils/clipboard';
import { doComposite, schedulePreview, sketchArgs } from './partsActions';
import {
  checkPresetName,
  parsePresetCode,
  parsePresetJson,
  pickPresetFile,
  presetErrorText,
  presetToCode,
  presetToJson,
  readFileText,
  saveTextFile,
  type ParsedPresetJson,
} from './presetUtils';

/* ═════════════ 预设核心逻辑（与旧版 parts.js 预设部分一致）═════════════ */

export function presetList(): Preset[] {
  const d = partsStore.getState().characterData;
  return d && Array.isArray(d.presets) ? d.presets : [];
}

export function currentPresetName(): string {
  return partsStore.getState().presetName;
}

export function presetGame(): string {
  return appStore.getState().info?.mode || 'manosaba';
}

/** 预设选项文案（下拉条目 / 按钮气泡共用）；内置预设附标记 */
export function presetOptionLabel(name: string): string {
  const p = presetList().find((x) => x.name === name);
  if (!p) return translate('parts.preset_placeholder');
  const label = translate('parts.preset_option', { name: p.name, count: (p.parts || []).length });
  return p.builtin ? label + translate('parts.preset_builtin_suffix') : label;
}

/** 当前（或指定）预设是否为内置：内置不可删除 / 不可覆盖 */
export function isBuiltinSelected(name?: string): boolean {
  const target = name === undefined ? currentPresetName() : name;
  return presetList().some((p) => p.name === target && p.builtin);
}

/** 更新角色数据里的预设列表，并同步当前选中预设名（keep 未传时尽量保留原选中） */
export function setPresetList(presets: Preset[], keep?: string): void {
  const s = partsStore.getState();
  if (!s.characterData) return;
  const wanted = keep === undefined ? s.presetName : keep;
  const nextName = presets.some((p) => p.name === wanted) ? wanted : '';
  partsStore.setState({
    characterData: { ...s.characterData, presets },
    presetName: nextName,
  });
}

/** 恢复预设里的素描本参数 */
export function restoreSketch(sk: PresetSketch | null | undefined): void {
  const src = sk || {};
  const patch: Partial<PartsState> = {};
  if (typeof src.text === 'string') patch.sketchText = src.text;
  const size = Number(src.size);
  if (size) patch.sketchSize = size;
  if (src.align === 'left' || src.align === 'center' || src.align === 'right') {
    patch.sketchAlign = src.align;
  }
  if (Object.keys(patch).length) partsStore.setState(patch);
}

/** 应用预设：按 sorting_order 恢复勾选，并恢复素描本参数；返回选中数量 */
export function applyPreset(preset: Preset): number {
  const s = partsStore.getState();
  if (!s.characterData || !preset) return 0;
  const byOrder: Record<number, string[]> = {};
  s.characterData.transform_data.forEach((p) => {
    (byOrder[p.sorting_order] = byOrder[p.sorting_order] || []).push(p.name);
  });
  const selected = new Set<string>();
  (preset.parts || []).forEach((e) => {
    const names = byOrder[e.sorting_order];
    if (!names || !names.length) return;
    const picked = names.indexOf(e.name) >= 0 ? [e.name] : names;
    picked.forEach((n) => selected.add(n));
  });
  partsStore.setState({ selected });
  restoreSketch(preset.sketch || {});
  console.log(
    translate('log.js_selected', { count: selected.size, total: s.characterData.transform_data.length }),
  );
  return selected.size;
}

/** 下拉切换：选中即应用并刷新预览 */
export function onPresetSelect(name: string): void {
  partsStore.setState({ presetName: name });
  if (!name) return;
  const preset = presetList().find((p) => p.name === name);
  if (!preset) return;
  const n = applyPreset(preset);
  if (n === 0) {
    toast(translate('parts.preset_empty'), 'warning');
    return;
  }
  toast(translate('parts.preset_applied', { name, count: n }), 'success');
  if (partsStore.getState().autoUpdate) schedulePreview();
  else doComposite();
}

/** 删除当前选中的预设（确认后删除） */
export async function deletePreset(): Promise<void> {
  const pname = currentPresetName();
  if (!pname || !partsStore.getState().characterData) return;
  if (isBuiltinSelected(pname)) {
    toast(translate('parts.preset_builtin_readonly'), 'warning');
    return;
  }
  const ok = await confirmDialog(
    translate('parts.preset_delete_title'),
    translate('parts.preset_delete_msg', { name: pname }),
  );
  if (!ok) return;
  const data = partsStore.getState().characterData;
  if (!data) return;
  const r = await call('delete_preset', data.name, pname);
  if (!r || !r.success) {
    toast(
      r && r.error === 'builtin'
        ? translate('parts.preset_builtin_readonly')
        : translate('parts.preset_delete_failed'),
      'error',
    );
    if (r && r.presets) setPresetList(r.presets, '');
    return;
  }
  setPresetList(r.presets || [], '');
  toast(translate('parts.preset_deleted', { name: pname }), 'success');
}

/* ═════════════ 保存预设模态 ═════════════ */

function SavePresetModal({ close }: { close: () => void }) {
  const t = useT();
  const [name, setName] = useState(currentPresetName());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(id);
  }, []);

  const onOk = async () => {
    const pname = name.trim();
    if (checkPresetName(pname)) {
      toast(t('parts.preset_name_invalid'), 'warning');
      inputRef.current?.focus();
      return;
    }
    if (isBuiltinSelected(pname)) {
      toast(t('parts.preset_builtin_name', { name: pname }), 'warning');
      return;
    }
    if (presetList().some((p) => p.name === pname)) {
      const ok = await confirmDialog(
        t('parts.preset_overwrite_title'),
        t('parts.preset_overwrite_msg', { name: pname }),
      );
      if (!ok) return;
    }
    close();
    const s = partsStore.getState();
    const data = s.characterData;
    if (!data) return;
    const r = await call(
      'save_preset',
      data.name,
      pname,
      Array.from(s.selected),
      ...sketchArgs(),
    );
    if (!r || !r.success) {
      const known = r && ['builtin', 'bad_name', 'name_conflict'].indexOf(r.error || '') >= 0;
      toast(
        known ? presetErrorText(r, pname, 'parts.preset_save_failed') : t('parts.preset_save_failed'),
        'error',
      );
      if (r && r.presets) setPresetList(r.presets, currentPresetName());
      return;
    }
    setPresetList(r.presets || [], pname);
    toast(t('parts.preset_saved', { name: pname, count: partsStore.getState().selected.size }), 'success');
  };

  return (
    <>
      <div className="modal-body">
        <input
          ref={inputRef}
          className="preset-name-input"
          type="text"
          maxLength={40}
          placeholder={t('parts.preset_name_hint')}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.cancel')}
        </button>
        <button className="btn sm primary" type="button" onClick={() => void onOk()}>
          {t('dialog.ok')}
        </button>
      </div>
    </>
  );
}

export function openSavePresetModal(): void {
  if (!partsStore.getState().characterData) return;
  if (partsStore.getState().selected.size === 0) {
    toast(translate('parts.preset_need_selection'), 'warning');
    return;
  }
  showModal({
    titleKey: 'parts.preset_name_title',
    content: ({ close }) => <SavePresetModal close={close} />,
  });
}

/* ═════════════ 导出预设模态 ═════════════ */

function ExportPresetModal({ preset, close }: { preset: Preset; close: () => void }) {
  const t = useT();
  const [mode, setMode] = useState<'file' | 'code'>('file');
  const data = partsStore.getState().characterData;
  const characterName = data?.name || '';
  const jsonText = useMemo(
    () => presetToJson(preset, presetGame(), characterName),
    [preset, characterName],
  );
  const codeText = useMemo(
    () => presetToCode(preset, presetGame(), characterName),
    [preset, characterName],
  );

  const onSave = async () => {
    const r = await saveTextFile(`${characterName}_${preset.name}.json`, jsonText);
    if (!r || (r.ok !== true && !r.canceled && !r.cancelled)) {
      toast(t('parts.preset_export_failed'), 'error');
      return;
    }
    if (r.ok && r.path) toast(t('parts.preset_export_saved', { path: r.path }), 'success');
  };

  return (
    <>
      <div className="modal-body">
        <div className="preset-modal">
          <div className="preset-tabs">
            <button
              type="button"
              className={'preset-tab' + (mode === 'file' ? ' active' : '')}
              onClick={() => setMode('file')}
            >
              {t('parts.preset_tab_file')}
            </button>
            <button
              type="button"
              className={'preset-tab' + (mode === 'code' ? ' active' : '')}
              onClick={() => setMode('code')}
            >
              {t('parts.preset_tab_code')}
            </button>
          </div>
          <div className="preset-pane" hidden={mode !== 'file'}>
            <p className="hint">{t('parts.preset_export_json_hint')}</p>
            <textarea className="preset-textarea" rows={8} readOnly spellCheck={false} value={jsonText} />
            <div className="preset-tab-actions">
              <button className="btn sm primary" type="button" onClick={() => void onSave()}>
                {t('parts.preset_export_save')}
              </button>
            </div>
          </div>
          <div className="preset-pane" hidden={mode !== 'code'}>
            <p className="hint">{t('parts.preset_export_code_hint')}</p>
            <textarea className="preset-textarea" rows={8} readOnly spellCheck={false} value={codeText} />
            <div className="preset-tab-actions">
              <button className="btn sm" type="button" onClick={() => copyText(codeText)}>
                {t('parts.preset_export_copy')}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('parts.lightbox_close')}
        </button>
      </div>
    </>
  );
}

export function openExportPresetModal(): void {
  if (!partsStore.getState().characterData) return;
  const preset = presetList().find((p) => p.name === currentPresetName());
  if (!preset) {
    toast(translate('parts.preset_export_need_select'), 'warning');
    return;
  }
  showModal({
    titleKey: 'parts.preset_export_title',
    content: ({ close }) => <ExportPresetModal preset={preset} close={close} />,
  });
}

/* ═════════════ 导入预设模态 ═════════════ */

interface ImportJob {
  pname: string;
  orders: number[] | null;
  parts: PresetPart[] | null;
  game: string;
  character: string;
  sketch: PresetSketch | null;
}

/** 执行导入 + 应用结果（已确认标识与当前角色一致） */
async function runPresetImport(job: ImportJob): Promise<'ok' | 'cancel' | 'fail'> {
  const current = partsStore.getState().characterData?.name || '';
  const run = (overwrite: boolean) =>
    call(
      'import_preset',
      current,
      job.pname,
      job.orders,
      job.parts,
      job.game,
      overwrite,
      job.sketch,
    );
  let r = await run(false);
  if (r && r.error === 'exists') {
    const yes = await confirmDialog(
      translate('parts.preset_overwrite_title'),
      translate('parts.preset_import_exists', { name: job.pname }),
    );
    if (!yes) return 'cancel';
    r = await run(true);
  }
  if (!r || !r.success) {
    toast(presetErrorText(r, job.pname, 'parts.preset_import_failed'), 'error');
    if (r && r.presets) setPresetList(r.presets, currentPresetName());
    return 'fail';
  }
  setPresetList(r.presets || [], r.preset?.name || job.pname);
  const imported = (r.preset && r.preset.name) || job.pname;
  toast(
    translate('parts.preset_imported', {
      name: imported,
      count: r.count || 0,
      skipped: (r.skipped || []).length,
    }),
    'success',
  );
  return 'ok';
}

function ImportPresetModal({
  initial,
  close,
}: {
  initial?: { name?: string; text: string } | null;
  close: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<'file' | 'code'>('file');
  const [fileInfo, setFileInfo] = useState<{ fileName: string; parsed: ParsedPresetJson } | null>(null);
  const [fileStatus, setFileStatus] = useState('');
  const [fileOk, setFileOk] = useState(false);
  const [nameInput, setNameInput] = useState(() => translate('parts.preset_import_default_name'));
  const [codeText, setCodeText] = useState('');
  const [dropActive, setDropActive] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const appliedInitial = useRef(false);

  const applyFile = (res: { name?: string; text?: string } | null | undefined) => {
    if (!res || (res as { cancelled?: boolean }).cancelled) return;
    const parsed = parsePresetJson(res.text || '');
    if (!parsed) {
      toast(translate('parts.preset_import_bad_file'), 'error');
      return;
    }
    const fname = res.name || '';
    setFileInfo({ fileName: fname, parsed });
    if (parsed.name) setNameInput(parsed.name);
    const currentName = partsStore.getState().characterData?.name || '';
    const mismatch = !!parsed.character && parsed.character !== currentName;
    setFileStatus(
      translate('parts.preset_import_loaded', { name: fname, count: parsed.parts.length }) +
        (mismatch
          ? ' · ' + translate('parts.preset_import_char_mismatch', { name: parsed.character })
          : ''),
    );
    setFileOk(!mismatch);
  };

  const switchMode = (m: 'file' | 'code') => {
    setMode(m);
    if (m === 'code') window.setTimeout(() => codeRef.current?.focus(), 40);
  };

  // 窗口级拖入的 .json（charlist 转交）：打开模态即预填
  useEffect(() => {
    if (appliedInitial.current) return;
    appliedInitial.current = true;
    if (initial && typeof initial.text === 'string') {
      setMode('file');
      applyFile({ name: initial.name || '', text: initial.text });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 整个模态遮罩层都可放下 .json（头/底/四周均可），卡片只负责高亮反馈
  useEffect(() => {
    const zone = modalRef.current?.closest('.modal-backdrop');
    if (!zone) return;
    const onOver = (ev: Event) => {
      const e = ev as DragEvent;
      e.preventDefault();
      e.stopPropagation();
      setMode('file');
      setDropActive(true);
    };
    const onLeave = (ev: Event) => {
      const e = ev as DragEvent;
      e.stopPropagation();
      if (e.target === zone) setDropActive(false);
    };
    const onDrop = (ev: Event) => {
      const e = ev as DragEvent;
      e.preventDefault();
      e.stopPropagation();
      setDropActive(false);
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      setMode('file');
      void readFileText(f).then((text) => applyFile({ name: f.name, text: text ?? '' }));
    };
    zone.addEventListener('dragover', onOver);
    zone.addEventListener('dragleave', onLeave);
    zone.addEventListener('drop', onDrop);
    return () => {
      zone.removeEventListener('dragover', onOver);
      zone.removeEventListener('dragleave', onLeave);
      zone.removeEventListener('drop', onDrop);
    };
  });

  const chooseFile = async () => {
    const res = await pickPresetFile();
    if (res && res.error) {
      toast(translate('parts.preset_import_bad_file'), 'error');
      return;
    }
    applyFile(res);
  };

  const doImport = async () => {
    const pname = nameInput.trim();
    if (!pname) {
      toast(translate('parts.preset_import_need_name'), 'warning');
      return;
    }
    if (checkPresetName(pname)) {
      toast(translate('parts.preset_name_invalid'), 'warning');
      nameRef.current?.focus();
      return;
    }
    let orders: number[] | null = null;
    let parts: PresetPart[] | null = null;
    let game = '';
    let character = '';
    let sketch: PresetSketch | null = null;

    if (mode === 'code') {
      const parsed = parsePresetCode(codeText);
      if (!parsed || !parsed.orders.length) {
        toast(translate('parts.preset_import_bad_code'), 'warning');
        return;
      }
      game = parsed.game;
      character = parsed.character;
      orders = parsed.orders;
      sketch = parsed.sketch;
    } else {
      if (!fileInfo) {
        toast(translate('parts.preset_import_need_file'), 'warning');
        return;
      }
      // 旧文件可能没有 game 字段：视为当前作品（角色标识仍严格校验）
      game = fileInfo.parsed.game || presetGame();
      character = fileInfo.parsed.character;
      parts = fileInfo.parsed.parts;
      sketch = fileInfo.parsed.sketch;
    }

    // 标识名匹配：游戏 / 角色必须与当前会话一致
    const info = appStore.getState().info;
    const modes = (info?.modes || [presetGame()]).map((m) => String(m).toLowerCase());
    if (!game) {
      toast(translate('parts.preset_import_bad_game', { name: '' }), 'warning');
      return;
    }
    if (modes.indexOf(game.toLowerCase()) < 0) {
      toast(translate('parts.preset_import_bad_game', { name: game }), 'warning');
      return;
    }
    if (game.toLowerCase() !== presetGame().toLowerCase()) {
      toast(translate('parts.preset_import_game_mismatch', { name: game }), 'warning');
      return;
    }
    const knownChars = Object.keys(charlistStore.getState().bundles || {});
    const matched = knownChars.filter((n) => n.toLowerCase() === String(character).toLowerCase())[0] || '';
    if (!character) {
      toast(translate('parts.preset_import_bad_character', { name: '' }), 'warning');
      return;
    }
    if (knownChars.length && !matched) {
      toast(translate('parts.preset_import_bad_character', { name: character }), 'warning');
      return;
    }
    const current = partsStore.getState().characterData?.name || '';
    if ((matched || character).toLowerCase() !== current.toLowerCase()) {
      toast(translate('parts.preset_import_char_mismatch', { name: matched || character }), 'warning');
      return;
    }
    // 仅成功时关闭导入模态：取消覆盖确认 / 各种报错都保留输入，方便改完重试
    if ((await runPresetImport({ pname, orders, parts, game, character, sketch })) === 'ok') close();
  };

  return (
    <>
      <div className="modal-body" ref={modalRef}>
        <div className="preset-modal">
          <div className="preset-tabs">
            <button
              type="button"
              className={'preset-tab' + (mode === 'file' ? ' active' : '')}
              onClick={() => switchMode('file')}
            >
              {t('parts.preset_tab_file')}
            </button>
            <button
              type="button"
              className={'preset-tab' + (mode === 'code' ? ' active' : '')}
              onClick={() => switchMode('code')}
            >
              {t('parts.preset_tab_code')}
            </button>
          </div>
          <div className="preset-pane" hidden={mode !== 'file'}>
            <button
              type="button"
              className={'preset-drop-card' + (dropActive ? ' drop' : '')}
              onClick={() => void chooseFile()}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path
                  d="M12 15V4m0 0 3.5 3.5M12 4 8.5 7.5M4.5 14.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="preset-drop-title">{t('parts.preset_import_choose')}</span>
              <span className="preset-drop-sub">{t('parts.preset_import_file_hint')}</span>
            </button>
            <div className={'preset-file-status' + (fileOk ? ' ok' : '')}>
              {fileStatus || t('parts.preset_import_no_file')}
            </div>
          </div>
          <div className="preset-pane" hidden={mode !== 'code'}>
            <p className="hint">{t('parts.preset_import_code_hint')}</p>
            <textarea
              ref={codeRef}
              className="preset-textarea"
              rows={4}
              spellCheck={false}
              placeholder={t('parts.preset_import_code_placeholder')}
              value={codeText}
              onChange={(e) => setCodeText(e.target.value)}
            />
          </div>
          <div className="preset-name-row">
            <label>{t('parts.preset_import_name')}</label>
            <input
              ref={nameRef}
              type="text"
              className="preset-name-input"
              maxLength={40}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>
        </div>
      </div>
      <div className="modal-footer">
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.cancel')}
        </button>
        <button className="btn sm primary" type="button" onClick={() => void doImport()}>
          {t('dialog.ok')}
        </button>
      </div>
    </>
  );
}

export function openImportPresetModal(initial?: { name?: string; text: string } | null): void {
  if (!partsStore.getState().characterData) return;
  showModal({
    titleKey: 'parts.preset_import_title',
    content: ({ close }) => <ImportPresetModal initial={initial} close={close} />,
  });
}

/** 把「拖入窗口的预设 .json」转成导入模态的预填内容 */
export async function importPresetFile(file: File): Promise<void> {
  if (!partsStore.getState().characterData || !file) return;
  const text = await readFileText(file);
  if (text === null) {
    toast(translate('parts.preset_import_bad_file'), 'error');
    return;
  }
  openImportPresetModal({ name: file.name || '', text });
}
