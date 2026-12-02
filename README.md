<p align="center"><img src="docs/banner.png" alt="PXKeys – control center for the Glorious GMMK2"></p>

# PXKeys

Control center for the **Glorious GMMK2 96% ISO** (QMK + VIA).

The app is available in English, Deutsch, Français, Español, Italiano, Português (Brasil), Nederlands, Polski, Русский, 日本語, 한국어 and 简体中文. The Windows installer lets you pick the language and preselects your system language; inside the app you can change it under Settings → Language.

## Features
- **Home:** live preview of the keyboard lighting, active profile, effect/brightness/speed at a glance
- **Profiles:** lighting (and optionally a separate key layout) per program, e.g. WoW. Switches automatically when the program comes to the foreground; assign programs from the list of running programs, from "Recently used", or by name
- **Keys:** assign keys, swap them by drag & drop, 3 layers, media/mouse/layer keys
- **Lighting:** 57 effects, color, brightness, speed; changes belong to the active profile. The 12 "Base + …" effects (firmware v5: key press, wave, glow, splash, wide, cross, diamond, heatmap, rainbow splash, sparks, scanner, breathing) combine a freely chosen base light (on/off, own color) with the reaction to key presses
- **Key test** straight from the hardware, **backup**, **one-click firmware update**
- **Integrations:** microphone mute (key lights up red), volume bar on the number row, CPU/RAM/GPU bars on the F keys, lights off on lock/idle; Caps Lock (white) and Num Lock off (orange) directly in the firmware. Single-key indicators need firmware v3
- **Macros:** put text, key sequences, combinations and pauses on one key (16 slots, 225 bytes from firmware v7), export/import as a file, reorder steps by dragging, record real key presses; the German layout is taken into account. Loops: a "Repeat" step (the next k steps n times) and per-macro playback: once, while the key is held, or toggle (endless loop) with an adjustable pause (firmware v6)
- **Colors:** every key in its own color (8-color palette per profile, paint by click/drag, quick tools); the "Custom colors" and "+ key press" effects run entirely on the keyboard (firmware v7)
- **Actions:** keys "PX1 … PX16" that control PXKeys (switch profile, light on/off, brightness, effect, auto-switching). Place them on any key; the action is assigned in the app (the app must be running, the tray is enough)
- **Undo/redo** for key changes (Ctrl+Z / Ctrl+Y), **tray quick menu** (profile, auto-switching, brightness, lights off), **introduction** on first launch, **diagnostics export** and **licenses** in the settings, **automatic updates** via GitHub Releases (see `docs/RELEASE.md`)
- **Fn preview:** while Fn (or a "hold layer" key) is pressed, the preview in the app immediately shows that layer
- **Background mode** (tray), autostart, **quick search** with Ctrl+K

## Building the Windows app
`npm run dist` creates an installer (`PXKeys-Setup-<version>.exe`) and a portable version in `dist/`.
Firmware (`resources/firmware`) and the flash tool (`resources/tools`) are included.
New firmware: change `firmware/keymaps/studio`, raise `VIA_FIRMWARE_VERSION`, compile with QMK, copy the `.bin` to `resources/firmware/`, adjust `manifest.json`.
Logo: the source files and stylesheet are in `branding/`. `python tools/make_icons.py` generates all icons from them (app, window, tray light/dark with transparent background).

### Localization
Translations live in `src/locales/<code>.js` (a dictionary from the English text to the translation). Missing entries fall back to English. The installer languages are listed in `package.json` under `build.nsis.installerLanguages`; the language chosen there is stored in `HKCU\Software\PXKeys\InstallerLanguage` (see `build/installer.nsh`) and used as the app's initial language.

## Development
```powershell
npm install
node node_modules/electron/install.js   # if npm blocked the Electron binary
npm start        # run the app
npm test         # tests
```

## Switching the firmware to QMK (needed for full control)

> ⚠️ Flashing changes the keyboard firmware. The route is well proven on the GMMK2, but the firmware has to be flashed by you. The bootloader (WB32-DFU) is immutable, so the keyboard can always be flashed again.
> Download the **original firmware** from Glorious (GMMK2 support page) beforehand in case you want to go back.

The simplest way is the in-app "Firmware" section (one click). To build it yourself:

1. Install **QMK MSYS**: <https://msys.qmk.fm>, then run `qmk setup` in the QMK MSYS terminal.
2. Copy the folder `firmware/keymaps/studio` to
   `qmk_firmware/keyboards/gmmk/gmmk2/p96/iso/keymaps/studio`
3. Build: `qmk compile -kb gmmk/gmmk2/p96/iso -km studio`
4. Put the keyboard into **bootloader** mode: unplug USB, **hold Esc**, plug USB in (alternatively the reset pin under the space bar).
5. Flash: `qmk flash -kb gmmk/gmmk2/p96/iso -km studio`
6. Replug USB, run `npm start` – "Connected" appears at the top left.

The template matches the standard QMK layout (Fn = right of Alt Gr; Fn+Esc = bootloader) plus `VIA_ENABLE = yes` and 3 layers.

## Files
| Path | Contents |
|---|---|
| `main.js` | Electron main process, grants WebHID access to the keyboard |
| `src/via.js` | VIA protocol (keymap, RGB, matrix, bootloader) |
| `src/ui.js`, `src/ui/`, `index.html`, `styles.css` | User interface |
| `src/i18n.js`, `src/locales/` | Localization |
| `src/simulator.js` | simulated keyboard (demo + tests) |
| `src/config.js` | layer count, RGB effect list (must match the firmware) |
| `firmware/keymaps/studio` | QMK keymap with VIA |
| `tools/` | generators for the keycode table and default layout from QMK data |

## Known limits
- Tap dance is not available yet.
- Effect IDs depend on the order of the animations enabled in QMK (`src/config.js`); adjust there if they differ.
- Only 3 layers because of the small EEPROM (`firmware/.../config.h`).
