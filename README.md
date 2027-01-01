<p align="center">
  <img src="docs/cover/assets/app-icon.png" width="96" alt="Manosaba Character Extracter logo">
</p>

<h1 align="center">Manosaba Character Extracter</h1>

<p align="center">
  <b>魔法少女的魔女审判 · 角色立绘提取、拼接与名片合成工具</b><br>
  <sub>Electron 无边框界面 + Python 后端 · 精灵提取 · 立绘拼接 · 名片合成 · 素材批量导出</sub>
</p>

<p align="center">
  <a href="docs/README.en.md"><img src="https://img.shields.io/badge/English-README-blue" alt="English"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/中文(简体)-README-red" alt="中文(简体)"></a>
</p>

<p align="center">
  <a href="docs/cover/cover.png"><img src="docs/cover/cover.png" alt="封面：Manosaba Character Extracter 界面与角色立绘"></a>
</p>

**使用前请务必阅读：[完整免责声明](DISCLAIMER.md)**

从游戏「魔法少女的魔女审判」(manosaba) 的 Unity bundle 中提取角色精灵：自动检测组件数据、直接导出精灵或拼接完整立绘，还可按游戏原版排版合成角色名片，并支持分类浏览导出背景与各类小素材。界面为 **Electron 无边框窗口**，核心逻辑由 **Python 后端**（子进程 + stdio JSON-RPC）承担。

## 相关项目
>- **[Manosaba-Library](https://github.com/QwQSakuya/Manosaba-Library)** —— 同为《魔法少女的魔女审判》社区的非官方同人资料站「大魔女图书馆」：含剧情图谱与台词回放、互动审判、素材库、立绘工坊、台词生成器等，纯网页免安装，支持简繁日英四语言。
>- **[paliku520/Manosaba-nameplate-maker](https://github.com/paliku520/Manosaba-nameplate-maker)** —— 从本项目「名片合成」功能剥离出的**纯静态名片合成器**，**开箱即用**：纯静态页面（HTML + CSS + 原生 JavaScript），无需安装、无需后端与构建步骤，也没有外部 CDN 依赖，用浏览器打开即可在 Canvas 中完成合成。

## 功能

**提取与合成**

- **智能检测** — 自动识别组件数据：无组件可预览/直接导出，有组件可导出或拼接
- **角色列表** — 按 主要角色 / 看守与典狱长 / 魔女化 / 残骸 分组，头像取自游戏内角色立绘（Profile 头像 / 角色立绘裁头），选中行按角色主题色高亮
- **角色立绘拼接** — 按部件位置、深度与剪切蒙版合成完整立绘，支持分类、缩略图；Normal / Multiply / Screen / Overlay / Softlight 五种混合模式还原原作效果
- **精灵预览** — 无组件角色一键预览全部精灵，勾选导出
- **部件管理** — 搜索、自然排序、分组折叠、一键全选、快速勾选 ClippingMask 部件、点击复制名称
- **层级结构** — 组件树查看，每行带复制按钮
- **Anan 素描本** — 选中 anan 素描本部件时可自定义文字（多行、字号、对齐方式）
- **加载可取消** — 加载游戏目录（目录查找 / bundle 扫描）与角色分析进行中均可随时取消，立即恢复可操作状态；取消不会清空已加载的角色

**背景与小素材导出**

- 独立「素材提取」页自动定位游戏素材，支持场景背景、CG、证物、人物资料、界面图标与按钮，以及演出包中的全部图片分类浏览、搜索和勾选
- 点击素材行预览，勾选框独立选择导出；支持一键预热全部、有限内存缓存、temp 磁盘缩略图缓存和取消
- 原始尺寸 PNG 按分类平铺在 `output/backgrounds/mainbackground/`、`stills/`、`tricks/`、`evidence/`、`profiles/`、`interface/`、`stage_props/` 等文件夹内；分类文件夹名固定为 i18n 英文键，不创建素材包子文件夹，同名文件自动编号
- 图集 Sprite 单独列出，保留未被 Sprite 引用的独立纹理，避免重复导出整张图集；详细分类和缓存行为见 [素材提取说明](docs/backgrounds.md)

**部件组合预设**

- 内置全部主要角色的 **Default 预设**，下拉即可一键恢复勾选（随程序打包分发，缺失/损坏会自动修复）
- 也可保存自己的组合，支持以 **JSON 文件 / 代码**导入导出；内置预设受保护，不可覆盖或删除

**名片合成**

- 首页输入姓名即可按游戏原版排版渲染名片 PNG（601×289，字号层级与位置参数均解析自游戏 UI bundle；名字过长自动加宽画布、不缩字号）
- 字体固定为 TsukushiMincho / SourceHanSerifSC 两种；输出至 `output/nameplate/`
- 首次使用「一键提取素材」自动从游戏目录定位并提取底板与字体（查找可随时中止，也可手动选择 bundle）

**预览与查看**

- **实时预览** — 滚轮缩放（以鼠标为中心）、拖动平移
- **放大查看器** — 合成图 / 单个部件 / 精灵均可放大细看，可直接从放大视图导出
- **预览画质 / 导出原画** — 预览以低分辨率合成减轻负载（100 / 75 / 50 / 25 四档）；导出默认保持原始画质，可切换为与预览一致

**界面与体验**

- **拖拽导入** — 将游戏目录或 bundle 文件拖入窗口即可加载，自动记忆上次使用的游戏目录
- **多语言 / 主题** — 简体中文 / English / 日本語 / 魔女语，深浅色主题 + 17 种角色主题色可切换并持久化
- **低配 GPU 优化** — 可禁用硬件加速（软件渲染）与界面动画，提升低端设备流畅度
- **任务栏效果** — 读条期间显示进度，完成后任务栏闪烁提示
- **启动剧透与免责声明提示** — 每次启动（可在弹窗内勾选「不再提示」）先展示剧透警告与完整免责声明，须停留 5 秒后方可关闭
- **日志文件 / 控制台** — 控制台日志同步写入 `logs/`，可一键清理；另有独立的日志控制台窗口（按级别过滤、多行归并、导出保存）

**数据与维护**

- **缓存复用** — 已提取数据缓存到 `temp/`，重复加载无需重新解包
- **内存回收** — 即时释放资源并触发 GC，退出前强制回收
- **调试模式** — 实时监视内存/CPU/窗口分辨率（仅本次运行）
- **累计导出 / 关于页 / 自动更新检查 / 免责声明**（第三方非官方工具；启动弹窗与关于页均展示，完整条款见 [DISCLAIMER.md](DISCLAIMER.md)）

## 环境要求

- **Python 3.10+**：`pip install -r requirements.txt`
- **Node.js 20.19+（推荐 22 LTS）**：`cd electron && npm install`（Electron 壳），`cd frontend && npm install`（React 前端）

> 目前主要针对 **Windows** 充分测试，Linux/macOS 兼容性未知。

## 最低配置要求

| 项目 | 最低要求 | 推荐 |
|---|---|---|
| 操作系统 | Windows 10 1809（64 位） | Windows 10 / 11（64 位） |
| CPU | 双核 1.6 GHz（x64） | 四核及以上 |
| 内存 | 1 GB | 2 GB 及以上 |
| 显卡 | 支持 DirectX 11 / WebGL（核显可） | 独立显卡，显存 1 GB+ |
| 硬盘 | 约 500 MB 可用空间 | 1 GB 及以上 |

> - 打包版（绿色版 / 安装版）已内置 Python 后端与 Electron 运行时，**无需**安装 Python / Node.js，开箱即用。
> - 合成角色立绘会创建较大图像画布（不小于 2000×4000，并按部件实际跨度自动扩展），内存偏小或核显设备建议开启 **禁用硬件加速** 与 **禁用界面动画** 以提升流畅度。
> - 低端设备可降低 **预览画质**（100 / 75 / 50 / 25 四档）减轻负载；导出仍默认保持原始画质。

## 使用

### 运行（推荐：启动脚本）

Windows 下直接使用仓库根目录的 `start.bat` 启动脚本：

```bat
start.bat                  :: Electron 无边框窗口（默认，原生 Aero Snap / 拖动 / 双击最大化 / 边缘缩放）
start.bat help             :: 显示帮助（别名：-h、/?）
start.bat clean [目标...]  :: 清理临时文件与构建缓存（见下方「清理开发缓存」）
```

- 启动脚本按以下顺序查找后端 Python 解释器：环境变量 `MCE_PYTHON` → `.venv\Scripts\python.exe` → `venv\Scripts\python.exe` → `D:\Python\python.exe` → PATH 中的 `python`。
- 未安装 Electron 时脚本会提示先执行 `cd electron && npm install`。

**首次运行前需安装依赖**：

```bash
pip install -r requirements.txt        # Python 依赖
cd electron && npm install             # Electron 依赖
cd frontend && npm install             # 前端依赖（React 19 + Vite + TypeScript）
cd frontend && npm run build           # 构建前端到 webui/（缺少构建产物时 start.bat 也会自动构建）
```

> 也可手动启动：`cd electron && npm start`（`electron/package.json` 仅定义了 `start` 这一个脚本；打包与安装器由下方「打包为 EXE」的 Python 脚本调用 electron-builder 完成，没有其它 npm 命令）
>
> `electron/.npmrc` 已把 Electron 二进制下载镜像指向 `npmmirror`（与 `electron-builder.yml` 的 `electronDownload.mirror` 一致），安装时无需访问 github.com，可避免国内网络下的下载 404 / TLS 证书校验失败。npm 11 会提示 `Unknown project config "electron_mirror"`，属正常无害提醒；如需换源，设置环境变量 `npm_config_electron_mirror` 即可覆盖。

### 前端开发（React 19 + Vite + TypeScript）

前端源码位于 `frontend/`，构建产物输出到 `webui/`（`index.html` + `console/index.html` + `static/`）；`webui/assets` 为运行时静态资源（字体、背景、名片素材等，Python 后端也会读写）。

```bash
cd frontend
npm install          # 首次安装依赖
npm run dev          # Vite dev server（HMR）+ Electron 窗口，联调 Python 后端
npm run dev:web      # 仅启动 Vite dev server（普通浏览器打开只显示“未检测到后端”提示）
npm run typecheck    # TypeScript 严格模式类型检查
npm run build        # 类型检查 + 构建到 webui/
```

- 开发态 `/assets/*` 由 Vite 中间件映射到仓库的 `webui/assets/`；打包后由 Electron 以 `file://` 加载 `webui/index.html`，静态资源使用相对路径。
- 全部页面（首页/名片合成、部件选择/实时预览/预设、组件层级、素材提取、关于/更新、设置、拖拽导入与彩蛋）以及独立的日志控制台窗口（`frontend/console/` → `webui/console/index.html`，Vite 多页面入口）均已迁移为 React 组件；旧版原生 JS 实现已清理。

### 清理开发缓存（`start.bat clean`）

开发过程中产生的临时文件与构建缓存可按目标分开清理：

```bat
start.bat clean                  :: 默认：temp + logs + build + pycache（不含 dist）
start.bat clean temp             :: 只清提取缓存 temp/
start.bat clean logs             :: 只清日志 logs/*.log（该目录下其它文件保留）
start.bat clean build            :: 只清 PyInstaller 构建缓存 build/
start.bat clean pycache          :: 只清 __pycache__ / .pytest_cache
start.bat clean dist             :: 只清打包产物 dist/
start.bat clean all              :: 以上全部（别名 -a）
start.bat clean temp logs build  :: 目标可空格组合
```

- 目标名大小写不敏感；`clean` 默认不含 `dist`；`all` 与 `-a` 等价。
- 未知目标会给出提示并指向 `start.bat help`；帮助也可用 `-h` 或 `/?` 触发。
- **不碰用户数据**：`data/`（设置与预设）、`output/`（导出结果）、`builtin/`（内置预设）、`electron/node_modules`。
- `__pycache__` 只扫描仓库自身的 `src/`、`scripts/`、`builtin/`、`i18n/` 与根目录，不会进入 `.venv`、`node_modules`。

### 辅助脚本

```bat
python scripts\screenshot.py --scale 1 --size 1280x720 --query "" :: 重新生成 README 封面（docs/cover/cover.png，1280×720，约 1 MB）
python scripts\screenshot.py --list-browsers :: 查看本机检测到的 Edge / Chrome / Chromium
python scripts\screenshot.py --size 1920x1080 --scale 1 --out out.png --html page.html
python scripts\extract_char_avatars.py [游戏目录]  :: 重新提取角色列表头像到 webui/assets/chars/（详见 docs/charlist.md）
python src\generate_mask_mapping.py [temp_dir] [characters_dir]
```

- `screenshot.py` 参数：`--html`（默认 `docs/cover/cover.html`）、`--out`（默认与 HTML 同目录同名的 `.png`）、`--size 宽x高`（默认 `1600x900`，也接受 `*` / `,` 分隔）、`--scale`（默认 `2`，出图像素 = 画布 × 倍率；脚本默认即 3200×1800，体积约 5 MB）、`--query`（附加 URL 查询串，默认 `fixed=1`，传 `""` 关闭以启用页面自适应缩放）、`--wait`（虚拟时间预算，毫秒，默认 `3000`）、`--timeout`（浏览器子进程超时，秒，默认 `120`）、`--browser`、`--keep-motion`、`--list-browsers`、`-v/--verbose`；可用环境变量 `CHROME_PATH` / `BROWSER_PATH` 指定浏览器
- `generate_mask_mapping.py` 重新生成角色 `mask_mapping.json`（开发期工具：默认游戏目录写死为本机 `E:\...` 路径，运行前请传入自己的 `characters` 目录；`--dry` 参数目前仅解析、尚未生效）


### 使用步骤

1. 点击左侧角色 → 程序自动检测：
   - **无组件数据** → 预览精灵 / 直接导出全部 / 取消
   - **有组件数据** → 直接导出 / 拼接角色图像
2. 拼接模式：勾选部件（或从预设栏选择内置 / 自定义组合）→ 实时预览 → 保存合成 PNG
3. 名片：首页名片卡片输入姓名、选字体与首字颜色 → 生成预览 → 保存（首次需「一键提取素材」）
4. 素材：切换到「素材提取」→「加载素材目录」选择游戏根目录或 `backgrounds` 目录 → 左侧分类侧栏选择分类，在缩略图网格中勾选素材 →「导出所选」。点击卡片即可预览，勾选框只控制导出选择；支持 Shift 连选、Ctrl 切换、拖拽空白处框选、反选与「仅看已选」。默认显示场景背景；「全选当前列表」只选择搜索/分类后可见的素材，已选素材跨分类保留，「取消全选」清除全部选择；「预热全部」为所有已加载素材生成可取消、可复用的预览缓存。

预览缩放到最长边 1280 像素（网格缩略图最长边 320 像素、按需加载），导出始终保留原始尺寸，不受角色画质设置影响。背景包预览首张图片并导出包内全部图片，小素材逐张预览和导出。切换到素材页后，也可将游戏目录拖入窗口加载。加载、预览、预热和导出均可取消；已完成的 PNG 和缓存会保留，失败项会单独列出。

### 设置

可配置：**输出目录**（自动记忆）、**语言**、**主题与主题色**、**显示原始文件名**、**自动查找 characters 目录**（关闭后需手动指定直接包含角色 bundle 的文件夹）、**防剧透警告**、**预览画质**（100 / 75 / 50 / 25 四档，降低预览合成分辨率以减轻负载）、**导出原始画质**（关闭后导出与预览一致）、**禁用硬件加速**（软件渲染，需重启生效）、**禁用界面动画**（低配提速，立即生效）、**显示更新内容**（默认开启，检查更新时在弹窗中展示该版本的 Release 更新说明，可在更新弹窗内关闭）、**调试模式**、**检查更新**、**清理**（`temp/` 缓存、`output/` 目录或 `logs/` 日志）。

> 设置保存在程序目录 `data/settings.json`（已设隐藏属性）。

### 数据存储路径（打包版）

打包安装后，程序在**安装目录**下读写以下数据（以 `D:\mce` 为例）：

| 路径 | 用途 |
|---|---|
| `D:\mce\data` | 设置文件 `settings.json` + 部件组合预设 `presets\` |
| `D:\mce\output` | 导出精灵 / 合成立绘 / 名片 PNG |
| `D:\mce\temp` | 提取缓存（可清理） |
| `D:\mce\logs` | 运行日志（可一键清理，跟随数据目录） |

> 数据（`data`/`output`/`temp`/`logs`）始终**优先存放在程序所在目录**（安装目录或绿色版解压目录），仅当该目录不可写（如授权失败、杀毒软件拦截、只读盘）时才回退到 `%APPDATA%\Manosaba Character Extracter` 作为兜底。
>
> 名片素材与字体的提取结果存放在**程序资源目录** `resources\webui\assets\nameplate`（与 `assets\fonts`），
> 仅当 `webui` 目录实测不可写时才回退到 `data\nameplate`。
>
> 默认安装到 `C:\Program Files\MCE` 时，安装程序已为普通用户授予该目录的写入与删除权限，因此数据仍直接生成在安装目录下。
>
> **覆盖安装 / 升级不会碰这些数据**（对齐 Inno Setup 的行为）：安装器在安装前会把 `data`/`output`/`temp`/`logs` 原样搬到安装目录同级的 `MCE-update-backup`，装完再搬回去（Rename，不复制数据）；卸载器也只删除自己写入的程序文件（`MCE.exe`、`resources`、`locales` 等白名单），安装目录里用户自己放的文件不会被删。
> 卸载时若检测到安装目录下存在数据（静默卸载除外），会弹窗询问是否一并删除：选「是」一并删除、选「否」只卸载程序保留数据、选「取消」中止卸载。

### 输出与缓存结构

```
output/
├── <角色名>/            # 无组件：精灵直接平铺
├── <角色名>/sprites/    # 有组件：导出的精灵
├── <角色名>/composite/  # 有组件：合成图（<角色名>_composite.png，重名自动加序号）
├── backgrounds/mainbackground/  # 原有背景包 PNG（stills、tricks 同理，按分类键分目录）
├── backgrounds/<分类键>/        # 证物、人物资料、界面素材、演出物件等 PNG，每类平铺
└── nameplate/           # 名片 PNG（按姓名命名，重名自动加序号）
temp/
└── <角色名>/            # 提取缓存：sprites/ + character_data.json + mask_mapping.json
data/presets/            # 部件组合预设（内置镜像 + 用户自建，清缓存不丢失）
```

## 架构

**启动链路**

- 开发态：`start.bat` → `electron/main.js` → `spawn(backend.py)` → `run.JsApi`
- 打包态：`MCE.exe` → `resources/backend/backend.exe`（PyInstaller 打包的同一后端）

**职责边界**

- **Electron 主进程**拥有全部系统原生 UI：无边框窗口控制（原生 Aero Snap / 拖动 / 双击最大化 / 边缘缩放）、目录与文件选择对话框、任务栏进度、日志控制台窗口。前端通过 `window.pywebview.api`（业务方法）与 `window.__electron`（窗口/对话框/日志控制台等原生能力）两条桥接调用。
- **Python 后端**只做业务逻辑与图像处理，不依赖任何 GUI 框架；`run.py` 无独立启动入口，唯一进程入口是 `backend.py`。

**通信协议**（stdin/stdout 单行 JSON）

- 请求 `{"id":N,"method":"...","args":[...]}` → 响应 `{"id":N,"result":...}` / `{"id":N,"error":"..."}`
- 事件 `{"event":"name","payload":{...}}`（进度、预览图、更新结果等）
- stdout 专供协议，日志一律走 stderr 并写入 `logs/`

**后端进程命令行模式（`backend.py`）**

- 无参数：stdio JSON-RPC 主进程，由 Electron 主进程启动；stdout 专供协议，日志写 stderr 并写入 `logs/`
- `--worker`：一次性提取工作子进程，UnityPy 提取（角色数据 / 精灵 / 批量导出 / 小素材扫描）在此执行（避免后端主进程偶发卡死）：支持随时取消（终止子进程），无输出 45 秒或总耗时 600 秒判定超时并自动重试一次
- `--background-worker`：常驻后台预览子进程（背景 / 小素材缩略图预热与预览），进程复用；取消或超时后丢弃并重建

**环境变量（开发 / 调试用）**

- `MCE_PYTHON` — 覆盖后端 Python 解释器（`start.bat` 与 `main.js` 均优先读取）
- `MCE_DATA_DIR` — 重定向全部数据目录（`data`/`output`/`temp`/`logs`）；打包态由 Electron 自动设置

## 项目结构

```
├── start.bat          # Windows 启动脚本（启动应用 / 清理临时文件与构建缓存）
├── run.py             # 业务逻辑层（JsApi：合成/预览/设置/提取/名片/更新检查；无任何 GUI 依赖）
├── backend.py         # stdio JSON-RPC 后端进程（唯一入口，复用 run.py 的 JsApi）
├── electron/          # Electron 界面壳
│   ├── main.js        #   主进程：无边框窗口 + 窗口控制 + 原生对话框 + Python 子进程桥接
│   ├── preload.js     #   桥接层：window.pywebview.api / __pywebview.events / __electron
│   ├── nsis/          #   安装器自定义脚本（升级数据保护 / 白名单卸载）
│   └── package.json
├── frontend/          # 前端源码（React 19 + Vite + TypeScript）
│   ├── src/           #   React 组件 / 状态 store / 桥接 / i18n / 样式
│   ├── public/        #   fonts.css（@font-face 声明，指向 webui/assets/fonts）
│   ├── console/       #   日志控制台入口（index.html → webui/console/index.html）
│   └── scripts/       #   dev.mjs 开发启动器（Vite dev server + Electron）
├── webui/             # 前端运行时目录：构建产物（index.html + console/index.html + static/）+ assets/ 静态资源
├── src/               # 核心模块（bundle 加载、合成、导出、缓存、预设、名片、i18n、设置、更新检查等）
├── i18n/              # 语言包（YAML：common 通用 + games/<游戏>，4 语言键集合一致）
├── builtin/           # 内置部件组合预设（随包分发，只读）
├── scripts/           # 打包脚本（PyInstaller / electron-builder）与 HTML 截图脚本（screenshot.py）
├── docs/              # 英文 README 等
├── output/            # 输出目录（程序生成）
└── temp/              # 提取缓存（程序生成）
```

技术栈：[UnityPy](https://github.com/K0lb3/UnityPy)（bundle 解析）、Pillow（图像处理）、[Electron](https://www.electronjs.org/)（无边框 UI 壳，Chromium 渲染 + 原生 Aero Snap）。Python 侧运行时依赖仅这 3 个，窗口聚焦等系统能力由 ctypes 标准库实现。

## 致谢与许可证

### 原作信息

本工具提取的内容来源于游戏 **「魔法少女ノ魔女裁判」(Manosaba)**
© 2024 **Re,AER LLC. / Acacia** — 原游戏所有权利归其所有。

### 本工具作者

**paliku520（云野 风云）** — 开发与维护

### 贡献者

**[Rainfrost2907](https://github.com/Rainfrost2907)** — 「素材提取」页（背景与小素材提取导出，详见 [docs/backgrounds.md](/docs/backgrounds.md)）

### 技术致谢

本项目是 [KabeNaki](https://github.com/lingk7/KabeNaki) 项目的**深度重构与性能优化版本**，感谢原项目作者 [lingk7](https://github.com/lingk7) 的杰出工作。

在此基础上，本项目进行了全面的技术升级：
- **GUI 框架迁移**：从 `tkinter` 完全迁移至 `Electron`，带来了更现代、流畅的用户界面和更好的平台兼容性。
- **架构与打包重构**：将项目拆分为 Python 后端与 Electron 前端，并提供了一键打包的安装程序，提升了分发与安装体验。
- **功能与体验增强**：在原有精灵提取基础上，实现了更精准的 `ClippingMask` 遮罩处理、角色主题色、实时预览缩放、多语言扩展及大量细节优化。

### 许可证

本仓库的**源代码**（`src/`、`scripts/`、`frontend/`、`electron/`、`webui/` 下的代码）采用 **GPL-3.0 许可证**，详见 [LICENSE](LICENSE) 文件。

`webui/assets/` 内的游戏字体、背景、立绘、Logo 等素材，版权归游戏权利方（© Re,AER LLC. / Acacia）所有，**不属于本许可证的授权范围**；本项目不对其主张任何权利，亦不随本协议授予任何使用权。

**免责声明**：本工具仅用于技术研究与格式学习，**提取的内容不得用于二次创作、公开发布、再分发或任何商业用途**。完整条款（含联系方式）见 [DISCLAIMER.md](DISCLAIMER.md)。

> 本工具为**第三方非官方工具**，与游戏版权方、发行方无隶属或背书关系。

## 打包为 EXE

### Electron 应用
```bash
python scripts\build_electron_backend.py   # 仅打后端 → dist/backend/
python scripts\build_electron.py            # 一键：后端 + 绿色版 zip + 安装版 Setup.exe
```

- `build_electron.py` 模式参数（四选一，互斥）：`--backend-only` 只打后端 / `--app-only` 只打应用（绿色版 + 安装版）/ `--zip-only` 只打绿色版 zip / `--installer-only` 只打安装版 Setup.exe；后三者复用已有 `dist/backend`，缺失时会提示先跑 `--backend-only`
- `build_electron.py` 清理参数：`--no-clean` 跳过清理 `build/` 构建缓存；`--clean-dist` 额外清理 `dist/backend`（仅在未指定 `--no-clean` 时生效）
- 两个脚本均支持版本信息参数：`--company`（`--c`）/ `--product`（`--p`）/ `--description` / `--copyright`，透传给后端 exe 的版本信息（默认用 `scripts/version_info.py` 顶部的 `APP_*` 常量）
- 版本号自动取自 `src/version.py`（产物名 `MCE-Setup-<版本>.exe` / `MCE-<版本>-win.zip` 与后端 exe 版本信息均自动同步，改版本只改这一处）
- `build_electron_backend.py` 打包完成后会校验 `i18n/` 与内置预设是否随包落位，缺失即中断打包
- electron-builder 配置见 `electron/electron-builder.yml`（需先安装 electron 目录的 node_modules）
- 完整参数见各自 `--help`

### 版本号管理
```bash
python scripts\version.py                     # 查看各文件版本与一致性
python scripts\version.py bump patch          # 语义化递增：major / minor / patch / preview / hotfix / release
python scripts\version.py 1.3.2               # 设置指定版本（也可写 `set 1.3.2`；加 `--dry-run` 仅预览）
python scripts\version.py check               # 仅校验，不一致时退出码 1
```

- 版本号唯一数据源为 `src/version.py`，脚本自动同步 `electron/`、`frontend/` 下的 `package.json` 与 `package-lock.json`；只改文件不执行 git 操作，改完会打印建议的 `git add` / `commit` / `tag` 命令

> **素材版权说明**：名片底板与游戏字体为版权受限素材，**不进仓库、也不进发行包**
> （`electron-builder.yml` 已在 `extraResources` 中排除 `webui/assets/nameplate/` 与三个游戏字体）。
> 最终用户需在应用内「一键提取素材」自行提取；程序自带 UI 字体与其余页面资源照常打包。
