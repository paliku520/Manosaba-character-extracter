import { electron } from '../../bridge/api';
import type { SysInfo } from '../../bridge/types';
import { translate } from '../../i18n/i18n';
import { aboutStore } from '../../store/aboutStore';

/** 系统信息格式化行（CPU / 内存 / 显卡 / 系统；随当前语言） */
export function sysInfoRows(s: SysInfo): string[] {
  const rows: string[] = [];
  rows.push(translate('about.sys_cpu', { model: s.cpuModel, cores: s.cpuCores, speed: s.cpuSpeedGHz }));
  rows.push(translate('about.sys_mem', { mem: s.totalMemGB }));
  if (s.gpuName && !/unknown/i.test(s.gpuName)) {
    rows.push(
      s.gpuVramGB
        ? translate('about.sys_gpu', { name: s.gpuName, vram: s.gpuVramGB })
        : translate('about.sys_gpu_name', { name: s.gpuName }),
    );
  }
  rows.push(translate('about.sys_os', { os: s.osType + ' ' + s.osRelease, arch: s.osArch }));
  return rows;
}

/** 启动时拉取系统信息（CPU / 内存 / GPU / OS），写入 aboutStore 并输出到日志控制台 */
export async function loadSysInfo(): Promise<void> {
  const el = electron();
  if (!el || !el.sysInfo) return;
  try {
    const s = await el.sysInfo();
    if (!s) return;
    aboutStore.setState({ sysInfo: s });
    try {
      console.log(translate('log.sysinfo') + '\n' + sysInfoRows(s).join('\n'));
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore */
  }
}

/* ── 彩蛋：点击关于页 logo 播放 kiang 音频（每次从头重播）── */
let _kiangAudio: HTMLAudioElement | null = null;

export function playKiangSound(): void {
  if (!_kiangAudio) {
    _kiangAudio = new Audio('assets/EasterEgg/kiang/0201Trial08_Ema022.wav');
    _kiangAudio.volume = 0.8;
  }
  _kiangAudio.currentTime = 0;
  void _kiangAudio.play().catch(() => {});
}
