"""
项目统一版本号管理脚本 — 以 src/version.py 为单一数据源，同步所有子项目的版本号。

同步范围:
  - src/version.py               __version__（唯一数据源）
  - electron/package.json        version
  - electron/package-lock.json   version + packages[""].version
  - frontend/package.json        version
  - frontend/package-lock.json   version + packages[""].version

版本规则（与 src/version.py 内注释一致）:
    主版本.次版本.修订号[-preview-n | -hotfix-n]
    发布顺序: preview -> 正式版 -> hotfix

用法:
    python scripts/version.py                       # 只读：显示各文件当前版本与是否一致
    python scripts/version.py check                 # 校验一致性，不一致时退出码 1
    python scripts/version.py set 1.3.2             # 设置版本（等价 `python scripts/version.py 1.3.2`）
    python scripts/version.py 1.3.2-preview-1       # 简写：直接设置版本
    python scripts/version.py bump patch            # 语义化递增：patch / minor / major / preview / hotfix / release
    python scripts/version.py bump minor --dry-run  # 仅预览将写入的内容，不改文件

bump 规则:
    major    -> X+1.0.0           minor    -> X.Y+1.0         patch -> X.Y.Z+1
    preview  -> 当前已是 preview-n 则 n+1，否则同主版本号下 -preview-1
    hotfix   -> 当前已是 hotfix-n 则 n+1，否则同主版本号下 -hotfix-1
    release  -> 去掉后缀转为正式版（已是正式版时报错）

说明:
    - 脚本只写文件，不执行任何 git 命令；改完后会打印建议的 git add / commit / tag 命令。
    - 写回时保留各文件原有换行风格（electron JSON 为 CRLF，frontend JSON 为 LF）。
    - 打包脚本 scripts/build_electron.py 仍会在构建时同步 electron 版本，与本脚本不冲突。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, List, Optional, Tuple

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SRC_VERSION_FILE = PROJECT_ROOT / "src" / "version.py"

# (相对路径, 绝对路径)
JSON_TARGETS: List[Tuple[str, Path]] = [
    ("electron/package.json", PROJECT_ROOT / "electron" / "package.json"),
    ("electron/package-lock.json", PROJECT_ROOT / "electron" / "package-lock.json"),
    ("frontend/package.json", PROJECT_ROOT / "frontend" / "package.json"),
    ("frontend/package-lock.json", PROJECT_ROOT / "frontend" / "package-lock.json"),
]

VERSION_RE = re.compile(
    r"^(\d+)\.(\d+)\.(\d+)(?:-(preview|hotfix)-(\d+))?$"
)
_ASSIGN_RE = re.compile(r"""(__version__\s*=\s*)(['"])([^'"]*)\2""")

BUMP_KINDS = ("major", "minor", "patch", "preview", "hotfix", "release")


# ── 版本号解析 / 递增 ──────────────────────────────────────────────


def parse_version(version: str) -> Tuple[int, int, int, Optional[str], Optional[int]]:
    """解析版本号，非法时抛 ValueError。返回 (major, minor, patch, 后缀类型, 后缀序号)"""
    m = VERSION_RE.match(version.strip())
    if not m:
        raise ValueError(
            f"非法版本号 {version!r}，应为 主.次.修[-preview-n|-hotfix-n]（如 1.3.2、1.3.2-preview-1）"
        )
    major, minor, patch = int(m.group(1)), int(m.group(2)), int(m.group(3))
    kind = m.group(4)
    num = int(m.group(5)) if m.group(5) else None
    if kind is not None and (num is None or num < 1):
        raise ValueError(f"非法版本号 {version!r}：后缀序号 n 必须 >= 1")
    return major, minor, patch, kind, num


def bump_version(current: str, kind: str) -> str:
    major, minor, patch, suffix, num = parse_version(current)
    if kind == "major":
        return f"{major + 1}.0.0"
    if kind == "minor":
        return f"{major}.{minor + 1}.0"
    if kind == "patch":
        return f"{major}.{minor}.{patch + 1}"
    if kind == "preview":
        n = num + 1 if suffix == "preview" else 1
        return f"{major}.{minor}.{patch}-preview-{n}"
    if kind == "hotfix":
        n = num + 1 if suffix == "hotfix" else 1
        return f"{major}.{minor}.{patch}-hotfix-{n}"
    if kind == "release":
        if suffix is None:
            raise ValueError(f"当前已是正式版 {current}，无需 release")
        return f"{major}.{minor}.{patch}"
    raise ValueError(f"未知的递增类型 {kind!r}，可选: {', '.join(BUMP_KINDS)}")


# ── 读写 ──────────────────────────────────────────────────────────


def read_src_version() -> str:
    if not SRC_VERSION_FILE.exists():
        raise FileNotFoundError(f"找不到版本源文件: {SRC_VERSION_FILE}")
    raw = SRC_VERSION_FILE.read_bytes().decode("utf-8")
    m = _ASSIGN_RE.search(raw)
    if not m:
        raise ValueError(f"{SRC_VERSION_FILE} 中未找到 __version__ 赋值")
    return m.group(3).strip()


def write_src_version(version: str) -> None:
    """只替换 __version__ 的字符串值，字节级保留其余内容与换行符（CRLF）"""
    raw = SRC_VERSION_FILE.read_bytes().decode("utf-8")
    new_raw, count = _ASSIGN_RE.subn(lambda m: f'{m.group(1)}"{version}"', raw, count=1)
    if count != 1:
        raise ValueError(f"{SRC_VERSION_FILE} 中未找到 __version__ 赋值")
    SRC_VERSION_FILE.write_bytes(new_raw.encode("utf-8"))


def _read_json(path: Path) -> Tuple[Any, str]:
    raw = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    return json.loads(raw), newline


def _write_json(path: Path, data: Any, newline: str) -> None:
    text = json.dumps(data, indent=2, ensure_ascii=False)
    text = text.replace("\n", newline) + newline
    path.write_bytes(text.encode("utf-8"))


def _root_pkg(data: Any) -> Optional[dict]:
    """package-lock.json (lockfileVersion >= 2) 的 packages[""] 根包记录"""
    packages = data.get("packages") if isinstance(data, dict) else None
    if isinstance(packages, dict):
        root = packages.get("")
        if isinstance(root, dict):
            return root
    return None


# ── 状态 / 校验 ────────────────────────────────────────────────────


def collect_entries() -> List[Tuple[str, str]]:
    """收集所有版本字段：[(展示名, 版本值)]"""
    entries: List[Tuple[str, str]] = [("src/version.py", read_src_version())]
    for rel, path in JSON_TARGETS:
        if not path.exists():
            continue
        data, _ = _read_json(path)
        if isinstance(data, dict) and "version" in data:
            entries.append((rel, str(data["version"])))
        root = _root_pkg(data)
        if root is not None and "version" in root:
            entries.append((f'{rel} [packages[""]]', str(root["version"])))
    return entries


def show_status(exit_on_mismatch: bool) -> int:
    entries = collect_entries()
    source = entries[0][1]
    mismatched = [(name, ver) for name, ver in entries if ver != source]
    width = max(len(name) for name, _ in entries)

    print(f"版本源: src/version.py = {source}")
    print("-" * (width + 24))
    for name, ver in entries:
        status = "OK" if ver == source else "不一致"
        print(f"  {name.ljust(width)}  {ver.ljust(16)} [{status}]")
    print("-" * (width + 24))

    if mismatched:
        print(f"发现 {len(mismatched)} 处与数据源不一致。")
        if exit_on_mismatch:
            return 1
        print(f"可运行 `python scripts/version.py set {source}` 以数据源为准同步。")
        return 0
    print("全部一致。")
    return 0


# ── 同步 ──────────────────────────────────────────────────────────


def sync_all(version: str, dry_run: bool = False) -> List[Tuple[str, str]]:
    """把 version 写入数据源及所有 JSON 目标，返回 [(相对路径, 变更描述)]"""
    changes: List[Tuple[str, str]] = []

    current = read_src_version()
    if current != version:
        if not dry_run:
            write_src_version(version)
        changes.append(("src/version.py", f"{current} -> {version}"))

    for rel, path in JSON_TARGETS:
        if not path.exists():
            print(f"[WARN] 文件不存在，跳过: {rel}")
            continue
        data, newline = _read_json(path)
        notes: List[str] = []
        found_field = False

        if isinstance(data, dict) and "version" in data:
            found_field = True
            if data["version"] != version:
                notes.append(f"version: {data['version']} -> {version}")
                data["version"] = version

        root = _root_pkg(data)
        if root is not None and "version" in root:
            found_field = True
            if root["version"] != version:
                notes.append(f'packages[""].version: {root["version"]} -> {version}')
                root["version"] = version

        if not found_field:
            print(f"[WARN] {rel} 中未找到 version 字段，跳过")
            continue

        if notes:
            if not dry_run:
                _write_json(path, data, newline)
            changes.append((rel, "; ".join(notes)))

    return changes


def print_git_hint(version: str, changed_files: List[str]) -> None:
    files = " ".join(changed_files) if changed_files else "(无文件变更)"
    print("\n建议的提交命令（脚本不自动执行）：")
    print(f"  git add {files}")
    print(f'  git commit -m "chore(release): v{version}"')
    print(f"  git tag v{version}")


def apply_version(version: str, dry_run: bool) -> int:
    """校验版本号并同步，返回退出码"""
    try:
        parse_version(version)
    except ValueError as e:
        print(f"[ERROR] {e}")
        return 2

    try:
        changes = sync_all(version, dry_run=dry_run)
    except Exception as e:
        print(f"[ERROR] 同步失败: {e}")
        return 1

    tag = "（dry-run，未写入文件）" if dry_run else ""
    if not changes:
        print(f"[OK] 所有文件已统一为 {version}，无需修改。")
        return 0

    print(f"[OK] 版本已更新为 {version}{tag}：")
    for rel, desc in changes:
        print(f"  - {rel}: {desc}")
    if not dry_run:
        print_git_hint(version, [rel for rel, _ in changes])
    return 0


# ── CLI ───────────────────────────────────────────────────────────


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="version.py",
        description="统一管理项目版本号（数据源: src/version.py，同步 electron/frontend 的 package.json 与 lock 文件）",
        epilog=(
            "示例:\n"
            "  python scripts/version.py\n"
            "  python scripts/version.py check\n"
            "  python scripts/version.py 1.3.2\n"
            "  python scripts/version.py set 1.3.2-preview-1\n"
            "  python scripts/version.py bump patch\n"
            "  python scripts/version.py bump preview --dry-run\n"
            "  python scripts/version.py bump release\n"
            f"\n递增类型: {', '.join(BUMP_KINDS)}\n"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "command",
        nargs="?",
        help="set <版本> | bump <类型> | check；省略则显示当前各文件版本",
    )
    parser.add_argument(
        "value",
        nargs="?",
        help="配合 set 的版本号，或配合 bump 的递增类型（major/minor/patch/preview/hotfix/release）",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="仅预览变更，不写入任何文件",
    )
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    command, value = args.command, args.value

    try:
        # 无参数：只读展示
        if command is None:
            return show_status(exit_on_mismatch=False)

        if command == "check":
            return show_status(exit_on_mismatch=True)

        if command == "set":
            if not value:
                parser.error("set 需要指定版本号，例如: python scripts/version.py set 1.3.2")
            return apply_version(value, dry_run=args.dry_run)

        if command == "bump":
            kind = value
            if not kind:
                parser.error(f"bump 需要指定递增类型: {', '.join(BUMP_KINDS)}")
            if kind not in BUMP_KINDS:
                print(f"[ERROR] 未知的递增类型 {kind!r}，可选: {', '.join(BUMP_KINDS)}")
                return 2
            current = read_src_version()
            try:
                new_version = bump_version(current, kind)
            except ValueError as e:
                print(f"[ERROR] {e}")
                return 2
            print(f"当前版本: {current}  ->  递增后: {new_version}  ({kind})")
            return apply_version(new_version, dry_run=args.dry_run)

        # 简写：python scripts/version.py 1.3.2
        if value is None:
            return apply_version(command, dry_run=args.dry_run)

        parser.error(f"未知命令 {command!r}；可用: set / bump / check，或直接给出目标版本号")
        return 2
    except (FileNotFoundError, ValueError) as e:
        print(f"[ERROR] {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
