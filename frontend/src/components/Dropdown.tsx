import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { createPortal } from 'react-dom';

export interface DropdownOption {
  value: string;
  label: string;
  /** 选项左侧色块颜色；提供时渲染 .cp-swatch（主题色选择用） */
  swatch?: string;
}

interface DropdownProps {
  options: DropdownOption[];
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  /** 触发按钮的 data-tip 提示文本 */
  buttonTip?: string;
}

/** 当前展开的下拉（同一时刻只允许一个展开，与旧版 MCE.dropdown 注册表等价） */
let activeClose: (() => void) | null = null;

/**
 * 自绘下拉（替代原生 select，复用 .color-picker 样式）：
 * 打开时列表 portal 到 body 并以视口 fixed 定位（避免被弹窗/滚动容器裁剪），
 * 底部空间不足时向上展开；支持 Esc 关闭、点击外部关闭、滚动/窗口变化时重新对齐。
 */
export function Dropdown({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  ariaLabel,
  className,
  buttonTip,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const hasSwatch = options.some((o) => o.swatch !== undefined);
  const current = options.find((o) => o.value === value);
  const label = current ? current.label : (placeholder ?? (value || ''));

  const close = () => {
    setOpen(false);
    if (activeClose === close) activeClose = null;
  };

  const openList = () => {
    if (activeClose && activeClose !== close) activeClose();
    activeClose = close;
    setOpen(true);
  };

  // 打开期间：点击外部关闭
  useEffect(() => {
    if (!open) return;
    const onDocClick = () => close();
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [open]);

  // 打开期间：列表定位（fixed 相对视口）与过渡入场
  useLayoutEffect(() => {
    if (!open) return;
    const btn = btnRef.current;
    const list = listRef.current;
    if (!btn || !list) return;

    const position = () => {
      const rect = btn.getBoundingClientRect();
      const gap = 4;
      const maxW = Math.max(rect.width, Math.min(320, window.innerWidth - 2 * gap));
      list.style.position = 'fixed';
      list.style.right = 'auto';
      list.style.width = 'auto';
      list.style.minWidth = `${rect.width}px`;
      list.style.maxWidth = `${maxW}px`;
      const listW = Math.min(maxW, Math.max(rect.width, list.offsetWidth || rect.width));
      const left = Math.max(gap, Math.min(rect.left, window.innerWidth - listW - gap));
      const listH = list.offsetHeight || 0;
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      let top = rect.bottom + gap;
      if (spaceBelow < listH && rect.top - gap > spaceBelow) {
        top = Math.max(gap, rect.top - listH - gap); // 底部空间不足时向上展开
      }
      list.style.left = `${left}px`;
      list.style.top = `${top}px`;
      list.style.maxHeight = `${Math.min(220, window.innerHeight - 2 * gap)}px`;
    };

    position();
    // 强制 reflow：先渲染隐藏初始态，加 .open 才有过渡起始帧
    void list.offsetWidth;
    list.classList.add('open');

    const onScroll = () => position();
    const onResize = () => position();
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      list.classList.remove('open');
    };
  }, [open, options.length]);

  // 卸载时清理注册表
  useEffect(
    () => () => {
      if (activeClose === close) activeClose = null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    if (open) close();
    else openList();
  };

  const select = (v: string) => {
    onChange?.(v);
    close();
    wrapRef.current?.focus?.();
  };

  return (
    <div
      className={'color-picker' + (className ? ' ' + className : '')}
      ref={wrapRef}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <button
        type="button"
        className="color-picker-btn"
        ref={btnRef}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        data-tip={buttonTip || undefined}
        onClick={toggle}
      >
        {hasSwatch ? (
          <span className="cp-swatch" style={{ background: current?.swatch || '#888' }} />
        ) : null}
        <span className="cp-label">{label}</span>
        <span className="cp-caret">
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
      </button>
      {open
        ? createPortal(
            <div className="color-picker-list" ref={listRef} style={{ zIndex: 1000 }}>
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={'color-picker-item' + (o.value === value ? ' selected' : '')}
                  data-value={o.value}
                  onClick={() => select(o.value)}
                >
                  {o.swatch !== undefined ? (
                    <span className="cp-swatch" style={{ background: o.swatch }} />
                  ) : null}
                  <span className="cp-name">{o.label}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
