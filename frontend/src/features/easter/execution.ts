/**
 * 关于页「致谢」彩蛋：执行按钮（心跳 → 长按填充 → 完成音效/对勾 → 过渡关闭）。
 * 全屏覆盖层是自包含 DOM + 指针/音频交互，与旧版 about.js 的 showEasterEgg 行为一致，
 * 因此直接用 DOM API 实现（创建于 body 末尾，完成后自行移除）。
 */
const EASTER_FILL_RATE = 100 / 9; // 长按时填充速度（%/秒，约 9 秒填满）
const EASTER_DRAIN_RATE = 35; // 松开时进度倒退速度（%/秒）

export function showExecutionEaster(): void {
  // 移除旧覆盖层（重复点击时重建）
  document.querySelector('#easter-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'easter-overlay';
  overlay.id = 'easter-overlay';
  // 第一步：背景图（随机一张）立即显示
  const bgIdx = 1 + Math.floor(Math.random() * 7);
  overlay.style.backgroundImage =
    'url("assets/EasterEgg/execution/bg/' + String(bgIdx).padStart(2, '0') + '.webp")';
  document.body.appendChild(overlay);

  // 第二步：等待 1 秒后再加载叠加层与 phone，两者同步纯淡入（不缩放）
  window.setTimeout(() => {
    const scrim = document.createElement('div');
    scrim.className = 'easter-scrim';
    overlay.appendChild(scrim);

    const phone = document.createElement('div');
    phone.className = 'easter-phone';
    phone.innerHTML =
      '  <button type="button" class="exec-btn" id="exec-btn" aria-label="execution">' +
      '    <img class="exec-layer exec-base" src="assets/EasterEgg/execution/ExecutionButton_Base.png" alt="">' +
      '    <div class="exec-fill"></div>' +
      '    <img class="exec-layer exec-frame" src="assets/EasterEgg/execution/ExecutionButton_Frame.png" alt="">' +
      '    <img class="exec-label" src="assets/EasterEgg/execution/ExecutionButton_Label.png" alt="">' +
      '    <img class="exec-check" src="assets/EasterEgg/execution/ExecutionButton_CheckIcon.png" alt="">' +
      '  </button>';
    overlay.appendChild(phone);

    const eb = phone.querySelector<HTMLButtonElement>('#exec-btn');
    const fill = phone.querySelector<HTMLDivElement>('.exec-fill');
    const check = phone.querySelector<HTMLImageElement>('.exec-check');
    if (!eb || !fill || !check) return;

    // 三个音效：心跳（进入即播）/ 长按（按住循环）/ 完成（一次）
    const sHeart = new Audio('assets/EasterEgg/execution/Sfx_Scenario_035 Human heartbeat.wav');
    const sHold = new Audio('assets/EasterEgg/execution/Sfx_System_ExecuteButton_001.wav');
    const sDone = new Audio('assets/EasterEgg/execution/Sfx_System_ExecuteButton_002.wav');
    sHeart.loop = false;
    sHeart.volume = 0.55;
    sHold.loop = true;
    sHold.volume = 0.6;
    sDone.volume = 0.9;

    let progress = 0;
    let holding = false;
    let completed = false;
    let raf: number | null = null;
    let lastTs = 0;

    function tick(ts: number) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min((ts - lastTs) / 1000, 0.1);
      lastTs = ts;
      if (holding) {
        progress = Math.min(100, progress + EASTER_FILL_RATE * dt);
        if (progress >= 100) {
          complete();
          return;
        }
      } else {
        progress = Math.max(0, progress - EASTER_DRAIN_RATE * dt);
      }
      fill!.style.height = progress + '%';
      raf = requestAnimationFrame(tick);
    }

    function startHold(e: PointerEvent) {
      if (completed) return;
      e.preventDefault();
      holding = true;
      lastTs = 0;
      if (!raf) raf = requestAnimationFrame(tick);
      sHold.currentTime = 0;
      void sHold.play().catch(() => {});
    }

    function stopHold() {
      holding = false;
      sHold.pause();
      sHold.currentTime = 0;
    }

    function complete() {
      completed = true;
      holding = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
      eb!.disabled = true; // 禁止再次长按
      // 强制立即恢复未长按大小（覆盖仍可能生效的 :active 缩放）
      eb!.style.transition = 'none';
      eb!.style.transform = 'rotate(0deg)';
      sHold.pause();
      sHold.currentTime = 0;
      sHeart.pause();
      sHeart.currentTime = 0;
      fill!.style.height = '100%';
      sDone.currentTime = 0;
      void sDone.play().catch(() => {});
      check!.classList.add('show');
      // 过渡关闭界面（填满后 1.5 秒才开始淡出）；淡出开始时随机播放一段结束音频（End_1~5）
      window.setTimeout(() => {
        const endIdx = 1 + Math.floor(Math.random() * 5);
        const sEnd = new Audio('assets/EasterEgg/execution/End_' + endIdx + '.wav');
        sEnd.volume = 0.9;
        void sEnd.play().catch(() => {});
        overlay.classList.add('closing');
        window.setTimeout(() => overlay.remove(), 500);
      }, 1500);
    }

    // 叠加层与 phone 同步淡入（双 rAF 确保过渡生效），同时播放心跳
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        scrim.classList.add('show');
        phone.classList.add('show');
        void sHeart.play().catch(() => {});
      }),
    );

    eb.addEventListener('pointerdown', startHold);
    // 还原游戏内 bug：按住不松开时，即使光标移出按钮，长按进度也不断
    // （不监听 pointerleave 打断；pointercancel 仍处理系统手势/触控取消）
    eb.addEventListener('pointercancel', stopHold);
    window.addEventListener('pointerup', stopHold);
  }, 1000);
}
