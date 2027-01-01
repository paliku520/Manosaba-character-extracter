import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { electron } from '../bridge/api';
import { useConsoleT } from './consoleI18n';
import { clearLogLines, consoleLogStore, type LogRecord } from './consoleStore';

/* 日志控制台（独立窗口）—— 数据来源：Electron 主进程（preload 暴露 window.__electron.logConsole）
 *   - 'init' 事件：{ banner, lines }  打开控制台时回放的历史日志（主进程侧缓冲）
 *   - 'line' 事件：{ text, append }   增量日志；append=true 为多行日志的续行
 * 展示能力：级别过滤（DEBUG/INFO/WARNING/ERROR）/ 关键字搜索（命中高亮）/
 *          自动跟随底部 / 自动换行 / 复制可见日志 / 导出日志文件 / 清空。
 */

type Level = 'debug' | 'info' | 'warning' | 'error' | 'plain';
type Filter = 'all' | Exclude<Level, 'plain'>;

// 搜索输入防抖（毫秒）：避免连续输入时反复重建列表
const SEARCH_DEBOUNCE = 120;

const FILTERS: Array<{ level: Filter; labelKey: string }> = [
  { level: 'all', labelKey: 'console.filter_all' },
  { level: 'debug', labelKey: 'console.filter_debug' },
  { level: 'info', labelKey: 'console.filter_info' },
  { level: 'warning', labelKey: 'console.filter_warning' },
  { level: 'error', labelKey: 'console.filter_error' },
];

// 日志行解析：标准行 = [yyyy-MM-dd HH:mm:ss] [来源] [级别] 内容
const RE_FULL = /^\[(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\]\s*\[([^\]\s]{1,12})\]\s*\[([A-Za-z]{1,12})\]\s?([\s\S]*)$/;
// 无级别行（logtools 的 NONE 级别）：[yyyy-MM-dd HH:mm:ss] [来源] 内容
const RE_TS = /^\[(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\]\s*\[([^\]\s]{1,12})\]\s?([\s\S]*)$/;

interface ParsedLine {
  time: string;
  src: string;
  level: Level;
  text: string;
}

function normLevel(raw: string): Level {
  const s = (raw || '').toUpperCase();
  if (s === 'DEBUG') return 'debug';
  if (s === 'INFO') return 'info';
  if (s === 'WARN' || s === 'WARNING') return 'warning';
  if (s === 'ERROR' || s === 'CRITICAL' || s === 'FATAL') return 'error';
  return 'plain';
}

function parseLine(line: string): ParsedLine {
  const m = RE_FULL.exec(line);
  if (m) return { time: m[2], src: m[3], level: normLevel(m[4]), text: m[5] };
  const m2 = RE_TS.exec(line);
  if (m2) return { time: m2[2], src: m2[3], level: 'plain', text: m2[4] };
  // 无前缀行（log_raw 的分隔线 / 多行消息的续行等）：原样展示，保留字符画对齐
  return { time: '', src: '', level: 'plain', text: line };
}

/** 命中搜索词的部分用 <mark> 高亮（全部走文本节点，不拼接 HTML） */
function renderHighlighted(text: string, needle: string): ReactNode {
  if (!needle) return text;
  const s = String(text == null ? '' : text);
  const lower = s.toLowerCase();
  const out: ReactNode[] = [];
  let from = 0;
  let key = 0;
  for (;;) {
    const idx = lower.indexOf(needle, from);
    if (idx < 0) {
      out.push(s.slice(from));
      break;
    }
    if (idx > from) out.push(s.slice(from, idx));
    out.push(<mark key={key++}>{s.slice(idx, idx + needle.length)}</mark>);
    from = idx + needle.length;
  }
  return out;
}

/* ── 单行日志（memo：增量追加时只有新行需要渲染） ─────── */

const LogRow = memo(function LogRow({ rec, needle }: { rec: LogRecord; needle: string }) {
  const p = parseLine(rec.text);

  // 无时间戳的原始行：整行展示，不做四列缩进（保持 ASCII 字符画/分隔线原样）
  if (!p.time) {
    return (
      <div className="ll ll-plain" data-id={String(rec.id)}>
        <span className="ll-msg">{renderHighlighted(p.text, needle)}</span>
      </div>
    );
  }

  return (
    <div className={`ll level-${p.level}`} data-id={String(rec.id)}>
      <span className="ll-time">{p.time}</span>
      <span className="ll-src">{p.src}</span>
      <span className="ll-lv">{p.level === 'plain' ? '' : p.level.toUpperCase()}</span>
      <span className="ll-msg">{renderHighlighted(p.text, needle)}</span>
    </div>
  );
});

/* ── 剪贴板 ─────────────────────────────────────────── */

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 回退到 execCommand */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function atBottom(el: HTMLElement | null): boolean {
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight <= 4;
}

/* ── 页面组件 ───────────────────────────────────────── */

export function ConsoleApp() {
  const t = useConsoleT();
  const banner = consoleLogStore.useStore((s) => s.banner);
  const lines = consoleLogStore.useStore((s) => s.lines);

  const [filter, setFilter] = useState<Filter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [needle, setNeedle] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [wrap, setWrap] = useState(true);
  const [showJump, setShowJump] = useState(false);
  const [msg, setMsg] = useState('');

  const logRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true); // 追加前是否处于底部（用户上翻时不打断阅读）
  const msgTimer = useRef<number | undefined>(undefined);
  const prevViewRef = useRef({ needle, filter });

  // 搜索输入防抖
  useEffect(() => {
    const timer = window.setTimeout(() => setNeedle(searchInput.trim().toLowerCase()), SEARCH_DEBOUNCE);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const visible = useMemo(() => {
    const out: LogRecord[] = [];
    for (let i = 0; i < lines.length; i++) {
      const rec = lines[i];
      if (filter !== 'all' && parseLine(rec.text).level !== filter) continue;
      if (needle && rec.text.toLowerCase().indexOf(needle) < 0) continue;
      out.push(rec);
    }
    return out;
  }, [lines, filter, needle]);

  // 列表或过滤条件变化后：自动跟随底部 / 维护「跳到最新」显隐
  useLayoutEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const viewChanged = prevViewRef.current.needle !== needle || prevViewRef.current.filter !== filter;
    prevViewRef.current = { needle, filter };
    // 仅在「追加前已贴底」或过滤条件变化时跟随；用户上翻时不打断阅读
    if (autoScroll && (followRef.current || viewChanged)) el.scrollTop = el.scrollHeight;
    const bottom = atBottom(el);
    followRef.current = bottom;
    setShowJump(!bottom && el.scrollHeight > 0);
  }, [lines, filter, needle, autoScroll]);

  useEffect(
    () => () => {
      window.clearTimeout(msgTimer.current);
    },
    [],
  );

  const flash = useCallback((text: string, ms = 2600) => {
    window.clearTimeout(msgTimer.current);
    setMsg(text || '');
    if (text) {
      msgTimer.current = window.setTimeout(() => setMsg(''), ms);
    }
  }, []);

  const onScroll = useCallback(() => {
    const el = logRef.current;
    if (!el) return;
    const bottom = atBottom(el);
    followRef.current = bottom;
    setShowJump(!bottom && el.scrollHeight > 0);
  }, []);

  const onAutoChange = (checked: boolean) => {
    setAutoScroll(checked);
    if (checked) {
      followRef.current = true;
      const el = logRef.current;
      if (el) el.scrollTop = el.scrollHeight;
      setShowJump(false);
    }
  };

  const jumpToLatest = () => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    followRef.current = true;
    setShowJump(false);
  };

  const visibleText = () => visible.map((rec) => rec.text);

  const onCopy = async () => {
    const shown = visibleText();
    if (!shown.length) {
      flash(t('console.empty'));
      return;
    }
    const ok = await copyTextToClipboard(shown.join('\n'));
    flash(ok ? t('console.copied', { count: shown.length }) : t('console.copy_failed'));
  };

  const onSave = async () => {
    const text = visibleText().join('\n');
    if (!text) {
      flash(t('console.empty'));
      return;
    }
    const api = electron()?.logConsole;
    if (!api) return;
    const r = await api.save(text);
    if (r && r.ok) flash(t('console.save_done', { path: r.path }), 4500);
    else if (!r || !r.canceled) flash(t('console.save_failed', { msg: (r && r.error) || '' }), 5000);
  };

  const onClear = async () => {
    clearLogLines();
    followRef.current = true;
    setShowJump(false);
    const api = electron()?.logConsole;
    if (api) await api.clear();
  };

  const total = lines.length;

  return (
    <>
      {/* ══════════ 头部：字符画 + 标题 + 总行数 ══════════ */}
      <header id="c-header">
        <pre id="c-banner" aria-hidden="true">
          {banner}
        </pre>
        <div className="c-head-right">
          <span id="c-title">{t('console.title')}</span>
          <span id="c-count" className="c-pill">
            {total}
          </span>
        </div>
      </header>

      {/* ══════════ 工具栏：级别过滤 / 搜索 / 跟随开关 / 操作 ══════════ */}
      <div id="c-toolbar">
        <div className="c-levels" id="c-levels">
          {FILTERS.map((f) => (
            <button
              key={f.level}
              type="button"
              className={`c-chip${filter === f.level ? ' active' : ''}`}
              data-level={f.level}
              onClick={() => setFilter(f.level)}
            >
              {t(f.labelKey)}
            </button>
          ))}
        </div>
        <div className="c-search">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
            <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            id="c-search"
            type="text"
            spellCheck={false}
            autoComplete="off"
            placeholder={t('console.search_placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <label className="c-switch">
          <input
            type="checkbox"
            id="c-autoscroll"
            checked={autoScroll}
            onChange={(e) => onAutoChange(e.target.checked)}
          />
          <span className="c-slider" />
          <span>{t('console.autoscroll')}</span>
        </label>
        <label className="c-switch">
          <input type="checkbox" id="c-wrap" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />
          <span className="c-slider" />
          <span>{t('console.wrap')}</span>
        </label>
        <div className="c-actions">
          <button type="button" id="c-copy" className="c-btn" onClick={() => void onCopy()}>
            {t('console.copy')}
          </button>
          <button type="button" id="c-save" className="c-btn" onClick={() => void onSave()}>
            {t('console.save')}
          </button>
          <button type="button" id="c-clear" className="c-btn danger" onClick={() => void onClear()}>
            {t('console.clear')}
          </button>
        </div>
      </div>

      {/* ══════════ 日志列表 ══════════ */}
      <div id="c-log-wrap">
        <div id="c-log" ref={logRef} tabIndex={0} className={wrap ? undefined : 'nowrap'} onScroll={onScroll}>
          {visible.map((rec) => (
            <LogRow key={rec.id} rec={rec} needle={needle} />
          ))}
        </div>
        <div id="c-empty" className="c-empty" hidden={visible.length > 0}>
          {total ? t('console.no_match') : t('console.empty')}
        </div>
        <button type="button" id="c-jump" className="c-jump" hidden={!showJump} onClick={jumpToLatest}>
          {t('console.jump_latest')}
        </button>
      </div>

      {/* ══════════ 状态栏 ══════════ */}
      <div id="c-statusbar">
        <span id="c-msg" className={msg ? 'show' : undefined}>
          {msg}
        </span>
        <span id="c-counts">{t('console.status', { total, shown: visible.length })}</span>
      </div>
    </>
  );
}
