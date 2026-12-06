#!/usr/bin/env python3
"""HTML 截图脚本 —— 调用本机 Chromium 内核浏览器（Edge / Chrome）无头渲染页面并导出 PNG。

无第三方依赖，只用标准库 + 本机浏览器。典型用途：把 docs/cover/cover.html 导出成
给 README / 文档用的位图封面。

用法：
  python scripts/screenshot.py                        # 默认截封面：1600×900 画布，2 倍像素（3200×1800）
  python scripts/screenshot.py --scale 1              # 1 倍像素（1600×900）
  python scripts/screenshot.py --size 1920x1080       # 换画布尺寸（配合页面自适应缩放）
  python scripts/screenshot.py --out out/cover.png    # 指定输出文件
  python scripts/screenshot.py --html path/to/a.html  # 换页面
  python scripts/screenshot.py --query ""             # 不附加查询参数（默认固定 fixed=1，禁用页面自适应缩放）
  python scripts/screenshot.py --wait 6000            # 延长渲染等待（毫秒）
  python scripts/screenshot.py --list-browsers        # 只查看本机检测到的浏览器

说明：
  - 画布尺寸是 CSS 像素；最终像素 = 画布 × --scale，用 2 倍出图再缩小可获得更清晰的文字。
  - 截图时强制 prefers-reduced-motion，页面里用媒体查询冻结动画，保证每次出图一致。
  - 用完即删的临时用户目录，不会干扰正在运行的浏览器实例。
"""

from __future__ import annotations

import argparse
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import List, Optional, Tuple

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_HTML = PROJECT_ROOT / "docs" / "cover" / "cover.html"
DEFAULT_SIZE = (1600, 900)
DEFAULT_SCALE = 2
PNG_SIG = b"\x89PNG\r\n\x1a\n"

# 浏览器候选（按优先级）。环境变量 CHROME_PATH / BROWSER_PATH 可指定任意 Chromium 内核浏览器。
_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/microsoft-edge",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/snap/bin/chromium",
]
_WHICH_NAMES = ["msedge", "chrome", "google-chrome", "google-chrome-stable", "microsoft-edge", "chromium", "chromium-browser"]


def find_browsers() -> List[str]:
    """返回本机可用的 Chromium 内核浏览器路径（去重、保序）。"""
    found: List[str] = []
    for env in ("BROWSER_PATH", "CHROME_PATH"):
        val = os.environ.get(env)
        if val and Path(val).is_file():
            found.append(val)
    for cand in _CANDIDATES:
        if cand and Path(cand).is_file():
            found.append(cand)
    for name in _WHICH_NAMES:
        hit = shutil.which(name)
        if hit:
            found.append(hit)
    seen, unique = set(), []
    for path in found:
        key = os.path.normcase(path)
        if key not in seen:
            seen.add(key)
            unique.append(path)
    return unique


def parse_size(text: str) -> Tuple[int, int]:
    """解析 "1600x900" / "1600*900" / "1600,900" 形式的画布尺寸。"""
    raw = text.lower().replace("*", "x").replace(",", "x").replace(" ", "")
    parts = raw.split("x")
    if len(parts) != 2 or not all(p.isdigit() for p in parts):
        raise argparse.ArgumentTypeError(f"尺寸格式应为 宽x高，例如 1600x900（收到：{text}）")
    w, h = int(parts[0]), int(parts[1])
    if w <= 0 or h <= 0:
        raise argparse.ArgumentTypeError("宽高必须为正整数")
    return w, h


def png_size(path: Path) -> Optional[Tuple[int, int]]:
    """只读 PNG 头拿宽高，避免依赖 Pillow。"""
    try:
        with path.open("rb") as fh:
            head = fh.read(33)
    except OSError:
        return None
    if len(head) < 24 or not head.startswith(PNG_SIG) or head[12:16] != b"IHDR":
        return None
    w, h = struct.unpack(">II", head[16:24])
    return w, h


def build_url(html: Path, query: str) -> str:
    url = html.resolve().as_uri()
    if query:
        url += ("&" if "?" in url else "?") + query.lstrip("?&")
    return url


def build_command(
    browser: str,
    url: str,
    out: Path,
    size: Tuple[int, int],
    scale: float,
    wait_ms: int,
    profile_dir: Path,
    keep_motion: bool,
) -> List[str]:
    scale_arg = str(int(scale)) if float(scale).is_integer() else str(scale)
    cmd = [
        browser,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-sync",
        "--mute-audio",
        f"--user-data-dir={profile_dir}",
        f"--window-size={size[0]},{size[1]}",
        f"--force-device-scale-factor={scale_arg}",
        f"--virtual-time-budget={wait_ms}",
        "--run-all-compositor-stages-before-draw",
        "--allow-file-access-from-files",
    ]
    if not keep_motion:
        cmd.append("--force-prefers-reduced-motion")
    cmd += [f"--screenshot={out}", url]
    return cmd


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="用无头浏览器把本地 HTML 渲染成 PNG 截图",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="示例：python scripts/screenshot.py --scale 1 --out docs/cover/cover.png",
    )
    parser.add_argument("--html", type=Path, default=DEFAULT_HTML, help=f"要截图的 HTML（默认 {DEFAULT_HTML.relative_to(PROJECT_ROOT)}）")
    parser.add_argument("--out", type=Path, default=None, help="输出 PNG 路径（默认与 HTML 同目录、同名 .png）")
    parser.add_argument("--size", type=parse_size, default=DEFAULT_SIZE, help="画布尺寸 宽x高（默认 1600x900）")
    parser.add_argument("--scale", type=float, default=DEFAULT_SCALE, help="像素倍率（默认 2，出图 = 画布×倍率）")
    parser.add_argument("--query", type=str, default="fixed=1", help='附加 URL 查询串（默认 "fixed=1"；传 "" 关闭）')
    parser.add_argument("--wait", type=int, default=3000, help="虚拟时间预算，毫秒（默认 3000）")
    parser.add_argument("--timeout", type=int, default=120, help="子进程超时，秒（默认 120）")
    parser.add_argument("--browser", type=str, default=None, help="指定浏览器可执行文件")
    parser.add_argument("--keep-motion", action="store_true", help="不强制 reduced-motion，保留页面动画状态")
    parser.add_argument("--list-browsers", action="store_true", help="列出检测到的浏览器后退出")
    parser.add_argument("-v", "--verbose", action="store_true", help="打印完整命令行与浏览器日志")
    args = parser.parse_args(argv)

    if args.list_browsers:
        browsers = find_browsers()
        if not browsers:
            print("未找到 Chromium 内核浏览器，可用 --browser 指定路径。", file=sys.stderr)
            return 1
        print("检测到以下浏览器（按优先级）：")
        for i, path in enumerate(browsers, 1):
            print(f"  {i}. {path}")
        return 0

    html = args.html if args.html.is_absolute() else (Path.cwd() / args.html)
    if not html.is_file():
        print(f"[x] 找不到 HTML：{html}", file=sys.stderr)
        return 2

    if args.browser:
        if not Path(args.browser).is_file():
            print(f"[x] 指定的浏览器不存在：{args.browser}", file=sys.stderr)
            return 2
        browser = args.browser
    else:
        browsers = find_browsers()
        if not browsers:
            print("[x] 未找到 Edge / Chrome，请安装，或用 --browser 指定可执行文件。", file=sys.stderr)
            return 2
        browser = browsers[0]

    if args.scale <= 0:
        print("[x] --scale 必须大于 0", file=sys.stderr)
        return 2

    out = args.out or html.with_suffix(".png")
    if not out.is_absolute():
        out = Path.cwd() / out
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists():
        out.unlink()  # 删掉旧图，防止渲染失败时把旧文件当成新结果

    url = build_url(html, args.query)
    print(f"浏览器 : {browser}")
    print(f"页面   : {url}")
    print(f"画布   : {args.size[0]}x{args.size[1]} @ {args.scale}x → {int(args.size[0] * args.scale)}x{int(args.size[1] * args.scale)}")

    with tempfile.TemporaryDirectory(prefix="htmlshot-") as profile:
        cmd = build_command(browser, url, out, args.size, args.scale, args.wait, Path(profile), args.keep_motion)
        if args.verbose:
            print("命令   :", subprocess.list2cmdline(cmd))
        try:
            proc = subprocess.run(
                cmd,
                stdout=subprocess.DEVNULL if not args.verbose else None,
                stderr=subprocess.PIPE,
                timeout=args.timeout,
            )
        except subprocess.TimeoutExpired:
            print(f"[x] 浏览器渲染超时（>{args.timeout}s），可尝试调大 --timeout 或调小 --wait", file=sys.stderr)
            return 3
        except OSError as exc:
            print(f"[x] 无法启动浏览器：{exc}", file=sys.stderr)
            return 3

        # 浏览器会往 stderr 刷与截图无关的噪音（导入器、任务管理器等），仅失败时才回显
        noisy = (proc.stderr or b"").decode("utf-8", "replace").strip()
        if args.verbose and noisy:
            for line in noisy.splitlines()[-8:]:
                print(f"  · {line}")

    if not out.exists():
        print(f"[x] 未生成截图（浏览器退出码 {proc.returncode}）", file=sys.stderr)
        noisy = (proc.stderr or b"").decode("utf-8", "replace").strip()
        if noisy:
            print("浏览器日志（末 8 行）：", file=sys.stderr)
            for line in noisy.splitlines()[-8:]:
                print(f"  · {line}", file=sys.stderr)
        return 3

    dims = png_size(out)
    if not dims:
        print(f"[x] 输出不是有效的 PNG：{out}", file=sys.stderr)
        return 4

    kb = out.stat().st_size / 1024
    print(f"输出   : {out}  ({dims[0]}x{dims[1]}, {kb:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
