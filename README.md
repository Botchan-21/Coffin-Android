# Coffin for Android

An unofficial native Android port of *The Coffin of Andy and Leyley*, with touch D-pad/joystick controls and an English/Indonesian language switch.

The game runs on RPG Maker MV inside a native Android shell built with [rpg2android](https://www.npmjs.com/package/rpg2android) (Capacitor 6). No emulator is involved. The APK itself contains no game data: it loads the game from a ZIP file you provide (see [Installation](#installation)).

> **Note**
> This project does not include any game assets. You must provide the files from your own legally acquired copy of the game — as a ZIP file — to play.

## Download

- **APK:** [GitHub Releases](https://github.com/Botchan-21/Coffin-Android/releases) — the app shell, package `com.lo.coffin`. Latest: shell v22 (app version 1.0).

## Installation

1. Install the APK from GitHub Releases.
2. Open **Coffin**. On first run the app asks for the game file: select the ZIP file, then run the game. The app extracts the ZIP once (about 2,613 files for this game), verifies the game can boot, then deletes the ZIP from the phone automatically — you keep your copy of the ZIP on your PC.
3. Pick your language at the top of the loader (**Indonesia** / **English**, two big buttons). The same choice carries into the game, where the gear panel's **Bahasa** tab switches it (Indonesia, English, Español, Português, Tiếng Việt — see [Language](#language)). Use a game ZIP built for this shell (same game version and translation, with `data-en/` and `data-id/` folders, so the language switch works).

A new release installs over the previous one without uninstalling, and saves are preserved (every release is signed with the same key).

## How it works

- The extracted game is served by Capacitor's own bridge at `https://localhost/` (`Bridge.setServerBasePath`), so the game, the loader, and the saves all share one origin. There is no custom HTTP server in the app and no open port.
- Installing a game ZIP is atomic: files are extracted to a temporary folder, the boot files are verified (exact filenames, case-sensitive), and only then is the folder moved into place and the install committed. If anything fails, the previous game stays untouched.
- The game makes no network requests of its own.

## Features

### Game file loading

- **The APK contains no game data.** It reads the game from a ZIP file you supply, so the game files stay separate from the app. Pick a different ZIP any time to change the game version. ZIP is used because it is a single file that is easy to transfer to the phone (for example over USB); the app extracts it once on first install and deletes it afterwards.
- The ZIP's entry names must use forward slashes (`/`). ZIPs made with PowerShell's `Compress-Archive` or .NET Framework `ZipFile.CreateFromDirectory` store backslashes instead, and the game will not load on Android.

### Touch controls

- **D-pad or Joystick**: switch between the two from the gear panel. The D-pad has four arrow buttons; the joystick is a draggable stick with a knob. **Run** by pushing the joystick past ~80% of its travel (walk below ~70%), or double-tap then hold a D-pad direction.
- **A / B buttons** and an **FF (fast-forward) button** on screen, in a thumb arc at the bottom right. A is the large green button, B the red ✕, FF the small purple ▶▶ — hold FF to fast-forward dialogue. There is no menu button: B does the same job.
- **Gear panel (Kontrol / Bahasa / Game)**: show or hide each control (all controls, movement controls, A, B, FF), adjust the controls' **opacity** and **button size**, and **edit the layout** by dragging the buttons where you want them. The panel is locked to landscape and its Bahasa tab scrolls.
- **Gamepad-only input**: taps on the game canvas itself are disabled, so the touch controls are the way to play. The on-screen buttons still work as normal.
- The gear panel scrolls in landscape, so every section is reachable.

### Language

- **Indonesia / English buttons** on the loader pick the language before the game starts; the gear panel's **Bahasa** tab switches it in game (Indonesia, English, Español, Português, Tiếng Việt). Both read the same setting, so the loader and the game never disagree.
- **Portrait launcher ("Rak cerita")**: the loader is a portrait story shelf (max 420 px) with a torn-paper fanart poster — two bundled arts (TV scene and portraits) you tap to switch, with a torn-paper transition, plus your own fanart. The game itself stays landscape. See [LAUNCHER.md](LAUNCHER.md).
- The game itself must ship the translation: the ZIP needs a `data-en/` folder (English) and a `data-id/` folder (Indonesian dialogue and system text). The gear panel's own labels switch language too.
- **Add language (Tambah bahasa):** the Bahasa tab has a **Tambah bahasa** button — pick a language-pack ZIP (`data-es.zip`, `data-vi.zip`, `data-pt-br.zip`) and the app installs it into the game folder as `data-<lang>/`. The panel detects it automatically (the "soon" tag disappears), and **Otomatis** mode picks it when it matches the device language. The original `data/` folder is never overwritten.
- **Credits** and **Quit Game** on the title screen stay in English in both modes.

### Saves

- Saves live in the shared `https://localhost/` origin, so they carry across releases installed over each other.
- The loader can **export** saves to a file and **import** them back (backup before switching phones or reinstalling).

### Diagnostics

- **Debug toggle** on the loader: turn it on, restart the app, and the WebView can be inspected from a PC browser at `chrome://inspect`. The game page also records its scene, load errors, and failed requests to a diagnostics log.
- **"Ported by Botchan21"** credit on the title screen.

## System Requirements

- **Android** 5.1 or newer (minSdk 22).
- **Storage**: the APK (~3 MB) plus ~590 MB for the extracted game files — about 600 MB total. The game ZIP (~535 MB) is deleted from the phone automatically after a successful install, so the ZIP and the extracted game are never both kept on the phone (you keep your copy of the ZIP on your PC).
- **Memory**: 2 GB or more recommended.
- Tested on an Infinix phone (Helio G99, 8 GB RAM, Android 14).

## Building

Building requires a Windows PC.

> **Note — shell v22:** the scripts in `shell/scripts/` below target v22
> (`prep-shell.ps1` / `build-shell.ps1` / `verify-shell.ps1`, hash-pinned
> to the v22 files, `GP8_VERSION=22`, `SHELL_VERSION = 22`). The v21
> build used the separate `prep-shell21.ps1` / `verify-shell21.ps1`
> scripts (hash-pinned to the v21 files and gated by `test-v21.cjs`,
> 72 checks); the steps are the same, only the pinned hashes and the
> gate differ.

### 1. Clone the repository

```
git clone https://github.com/Botchan-21/Coffin-Android.git
```

### 2. Make the base project with rpg2android

Build a base Capacitor project from your own legally acquired copy of *The Coffin of Andy and Leyley* with [rpg2android](https://www.npmjs.com/package/rpg2android) 1.0.0. That step decrypts the game into a staging copy and produces `capacitor-project/` with the `keystore/` folder (release keystore + `keystore.properties`) and the 15 launcher icon files. **Your original game files are never modified** — only the staging copy is used.

For the language switch to work, the game files must already contain the translation as `data-en/` and `data-id/` folders (English and Indonesian). This repository does not include the translation.

### 3. Install the dependencies

- [Node.js](https://nodejs.org/) 24 (the build uses `npm.cmd`).
- [rpg2android](https://www.npmjs.com/package/rpg2android) 1.0.0 (Capacitor 6.0.0).
- [Android SDK](https://developer.android.com/studio): Android SDK Platform 34 and Build-Tools 34.0.0.
- JDK 21 (Temurin).

### 4. Install the gate dependencies

```
cd tools\gates
npm install
```

This installs `jsdom` (see `tools/gates/package.json`), which the touch-control gates need.

### 5. Prep, build, verify

Run the scripts in `shell/scripts/` in order, from PowerShell, as direct foreground commands (not via `Start-Process` — a child process dies when the parent session ends, while a foreground process keeps running if the connection drops; follow progress in the log files under `<GameRoot>\tools\`):

```powershell
.\prep-shell.ps1 -GameRoot 'C:\Games\CoffinAndroid' -BaseProject 'C:\Games\CoffinAndroid\coffin.apk-build16\capacitor-project' -ProjectName 'coffin-shell-v22' -ShellVersion 22
.\build-shell.ps1 -GameRoot 'C:\Games\CoffinAndroid' -ProjectName 'coffin-shell-v22' -ShellVersion 22
.\verify-shell.ps1 -GameRoot 'C:\Games\CoffinAndroid' -ProjectName 'coffin-shell-v22' -ShellVersion 22
```

- **Prep** copies the base project into a shell project, points `keystore.properties` at the shell project's keystore, removes the base project's `www/` and build outputs, then installs the shell loader (`shell/www/`) and `MainActivity.java`, verifying every file by SHA256. It also checks the shell version matches and that the gamepad file is the generated v22 file. The loader ships with two cropped fanart images (`shell/www/art/`), so `www/` is 8 files and the APK's `assets/public` is 10 files.
- **Build** runs `npx cap copy` and `gradlew assembleRelease`, checks that `assets/public` holds only the loader files (no game assets), and prints the APK size, SHA256, package info, and certificate fingerprint.
- **Verify** checks the finished APK before it is accepted: asset-free contents, language-switch files (hash-pinned), mobile-init v22, watchdog, gamepad v22 plus the runtime gates (`tools/gates/`, jsdom + smoke, 6 runs), native dex markers, manifest (no cleartext traffic), 15 mipmap icons, and the certificate fingerprint. It also verifies the known-good backup APKs were not touched and, when present, that the game ZIP has forward-slash entries only.

The build produces:

- `coffin-shell-v22.apk` — the asset-free app shell (engine + touch controls + game-file loader). Install it with:

  ```
  adb install -r coffin-shell-v22.apk
  ```

- The game ZIP is made separately by you: zip the decrypted staging files with a tool that stores forward-slash entry names (for example 7-Zip). Do not use PowerShell's `Compress-Archive` or .NET Framework `ZipFile.CreateFromDirectory` — they store backslashes, and the game will not load on Android.

> **Signing**: releases must all be signed with the same keystore, or a new release cannot install over the old one (and saves will be lost). The repository does not include a keystore — keep yours safe and reuse it for every build. Copy `shell/keystore.properties.example` to `keystore.properties` in your base project and fill in your own values.

## Credits

- *The Coffin of Andy and Leyley* by [Nemlei](https://store.steampowered.com/app/2378900/The_Coffin_of_Andy_and_Leyley/).
- RPG Maker MV by KADOKAWA.
- [rpg2android](https://www.npmjs.com/package/rpg2android) and [Capacitor](https://capacitorjs.com/).
- Ported by Botchan21.

*The Coffin of Andy and Leyley* is a trademark of its respective owners. This project is not affiliated with or endorsed by them.
