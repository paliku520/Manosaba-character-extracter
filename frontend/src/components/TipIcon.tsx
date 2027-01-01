import { useT } from '../i18n/i18n';

/** 设置项旁的圆形 ? 提示图标（统一走全局 data-tip 气泡） */
export function TipIcon({ tipKey, tip }: { tipKey?: string; tip?: string }) {
  const t = useT();
  const text = tipKey ? t(tipKey) : (tip ?? '');
  return (
    <span
      className="clip-hint"
      role="note"
      tabIndex={0}
      data-tip={text}
      aria-label={text}
      onClick={(e) => {
        // 嵌在 .switch 的 label 内：点击不应触发开关切换（仅用于悬停/聚焦查看）
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <span className="ch-q" aria-hidden="true">
        ?
      </span>
    </span>
  );
}
