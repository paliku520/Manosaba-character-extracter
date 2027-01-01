/**
 * 开发启动器：先启动 Vite dev server，再以 MCE_DEV_SERVER_URL 启动 Electron。
 *
 * 用法（在 frontend/ 目录）：
 *   npm run dev          # Vite dev server（HMR）+ Electron 窗口
 *   npm run dev:web      # 只启动 Vite dev server（普通浏览器打开会显示“未检测到后端”提示）
 *   npm run build        # 类型检查 + 构建到 ../webui（index.html + static/）
 *
 * 说明：
 *   - 页面里的 window.pywebview / window.__electron 由 electron/preload.js 注入，
 *     因此只有经 Electron 启动才能连上 Python 后端；
 *   - 开发态 /assets/* 由 vite.config.ts 的中间件映射到仓库的 webui/assets/。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendDir, '..');
const electronDir = path.join(repoRoot, 'electron');

function resolveElectronBinary() {
  // electron 包入口导出可执行文件路径（内部读取 electron/path.txt）
  try {
    const requireFromElectron = createRequire(path.join(electronDir, 'package.json'));
    const bin = requireFromElectron('electron');
    if (typeof bin === 'string' && fs.existsSync(bin)) return bin;
  } catch {
    /* 继续尝试默认路径 */
  }
  const exeName = process.platform === 'win32' ? 'electron.exe' : 'electron';
  const fallback = path.join(electronDir, 'node_modules', 'electron', 'dist', exeName);
  return fs.existsSync(fallback) ? fallback : null;
}

const electronBin = resolveElectronBinary();
if (!electronBin) {
  console.error('[dev] 未找到 Electron，请先安装依赖:  cd electron && npm install');
  process.exit(1);
}

const server = await createServer({
  root: frontendDir,
  configFile: path.join(frontendDir, 'vite.config.ts'),
});
await server.listen();

const devUrl = (server.resolvedUrls?.local?.[0] || 'http://localhost:5173/').replace(/\/+$/, '');
console.log(`[dev] Vite dev server: ${devUrl}`);

const child = spawn(electronBin, ['.'], {
  cwd: electronDir,
  stdio: 'inherit',
  env: { ...process.env, MCE_DEV_SERVER_URL: devUrl },
});

let closing = false;
async function shutdown(code) {
  if (closing) return;
  closing = true;
  try {
    await server.close();
  } catch {
    /* ignore */
  }
  process.exit(code ?? 0);
}

child.on('exit', (code) => {
  void shutdown(code ?? 0);
});
child.on('error', (err) => {
  console.error('[dev] 启动 Electron 失败:', err.message);
  void shutdown(1);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (!child.killed) child.kill();
  });
}
