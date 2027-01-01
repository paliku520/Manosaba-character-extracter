#!/usr/bin/env python3
"""从游戏目录提取角色列表头像到 webui/assets/chars/*.webp（全部 31 名角色）。

用法:
    python scripts/extract_char_avatars.py [游戏根目录]

数据来源（UnityPy）:
  - general-witchbook_assets_all.bundle 的 Profile_* 纹理（1024×1024 胸像）：
    主要角色 / 看守 / 典狱长共 15 名；
  - naninovel-characters_assets_naninovel/characters 下各角色 bundle 的立绘 Sprite：
    · yuki.bundle                —— 月代雪（没有 Profile 图，取 3 号 Sprite 裁头部）
    · creature*.bundle（13 个）   —— 魔女化形态（取首个 Sprite 全身立绘自动裁头部）
    · jailerb.bundle / jailerc.bundle —— 残骸（希罗（残骸） / 流浪的残骸，各 1 个 Sprite）

输出:
  webui/assets/chars/<角色键>.webp  —— 128×128 RGBA（列表头像显示 32px，128 够 3x 屏）

说明:
  - 角色键与 charlistStore 的 bundle 名一致（alisa / ... / creaturealisa / jailerb / yuki）；
  - 前端仍保留「主题色 + 名字首字」占位分支，供将来出现未知角色时兜底。
"""

from __future__ import annotations

import sys
from pathlib import Path

import UnityPy
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "webui" / "assets" / "chars"
SIZE = 128

# ── 1. Profile_* 纹理（15 张，统一裁切）────────────────────
PROFILE_KEY = {
    "Alisa": "alisa",
    "AnAn": "anan",
    "Coco": "coco",
    "Ema": "ema",
    "Hanna": "hanna",
    "Hiro": "hiro",
    "Jailer": "jailer",
    "Leia": "leia",
    "Margo": "margo",
    "Meruru": "meruru",
    "Miria": "miria",
    "Nanoka": "nanoka",
    "Noah": "noah",
    "Sherry": "sherry",
    "Warden": "warden",
}
# 原图为 1024×1024 胸像，取头部到肩部，居中不切脸
PROFILE_CROP_BOX = (190, 96, 834, 740)

# ── 2. 角色 bundle 里的立绘 Sprite（手工指定裁切框）──────────
# bundle 文件名 → (角色键, 目标 Sprite 名, 裁切框)
CHARACTER_SPRITES = {
    "yuki.bundle": ("yuki", "3", (520, 20, 1920, 1420)),
    "jailerb.bundle": ("jailerb", "1", (660, 20, 1700, 1060)),
    "jailerc.bundle": ("jailerc", "1", (420, 80, 1300, 960)),
}

# ── 3. 魔女化立绘（13 个 bundle，全身立绘取首个 Sprite 自动裁头部）──
# 取半透明包围盒顶部起、宽度/高度 = 包围盒高度的 CREATURE_HEAD_FACTOR 的正方形，
# 水平居中于包围盒；实测该比例恰好框住「头 + 头饰 + 肩」，与 Profile 头像观感一致。
CREATURE_BUNDLES = [
    "creaturealisa",
    "creatureanan",
    "creaturecoco",
    "creatureema",
    "creaturehanna",
    "creaturehiro",
    "creatureleia",
    "creaturemargo",
    "creaturemeruru",
    "creaturemiria",
    "creaturenanoka",
    "creaturenoah",
    "creaturesherry",
]
CREATURE_HEAD_FACTOR = 0.27
CREATURE_TOP_MARGIN = 0.02  # 方形裁切框相对包围盒顶部的上移量（相对边长）

# 个别魔女化立绘头部偏离包围盒中线/比例不合适的，手工指定裁切框：
#   creaturehiro —— 脸偏左偏低（左侧花饰与双角使包围盒偏离脸部）
#   creatureleia —— 脸略偏右（右侧羽翼饰件拉宽包围盒）
CREATURE_CROP_OVERRIDES = {
    "creaturehiro": (310, 10, 1310, 1010),
    "creatureleia": (400, 25, 1400, 1025),
}


def find_platform_dir(game_root: Path) -> Path:
    bundle_name = "general-witchbook_assets_all.bundle"
    for candidate in game_root.rglob(bundle_name):
        if candidate.is_file():
            return candidate.parent
    raise SystemExit(f"未找到 {bundle_name}：{game_root}")


def save_avatar(image: Image.Image, box: tuple[int, int, int, int], out_path: Path) -> None:
    cropped = image.convert("RGBA").crop(box).resize((SIZE, SIZE), Image.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(out_path, "WEBP", quality=88, method=6)


def creature_crop_box(image: Image.Image) -> tuple[int, int, int, int]:
    """魔女化全身立绘 → 头部方形裁切框（按不透明包围盒自动计算）。"""
    bx0, by0, bx1, by1 = image.split()[3].getbbox()
    side = int((by1 - by0) * CREATURE_HEAD_FACTOR)
    cx = (bx0 + bx1) / 2
    x0 = int(round(max(0, min(image.width - side, cx - side / 2))))
    y0 = int(round(max(0, by0 - side * CREATURE_TOP_MARGIN)))
    return (x0, y0, x0 + side, y0 + side)


def find_sprite_image(env: UnityPy.Environment, sprite_name: str | None):
    """在 bundle 里取指定名字的 Sprite（None = 第一个 Sprite）并解码为 RGBA 图。"""
    for obj in env.objects:
        if obj.type.name != "Sprite":
            continue
        data = obj.read()
        if sprite_name is not None and str(data.m_Name) != sprite_name:
            continue
        return data.image
    return None


def main() -> None:
    game_root = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(r"E:\steam\steamapps\common\manosaba_game")
    )
    if not game_root.is_dir():
        raise SystemExit(f"游戏目录不存在：{game_root}")

    platform_dir = find_platform_dir(game_root)
    characters_dir = platform_dir / "naninovel-characters_assets_naninovel" / "characters"
    written: set[str] = set()

    # ── Profile_* 头像（15 张）──────────────────────────────
    env = UnityPy.load(str(platform_dir / "general-witchbook_assets_all.bundle"))
    for obj in env.objects:
        if obj.type.name != "Texture2D":
            continue
        data = obj.read()
        name = data.m_Name
        if not name.startswith("Profile_"):
            continue
        key = PROFILE_KEY.get(name[len("Profile_"):])
        if not key:
            print(f"[skip] 未知角色：{name}")
            continue
        save_avatar(data.image, PROFILE_CROP_BOX, OUT_DIR / f"{key}.webp")
        written.add(key)
        print(f"[ok] {name} -> {key}.webp")
    del env

    # ── 角色 bundle 立绘：yuki / jailerb / jailerc（指定 Sprite + 裁切框）──
    for bundle_name, (key, sprite_name, box) in CHARACTER_SPRITES.items():
        bundle_path = characters_dir / bundle_name
        if not bundle_path.is_file():
            print(f"[warn] 缺少 {bundle_name}，跳过 {key}")
            continue
        env = UnityPy.load(str(bundle_path))
        image = find_sprite_image(env, sprite_name)
        if image is None:
            print(f"[warn] {bundle_name} 中未找到 Sprite {sprite_name}，跳过 {key}")
        else:
            save_avatar(image, box, OUT_DIR / f"{key}.webp")
            written.add(key)
            print(f"[ok] {bundle_name} Sprite {sprite_name} -> {key}.webp")
        del env

    # ── 魔女化立绘（13 个 bundle，自动裁头部）──────────────
    for key in CREATURE_BUNDLES:
        bundle_path = characters_dir / f"{key}.bundle"
        if not bundle_path.is_file():
            print(f"[warn] 缺少 {key}.bundle，跳过")
            continue
        env = UnityPy.load(str(bundle_path))
        image = find_sprite_image(env, None)  # 首个 Sprite 即该形态的基准立绘
        if image is None:
            print(f"[warn] {key}.bundle 中没有 Sprite，跳过")
        else:
            box = CREATURE_CROP_OVERRIDES.get(key) or creature_crop_box(image)
            save_avatar(image, box, OUT_DIR / f"{key}.webp")
            written.add(key)
            print(f"[ok] {key}.bundle -> {key}.webp (crop {box})")
        del env

    print(f"完成：{len(written)} 个头像 -> {OUT_DIR}")


if __name__ == "__main__":
    main()
