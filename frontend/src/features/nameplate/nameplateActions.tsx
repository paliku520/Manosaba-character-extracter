import { call, electron, hasBridge } from '../../bridge/api';
import type {
  NameplateAssetsPayload,
  NameplateFont,
  NameplateInfo,
  NameplateParams,
  NameplateRenderedPayload,
  NameplateSavedPayload,
  OpenFileOptions,
} from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import { setExportCount } from '../../store/appStore';
import { nameplateStore, type NameplateState } from '../../store/nameplateStore';
import { showModal } from '../../components/modal/modalStore';
import { toast } from '../../components/toast/toastStore';

export const PREFER_FONTS = ['TsukushiMincho', 'SourceHanSerifSC'];

/** 未找到素材时的位置指引兜底（与 src/nameplate.py 的 GAME_REL_HINT / BUNDLE_HINT_FILE 一致） */
export const DEFAULT_HINT_REL =
  'steamapps\\common\\manosaba_game\\manosaba_Data\\StreamingAssets\\aa\\StandaloneWindows64';
export const DEFAULT_HINT_FILE = 'general-sprites_assets_all.bundle';

/** 只保留白名单内的两种字体 */
export function usableFonts(fonts: NameplateFont[] | undefined): NameplateFont[] {
  return (fonts || []).filter((f) => PREFER_FONTS.indexOf(f.name) >= 0);
}

export function defaultFont(fonts: NameplateFont[] | undefined): string {
  const list = usableFonts(fonts);
  for (const name of PREFER_FONTS) {
    const hit = list.find((f) => f.name === name);
    if (hit) return hit.path;
  }
  return list.length ? list[0].path : '';
}

export function fileBaseName(p: string): string {
  return String(p || '').split(/[\\/]/).pop() || '';
}

export function nameplateParams(): NameplateParams {
  const s = nameplateStore.getState();
  return {
    surname: s.surname,
    given: s.given,
    font: s.font,
    color: '#FFFFFF',
    head_color: s.headColor || '',
  };
}

/* ── 信息加载 / 应用 ─────────────────────────────────── */

export async function loadNameplateInfo(): Promise<void> {
  if (!hasBridge()) return;
  let info: NameplateInfo | null = null;
  try {
    info = await call('get_nameplate_info');
  } catch {
    info = null;
  }
  nameplateStore.setState({ info });
  applyNameplateInfo();
}

export function applyNameplateInfo(): void {
  const s = nameplateStore.getState();
  const info = s.info;
  if (!info || !info.ready) return;
  const patch: Partial<NameplateState> = {};
  if (s.searching) patch.searching = false; // 素材已就绪 → 不可能还在查找
  const fonts = info.fonts || [];
  if (!s.font || !fonts.some((f) => f.path === s.font)) patch.font = defaultFont(fonts);
  if (Object.keys(patch).length) nameplateStore.setState(patch);
}

/* ── 渲染 / 保存 ─────────────────────────────────────── */

/** 手动触发的渲染（不提供自动合成） */
export function generateNameplate(): void {
  const s = nameplateStore.getState();
  if (!hasBridge() || !s.info || !s.info.ready) return;
  // busy 期间不重复提交；超过 6s 视为事件丢失（后端异常等），允许重试避免永久卡住
  if (s.busy && Date.now() - s.busyAt < 6000) return;
  nameplateStore.setState({ busy: true, busyAt: Date.now() });
  void call('render_nameplate', nameplateParams());
}

/* ── 素材提取流程 ────────────────────────────────────── */

async function prepare(bundlePath = '', asDir = false): Promise<void> {
  if (!hasBridge()) return;
  const s = nameplateStore.getState();
  const start = s.info?.last_directory || '';
  nameplateStore.setState({
    searching: true,
    statusText:
      asDir || !bundlePath
        ? translate('np.searching', { path: bundlePath || start || '—' })
        : translate('np.importing_bundle', { name: fileBaseName(bundlePath) }),
  });
  try {
    await call('prepare_nameplate', bundlePath || ''); // 结果由 nameplate_assets 事件回报
  } catch {
    nameplateStore.setState({ searching: false, statusText: '' });
  }
}

/** 「停止查找」：请求后端中止递归搜索（等事件回报再复位按钮） */
export async function cancelNameplateSearch(): Promise<void> {
  nameplateStore.setState({ statusText: translate('np.search_cancelling') });
  try {
    await call('cancel_nameplate_prepare');
  } catch {
    /* ignore */
  }
}

async function pickFile(opts: OpenFileOptions): Promise<string | null> {
  const el = electron();
  if (!el || !el.openFile) {
    toast(translate('np.need_desktop'), 'warning');
    return null;
  }
  try {
    return await el.openFile(opts);
  } catch {
    return null;
  }
}

/** 手动指引：弹原生文件对话框选 general-sprites*.bundle（正在查找时先中止） */
export async function manualPickBundle(): Promise<void> {
  if (nameplateStore.getState().picking) return;
  nameplateStore.setState({ picking: true });
  if (nameplateStore.getState().searching) await cancelNameplateSearch();
  nameplateStore.setState({ statusText: '' });
  const path = await pickFile({
    title: translate('np.pick_bundle_title'),
    filters: [{ name: 'Unity Bundle', extensions: ['bundle'] }],
  });
  nameplateStore.setState({ picking: false });
  if (path) await prepare(path, false);
}

/** 换一个搜索位置：选一个新目录（同时被记为 last_directory）→ 以它为起点查找 */
async function changeSearchPath(): Promise<void> {
  if (!hasBridge()) {
    toast(translate('np.need_desktop'), 'warning');
    return;
  }
  let dir: string | null = null;
  try {
    dir = await call('select_directory');
  } catch {
    dir = null;
  }
  if (!dir) return;
  await loadNameplateInfo();
  await prepare(dir, true);
}

/** 点「一键提取素材」：先确认将在哪个路径查找（重读 info，保证显示的是最新 last_directory） */
export async function openSearchPathModal(): Promise<void> {
  await loadNameplateInfo();
  const path = nameplateStore.getState().info?.last_directory || '';
  showModal({
    title: translate('np.search_path_title'),
    className: 'np-hint-modal-wrap',
    body: (
      <div className="np-hint-modal">
        <p className="np-hint-lead">{translate('np.search_path_lead')}</p>
        <div className="np-hint-block">
          <code className="np-hint-code" data-role="path">
            {path || '—'}
          </code>
        </div>
        <div className="np-hint-meta">{translate('np.search_path_hint')}</div>
      </div>
    ),
    footer: ({ close }) => (
      <>
        <button className="btn sm" type="button" onClick={close}>
          {translate('dialog.cancel')}
        </button>
        <button
          className="btn sm"
          type="button"
          onClick={() => {
            close();
            void changeSearchPath();
          }}
        >
          {translate('np.search_change_path')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            close();
            void prepare('', false);
          }}
        >
          {translate('np.search_use_path')}
        </button>
      </>
    ),
  });
}

/** 自动查找失败：模态窗口详细说明「去哪找、选哪个文件」（含手动选择入口） */
function showNotFoundModal(d: NameplateAssetsPayload): void {
  const hint = (d && d.hint) || {};
  const rel = hint.rel || DEFAULT_HINT_REL;
  const file = hint.file || DEFAULT_HINT_FILE;
  const start = (d && d.start) || '';
  const searched = (d && d.searched) || [];
  const t = translate;
  showModal({
    title: t('np.not_found_title'),
    className: 'np-hint-modal-wrap',
    body: (
      <div className="np-hint-modal">
        <p className="np-hint-lead">{t('np.hint_lead')}</p>
        <div className="np-hint-block">
          <div className="np-hint-label">{t('np.hint_path_label')}</div>
          <code className="np-hint-code" data-role="path">
            {rel}
          </code>
          <div className="np-hint-label">{t('np.hint_file_label')}</div>
          <code className="np-hint-code" data-role="file">
            {file}
          </code>
        </div>
        {start ? <div className="np-hint-meta">{t('np.hint_start', { path: start })}</div> : null}
        {searched.length ? (
          <details className="np-hint-searched">
            <summary>{t('np.hint_searched', { count: searched.length })}</summary>
            <ul>
              {searched.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    ),
    footer: ({ close }) => (
      <>
        <button className="btn sm" type="button" onClick={close}>
          {t('dialog.cancel')}
        </button>
        <button
          className="btn sm primary"
          type="button"
          onClick={() => {
            close();
            void manualPickBundle();
          }}
        >
          {t('np.pick_manually')}
        </button>
      </>
    ),
  });
}

/* ── 后端事件处理 ─────────────────────────────────────── */

export function handleNameplateAssets(d: NameplateAssetsPayload): void {
  nameplateStore.setState({ searching: false });

  if (!d || !d.ok) {
    if (d && d.cancelled) {
      // 用户主动中止查找：只提示，不弹窗
      nameplateStore.setState({ statusText: translate('np.search_cancelled') });
      return;
    }
    if (d && d.error === 'bundle_not_found') {
      nameplateStore.setState({
        statusText: translate('np.not_found', { path: (d && d.start) || '—' }),
      });
      if (d.manual) {
        // 手动指定的文件也无效：只提示，不再弹选择框（避免无限循环）
        toast(translate('np.bundle_invalid'), 'error');
      } else {
        showNotFoundModal(d);
      }
      return;
    }
    const msg = (d && d.error) || '';
    const text = translate('np.prepare_failed', { msg });
    nameplateStore.setState({ statusText: text });
    toast(text, 'error');
    return;
  }
  nameplateStore.setState({ statusText: '' });
  if (d.fonts_extracted && d.fonts_extracted.length) {
    toast(translate('np.prepared_fonts', { count: d.fonts_extracted.length }), 'success');
  } else {
    toast(translate('np.prepared'), 'success');
  }
  void loadNameplateInfo();
}

export function handleNameplateRendered(d: NameplateRenderedPayload): void {
  nameplateStore.setState({ busy: false });
  if (!d || !d.ok) {
    nameplateStore.setState({ fullSize: null });
    if (d && d.error === 'assets_missing') {
      void loadNameplateInfo();
    } else {
      toast(translate('np.render_failed', { msg: (d && d.error) || '' }), 'error');
    }
    return;
  }
  nameplateStore.setState({
    preview: d.data_url || '',
    fullSize: d.full_size || null,
  });
}

export function handleNameplateSaved(d: NameplateSavedPayload): void {
  if (!d || !d.ok) {
    toast(translate('np.save_failed', { msg: (d && d.error) || '' }), 'error');
    return;
  }
  if (typeof d.export_count === 'number') setExportCount(d.export_count);
  toast(translate('np.saved') + '\n' + (d.path || ''), 'success');
}
