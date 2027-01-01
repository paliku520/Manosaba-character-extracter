import { createStore } from '../store/createStore';

/** 一条日志记录：id 用于 React key；text 可包含换行（多行日志的续行并回同一条记录） */
export interface LogRecord {
  id: number;
  text: string;
}

export interface ConsoleLogState {
  /** 启动字符画（init 事件提供） */
  banner: string;
  /** 日志记录（最多保留 MAX_LINES 条，超出丢弃最早的） */
  lines: LogRecord[];
}

/** 内存与列表中保留的最大行数（超出丢弃最早的行，避免长时间运行内存膨胀） */
export const MAX_LINES = 3000;

export const consoleLogStore = createStore<ConsoleLogState>({
  banner: '',
  lines: [],
});

let lineSeq = 0;

/** init 事件：整批载入历史日志（只触发一次状态更新） */
export function initLogHistory(banner: string, lines: string[]): void {
  const recs: LogRecord[] = [];
  for (let i = 0; i < lines.length; i++) {
    recs.push({ id: ++lineSeq, text: String(lines[i] == null ? '' : lines[i]) });
  }
  const trimmed = recs.length > MAX_LINES ? recs.slice(recs.length - MAX_LINES) : recs;
  consoleLogStore.setState({
    banner: banner || consoleLogStore.getState().banner,
    lines: trimmed,
  });
}

/**
 * line 事件：追加一条日志。
 * append=true 表示多行日志的续行，并回上一条记录（不新增行）。
 */
export function pushLogLine(text: unknown, append: boolean): void {
  const s = String(text == null ? '' : text);
  const lines = consoleLogStore.getState().lines;

  if (append && lines.length) {
    const last = lines[lines.length - 1];
    const next = lines.slice();
    next[next.length - 1] = { id: last.id, text: last.text + '\n' + s };
    consoleLogStore.setState({ lines: next });
    return;
  }

  const rec: LogRecord = { id: ++lineSeq, text: s };
  let next = lines.concat(rec);
  if (next.length > MAX_LINES) next = next.slice(next.length - MAX_LINES);
  consoleLogStore.setState({ lines: next });
}

/** 清空当前窗口内的日志（主进程历史缓冲由调用方另行清理） */
export function clearLogLines(): void {
  consoleLogStore.setState({ lines: [] });
}
