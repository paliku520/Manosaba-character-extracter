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
