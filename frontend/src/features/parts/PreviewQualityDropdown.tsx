import { Dropdown } from '../../components/Dropdown';
import { useT } from '../../i18n/i18n';
import { appStore } from '../../store/appStore';
import { persistPreviewQuality } from './partsActions';

const QUALITY_OPTIONS = [100, 75, 50, 25].map((v) => ({ value: String(v), label: v + '%' }));

/** 预览画质下拉（设置同款；切换后持久化并回调 onApplied） */
export function PreviewQualityDropdown({
  onApplied,
  ariaLabel,
}: {
  onApplied?: (quality: number) => void;
  ariaLabel?: string;
}) {
  const t = useT();
  const quality = appStore.useStore((s) => s.info?.preview_quality ?? 100);
  return (
    <Dropdown
      options={QUALITY_OPTIONS}
      value={String(quality)}
      ariaLabel={ariaLabel ?? t('parts.preview_quality_label')}
      onChange={(v) => {
        const q = parseInt(v, 10) || 100;
        void persistPreviewQuality(q).then(() => onApplied?.(q));
      }}
    />
  );
}
