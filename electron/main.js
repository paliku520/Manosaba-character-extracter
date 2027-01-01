/* Manosaba Character Extracter — Electron 主进程
 *
 * 职责：
 *  1. 创建无边框窗口（frame:false），加载前端（开发态 Vite dev server / 构建产物 webui/index.html）
 *     - 标题栏拖动 / 双击最大化 / Aero Snap 由 Electron 原生（-webkit-app-region: drag）处理
 *     - 边缘/角落缩放：前端 8 个缩放手柄 → win:resize → setBounds
 *     - 最大化：win.maximize()（原生不遮任务栏）
 *  2. 启动 Python 后端子进程（backend.py / 打包后 backend.exe），stdio JSON-RPC 桥接
 *  3. 文件夹选择对话框（dialog）
 */

const { app, BrowserWindow, ipcMain, dialog, screen, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const readline = require('readline');

// 禁用 Electron 开发模式的 CSP 安全警告（本应用仅加载本地文件，无远程内容；打包后本就不显示）
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

// MCE 字符画（启动终端与日志控制台复用）
const MCE_BANNER = `███╗   ███╗ ██████╗███████╗
████╗ ████║██╔════╝██╔════╝
██╔████╔██║██║     █████╗  
██║╚██╔╝██║██║     ██╔══╝  
██║ ╚═╝ ██║╚██████╗███████╗
╚═╝     ╚═╝ ╚═════╝╚══════╝`;

// 启动字符画（终端可见；打包版无终端则不显示）
console.log('\n' + MCE_BANNER);

// 应用用户模型 ID（任务栏分组/通知归属；打包后进程名与图标由 electron-builder 提供）
app.setAppUserModelId('com.paliku520.manosaba-extracter');

// 消除低配/受限环境下 Chromium 磁盘/GPU 缓存创建失败（Unable to create cache /
// Gpu Cache Creation failed / 拒绝访问）的报错与卡顿：
//   - disable-gpu-shader-disk-cache：不持久化 GPU 着色器缓存（避免写缓存失败）
//   - disk-cache-size=0：禁用 HTTP 磁盘缓存（本应用仅加载本地文件，无需磁盘缓存）
// 必须在 app ready 之前调用。
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disk-cache-size', '0');

// 禁用硬件加速（UI 渲染）：读 settings.json 的 global.disable_hardware_accel。
// 必须在 app ready / 创建窗口前调用，否则不生效（改动需重启 Electron）。
// settingsFilePath()/dataDir() 为函数声明（已提升），此处可安全调用。
try {
  const __s = JSON.parse(fs.readFileSync(settingsFilePath(), 'utf8'));
  const __g = (__s && typeof __s === 'object' && __s.global) || {};
  if (__g.disable_hardware_accel === true) {
    app.disableHardwareAcceleration();
  }
} catch {}

let win = null;
let py = null;
let logWin = null;              // 日志控制台窗口（Electron BrowserWindow）
const LOG_BUFFER_MAX = 2000;    // 控制台历史日志回放上限（行）
const logBuffer = [];           // 最近日志（打开控制台时回放）
const pending = new Map(); // id -> {resolve, reject}
let seq = 0;
let settingsSave = Promise.resolve();
let backendError = null;

/* ── Python 后端子进程 ───────────────────────────── */

function pyCommand() {
  if (app.isPackaged) {
    return {
      cmd: path.join(process.resourcesPath, 'backend', 'backend.exe'),
      args: [],
    };
  }
  // 开发模式：MCE_PYTHON 环境变量 → 项目 venv → PATH 中的 python
  const candidates = [
    process.env.MCE_PYTHON,
    path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe'),
    path.join(__dirname, '..', 'venv', 'Scripts', 'python.exe'),
    'python',
  ];
  const cmd = candidates.find((c) => c === 'python' || (c && fs.existsSync(c))) || 'python';
  return { cmd, args: [path.join(__dirname, '..', 'backend.py')] };
}

function backendEnv() {
  const env = { ...process.env, PYTHONUNBUFFERED: '1' };
  env.MCE_DATA_DIR = dataDir();
  return env;
}

// 数据目录：
//   - 绿色版 / 自定义可写目录 → 跟随安装位置（exe 所在目录，数据不占 C 盘）
//   - 受保护目录（如 C:\Program Files\...）→ 普通权限不可写，自动回退到用户可写目录
//     （%APPDATA%\Manosaba Character Extracter），保证 data/output/temp/logs 可读写。
function dataDir() {
  if (process.env.MCE_DATA_DIR) return path.resolve(process.env.MCE_DATA_DIR);
  if (!app.isPackaged) {
    return path.join(__dirname, '..');
  }
  const exeDir = path.dirname(app.getPath('exe'));
  // 探测 exe 目录是否可写；不可写则回退到用户目录
  try {
    const probe = path.join(exeDir, '.mce-write-test');
    fs.writeFileSync(probe, '');
    fs.unlinkSync(probe);
    return exeDir;
  } catch {
    return path.join(app.getPath('appData'), 'Manosaba Character Extracter');
  }
}

/* ── 窗口状态持久化（大小 / 位置 / 最大化） ────────── */
// 后端是运行期间唯一的设置写入者；主进程仅在启动后端之前初始化配置。
function settingsFilePath() {
  return path.join(dataDir(), 'data', 'settings.json');
}

// 当前生效作品 mode（新版结构 global.mode）。已搁置多作品兼容（兼容新游戏工作量巨大），
// 当前仅保留 manosaba：白名单外的旧值一律回退默认 manosaba。
const VALID_MODES = ['manosaba'];
function activeMode(s) {
  const g = (s && typeof s === 'object' && s.global) || {};
  return VALID_MODES.includes(g.mode) ? g.mode : 'manosaba';
}

// 最小窗口尺寸（窗口创建、读取/钳制已保存大小、边缘缩放均以此为下限，保持一致）
const MIN_WINDOW_W = 960;
const MIN_WINDOW_H = 640;

// 首次启动（无已保存窗口状态）的默认窗口大小：按主显示器工作区分辨率计算 16:9 尺寸，
// 不能低于最小窗口大小，也不应超出屏幕（含超宽屏/低分辨率屏的兜底计算）
function defaultWindowSize() {
  const wa = screen.getPrimaryDisplay().workAreaSize;   // 主屏工作区（不含任务栏），单位 DIP
  // 默认取工作区宽度的 80%，高度按 16:9 推算
  let w = Math.round(wa.width * 0.8);
  let h = Math.round((w * 9) / 16);
  // 按宽度推算的高度超出工作区（超宽屏/低分辨率/竖屏）：改为按高度反推宽度，仍保持 16:9
  if (h > wa.height) {
    h = Math.round(wa.height * 0.9);
    w = Math.round((h * 16) / 9);
  }
  // 窗口大小不能低于最小窗口大小（宽高各自钳到下限）
  w = Math.max(w, MIN_WINDOW_W);
  h = Math.max(h, MIN_WINDOW_H);
  return { width: w, height: h };
}

// 写入 settings.json（统一入口）。
// 为什么不用 fs.writeFileSync：Windows 上 CreateFile(CREATE_ALWAYS) 打开“已存在且带隐藏属性”
// 的文件会返回 ERROR_ACCESS_DENIED（Node 报 EPERM），而本文件由 Python 侧
// （src/settings._apply_config_attrs）刻意设为隐藏，因此 writeFileSync 必失败（且会被 catch 吞掉，
// 表现为窗口大小 / 上次目录等设置无法持久化）。
// 这里改用 “r+ 打开 + 截断 + 覆写”：不重新创建文件，保留隐藏属性，与 Python 侧行为一致；
// 文件不存在（首次启动）时才退化为普通写入（此时无隐藏属性，可正常创建）。
function writeSettingsFile(file, text) {
  try {
    const fd = fs.openSync(file, 'r+');
    try {
      fs.ftruncateSync(fd, 0);
      const buf = Buffer.from(text, 'utf8');
      if (buf.length) fs.writeSync(fd, buf, 0, buf.length, 0);
    } finally {
      fs.closeSync(fd);
    }
  } catch (e) {
    if (e && e.code === 'ENOENT') { fs.writeFileSync(file, text, 'utf8'); return; }
    throw e;
  }
}

function readWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFilePath(), 'utf8'));
    const g = (s && s.global) || {};
    const w = g.window || (s && s.window);   // 新版 global.window；兼容旧版顶层 window
    if (w && typeof w === 'object') {
      return {
        width: Math.max(MIN_WINDOW_W, Number(w.width) || 1280),
        height: Math.max(MIN_WINDOW_H, Number(w.height) || 860),
        maximized: !!w.maximized,
      };
    }
  } catch {}
  return null;
}

// 仅持久化大小与最大化状态；不保存位置（每次启动居中，避免显示器/分辨率变化导致窗口跑到屏幕外）
function saveWindowState() {
  try {
    if (!win || win.isDestroyed()) return;
    const b = win.getNormalBounds();   // 最大化/最小化时也返回正常状态的位置与大小
    const state = {
      width: Math.round(b.width),
      height: Math.round(b.height),
      maximized: win.isMaximized(),
    };
    settingsSave = settingsSave.then(() => callApi('save_native_settings', [state, null]))
      .catch((e) => pushLog('[main] saveWindowState failed: ' + e.message));
    return settingsSave;
  } catch (e) {
    try { pushLog('[main] saveWindowState failed: ' + (e && e.message)); } catch {}
  }
}

// 启动时确保 data/ 目录与 settings.json 存在且合法（每次启动调用一次）：
// 首次启动若 data/ 不存在，saveWindowState/saveLastDirectory 的 writeFileSync
// 会因父目录缺失而静默失败（窗口大小/最大化等状态无法持久化）。
// 缺失 → 创建目录并附带空配置；损坏 → 备份原文件后重建为空配置。
function ensureSettingsFile() {
  try {
    const file = settingsFilePath();
    const dir = path.dirname(file);
    fs.mkdirSync(dir, { recursive: true });
    // Windows 上给 data/ 目录设置隐藏属性（与 Python settings._hide_config_dir 一致），
    // 否则首次启动由本进程新建的配置目录在资源管理器中不会自动隐藏
    if (process.platform === 'win32') {
      try {
        const attribExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'attrib.exe');
        spawnSync(attribExe, ['+h', dir], { stdio: 'ignore' });
      } catch {}
    }
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, '{}\n', 'utf8');
      return;
    }
    let data = null;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {}
    if (typeof data !== 'object' || data === null) {
      const bak = file + '.bak';
      if (!fs.existsSync(bak)) fs.renameSync(file, bak);
      writeSettingsFile(file, '{}\n');
    }
  } catch {}
}
/* ── 历史加载路径记忆（settings.json last_directory） ── */
// 目录选择对话框归主进程所有（preload 白名单把 select_directory 拦截为 dialog:folder），
// 与 Python settings.py 共用 data/settings.json；last_directory 为两侧共同读取的权威数据源：
// 打开游戏目录对话框时以上次路径为初始位置，用户选择后写回。
function getLastDirectory() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFilePath(), 'utf8'));
    const mode = activeMode(s);
    const last = (s && s.game && s.game[mode] && s.game[mode].last_directory) ||
                 (s && s.last_directory);   // 新版 game.<mode>.last_directory；兼容旧版顶层
    if (typeof last === 'string' && last && fs.existsSync(last)) return last;
  } catch {}
  return undefined;
}

async function saveLastDirectory(dir) {
  try {
    await callApi('save_native_settings', [null, dir]);
  } catch (e) {
    try { pushLog('[main] saveLastDirectory failed: ' + (e && e.message)); } catch {}
  }
}

function startPython() {
  backendError = null;
  const { cmd, args } = pyCommand();
  console.log('[main] start backend:', cmd, args.join(' '));
  pushLog('[main] start backend: ' + cmd);   // 后端启动失败时控制台也能看到原因
  py = spawn(cmd, args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    env: backendEnv(),
  });
  const child = py;
  let failed = false;
  const failBackend = (error) => {
    if (failed) return false;
    failed = true;
    backendError = error instanceof Error ? error : new Error(String(error));
    pushLog('[main] backend failed: ' + backendError.message);
    if (py === child) py = null;
    for (const [, request] of pending) request.reject(backendError);
    pending.clear();
    // A broken pipe can leave a process alive. Close it as well as rejecting RPC.
    try { child.stdin.destroy(); child.kill(); } catch {}
    return true;
  };
  child.on('error', (error) => {
    if (failBackend(error)) dialog.showErrorBox('Backend failed to start', backendError.message);
  });
  // A closed/broken stdin must reject RPC instead of raising an unhandled stream error.
  child.stdin.on('error', failBackend);

  const rl = readline.createInterface({ input: py.stdout, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const s = line.trim();
    if (!s) return;
    let msg;
    try {
      msg = JSON.parse(s);
    } catch {
      return;
    }
    if (msg.id != null && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error));
      else p.resolve(msg.result);
    } else if (msg.event && win && !win.isDestroyed()) {
      win.webContents.send('py-event', msg);
    }
  });

  // stderr 按行缓冲输出（data 事件按块触发，可能包含多行；逐行打印避免合并/前缀错乱）
  let pyErrBuf = '';
  py.stderr.on('data', (d) => {
    pyErrBuf += d.toString('utf8');
    let idx;
    while ((idx = pyErrBuf.indexOf('\n')) >= 0) {
      const line = pyErrBuf.slice(0, idx).replace(/\r$/, '');
      pyErrBuf = pyErrBuf.slice(idx + 1);
      if (!line.trim()) continue;
      // 错误/警告红色高亮，普通日志正常显示（日志走 stderr 以避开 JSON 协议流）
      if (/\[(ERROR|WARNING)\]/.test(line)) console.error('[py]', line);
      else console.log('[py]', line);
      pushLog(line);   // 同步到日志控制台窗口
    }
  });
  py.on('exit', (code) => {
    console.error('[py] backend exited', code);
    pushLog('[main] backend exited with code ' + code);
    if (py === child) py = null;
    // 拒绝所有挂起请求
    for (const [, p] of pending) p.reject(new Error('backend exited'));
    pending.clear();
  });
}

function callApi(method, args = []) {
  return new Promise((resolve, reject) => {
    if (!py || !py.stdin.writable || py.stdin.destroyed) {
      reject(backendError || new Error('backend not running'));
      return;
    }
    const id = ++seq;
    pending.set(id, { resolve, reject });
    py.stdin.write(JSON.stringify({ id, method, args }) + '\n', (error) => {
      if (error && pending.has(id)) {
        pending.delete(id);
        reject(error);
      }
    });
  });
}

/* ── 日志控制台（独立窗口，前端页面 webui/console/index.html，由 frontend/console/ 构建）──── */

// 控制台窗口前端入口：打包后在 resources/webui/console/；开发模式在项目根 webui/console/
// （开发态设置了 MCE_DEV_SERVER_URL 时与主窗口一样改从 Vite dev server 加载）
function logConsoleHtml() {
  const webuiDir = app.isPackaged
    ? path.join(process.resourcesPath, 'webui')
    : path.join(__dirname, '..', 'webui');
  return path.join(webuiDir, 'console', 'index.html');
}

// 控制台窗口底色跟随 settings.json 主题，避免打开瞬间黑/白闪
function consoleBackgroundColor() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFilePath(), 'utf8'));
    const g = (s && typeof s === 'object' && s.global) || {};
    if ((g.theme || s.theme) === 'light') return '#f4f6fb';
  } catch {}
  return '#0f1115';
}

// 日志记录首行识别（与 src/logtools.py 的输出格式一致）：
//   [yyyy-MM-dd HH:mm:ss] [来源] [级别] 内容 / [yyyy-MM-dd HH:mm:ss] [来源] 内容
const RE_LOG_HEAD = /^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\]\s*\[[^\]]{1,12}\](?:\s*\[[A-Za-z]{1,12}\])?\s?/;
// 主进程自身往控制台补的日志（[main] ...）也各自算一条记录
const RE_MAIN_HEAD = /^\[(?:main|py|electron)\]/i;
// 多行日志的续行（logtools 对 log() 的多行消息统一做了 4 空格缩进；log_raw 不缩进）
const RE_LOG_CONT = /^ {4}/;

// 推送日志到控制台（剥离 ANSI 颜色码，避免转义序列乱码；终端仍保留颜色高亮）
//
// 多行日志（如 log("info", "系统信息:\nCPU: ...\n内存: ...\n系统: ...")）经 stderr 按行到达：
// 首行带 [时间] [来源] [级别] 前缀，续行只有 4 空格缩进。若把续行当独立日志行推送，
// 控制台按级别过滤时会把消息尾部丢掉（日志显示不完整）；因此这里把续行并入同一条记录：
//   - logBuffer 内合并为一条（重开控制台回放完整消息）
//   - 发给控制台的增量行带 append 标记（前端追加到同一行）
// 无前缀也无缩进的行（banner / 分限线等原始输出）仍各自算一条记录。
function pushLog(line) {
  const plain = String(line).replace(/\u001b\[[0-9;]*m/g, '');
  const isHead = RE_LOG_HEAD.test(plain) || RE_MAIN_HEAD.test(plain);

  if (!isHead && RE_LOG_CONT.test(plain) && logBuffer.length) {
    logBuffer[logBuffer.length - 1] += '\n' + plain;
    if (logWin && !logWin.isDestroyed()) {
      logWin.webContents.send('log-line', { text: plain, append: true });
    }
    return;
  }

  logBuffer.push(plain);
  if (logBuffer.length > LOG_BUFFER_MAX) logBuffer.shift();
  if (logWin && !logWin.isDestroyed()) {
    logWin.webContents.send('log-line', { text: plain, append: false });
  }
}

// 打开/聚焦日志控制台（标题栏按钮 / 快捷键 Ctrl+Shift+L 随时可开，关闭后随时重开）
function openLogConsole() {
  if (logWin && !logWin.isDestroyed()) {
    logWin.show();
    logWin.focus();
    return;
  }
  logWin = new BrowserWindow({
    width: 880,
    height: 580,
    minWidth: 520,
    minHeight: 320,
    title: 'MCE — Log Console',
    backgroundColor: consoleBackgroundColor(),
    autoHideMenuBar: true,   // 隐藏菜单栏（File/Edit/View/Window/Help）
    icon: path.join(__dirname, '..', 'webui', 'assets', 'icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  // 主题/主题色/语言随主窗口注入（与主窗口同一套 query 参数），字体与配色保持一致
  const devUrl = devServerUrl();
  if (devUrl) {
    const { query } = launchQueryOptions();
    const qs = new URLSearchParams(query || {}).toString();
    logWin.loadURL(`${devUrl}/console/index.html${qs ? `?${qs}` : ''}`);
  } else {
    logWin.loadFile(logConsoleHtml(), launchQueryOptions());
  }
  logWin.once('ready-to-show', () => logWin.show());
  logWin.webContents.on('did-finish-load', () => {
    // 先发字符画 + 历史日志（前端 preload 按到达顺序缓存、订阅时回放），随后增量推送 log-line
    logWin.webContents.send('log:init', { banner: MCE_BANNER, lines: logBuffer.slice() });
  });
  logWin.on('closed', () => { logWin = null; });
}

function scaleFactor() {
  try {
    return screen.getDisplayMatching(win.getBounds()).scaleFactor || 1;
  } catch {
    return 1;
  }
}

function createWindow() {
  const ws = readWindowState();
  // 恢复上次窗口大小；首次启动（无已保存状态）时按主显示器分辨率计算 16:9 默认大小（不低于最小尺寸）。
  // 不恢复位置（不指定 x/y → 由系统居中到主屏幕，避免跑到屏幕外）
  const size = ws || defaultWindowSize();
  const opts = {
    width: size.width,
    height: size.height,
    minWidth: MIN_WINDOW_W,
    minHeight: MIN_WINDOW_H,
    frame: false, // 无边框：标题栏由前端自绘（-webkit-app-region: drag）
    backgroundColor: '#0f1115',
    icon: path.join(__dirname, '..', 'webui', 'assets', 'icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
    },
  };
  win = new BrowserWindow(opts);
  if (ws && ws.maximized) win.maximize();
  const devUrl = devServerUrl();
  if (devUrl) {
    // 开发态（frontend/scripts/dev.mjs 启动 Vite 后注入 MCE_DEV_SERVER_URL）：
    // 从 Vite dev server 加载页面，同时带上与 loadFile 相同的主题/主题色/语言 query
    const { query } = launchQueryOptions();
    const qs = new URLSearchParams(query || {}).toString();
    win.loadURL(qs ? `${devUrl}?${qs}` : devUrl);
  } else {
    win.loadFile(webuiIndexHtml(), launchQueryOptions());
  }
  win.once('ready-to-show', () => win.show());
  win.on('close', () => saveWindowState());   // 兜底：任何关闭路径都保存一次（幂等）
  // 最大化/还原（含原生双击标题栏、Aero Snap）：通知前端切换标题栏图标并显隐缩放手柄
  const sendMaximizedState = (maximized) => {
    if (win && !win.isDestroyed()) win.webContents.send('win:maximized-changed', !!maximized);
  };
  win.on('maximize', () => sendMaximizedState(true));
  win.on('unmaximize', () => sendMaximizedState(false));
  win.on('closed', () => {
    win = null;
  });
}

// 开发态前端地址：frontend/scripts/dev.mjs 启动 Vite 后通过 MCE_DEV_SERVER_URL 传入；
// 未设置时加载构建产物 webui/index.html（由 `cd frontend && npm run build` 生成）
function devServerUrl() {
  const url = (process.env.MCE_DEV_SERVER_URL || '').trim();
  return url ? url.replace(/\/+$/, '') : '';
}

// 前端入口：打包后 webui 作为 extraResources 在 resources/webui；开发模式在项目根 webui/
// （webui/index.html + webui/static/ 由 frontend/ Vite 工程构建生成；webui/assets 为运行时静态资源）
function webuiIndexHtml() {
  const webuiDir = app.isPackaged
    ? path.join(process.resourcesPath, 'webui')
    : path.join(__dirname, '..', 'webui');
  return path.join(webuiDir, 'index.html');
}

// 启动前注入已保存的设置（主题/主题色/语言），避免启动后闪变/文本跳动；splash 与首帧即正确
function launchQueryOptions() {
  try {
    const dataRoot = app.isPackaged ? dataDir() : path.join(__dirname, '..');
    const s = JSON.parse(fs.readFileSync(path.join(dataRoot, 'data', 'settings.json'), 'utf8'));
    const q = {};
    const g = (s && s.global) || {};
    const mode = activeMode(s);
    const game = (s && s.game && s.game[mode]) || {};
    // 新版嵌套结构取值；兼容旧版顶层扁平字段
    if (g.theme || (s && s.theme)) q.theme = g.theme || s.theme;
    if (game.accent || (s && s.accent)) q.accent = game.accent || s.accent;
    if (g.lang || (s && s.lang)) q.lang = g.lang || s.lang;
    return { query: q };
  } catch {
    return {};
  }
}

/* ── IPC：前端 → Python / 主进程 ─────────────────── */

ipcMain.handle('api', (_e, { method, args }) => callApi(method, args || []));

ipcMain.handle('win:minimize', () => {
  win.minimize();
  return { ok: true };
});

ipcMain.handle('win:maximize', () => {
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
  return { ok: true, maximized: win.isMaximized() };
});

ipcMain.handle('win:isMaximized', () => ({ ok: true, maximized: win.isMaximized() }));

ipcMain.handle('win:quit', () => {
  app.quit();
});

// 调试模式：打开原生 cmd 日志控制台（不依赖调试模式，标题栏按钮/快捷键 Ctrl+Shift+L 随时可开）
ipcMain.handle('win:openLogConsole', () => {
  openLogConsole();
  return { ok: true };
});

// 日志控制台：清空主进程侧历史缓冲（避免重开控制台时回放已清空的日志）
ipcMain.handle('log:clear', () => {
  logBuffer.length = 0;
  return { ok: true };
});

// 日志控制台：导出当前（过滤后的）日志文本（原生保存对话框 + 写文件）
ipcMain.handle('log:save', async (_e, text) => {
  const parent = (logWin && !logWin.isDestroyed()) ? logWin : win;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const r = await dialog.showSaveDialog(parent, {
    title: 'Export log',
    defaultPath: `mce-log-${stamp}.txt`,
    filters: [
      { name: 'Text', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(r.filePath, String(text == null ? '' : text), 'utf8');
    return { ok: true, path: r.filePath };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
});

// 预设导入：原生打开对话框选 .json 并读取内容（主进程读盘，避免前端拿不到路径/内容）
const PRESET_FILE_MAX = 2 * 1024 * 1024;   // 2MB 上限（正常预设 < 2KB）
ipcMain.handle('preset:importFile', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Import preset',
    filters: [
      { name: 'JSON', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths || !r.filePaths.length) return { cancelled: true };
  const filePath = r.filePaths[0];
  try {
    if (fs.statSync(filePath).size > PRESET_FILE_MAX) return { error: 'too_large' };
    return {
      path: filePath,
      name: path.basename(filePath),
      text: fs.readFileSync(filePath, 'utf8'),
    };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
});

// 预设导出：原生保存对话框写 UTF-8 文本
ipcMain.handle('preset:exportFile', async (_e, payload) => {
  const p = (payload && typeof payload === 'object') ? payload : {};
  const r = await dialog.showSaveDialog(win, {
    title: 'Export preset',
    defaultPath: String(p.defaultName || 'preset.json'),
    filters: [
      { name: 'JSON', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(r.filePath, String(p.text == null ? '' : p.text), 'utf8');
    return { ok: true, path: r.filePath };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
});

// 重启应用（禁用硬件加速等需重启生效时使用）：先停后端再 relaunch
ipcMain.handle('win:restart', () => {
  stopBackend();
  app.relaunch();
  app.quit();
  return { ok: true };
});

// 外观广播（主窗口 → 其它窗口）：主窗口主题/主题色/语言/动画变更后转发给日志控制台等子窗口，
// 让它们第一时间应用（不必关掉重开）。不回发给来源窗口，避免重复应用。
ipcMain.handle('app:broadcastAppearance', (e, payload) => {
  const src = (payload && typeof payload === 'object') ? payload : {};
  const data = {
    theme: (src.theme === 'light' || src.theme === 'dark') ? src.theme : undefined,
    accent: typeof src.accent === 'string' ? src.accent : undefined,
    lang: typeof src.lang === 'string' ? src.lang : undefined,
    disableAnimations: !!src.disableAnimations,
  };
  let count = 0;
  for (const w of BrowserWindow.getAllWindows()) {
    if (w.isDestroyed() || w.webContents === e.sender) continue;
    w.webContents.send('app:appearance', data);
    count += 1;
  }
  return { ok: true, count };
});

// 采集 GPU 信息（名称 / 显存，best-effort；Electron 不直接暴露实时显存占用，故提供总显存）
async function gpuInfoData() {
  try {
    const info = await app.getGPUInfo('complete');
    // 各 Electron/Chromium 版本返回结构有差异：gpuDevice 可能为数组、单个对象或缺失
    let devices = (info && Array.isArray(info.gpuDevice)) ? info.gpuDevice : [];
    if (!devices.length && info && typeof info === 'object' && info.gpuDevice) {
      devices = Array.isArray(info.gpuDevice) ? info.gpuDevice : [info.gpuDevice];
    }
    // 优先真实 GPU（排除软件/ANGLE/虚拟适配器）
    const real = devices.find((x) => x && x.deviceString && !/^(Google|ANGLE|SwiftShader)/i.test(x.deviceString));
    const dev = real || devices[0] || null;
    if (!dev) return null;
    // 不同版本显存字段名兼容
    const name = dev.deviceString || dev.deviceName || dev.name || dev.vendorString || '';
    if (!name) return null;  // 识别不到真实 GPU 型号时返回 null，前端不显示
    const vramBytes = dev.dedicatedVideoMemory || dev.vramSize || dev.dedicatedMemory || 0;
    const vramGB = vramBytes ? Math.round((vramBytes / (1024 ** 3)) * 10) / 10 : 0;
    return { name, vramGB };
  } catch (e) {
    return null;
  }
}

// 系统信息（CPU / 内存 / GPU / 显存 / OS）——每次启动由前端拉取用于展示
ipcMain.handle('sys:gpu', async () => gpuInfoData());

ipcMain.handle('sys:info', async () => {
  const cpus = os.cpus();
  const cpu = cpus[0];
  const gpu = await gpuInfoData();
  return {
    cpuModel: cpu ? cpu.model : '',
    cpuCores: cpus.length,
    cpuSpeedGHz: cpu ? Math.round((cpu.speed / 1000) * 10) / 10 : 0,
    totalMemGB: Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10,
    gpuName: gpu ? gpu.name : '',
    gpuVramGB: gpu ? gpu.vramGB : 0,
    osType: os.type(),
    osRelease: os.release(),
    osArch: os.arch(),
  };
});

// 全局快捷键：Ctrl+Shift+L 打开日志控制台
app.on('browser-window-created', (_e, w) => {
  w.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'l') {
      openLogConsole();
    }
  });
});

// 增量移动窗口（前端 screen 坐标为物理像素，需 ÷scaleFactor 转 DIP）
ipcMain.handle('win:move', (_e, dx, dy) => {
  const sf = scaleFactor();
  const b = win.getBounds();
  win.setBounds({
    x: Math.round(b.x + dx / sf),
    y: Math.round(b.y + dy / sf),
    width: b.width,
    height: b.height,
  });
  return { ok: true };
});

// 边缘/角落缩放（direction: l/r/t/b 组合，固定对边）
ipcMain.handle('win:resize', (_e, dir, dx, dy) => {
  const sf = scaleFactor();
  const b = win.getBounds();
  let { x, y, width, height } = b;
  const rx = dx / sf;
  const ry = dy / sf;
  if (dir.includes('l')) {
    x += rx;
    width -= rx;
  }
  if (dir.includes('r')) width += rx;
  if (dir.includes('t')) {
    y += ry;
    height -= ry;
  }
  if (dir.includes('b')) height += ry;
  const MIN_W = MIN_WINDOW_W;   // 最小窗口宽度（与 createWindow/readWindowState 保持一致）
  const MIN_H = MIN_WINDOW_H;
  if (width < MIN_W) {
    if (dir.includes('l')) x -= MIN_W - width;
    width = MIN_W;
  }
  if (height < MIN_H) {
    if (dir.includes('t')) y -= MIN_H - height;
    height = MIN_H;
  }
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) });
  return { ok: true };
});

// 文件夹选择对话框（游戏目录）：以 settings.json 记忆的上次路径为初始位置，选择后写回（历史加载路径记忆）
ipcMain.handle('dialog:folder', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openDirectory'],
    defaultPath: getLastDirectory(),
  });
  if (r.canceled || !r.filePaths[0]) return null;
  await saveLastDirectory(r.filePaths[0]);
  return r.filePaths[0];
});

// 文件夹选择对话框（输出目录）：不修改 last_directory 记忆（与游戏目录对话框语义区分）
ipcMain.handle('dialog:folderOutput', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

// 通用文件选择对话框（名片合成：选 bundle / 背景图 / 字体）；不修改 last_directory 记忆
// opts: { filters: [{name, extensions}], defaultPath, title } → 返回选中文件绝对路径或 null
ipcMain.handle('dialog:openFile', async (_e, opts) => {
  const o = opts || {};
  const filters = Array.isArray(o.filters) && o.filters.length ? o.filters : undefined;
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters,
    defaultPath: o.defaultPath || undefined,
    title: o.title || undefined,
  });
  return r.canceled ? null : r.filePaths[0];
});

/* ── 任务栏（Windows 原生：进度显示 + 完成后黄色闪烁）────────── */

// 读条期间在任务栏图标显示进度（0~1；Windows 任务栏绿色进度条）
ipcMain.handle('taskbar:progress', (_e, value) => {
  if (!win || win.isDestroyed()) return { ok: false };
  const v = Number(value);
  if (!isFinite(v)) return { ok: false };
  win.setProgressBar(Math.max(0, Math.min(1, v)));
  return { ok: true };
});

// 读条完成后：任务栏图标黄色闪烁（FlashWindowEx，直到窗口被聚焦）+ 移除任务栏进度
ipcMain.handle('taskbar:flash', () => {
  if (!win || win.isDestroyed()) return { ok: false };
  win.flashFrame(true);
  win.setProgressBar(-1);
  return { ok: true };
});

/* ── 生命周期 ────────────────────────────────────── */

let backendStopping = false;

function stopBackend() {
  if (!py) return;
  const child = py;
  // 关闭 stdin → backend 主循环收到 EOF → 自行输出退出日志并清理退出
  try {
    child.stdin.end();
  } catch {}
  // 兜底：8s 后仍存活则强杀（正常情况 backend 收到 EOF 会自动退出）
  const timer = setTimeout(() => {
    try {
      child.kill();
    } catch {}
  }, 8000);
  child.once('exit', () => clearTimeout(timer));
}

async function stopBackendAndQuit() {
  if (backendStopping) return;
  backendStopping = true;
  // Keep the backend alive until the queued window-state write has completed.
  let saveTimer;
  await Promise.race([settingsSave, new Promise((resolve) => {
    saveTimer = setTimeout(resolve, 2000);
  })]);
  clearTimeout(saveTimer);
  if (!py) {
    app.quit();
    return;
  }
  const child = py;
  stopBackend();
  // 窗口已关闭；主进程保持存活等待后端清理（收集完整退出日志），限时 4s
  const timer = setTimeout(() => {
    try {
      child.kill();
    } catch {}
    app.quit();
  }, 4000);
  child.once('exit', () => {
    clearTimeout(timer);
    app.quit();
  });
}

app.whenReady().then(() => {
  // 移除默认应用菜单（日志控制台等窗口不显示 File/Edit/View/Window/Help 菜单栏）
  Menu.setApplicationMenu(null);
  ensureSettingsFile();   // 首次启动/损坏时先确保 data/settings.json 存在且合法（否则窗口状态无法持久化）
  startPython();
  createWindow();
});

// 退出前：立即销毁窗口（用户看到窗口消失），再等后端清理完成后真正退出
app.on('before-quit', (e) => {
  if (backendStopping) return; // 二次 app.quit() 直接放行
  e.preventDefault();
  saveWindowState();   // 持久化窗口大小/位置/最大化（必须在 destroy 前；destroy 不触发 close）
  if (win && !win.isDestroyed()) win.destroy();
  stopBackendAndQuit();
});

app.on('window-all-closed', () => {
  stopBackendAndQuit();
});
