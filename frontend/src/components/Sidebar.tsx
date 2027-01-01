import { useEffect, useState, type CSSProperties } from 'react';
import { call } from '../bridge/api';
import { useT } from '../i18n/i18n';
import { appStore, switchTab } from '../store/appStore';
import { charlistStore, groupCharNames, sortedCharNames } from '../store/charlistStore';
import { charAvatarUrl, resolveCharAvatar } from '../features/charlist/charAvatars';
import { partsStore } from '../store/partsStore';
import { useCharName } from '../hooks/useCharName';
import { onCharClick, onLoadClick } from '../features/charlist/charlistActions';
import { spearEasterAvailable, startSpearEaster } from '../features/parts/partsActions';
import { openSettings } from '../features/settings/SettingsModal';
import { confirmDialog } from './modal/confirm';
import { toast } from './toast/toastStore';

/**
 * 侧边栏：品牌区 / 快捷操作 / 角色列表（搜索 + 点击加载 + 右键彩蛋） /
 * 状态栏与进度（含取消加载）/ 清除缓存 / 免责声明。
 */
export function Sidebar() {
  const t = useT();
  const charName = useCharName();
  const info = appStore.useStore((s) => s.info);
  const status = appStore.useStore((s) => s.status);
  const progress = appStore.useStore((s) => s.progress);
  const backgroundBusy = appStore.useStore((s) => s.backgroundBusy);
  const bundles = charlistStore.useStore((s) => s.bundles);
  const currentName = charlistStore.useStore((s) => s.currentName);

  const [search, setSearch] = useState('');
  const [cancelPending, setCancelPending] = useState(false);

  // 进度区收起后复位「取消加载」按钮（与旧版 clearProgress 行为一致）
  useEffect(() => {
    if (!progress.visible) setCancelPending(false);
  }, [progress.visible]);

  const version = info?.version ?? '';
  const isPrerelease = /(pre|rc|beta|alpha)/i.test(version);
  const statusCls = 'status' + (status.busy ? ' busy' : '') + (status.error ? ' error' : '');
  const statusText = status.text || t('app.status.ready');

  // 角色列表：排序 + 搜索过滤（同时匹配原始 bundle 名与本地化显示名）→ 按角色类型分组
  const names = sortedCharNames(bundles);
  const q = search.trim().toLowerCase();
  const matched = names.filter(
    (name) => !q || name.toLowerCase().includes(q) || charName(name).toLowerCase().includes(q),
  );
  const groups = groupCharNames(matched);
  const noMatch = names.length > 0 && matched.length === 0;

  const onOpenOutput = () => {
    void call('open_output');
  };
  const onCancelLoad = async () => {
    setCancelPending(true);
    try {
      await call('cancel_load');
    } catch (err) {
      setCancelPending(false);
      toast(String(err), 'error');
    }
  };
  const onClearCache = async () => {
    if (partsStore.getState().spear.active) return; // 长矛彩蛋锁定期间禁止清缓存
    switchTab('info'); // 先返回信息页，再清理
    const ok = await confirmDialog(
      t('left.clear_cache_confirm_title'),
      t('left.clear_cache_confirm_msg'),
    );
    if (!ok) return;
    // 无组件预览模式时保留 preview 预览缓存
    void call('clear_cache', appStore.getState().previewMode);
  };

  return (
    <aside id="sidebar">
      <div className="brand">
        <div className="brand-logo" aria-hidden="true">
          <img src="assets/logo.ico" alt="logo" width="34" height="34" />
        </div>
        <div className="brand-text">
          <div className="brand-name">Manosaba</div>
          <div className="brand-sub">{t('app.subtitle')}</div>
        </div>
        <span
          className={'brand-version' + (isPrerelease ? ' prerelease' : '')}
          id="version-badge"
          data-tip={'v' + version}
        >
          {'v' + version}
        </span>
      </div>

      <div className="sidebar-actions">
        <button
          id="btn-load"
          className="btn primary"
          type="button"
          disabled={backgroundBusy}
          onClick={() => void onLoadClick()}
        >
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path
              d="M12 16V4m0 0 4 4m-4-4L8 8M4 20h16"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <span>{t('left.load_button')}</span>
        </button>
        <button id="btn-open-output" className="btn" type="button" onClick={onOpenOutput}>
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path
              d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <span>{t('left.open_output')}</span>
        </button>
        <button id="btn-settings" className="btn" type="button" onClick={() => openSettings()}>
          <svg viewBox="0 0 24 24" width="18" height="18">
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <span>{t('left.settings')}</span>
        </button>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-title">{t('left.char_list_title')}</div>
        <div className="search-wrap">
          <svg viewBox="0 0 24 24" width="15" height="15">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            id="char-search"
            className="search"
            type="text"
            placeholder={t('left.char_search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <ul id="char-list" className="char-list" role="listbox" aria-label={t('left.char_list_title')}>
          {names.length === 0 ? (
            <li className="char-empty">{t('left.char_empty')}</li>
          ) : noMatch ? (
            <li className="char-empty">{t('left.char_no_match')}</li>
          ) : (
            groups.map((group) => (
              <li key={group.rank} className="char-group" role="presentation">
                <div className="char-group-title">
                  <span className="char-group-label">{t(group.titleKey)}</span>
                  <span className="char-group-line" aria-hidden="true" />
                  <span className="char-group-count">{group.names.length}</span>
                </div>
                <ul className="char-group-items" role="group" aria-label={t(group.titleKey)}>
                  {group.names.map((name) => {
                    const shown = charName(name);
                    const avatar = resolveCharAvatar(name);
                    const active = name === currentName;
                    const initial = Array.from(shown.trim())[0] ?? '?';
                    return (
                      <li
                        key={name}
                        className={'char-item' + (active ? ' active' : '')}
                        data-name={name}
                        role="option"
                        aria-selected={active}
                        style={
                          avatar.color
                            ? ({ '--char-color': avatar.color } as CSSProperties)
                            : undefined
                        }
                        onClick={() => void onCharClick(name)}
                        onContextMenu={(e) => {
                          // 彩蛋：noah 组件选择界面右键 leia → 长矛彩蛋
                          if (name !== 'leia') return;
                          if (!spearEasterAvailable()) return;
                          e.preventDefault();
                          e.stopPropagation();
                          startSpearEaster();
                        }}
                      >
                        <span
                          className={
                            'char-avatar' + (avatar.key ? '' : ' is-placeholder')
                          }
                        >
                          <span className="char-avatar-frame">
                            {avatar.key ? (
                              <img
                                className="char-avatar-img"
                                src={charAvatarUrl(avatar.key)}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                draggable={false}
                              />
                            ) : (
                              <span className="char-avatar-letter">{initial}</span>
                            )}
                          </span>
                        </span>
                        <span className="char-name">{shown}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="sidebar-footer">
        <div id="status" className={statusCls}>
          <span className="dot" />
          <span id="status-text">{statusText}</span>
        </div>
        <div id="progress-wrap" className="progress-wrap" hidden={!progress.visible}>
          <div className="progress-head">
            <div className="progress-label" id="progress-label">
              {progress.pct}%
            </div>
            <button
              id="btn-cancel-load"
              className="btn ghost sm"
              type="button"
              hidden={progress.phase !== 'load'}
              disabled={cancelPending}
              onClick={() => void onCancelLoad()}
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
              <span>{t('left.cancel_load')}</span>
            </button>
          </div>
          <div className="progress-track">
            <div className="progress-bar" id="progress-bar" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
        <button
          id="btn-clear-cache"
          className="btn ghost sm"
          type="button"
          disabled={backgroundBusy}
          onClick={() => void onClearCache()}
        >
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path
              d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <span>{t('left.clear_cache')}</span>
        </button>
        <div className="sidebar-disclaimer">{t('app.disclaimer')}</div>
      </div>
    </aside>
  );
}
