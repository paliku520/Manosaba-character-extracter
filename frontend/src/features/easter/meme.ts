/**
 * Nanoka 彩蛋：点击简体中文 + nanoka 部件标题卡 → 播放 meme 音频并淡入 meme 图片；
 * 音频结束后 1 秒淡出移除；期间用户无法强制退出（无关闭按钮 / 屏蔽 Esc / 拦截点击）。
 * 与旧版 parts.js 的 showMemeEaster 行为一致（全屏覆盖层是自包含 DOM，故直接用 DOM API）。
 */
let _memeEasterActive = false;

export function showMemeEaster(): void {
  if (_memeEasterActive) return;
  _memeEasterActive = true;
  document.querySelector('#meme-easter-overlay')?.remove();

  const overlay = document.createElement('div');
  overlay.className = 'meme-easter-overlay';
  overlay.id = 'meme-easter-overlay';
  overlay.innerHTML =
    '<div class="meme-easter-img-wrap">' +
    '  <img class="meme-easter-img" src="assets/EasterEgg/assembly_meme_cn/meme.jpg" alt="">' +
    '</div>';
  document.body.appendChild(overlay);

  const img = overlay.querySelector<HTMLImageElement>('.meme-easter-img');
  if (!img) {
    overlay.remove();
    _memeEasterActive = false;
    return;
  }

  // 用户不能强制退出：屏蔽 Esc / 点击 / 滚轮 / 右键，全部拦截
  const blockKeys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  document.addEventListener('keydown', blockKeys, true);
  overlay.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  overlay.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  overlay.addEventListener('contextmenu', (e) => e.preventDefault());

  // 播放音频；结束后 1 秒淡出并移除（播放出错也按同样流程收尾）
  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    window.setTimeout(() => {
      overlay.classList.add('closing');
      window.setTimeout(() => {
        overlay.remove();
        _memeEasterActive = false;
        document.removeEventListener('keydown', blockKeys, true);
      }, 500);
    }, 1000);
  };
  const audio = new Audio('assets/EasterEgg/assembly_meme_cn/meme_1.wav');
  audio.volume = 1;

  // 图片淡入时长与音频长度一致：元数据就绪后按 duration 设置过渡时长，再同时开始淡入 + 播放
  const beginShow = () => {
    const d = audio.duration;
    if (d > 0) img.style.transitionDuration = d + 's';
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('show')));
    void audio.play().catch(finish);
  };
  if (audio.readyState >= 1) beginShow();
  else audio.addEventListener('loadedmetadata', beginShow, { once: true });

  audio.addEventListener('ended', finish);
  audio.addEventListener('error', finish);
}
