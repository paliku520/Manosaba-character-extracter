import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const frontendDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(frontendDir, '..');
// 运行时静态资源目录：字体、图片、名片素材、日志控制台都在这里（Python 后端也读写 webui/assets）
const webuiDir = path.join(repoRoot, 'webui');
const webuiAssetsDir = path.join(webuiDir, 'assets');
// 构建产物写回 webui/：webui/index.html + webui/console/index.html + webui/static/（不覆盖 webui/assets）
const outDir = webuiDir;
const STATIC_URL_PREFIX = '/static/';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
};

/**
 * 开发服务器：把 `/assets/*` 映射到仓库的 `webui/assets/`。
 * 打包后应用从 `webui/index.html` 以相对路径 `assets/...` 访问同一批文件；
 * 开发态由 Vite 提供页面，因此这里补一个等价的静态文件中间件。
 */
function webuiAssetsPlugin(): Plugin {
  return {
    name: 'mce-webui-assets',
    configureServer(server) {
      server.middlewares.use('/assets', (req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0];
        let rel: string;
        try {
          rel = decodeURIComponent(rawUrl);
        } catch {
          rel = rawUrl;
        }
        const filePath = path.normalize(path.join(webuiAssetsDir, rel));
        if (!filePath.startsWith(webuiAssetsDir + path.sep)) return next();
        fs.stat(filePath, (err, stat) => {
          if (err || !stat.isFile()) return next();
          const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
          res.statusCode = 200;
          res.setHeader('Content-Type', type);
          res.setHeader('Content-Length', String(stat.size));
          res.setHeader('Cache-Control', 'no-cache');
          if (req.method === 'HEAD') return res.end();
          fs.createReadStream(filePath).pipe(res);
        });
      });
    },
  };
}

/**
 * 构建前清掉旧的带 hash 的 static/ 目录与旧的控制台构建产物（webui/console/），
 * 避免历史产物堆积（webui/assets 不受影响）。
 */
function cleanStaticPlugin(): Plugin {
  return {
    name: 'mce-clean-static',
    apply: 'build',
    buildStart() {
      fs.rmSync(path.join(outDir, 'static'), { recursive: true, force: true });
      fs.rmSync(path.join(outDir, 'console'), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  root: frontendDir,
  // 打包后由 Electron 通过 file:// 加载 webui/index.html，资源必须使用相对路径
  base: './',
  plugins: [react(), webuiAssetsPlugin(), cleanStaticPlugin()],
  publicDir: path.join(frontendDir, 'public'),
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: [repoRoot] },
  },
  build: {
    outDir,
    // outDir 在 Vite root 之外，且需要保留 webui/assets、webui/console：禁止清空
    emptyOutDir: false,
    // 与 webui/assets 区分开，避免冲突
    assetsDir: STATIC_URL_PREFIX.replace(/^\/|\/$/g, ''),
    // 多页面：主界面（frontend/index.html → webui/index.html）+ 独立日志控制台窗口
    // （frontend/console/index.html → webui/console/index.html，与 Electron 的入口路径一致）
    rollupOptions: {
      input: {
        main: path.join(frontendDir, 'index.html'),
        console: path.join(frontendDir, 'console', 'index.html'),
      },
    },
    target: 'chrome120',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});
