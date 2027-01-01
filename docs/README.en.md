<p align="center">
  <img src="cover/assets/app-icon.png" width="96" alt="Manosaba Character Extracter logo">
</p>

<h1 align="center">Manosaba Character Extracter</h1>

<p align="center">
  <b>Magical Girl Witch Trial · Character sprite extraction, compositing &amp; nameplate maker</b><br>
  <sub>Electron frameless UI + Python backend · sprites · compositing · nameplates · bulk asset export</sub>
</p>

<p align="center">
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-README-blue" alt="English"></a>
  <a href="../README.md"><img src="https://img.shields.io/badge/中文(简体)-README-red" alt="中文(简体)"></a>
</p>

<p align="center">
  <a href="cover/cover.png"><img src="cover/cover.png" alt="Cover: Manosaba Character Extracter UI and character illustration"></a>
</p>

**Please read before use: [Full Disclaimer](../DISCLAIMER.md)**

Extract character sprites from Unity bundle files of the game **"Magical Girl Witch Trials" (Manosaba)**: auto-detect component data, export sprites directly, composite full illustrations, render character nameplates in the game's original layout, and browse/export backgrounds & various small assets by category. The UI is an **Electron frameless window**, with core logic handled by a **Python backend** (child process + stdio JSON-RPC).

## Related Projects
>- **[Manosaba-Library](https://github.com/QwQSakuya/Manosaba-Library)** — An unofficial fan resource site from the "Magical Girl's Witch Trial" community, "Great Witch's Library": story atlas & dialogue playback, interactive trials, asset galleries, portrait studio, dialogue generator and more; pure web with no install, in four languages.
>- **[paliku520/Manosaba-nameplate-maker](https://github.com/paliku520/Manosaba-nameplate-maker)** — A **pure static nameplate compositor** extracted from this project's "Nameplate Compositing" feature, and it **works out of the box**: a pure static page (HTML + CSS + vanilla JavaScript) with no installation, backend, build step or external CDN dependency — just open it in a browser and compose right in Canvas.

## Features

**Extraction & Compositing**

- **Auto Detection** — Detect component data: preview/export directly when absent, or export/composite when present
- **Character Compositing** — Composite full illustrations by part position, depth & clipping masks, with categories/thumbnails; five blend modes (Normal / Multiply / Screen / Overlay / Softlight) to reproduce the original look
- **Sprite Preview** — one-click preview of all sprites for no-component characters, check to export
- **Part Management** — search, natural sorting, collapsible groups, select all, quick-select ClippingMask parts, click to copy name
- **Hierarchy Viewer** — component tree, copy button per row
- **Anan Sketchbook** — custom text on anan's sketchbook parts (multi-line, font size, alignment)
- **Cancellable Loading** — both game-directory loading (folder lookup / bundle scan) and character analysis can be cancelled at any time, instantly returning to a usable state; cancelling keeps the already loaded characters

**Background and Small Asset Export**

- A dedicated **Assets** tab locates backgrounds, CG illustrations, evidence, profiles, interface and all stage-bundle images, with categories, search and selection
- Click rows to preview; checkboxes independently select exports. Prewarm all loaded assets, with bounded memory, disk thumbnails in temp and cancellation
- Export native-size PNGs flat within `output/backgrounds/mainbackground/`, `stills/`, `tricks/`, `evidence/`, `profiles/`, `interface/`, `stage_props/`, etc. — category folder names are fixed i18n keys; no per-bundle subfolders, and conflicts receive numeric suffixes
- List atlas sprites individually and include independent textures, excluding duplicate sprite backing textures and empty runtime textures; see [asset documentation](backgrounds.en.md)

**Part Presets**

- Built-in **Default presets** for all main characters — restore checks with one click (shipped with the package; automatically repaired if missing or corrupted)
- Save your own combinations and import/export them as **JSON files / codes**; built-in presets are protected and cannot be overwritten or deleted

**Nameplate Compositing**

- Enter a name on the home page to render a nameplate PNG in the game's original layout (601×289; font sizes and layout parameters are parsed from the game's UI bundle; overly long names widen the canvas instead of shrinking the font)
- Fonts are limited to TsukushiMincho / SourceHanSerifSC; output goes to `output/nameplate/`
- On first use, "Extract Assets" locates the game directory and extracts the base plate & fonts (the search can be cancelled at any time, or pick a bundle manually)

**Preview & Viewing**

- **Live Preview** — wheel zoom (cursor-centered), drag pan
- **Zoom Viewer** — zoom into composites / single parts / sprites, and export directly from the viewer
- **Preview Quality / Original Export** — preview composites at lower resolution to reduce load (100 / 75 / 50 / 25 levels); export keeps original quality by default, can switch to match preview

**UI & Experience**

- **Drag & Drop Import** — drop a game directory or bundle file onto the window to load it; remembers the last used game directory
- **Multi-language / Theme** — Simplified Chinese / English / 日本語 / Magical Girl Language; dark/light theme + 17 character accent colors, persisted
- **Low-end GPU Optimization** — can disable hardware acceleration (software rendering) and UI animations for smoother low-end devices
- **Taskbar Effects** — shows progress during loading and flashes the taskbar when done
- **Startup Spoiler & Disclaimer Notice** — each launch (unless "Don't show again" was checked in the dialog) first shows the spoiler warning plus the full disclaimer, and can only be closed after 5 seconds
- **Log Files / Console** — Console logs also written to `logs/`, one-click cleanup; plus a standalone log console window (level filtering, multi-line merging, save to file)

**Data & Maintenance**

- **Cache Reuse** — Extracted data cached in `temp/`, re-loading doesn't require re-unpacking
- **Memory Reclaim** — Releases resources immediately with GC triggers; forced GC before exit
- **Debug Mode** — Monitor memory/CPU/window resolution (current run only)
- **Total Exports / About / Auto Update Check / Disclaimer** (third-party unofficial tool; shown in the startup dialog and on the About page — see [DISCLAIMER.md](../DISCLAIMER.md))

## Requirements

- **Python 3.10+**: `pip install -r requirements.txt`
- **Node.js 20.19+ (22 LTS recommended)**: `cd electron && npm install` (Electron shell), `cd frontend && npm install` (React frontend)

> Currently fully tested on **Windows** only; Linux/macOS compatibility is unknown.

## Minimum System Requirements

| Item | Minimum | Recommended |
|---|---|---|
| OS | Windows 10 1809 (64-bit) | Windows 10 / 11 (64-bit) |
| CPU | Dual-core 1.6 GHz (x64) | Quad-core or better |
| RAM | 1 GB | 2 GB or more |
| GPU | DirectX 11 / WebGL capable (integrated OK) | Dedicated GPU, 1 GB+ VRAM |
| Storage | ~500 MB free space | 1 GB or more |

> - The packaged build (portable / installer) already bundles the Python backend and Electron runtime, so **no Python / Node.js installation is required** — runs out of the box.
> - Compositing creates large canvases (no smaller than 2000×4000, automatically expanded to fit the parts' actual span); on low-RAM or iGPU machines, enable **Disable Hardware Acceleration** and **Disable UI Animations** for smoother performance.
> - On low-end devices, lower the **Preview Quality** (100 / 75 / 50 / 25 levels) to reduce load; export still keeps original quality by default.

## Usage

### Run (Recommended: launcher script)

On Windows, use the `start.bat` launcher in the repo root:

```bat
start.bat                  :: Electron frameless window (default; native Aero Snap / drag / double-click maximize / edge resize)
start.bat help             :: Show help (aliases: -h, /?)
start.bat clean [targets]  :: Remove temp files and build caches (see "Cleaning dev caches" below)
```

- The launcher looks up the backend Python interpreter in this order: `MCE_PYTHON` env var → `.venv\Scripts\python.exe` → `venv\Scripts\python.exe` → `D:\Python\python.exe` → `python` on PATH.
- If Electron is not installed, the script tells you to run `cd electron && npm install` first.

**Install dependencies once before first run:**

```bash
pip install -r requirements.txt        # Python dependencies
cd electron && npm install             # Electron dependencies
cd frontend && npm install             # Frontend dependencies (React 19 + Vite + TypeScript)
cd frontend && npm run build           # Build frontend into webui/ (start.bat builds automatically when missing)
```

> Alternatively launch manually: `cd electron && npm start` (`electron/package.json` defines only the `start` script; `npm install` installs dependencies, and packaging is driven by the Python scripts under "Packaging as EXE", which invoke electron-builder — there are no other npm commands)
>
> `electron/.npmrc` points the Electron binary download at the `npmmirror` mirror (matching `electronDownload.mirror` in `electron-builder.yml`), so installation never needs to reach github.com and avoids download 404s / TLS certificate failures on restricted networks. npm 11 prints `Unknown project config "electron_mirror"` — a harmless notice; to use another mirror, set the `npm_config_electron_mirror` environment variable.

### Frontend development (React 19 + Vite + TypeScript)

Frontend source lives in `frontend/`; the build output goes to `webui/` (`index.html` + `console/index.html` + `static/`). `webui/assets` holds runtime static assets (fonts, backgrounds, nameplate assets — also read/written by the Python backend).

```bash
cd frontend
npm install          # install dependencies (first time)
npm run dev          # Vite dev server (HMR) + Electron window, wired to the Python backend
npm run dev:web      # Vite dev server only (a plain browser shows a "no backend" notice)
npm run typecheck    # TypeScript strict type check
npm run build        # type check + build into webui/
```

- In dev, `/assets/*` is mapped by a Vite middleware to the repository's `webui/assets/`; in packaged builds Electron loads `webui/index.html` over `file://` with relative asset paths.
- All pages (home / nameplate composer, part selection / live preview / presets, hierarchy, asset extraction, about / updates, settings, drag-and-drop import and easter eggs) as well as the standalone log console window (`frontend/console/` → `webui/console/index.html`, a Vite multi-page entry) have been migrated to React components; the previous vanilla-JS implementation has been removed.

### Cleaning dev caches (`start.bat clean`)

Leftovers from development can be cleaned per target:

```bat
start.bat clean                  :: default: temp + logs + build + pycache (dist is kept)
start.bat clean temp             :: only the extraction cache temp/
start.bat clean logs             :: only logs/*.log (other files in that folder are kept)
start.bat clean build            :: only the PyInstaller cache build/
start.bat clean pycache          :: only __pycache__ / .pytest_cache
start.bat clean dist             :: only the packaging output dist/
start.bat clean all              :: everything above (alias -a)
start.bat clean temp logs build  :: targets can be combined with spaces
```

- Target names are case-insensitive; `clean` excludes `dist` by default; `all` and `-a` are equivalent.
- An unknown target prints a hint pointing to `start.bat help`; help can also be triggered with `-h` or `/?`.
- **User data is never touched**: `data/` (settings & presets), `output/` (exports), `builtin/` (built-in presets), `electron/node_modules`.
- `__pycache__` is swept only in the repo's own `src/`, `scripts/`, `builtin/`, `i18n/` and the root, never inside `.venv` or `node_modules`.

### Helper scripts

```bat
python scripts\screenshot.py --scale 1 --size 1280x720 --query "" :: regenerate the README cover (docs/cover/cover.png, 1280×720, ~1 MB)
python scripts\screenshot.py --list-browsers :: list detected Edge / Chrome / Chromium browsers
python scripts\screenshot.py --size 1920x1080 --scale 1 --out out.png --html page.html
python src\generate_mask_mapping.py [temp_dir] [characters_dir]
```

- `screenshot.py` options: `--html` (default `docs/cover/cover.html`), `--out` (default `.png` next to the HTML with the same name), `--size WxH` (default `1600x900`; `*` / `,` separators also accepted), `--scale` (default `2`; output pixels = canvas × scale; the script defaults to 3200×1800, ~5 MB), `--query` (extra URL query string, default `fixed=1`; pass `""` to disable, enabling the page's responsive scaling), `--wait` (virtual time budget in ms, default `3000`), `--timeout` (browser subprocess timeout in seconds, default `120`), `--browser`, `--keep-motion`, `--list-browsers`, `-v/--verbose`; the `CHROME_PATH` / `BROWSER_PATH` env vars can point to a browser
- `generate_mask_mapping.py` regenerates each character's `mask_mapping.json` (development-only tool: the default game directory is hard-coded to the author's local `E:\...` path — pass your own `characters` directory; the `--dry` flag is parsed but not effective yet)

### Steps

1. Click a character on the left → the program auto-detects:
   - **No component data** → Preview Sprites / Export All Directly / Cancel
   - **With component data** → Direct Export / Composite Character
2. Composite mode: check parts (or pick a built-in / custom preset from the preset bar) → live preview → save composite PNG
3. Nameplate: enter a name on the home page nameplate card, pick font & first-letter color → generate preview → save (run "Extract Assets" first)
4. Assets: open **Assets** → **Load asset folder** → select the game root or `backgrounds` folder → pick a category in the left sidebar → check assets in the thumbnail grid → **Export selected**. Click a card to preview; checkboxes only control export selection. Shift selects a range, Ctrl toggles, dragging across empty space box-selects, and there are **Invert visible** and **Selected only** filters. Scene backgrounds appear by default. **Select visible** selects the filtered list, selections persist across categories, and **Deselect all** clears every selection; **Prewarm all** caches every loaded asset with progress and cancellation.

Previews have a 1280-pixel longest edge (grid thumbnails use a 320-pixel longest edge and load lazily); exports preserve native dimensions independently of character quality settings. Background bundles preview the first image and export all images; small assets preview/export one selected object. Dropping the game folder in the Assets tab also loads assets. Scans, previews, prewarming and exports can be cancelled; completed PNGs/cache entries remain, and failures are listed separately.

### Settings

Configure: **Output Directory** (remembered automatically), **Language**, **Theme & Accent**, **Show Original File Names**, **Auto-find characters directory** (when off, you must manually pick the folder that directly contains the character bundles), **Spoiler Notice**, **Preview Quality** (100 / 75 / 50 / 25 levels, lower preview composite resolution to reduce load), **Export Original Quality** (when off, export matches preview), **Disable Hardware Acceleration** (software rendering, restart to apply), **Disable UI Animations** (low-end boost, applies immediately), **Show Release Notes** (on by default; shows the release notes for the new version in the update dialog, can be turned off inside that dialog), **Debug Mode**, **Check for Updates**, **Cleanup** (`temp/` cache, `output/` directory, or `logs/` logs).

> Settings are stored in `data/settings.json` under the program directory (hidden attribute).

### Data Storage Paths (Packaged Build)

After installation, the app reads/writes the following data under its **install directory** (example: `D:\mce`):

| Path | Purpose |
|---|---|
| `D:\mce\data` | Settings `settings.json` + part presets `presets\` |
| `D:\mce\output` | Exported sprites / composites / nameplate PNGs |
| `D:\mce\temp` | Extraction cache (clearable) |
| `D:\mce\logs` | Runtime logs (one-click cleanup; follows the data directory) |

> Data (`data`/`output`/`temp`/`logs`) is always stored **preferentially in the program directory** (the install directory or the portable extraction directory); it only falls back to `%APPDATA%\Manosaba Character Extracter` when that directory is not writable (e.g. failed permission grant, antivirus interference, read-only drive).
>
> Extracted nameplate assets & fonts go into the **program resources directory** `resources\webui\assets\nameplate`
> (and `assets\fonts`); `data\nameplate` is only used as a fallback when the `webui` directory is not writable.
>
> When installed to the default `C:\Program Files\MCE`, the installer grants normal users write and delete permission on that directory, so data (`data`/`output`/`temp`/`logs`) is still stored directly under the install directory.
>
> **Overwriting installs / upgrades never touch that data** (matching Inno Setup): before installing, the installer moves `data`/`output`/`temp`/`logs` into a sibling `MCE-update-backup` folder and moves them back afterwards (a rename — no data is copied); the uninstaller only ever deletes files it installed (`MCE.exe`, `resources`, `locales`, and other allow-listed entries), so files you placed in the install directory are never removed.
> During uninstallation, if data folders are detected under the install directory (except in silent mode), a dialog asks whether to delete them as well: "Yes" deletes everything, "No" uninstalls the app but keeps your data, "Cancel" aborts the uninstall.

### Output & Cache Structure

```
output/
├── <name>/            # No components: sprites flat here
├── <name>/sprites/    # With components: exported sprites
├── <name>/composite/  # With components: composite images (<name>_composite.png, auto-numbered on conflict)
├── backgrounds/mainbackground/  # Original background PNGs (stills, tricks likewise — one folder per key)
├── backgrounds/<category key>/  # Evidence, profiles, UI and stage PNGs, flat per category
└── nameplate/         # Nameplate PNGs (named after the entered name, auto-numbered on conflict)
temp/
└── <name>/            # Extraction cache: sprites/ + character_data.json + mask_mapping.json
data/presets/          # Part presets (built-in mirror + user-created; clearing the cache keeps them)
```

## Architecture

**Launch path**

- Development: `start.bat` → `electron/main.js` → `spawn(backend.py)` → `run.JsApi`
- Packaged: `MCE.exe` → `resources/backend/backend.exe` (the same backend, bundled with PyInstaller)

**Responsibility split**

- The **Electron main process** owns all OS-native UI: frameless window control (native Aero Snap / drag / double-click maximize / edge resize), directory & file pickers, taskbar progress, and the log console window. The frontend reaches it via `window.pywebview.api` (business methods) and `window.__electron` (window/dialogs/log console and other native capabilities).
- The **Python backend** only does business logic and image processing, with no GUI framework dependency; `run.py` has no standalone entry point — the only process entry is `backend.py`.

**Communication protocol** (one JSON per line over stdin/stdout)

- Request `{"id":N,"method":"...","args":[...]}` → response `{"id":N,"result":...}` / `{"id":N,"error":"..."}`
- Events `{"event":"name","payload":{...}}` (progress, preview images, update results, etc.)
- stdout is reserved for the protocol; logs always go to stderr and into `logs/`

**Backend process CLI modes (`backend.py`)**

- No arguments: the stdio JSON-RPC main process, launched by the Electron main process; stdout carries only the protocol, logs go to stderr and `logs/`
- `--worker`: one-shot extraction worker subprocess running UnityPy extraction (character data / sprites / batch export / small-asset scan) to avoid occasional freezes in the backend main process; it can be cancelled at any time (the subprocess is killed), and no output for 45 s or a total of 600 s is treated as a timeout with one automatic retry
- `--background-worker`: long-lived background preview subprocess (background / small-asset thumbnail warm-up and preview); processes are reused and discarded/recreated on cancellation or timeout

**Environment variables (development / debugging)**

- `MCE_PYTHON` — override the backend Python interpreter (read first by both `start.bat` and `main.js`)
- `MCE_DATA_DIR` — redirect all data directories (`data`/`output`/`temp`/`logs`); set automatically by Electron in the packaged build

## Project Structure

```
├── start.bat          # Windows launcher (start the app / clean temp files & build caches)
├── run.py             # Business logic layer (JsApi: compositing/preview/settings/extraction/nameplates/update check; no GUI dependency)
├── backend.py         # stdio JSON-RPC backend process (the only entry, reuses run.py's JsApi)
├── electron/          # Electron UI shell
│   ├── main.js        #   main process: frameless window + window control + native dialogs + Python child bridge
│   ├── preload.js     #   bridge layer: window.pywebview.api / __pywebview.events / __electron
│   ├── nsis/          #   installer customization (upgrade data protection / allow-list uninstall)
│   └── package.json
├── frontend/          # Frontend source (React 19 + Vite + TypeScript)
│   ├── src/           #   React components / stores / bridge / i18n / styles
│   ├── public/        #   fonts.css (@font-face declarations pointing at webui/assets/fonts)
│   ├── console/       #   Log console entry (index.html → webui/console/index.html)
│   └── scripts/       #   dev.mjs launcher (Vite dev server + Electron)
├── webui/             # Frontend runtime dir: build output (index.html + console/index.html + static/) + assets/
├── src/               # Core modules (bundle loading, compositing, export, cache, presets, nameplates, i18n, settings, update check, etc.)
├── i18n/              # Language packs (YAML: common + games/<game>; all 4 languages share the same key set)
├── builtin/           # Built-in part presets (shipped with the package, read-only)
├── scripts/           # Packaging scripts (PyInstaller / electron-builder) and HTML screenshot script (screenshot.py)
├── docs/              # English README, etc.
├── output/            # Output directory (generated at runtime)
└── temp/              # Extraction cache (generated at runtime)
```

Tech stack: [UnityPy](https://github.com/K0lb3/UnityPy) (bundle parsing), Pillow (image processing), [Electron](https://www.electronjs.org/) (frameless UI shell, Chromium rendering + native Aero Snap). These are the only 3 runtime dependencies on the Python side; OS capabilities such as explorer-window focusing are implemented with the ctypes standard library.

## Acknowledgments & License

### Original Game Info

The content extracted by this tool is from the game **"魔法少女ノ魔女裁判" (Manosaba)**  
© 2024 **Re,AER LLC. / Acacia** — All rights reserved by the original game developer.

### Author

**paliku520 (Yunye Fengyun)** — Development and maintenance

### Contributors

**[Rainfrost2907](https://github.com/Rainfrost2907)** — the Asset Extraction page (background & small asset extraction/export, see [docs/backgrounds.en.md](/docs/backgrounds.en.md))

### Technical Acknowledgments

This project is a **deep refactoring and performance-optimized version** of the [KabeNaki](https://github.com/lingk7/KabeNaki) project. Special thanks to the original project author [lingk7](https://github.com/lingk7) for their outstanding work.

On that basis, this project received a comprehensive technical upgrade:
- **GUI framework migration**: fully migrated from `tkinter` to `Electron`, bringing a more modern, fluid UI and better platform compatibility.
- **Architecture & packaging refactor**: split into a Python backend and an Electron frontend, with a one-click packaged installer for a better distribution and installation experience.
- **Feature & UX enhancements**: on top of sprite extraction, added more precise `ClippingMask` handling, character accent colors, live preview zooming, extended multi-language support, and many other refinements.

### License

The **source code** in this repository (`src/`, `scripts/`, `frontend/`, `electron/`, and code under `webui/`) is licensed under the **GPL-3.0 License**. See the [LICENSE](LICENSE) file for details.

Game assets under `webui/assets/` (fonts, backgrounds, sprites, logos, etc.) are copyrighted by the game's rights holders (© Re,AER LLC. / Acacia) and are **not covered by this license**; this project claims no rights over them and grants no right to use them.

**Disclaimer**: This tool is intended solely for technical research and format learning. **Extracted content must not be used for derivative works, public release, redistribution, or any commercial purpose.** See [DISCLAIMER.md](../DISCLAIMER.md) for the full terms (including contact details).

> This tool is a **third-party unofficial tool** with no affiliation with, or endorsement from, the game's rights holders or publisher.

## Packaging as EXE

### Electron App
```bash
python scripts\build_electron_backend.py   # Build only the Python backend → dist/backend/
python scripts\build_electron.py            # One-click: backend + portable zip + installer Setup.exe
```

- `build_electron.py` mode flags (pick one; mutually exclusive): `--backend-only` backend only / `--app-only` app only (portable zip + installer) / `--zip-only` portable zip only / `--installer-only` installer Setup.exe only; the last three reuse the existing `dist/backend` and will tell you to run `--backend-only` first if it is missing
- `build_electron.py` cleanup flags: `--no-clean` skips cleaning the `build/` cache; `--clean-dist` additionally cleans `dist/backend` (only effective when `--no-clean` is not given)
- Both scripts accept version-info options: `--company` (`--c`) / `--product` (`--p`) / `--description` / `--copyright`, passed to the backend exe version info (defaults to the `APP_*` constants at the top of `scripts/version_info.py`)
- Version is read automatically from `src/version.py` (artifacts `MCE-Setup-<version>.exe` / `MCE-<version>-win.zip` and the backend exe version info stay in sync; change the version in one place only)
- After building, `build_electron_backend.py` verifies that `i18n/` and the built-in presets are bundled in the expected locations and aborts the build if missing
- electron-builder config: `electron/electron-builder.yml` (requires electron/node_modules installed)
- see `--help` of each script for the full option list

### Version Management
```bash
python scripts\version.py                     # show current versions and consistency
python scripts\version.py bump patch          # semantic bump: major / minor / patch / preview / hotfix / release
python scripts\version.py 1.3.2               # set an explicit version (or `set 1.3.2`; add `--dry-run` to preview only)
python scripts\version.py check               # check only; exits 1 on mismatch
```

- `src/version.py` is the single source of truth. The script syncs `package.json` / `package-lock.json` under `electron/` and `frontend/`; it only writes files (no git actions) and prints suggested `git add` / `commit` / `tag` commands

> **Asset copyright note**: the nameplate base plate and the game fonts are copyrighted assets and are
> **neither committed to the repository nor shipped in release packages** (`electron-builder.yml` excludes
> `webui/assets/nameplate/` and the three game fonts from `extraResources`). End users must extract them
> via "Extract Assets" in the app. The bundled UI fonts and the rest of the page resources are packaged as usual.
