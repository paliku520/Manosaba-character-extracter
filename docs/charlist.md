# 角色列表（分组 + 头像）

侧边栏角色列表从「数字序号 + 名字」改为「分组标题 + 头像行」：每行圆角头像 + 角色名，选中/悬停按该角色的主题色高亮。全部 31 名角色都有独立头像文件。

## 头像素材

头像位于 `webui/assets/chars/<角色键>.webp`（128×128 RGBA webp，随仓库与发行包分发；素材版权归游戏权利方，见 README 版权说明）。由脚本从游戏目录提取：

```bash
python scripts/extract_char_avatars.py [游戏目录]   # 默认 E:\steam\steamapps\common\manosaba_game
```

| 角色 | 来源 | 裁切 |
| --- | --- | --- |
| 15 名主要角色 / 看守 / 典狱长 | `general-witchbook_assets_all.bundle` 的 `Profile_*` 纹理（1024×1024 胸像） | 统一方框 `(190, 96, 834, 740)` |
| 月代雪（`yuki`） | `characters/yuki.bundle` 的 `3` 号 Sprite（正脸微笑） | `(520, 20, 1920, 1420)` |
| 魔女化（`creature*`，13 个） | `characters/creature*.bundle` 的首个 Sprite（全身魔女化立绘） | 按不透明包围盒自动取头部：边长 = 0.27 × 包围盒高，水平居中，顶部上移 0.02 × 边长 |
| 残骸（`jailerb` / `jailerc`） | `characters/jailerb.bundle` / `jailerc.bundle` 的 `1` 号 Sprite | `(660, 20, 1700, 1060)` / `(420, 80, 1300, 960)` |
| 未知角色（兜底） | 无头像 | 前端用主题色渐变底 + 名字首字占位（`key: null`） |

`Profile_*` 与角色键的映射：`Alisa→alisa`、`AnAn→anan`、`Coco→coco`、`Ema→ema`、`Hanna→hanna`、`Hiro→hiro`、`Jailer→jailer`、`Leia→leia`、`Margo→margo`、`Meruru→meruru`、`Miria→miria`、`Nanoka→nanoka`、`Noah→noah`、`Sherry→sherry`、`Warden→warden`。

魔女化角色使用各自魔女化立绘裁出的头像（不复用本体头像，也不叠加滤镜/角标）。其中 `creaturehiro`（脸偏左偏低，左侧花饰与双角使包围盒偏离脸部）和 `creatureleia`（脸略偏右，右侧羽翼饰件拉宽包围盒）偏离自动裁切，脚本用 `CREATURE_CROP_OVERRIDES` 手工指定裁切框：hiro `(310, 10, 1310, 1010)`、leia `(400, 25, 1400, 1025)`。

## 分组

沿用 `charlistStore` 的 `charTypeRank` 排序，按类型分组（组内仍按英文 A–Z）；搜索同时匹配原始 bundle 名与本地化显示名，空组自动隐藏：

| rank | 组 | i18n 键（`i18n/games/manosaba/*.yaml`） |
| --- | --- | --- |
| 0 | 主要角色 | `char_group.main` |
| 1 | 看守与典狱长 | `char_group.jailer` |
| 2 | 魔女化 | `char_group.creature` |
| 3 | 残骸 | `char_group.remains` |

空列表 / 无匹配提示使用 `i18n/common/*.yaml` 的 `left.char_empty`、`left.char_no_match`。

## 实现

| 文件 | 职责 |
| --- | --- |
| `frontend/src/features/charlist/charAvatars.ts` | 头像解析（`key` / 角色主题色 `CHAR_COLORS`，与 `theme.css` 的 `--accent` 角色主题色一致） |
| `frontend/src/store/charlistStore.ts` | `groupCharNames()` 分组 |
| `frontend/src/components/Sidebar.tsx` | 渲染分组标题（吸顶）、头像行、占位首字 |
| `frontend/src/styles/style.css` | `.char-list` 一组 `--cl-*` 自定义属性集中控制外观 |

`.char-list` 上的外观参数（用户定稿值）：

```css
--cl-avatar-size: 40px;   /* 头像边长 */
--cl-avatar-radius: 10px; /* 头像圆角 */
--cl-row-pad-y: 3.5px;    /* 行上下内边距 */
--cl-row-pad-x: 0px;      /* 行左右内边距 */
--cl-row-gap: 15px;       /* 头像与名字间距 */
--cl-name-size: 13.5px;   /* 名字字号 */
--cl-item-gap: 2.5px;     /* 行间距 */
--cl-group-gap: 10px;     /* 分组间距 */
```

每个角色行的 `--char-color` 由内联 style 注入（缺省回退 `--accent`）：用于头像底色、选中描边/光晕与占位渐变底。定稿用的临时 F5 调参面板已移除。

## 验证

- `cd frontend && npm run typecheck && npm run build`（产物写入 `webui/`，`webui/assets/chars/` 不会被清空）
- 用 Playwright（Edge headless）+ mock 的 `window.pywebview` 桥加载构建产物，注入 31 个角色后核对：4 个分组、31 个头像全部加载成功且无占位、魔女化使用自身头像且无角标、搜索过滤/无匹配文案、深浅色主题、F5 不再弹出面板
