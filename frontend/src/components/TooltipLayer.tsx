import { useEffect, useRef } from 'react';

/**
 * 全局悬停提示气泡（对应旧版 ui.js 的 .ui-tip 全局委托）：
 * 任意带 data-tip 属性的元素在悬停 / 键盘聚焦时弹出同一套气泡，
 * portal 到 body（这里直接渲染在 #root 末尾，position: fixed）规避弹窗滚动容器裁剪。
 * 文案由组件在渲染时写入 data-tip，语言切换后随组件重渲染自动更新。
 */
export function TooltipLayer() {
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = tipRef.current;
    if (!tip) return;

    let anchor: Element | null = null;
    let muted: Element | null = null; // 刚被点击的锚点：指针离开前不再弹出，避免点击后气泡残留

    const tipTarget = (node: EventTarget | null): Element | null => {
      if (!(node instanceof Element)) return null;
      return node.closest('[data-tip]');
    };

    const showTip = (el: Element, text: string) => {
      tip.textContent = text;
      anchor = el;
      tip.classList.remove('show');
      // visibility:hidden 时仍有布局，可先测量尺寸再定位
      const r = el.getBoundingClientRect();
      const gap = 8;
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      let left = Math.round(r.left + r.width / 2 - tw / 2);
      left = Math.max(gap, Math.min(left, window.innerWidth - tw - gap));
      let top = r.bottom + gap;
      if (top + th > window.innerHeight - gap) top = r.top - th - gap; // 下方放不下 → 改到上方
      top = Math.max(gap, top);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
      void tip.offsetWidth; // 强制 reflow：保证有淡入过渡起始帧
      tip.classList.add('show');
    };

    const hideTip = () => {
      anchor = null;
      tip.classList.remove('show');
    };

    const onPointerOver = (e: PointerEvent) => {
      const el = tipTarget(e.target);
      if (!el || el === anchor || el === muted) return;
      showTip(el, el.getAttribute('data-tip') || '');
    };
    const onPointerOut = (e: PointerEvent) => {
      const el = tipTarget(e.target);
      if (!el) return;
      const to = e.relatedTarget;
      if (to instanceof Node && el.contains(to)) return; // 仍在同一提示元素内部，不收起
      if (el === muted) muted = null; // 指针离开后恢复提示
      if (el === anchor) hideTip();
    };
    const onFocusIn = (e: FocusEvent) => {
      const el = tipTarget(e.target);
      // 鼠标点击获得的焦点不弹气泡（仅键盘聚焦命中），避免点击后气泡残留
      if (!el || !(el instanceof Element) || !el.matches(':focus-visible')) return;
      showTip(el, el.getAttribute('data-tip') || '');
    };
    const onFocusOut = (e: FocusEvent) => {
      const el = tipTarget(e.target);
      if (el && el === anchor) hideTip();
    };
    const onPointerDown = (e: PointerEvent) => {
      muted = tipTarget(e.target);
      hideTip();
    };

    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  return <div ref={tipRef} className="ui-tip" />;
}
