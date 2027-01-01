"""
打包脚本 — 一键打包 Electron 应用全套：

  1. Electron 后端（backend.py → PyInstaller onedir → dist/backend/backend.exe）
     供主进程作为 resources/backend 的 extraResources 使用
  2. Electron 应用（electron-builder → dist/ 下绿色版 zip + 安装版 Setup.exe）
     依赖第 1 步的 dist/backend 作为 extraResources

子脚本逻辑复用：
  - 后端: scripts/build_electron_backend.py 的 run_pyinstaller()
  - 应用: 直接调用 electron/node_modules/electron-builder 的 cli.js，
    --projectDir 指向 electron/（配置读取 electron/electron-builder.yml）

用法:
    python scripts\\build_electron.py                # 后端 + 绿色版 + 安装版
    python scripts\\build_electron.py --backend-only # 只打 Electron 后端
    python scripts\\build_electron.py --app-only     # 只打 Electron 应用（绿色版+安装版，需 dist/backend 已存在）
    python scripts\\build_electron.py --zip-only     # 只打绿色版 zip（需 dist/backend 已存在）
    python scripts\\build_electron.py --installer-only  # 只打安装版 Setup.exe（需 dist/backend 已存在）
    python scripts\\build_electron.py --no-clean     # 跳过清理构建缓存
    python scripts\\build_electron.py --clean-dist   # 额外清理本次构建的 dist 输出目录
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent.parent.resolve()
sys.path.insert(0, str(PROJECT_ROOT))

from scripts.build_electron_backend import run_pyinstaller as build_backend  # noqa: E402
from scripts.version_info import APP_COMPANY  # noqa: E402  公司名单一数据源（electron package.json author）

ELECTRON_DIR = PROJECT_ROOT / "electron"
ELECTRON_BUILDER_CLI = ELECTRON_DIR / "node_modules" / "electron-builder" / "out" / "cli" / "cli.js"
FRONTEND_DIR = PROJECT_ROOT / "frontend"
WEBUI_DIR = PROJECT_ROOT / "webui"

# MCE 字符画（与 electron/main.js 的 MCE_BANNER 一致）
MCE_BANNER = """███╗   ███╗ ██████╗███████╗
████╗ ████║██╔════╝██╔════╝
██╔████╔██║██║     █████╗  
██║╚██╔╝██║██║     ██╔══╝  
██║ ╚═╝ ██║╚██████╗███████╗
╚═╝     ╚═╝ ╚═════╝╚══════╝"""


def clean_dir(path: Path, label: str) -> None:
    """删除指定目录并打印日志"""
    if path.exists() and path.is_dir():
        shutil.rmtree(path)
        print(f"[OK] 已清除 {label}: {path}")
    else:
        print(f"[INFO] {label} 目录不存在，跳过: {path}")


def read_src_version() -> str:
    """从 src/version.py 读取 __version__（版本号单一数据源）"""
    ns: dict = {}
    try:
        with open(PROJECT_ROOT / "src" / "version.py", encoding="utf-8") as f:
            exec(f.read(), ns)
    except Exception as e:
        print(f"[WARN] 读取 src/version.py 失败: {e}")
        return ""
    return str(ns.get("__version__", "")).strip()


def sync_electron_version(version: str) -> None:
    """把 src/version.py 的版本同步到 electron/package.json（及 package-lock.json），
    并把 version_info 的 APP_COMPANY 同步为 package.json 的 author（公司名）。

    electron-builder 生成 MCE.exe 版本信息的来源：
      - CompanyName    ← package.json author.name（必须为对象形式；缺失时
                          electron.exe 自带的 "Github Inc." 会残留在版本资源里）
      - LegalCopyright ← electron-builder 配置 copyright（electron-builder.yml；
                          未设置时默认生成 "Copyright © 年 产品名"）
      - FileDescription / ProductName ← productName
    electron-builder 的产物名（MCE-Setup-${version} / MCE-${version}-win.zip）与安装包
    版本取自 electron/package.json 的 version 字段；自动同步以保证与 version.py 一致，
    避免手动改两处导致版本脱节。
    """
    if not version:
        print("[WARN] 未从 src/version.py 读到版本号，跳过 Electron 版本同步")
        return
    for name in ("package.json", "package-lock.json"):
        p = ELECTRON_DIR / name
        if not p.exists():
            continue
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            old = data.get("version")
            changed = old != version
            if changed:
                data["version"] = version
            # package-lock.json（lockfileVersion 3）除顶层 version 外，还在 packages[""] 记录
            # 根包版本，需一并同步；否则构建后 npm install 会再改一次 lock，造成版本脱节。
            root_pkg = data.get("packages", {}).get("")
            if isinstance(root_pkg, dict) and root_pkg.get("version") != version:
                root_pkg["version"] = version
                changed = True
            if not changed:
                continue
            p.write_text(
                json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            print(f"[INFO] 已同步 {name} 版本: {old} -> {version}")
        except Exception as e:
            print(f"[WARN] 同步 {name} 版本失败: {e}")
    # author（公司名）：与 scripts/version_info.py 的 APP_COMPANY 单一数据源保持一致
    pj = ELECTRON_DIR / "package.json"
    try:
        data = json.loads(pj.read_text(encoding="utf-8"))
        new_author = {"name": APP_COMPANY}
        if data.get("author") != new_author:
            old = data.get("author")
            data["author"] = new_author
            pj.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            print(f"[INFO] 已同步 package.json author: {old!r} -> {new_author!r}")
    except Exception as e:
        print(f"[WARN] 同步 package.json author 失败: {e}")


def build_frontend() -> bool:
    """构建 React 前端（frontend/ → webui/index.html + webui/console/index.html + webui/static/）。

    electron-builder 通过 extraResources 打包 ../webui，因此必须先产出最新构建。
    前端依赖需已安装（cd frontend && npm install）。
    """
    npm = shutil.which("npm.cmd") if os.name == "nt" else shutil.which("npm")
    if not npm and not shutil.which("npm"):
        print("[!] 未找到 npm，无法构建前端。请安装 Node.js（含 npm）并确保在 PATH 中")
        return False
    if not (FRONTEND_DIR / "node_modules").is_dir():
        print("[!] 前端依赖未安装：缺少 frontend/node_modules")
        print("    请先执行: cd frontend && npm install")
        return False
    print("=" * 60)
    print("  构建前端（Vite → webui/）...")
    print("=" * 60)
    try:
        # Windows 下 npm 是 .cmd 脚本，需经 cmd.exe 调用
        if os.name == "nt":
            cmd = [os.environ.get("COMSPEC", "cmd.exe"), "/c", "npm", "run", "build"]
        else:
            cmd = [npm or "npm", "run", "build"]
        subprocess.check_call(cmd, cwd=str(FRONTEND_DIR))
    except (subprocess.CalledProcessError, OSError) as e:
        print(f"[!] 前端构建失败: {e}")
        return False
    if not (WEBUI_DIR / "index.html").is_file():
        print(f"[!] 前端构建产物缺失: {WEBUI_DIR / 'index.html'}")
        return False
    if not (WEBUI_DIR / "console" / "index.html").is_file():
        print(f"[!] 前端构建产物缺失: {WEBUI_DIR / 'console' / 'index.html'}")
        return False
    return True


def run_electron_app(target: str = "") -> bool:
    """调用 electron-builder 打包 Electron 应用。

    target: ""=按配置全部（zip+nsis）、"zip"=仅绿色版、"nsis"=仅安装版
    """
    node = shutil.which("node")
    if not node:
        print("[!] 未找到 node，无法执行 electron-builder。请安装 Node.js（或确认 PATH）")
        return False
    cfg = ELECTRON_DIR / "electron-builder.yml"
    if not ELECTRON_BUILDER_CLI.exists():
        print(f"[!] electron-builder 未安装：缺少 {ELECTRON_BUILDER_CLI}")
        print("    请在 electron 目录执行: npm install --save-dev electron-builder")
        return False
    if not cfg.exists():
        print(f"[!] electron-builder 配置缺失：{cfg}")
        return False
    targets_txt = {"zip": "绿色版 zip", "nsis": "安装版 Setup.exe"}.get(target, "绿色版 zip + 安装版 Setup.exe")
    print("=" * 60)
    print(f"  打包 Electron 应用（{targets_txt}）...")
    print("=" * 60)
    cmd = [node, str(ELECTRON_BUILDER_CLI), "--win"]
    if target:
        cmd.append(target)
    cmd += ["-c", str(cfg), "--projectDir", str(ELECTRON_DIR)]
    subprocess.check_call(cmd, cwd=str(ELECTRON_DIR))
    return True


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="build_electron.py",
        description="一键打包 Electron 应用（后端 + 绿色版 zip + 安装版 Setup.exe）",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "示例:\n"
            "  python scripts\\build_electron.py\n"
            "  python scripts\\build_electron.py --backend-only\n"
            "  python scripts\\build_electron.py --app-only\n"
            "  python scripts\\build_electron.py --zip-only\n"
            "  python scripts\\build_electron.py --installer-only\n"
        ),
    )
    parser.add_argument("--backend-only", action="store_true",
                        help="只打 Electron 后端（不做 electron-builder）")
    parser.add_argument("--app-only", action="store_true",
                        help="只打 Electron 应用（绿色版+安装版，需 dist/backend 已存在）")
    parser.add_argument("--zip-only", action="store_true",
                        help="只打绿色版 zip（需 dist/backend 已存在）")
    parser.add_argument("--installer-only", action="store_true",
                        help="只打安装版 Setup.exe（需 dist/backend 已存在）")
    parser.add_argument("--no-clean", action="store_true",
                        help="跳过清理构建缓存")
    parser.add_argument("--clean-dist", action="store_true",
                        help="额外清理本次构建的 dist 输出目录（保留其他产物）")
    parser.add_argument("--company", "--c", type=str, default=None,
                        help="公司/开发者名称（透传给后端 exe 版本信息，默认用顶部 APP_COMPANY）")
    parser.add_argument("--product", "--p", type=str, default=None,
                        help="产品名称（透传给后端 exe 版本信息，默认 Manosaba Character Extracter Backend）")
    parser.add_argument("--description", type=str, default=None,
                        help="文件说明（透传给后端 exe 版本信息）")
    parser.add_argument("--copyright", type=str, default=None,
                        help="版权信息（透传给后端 exe 版本信息，默认用顶部 APP_COPYRIGHT）")
    args = parser.parse_args()

    only_flags = [args.app_only, args.backend_only, args.zip_only, args.installer_only]
    if sum(1 for f in only_flags if f) > 1:
        parser.error("--app-only / --backend-only / --zip-only / --installer-only 只能同时指定一个")

    print(MCE_BANNER)
    print("=" * 60)
    print("  Manosaba Character Extracter (MCE) - Electron 打包")
    print("=" * 60)
    if args.backend_only:
        print("[模式] 仅打包 Electron 后端")
    elif args.app_only:
        print("[模式] 仅打包 Electron 应用（绿色版+安装版）")
    elif args.zip_only:
        print("[模式] 仅打包 Electron 应用（绿色版 zip）")
    elif args.installer_only:
        print("[模式] 仅打包 Electron 应用（安装版 Setup.exe）")
    else:
        print("[模式] Electron 后端 + 应用（绿色版/安装包）")

    # ── 清理 ──
    if not args.no_clean:
        clean_dir(PROJECT_ROOT / "build", "build 构建缓存")
        if args.clean_dist:
            clean_dir(PROJECT_ROOT / "dist" / "backend", "dist/backend")

    ok = True

    # ── 1. Electron 后端 ──
    # --app-only / --zip-only / --installer-only 都只打"应用壳层"：直接复用已有的
    # dist/backend（与上面的用法说明一致），因此不要求安装 PyInstaller。
    build_backend_too = not (args.app_only or args.zip_only or args.installer_only)
    if build_backend_too:
        build_backend(
            company=args.company,
            product_name=args.product,
            description=args.description,
            copyright_=args.copyright,
        )

    # ── 2. Electron 应用（绿色版 zip + 安装版 Setup.exe）──
    run_app = not args.backend_only
    if run_app:
        # 自动适配 src/version.py 的版本号（单一数据源），同步到 electron/package.json
        # 使 electron-builder 产物名 / 安装包版本与之保持一致
        sync_electron_version(read_src_version())
    target = "zip" if args.zip_only else ("nsis" if args.installer_only else "")
    # 先构建前端（webui/index.html + webui/console/index.html + webui/static/），electron-builder 再整体打包 ../webui
    frontend_ok = build_frontend() if run_app else True
    if run_app and frontend_ok and not run_electron_app(target):
        ok = False
    if run_app and not frontend_ok:
        ok = False

    # ── 结果确认 ──
    print("=" * 60)
    print("  打包完成！产物：")
    if not args.app_only:
        backend_exe = PROJECT_ROOT / "dist" / "backend" / "backend.exe"
        if backend_exe.exists():
            print(f"    [OK] Electron 后端: {backend_exe}")
        elif build_backend_too:
            print(f"    [!] Electron 后端未生成: {backend_exe}")
            ok = False
        else:
            # --zip-only / --installer-only 复用已有后端，缺了就直接提示先单独打
            print(f"    [!] 缺少 Electron 后端: {backend_exe}（先跑 --backend-only）")
            ok = False
    if run_app:
        if not args.installer_only:
            zips = list((PROJECT_ROOT / "dist").glob("MCE-*-win.zip"))
            if zips:
                print(f"    [OK] 绿色版 zip: {zips[-1]}")
            else:
                print("    [!] 绿色版 zip 未生成")
                ok = False
        if not args.zip_only:
            setups = list((PROJECT_ROOT / "dist").glob("MCE-Setup-*.exe"))
            if setups:
                print(f"    [OK] 安装版: {setups[-1]}")
            else:
                print("    [!] 安装版 Setup.exe 未生成")
                ok = False
    print("=" * 60)
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
