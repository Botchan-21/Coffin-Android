# Scope v22 — Coffin-Android (shell v22)

Dokumen penutup v22. Branch lokal: `v22-scope`. Kode dibekukan setelah
tiga agent (Native, Loader, Gamepad) selesai; penutup ini hanya menyamakan
versi shell (item 12), menghitung ulang hash-pin, menjalankan gate, dan
mendokumentasikan scope.

> **Status rilis:** kode v22 selesai dikerjakan, **belum teruji di perangkat
> nyata dan belum dikompilasi**. Tidak ada kompilasi Gradle / Android SDK
> di VM ini, jadi tidak ada APK v22 yang dibangun atau diuji di HP.
> Semua "cara menguji" di bawah ini adalah langkah yang masih harus
> dilakukan di HP setelah build.

## Batasan umum (dilaporkan agent kode, berlaku untuk seluruh v22)

- **Tidak ada kompilasi Gradle / Android SDK di VM** — `MainActivity.java`
  tidak pernah dikompilasi; kesalahan kompilasi (bila ada) baru ketahuan
  saat build di PC Windows.
- **Gamepad fisik (item 24) belum teruji di perangkat nyata** — kode
  Gamepad API ada, tapi belum pernah dicoba dengan gamepad Bluetooth/USB.
- **Volume AudioManager (item 17) best-effort, perlu uji dengar** —
  volume diterapkan ke `AudioManager._bgmVolume` dsb. + `ConfigManager`,
  tapi belum didengar di HP.
- **Gate usang** — `tools/gates/jsdom-gate.mjs` dan `smoke-dom.mjs` sudah
  gagal 9 cek sejak baseline v21 (lihat "Hasil gate" di bawah). Gate
  **bukan** penentu lolos/gagal v22; `verify-shell.ps1` tetap akan
  melempar `a gate on the APK FAILED` sampai gate diperbarui (di luar
  scope v22 — `tools/gates/*` tidak boleh diubah di sini).
- **Rumus ruang kosong (item 1) memakai pita false-reject konservatif** —
  instalasi bisa ditolak padahal ruang sebenarnya cukup, demi keamanan.
- **Auto-pause JS (item 22) hanya menjeda input + audio**, bukan scene
  MV — game di belakangnya tidak di-pause oleh engine.

## Hasil gate (dijalankan ulang 2026-12-04, setelah semua file final)

Perintah (dari `tools/gates/`, Node v24.22.1, `node_modules` sudah ada —
tidak ada `npm install` baru, tidak ada `package-lock` baru):

```
node jsdom-gate.mjs ../../shell/www/virtual-gamepad.js --mobile-init ../../shell/www/mobile-init.js --fetch reject|v17|v18
node smoke-dom.mjs ../../shell/www/virtual-gamepad.js --ready loading --fetch reject|v17|v18
node --check shell/www/*.js   (5 file: loader, mobile-init, shell-loader, virtual-gamepad, watchdog)
```

| Gate | Baseline v21 (HEAD, dijalankan ulang) | v22 final | Selisih |
|---|---|---|---|
| jsdom-gate (31 cek) | 22/31 lolos, 9 gagal | **21/31 lolos, 10 gagal** | −1 cek |
| smoke-dom (31 cek) | 22/31 lolos, 9 gagal | **20/31 lolos, 11 gagal** | −2 cek |
| `node --check` | — | **5/5 lolos** | — |

Selisihnya **hanya cek label `gp-boot` yang sengaja disembunyikan di
non-debug (item 3)**: jsdom gagal 1 cek tambahan
(`#gp-boot marker exists + text GP v22 OK`), smoke gagal 2 cek tambahan
(`#gp-boot marker exists`, `#gp-boot text 'GP v'+version+' OK'`).
Sembilan cek gagal lainnya **sama persis** antara v21 dan v22
(`#lang-btn`, `gear opens the settings panel`, `A/B/menu pad visible`,
`EN/ID button toggles`, 4 cek label/panel bahasa, `Test sound message`) —
itu kegagalan baseline gate yang usang, bukan regresi v22. Kedua gate
tetap FAIL secara keseluruhan (exit 1) di v21 maupun v22.

## Tabel scope

| # | Isi | Status | File & fungsi yang diubah | Cara menguji di HP |
|---|---|---|---|---|
| A1 | Ruang kosong sebelum instal | **Selesai** | `MainActivity.java` — `getFilesDir().getUsableSpace()` + pesan ruang kosong; `loader.js` — ukuran GB-aware (`formatSize`-style) + baris ruang kosong di status | Pasang ZIP game saat ruang HP hampir penuh → instalasi ditolak dengan pesan yang menyebut ruang kosong & ukuran yang dibutuhkan. Cek juga saat ruang cukup → instalasi jalan normal (pita false-reject konservatif: bisa menolak padahal ruang cukup). |
| A2 | Layar menyala saat bermain | **Selesai** | `MainActivity.java` — `getWindow().addFlags(FLAG_KEEP_SCREEN_ON)` | Main 15+ menit tanpa menyentuh layar → layar tidak mati/redup. Keluar dari game → perilaku layar kembali normal. |
| A3 | Sembunyikan label GP | **Selesai** | `virtual-gamepad.js` — `gpBootEl` hanya dibuat bila `gpIsDebug()`; `gpMarkBoot()` tetap menulis `localStorage 'gp-boot'` + `console.log` | Buka game (mode non-debug) → tidak ada label `GP v22` di pojok kiri bawah. Nyalakan Debug di loader → label muncul lagi. (Gate jsdom/smoke kehilangan 1–2 cek karena ini — disengaja.) |
| A4 | Pengingat ekspor + konfirmasi impor | **Selesai** | `loader.js` — pengingat ekspor sebelum ganti game (`pendingImport`, `__saveImportData` tidak lagi menimpa diam-diam) + modal konfirmasi impor; `index.html` — modal generik | Di loader, pilih "Ganti file game" → muncul pengingat ekspor save dulu. Impor file save → muncul konfirmasi sebelum save lama ditimpa. |
| A5 | Bahasa awal ikut HP | **Selesai** | `virtual-gamepad.js` — `resolveAutoLang()` (`navigator.language` → id/en/es/pt-br/vi, fallback `en`), `getLang()`/`getLangRaw()`; `loader.js` — bahasa awal loader ikut perangkat | Set bahasa HP ke Indonesia → instal baru / hapus data aplikasi → loader & panel game tampil Bahasa Indonesia. Set HP ke Spanyol → otomatis Español (bila paket terpasang). |
| A6 | Reset tata letak | **Selesai** | `virtual-gamepad.js` — tombol `Reset tata letak` (`resetLayout`, `resetConfirmTitle/Msg`) di panel; `loadSettings()`/`defSettings()` mengembalikan posisi/ukuran/opasitas bawaan | Geser tombol & ubah ukuran/opasitas di panel → ketuk "Reset tata letak" → konfirmasi → semua kembali ke posisi bawaan. |
| B7 | Pesan error ikut bahasa | **Selesai** | `MainActivity.java` — helper `t()`/`tf()` (ID/EN) dipakai di semua pesan error ZIP/instal (mis. `File bukan ZIP yang valid (header PK tidak ditemukan).` / `Not a valid ZIP file (PK header not found).`) | Pilih file bukan ZIP / ZIP rusak, dengan bahasa loader Indonesia → pesan error Bahasa Indonesia. Ganti loader ke English → pesan error English. |
| B8 | Error memberi solusi | **Selesai** | `MainActivity.java` — ZIP sumber harus source-code ZIP (bukan APK), unwrap folder pembungkus sampai 3 level (`unwrap a wrapped game up to 3 folder levels deep`), daftar file boot yang hilang (`E_BOOT_FILES` + jumlah + nama file), `index.html tetap tidak ditemukan setelah normalisasi` | Coba instal: (a) file APK, (b) ZIP game yang dibungkus 1–3 folder, (c) ZIP tanpa file boot → tiap kasus memberi pesan yang menyebut penyebab + apa yang harus dilakukan / file apa yang hilang. |
| B9 | Panduan di aplikasi | **Selesai** | `loader.js` — teks panel panduan (`guide panel`, dibangun ulang tiap ganti bahasa); `index.html` — panel panduan + gaya | Di loader, buka panel Panduan → baca langkah instalasi & bahasa. Ganti bahasa loader → teks panduan ikut berubah. |
| C10 | Konfirmasi ganti bahasa | **Selesai** | `virtual-gamepad.js` — `requestLangChange()` + modal konfirmasi (`langConfirmTitle/Msg`, tombol `Simpan & ganti bahasa`); UI dilarang memanggil `setLang()` langsung; ganti bahasa membuat auto-backup dulu (item 18) | Di panel Bahasa, pilih bahasa lain → muncul konfirmasi "Progres yang belum di-save bisa hilang… Backup otomatis akan dibuat dulu". Ketuk "Simpan & ganti bahasa" → backup dibuat, lalu bahasa berganti. Ketuk "Batal" → tetap di bahasa lama. |
| C11 | Panel 5 bahasa bisa switch | **Selesai** | `virtual-gamepad.js` — `LANGS` (id, en, es, pt-br, vi), `renderLangs()`, `pickLangPack()`/`onLangPackDone()` (instal paket `data-es`/`data-vi`/`data-pt-br`); `PANEL_LANG` id+en | Buka tab Bahasa di panel → 5 bahasa tampil, bisa dicari (`gp-lang-search`), bahasa aktif bertanda "dipakai", yang belum terpasang bertanda "segera". Pasang `data-es.zip` lewat "Tambah bahasa" → tag "segera" hilang dan Español bisa dipilih. |
| D12 | Samakan versi 22 | **Selesai** | `README.md` (v21→v22, termasuk catatan build), `shell/scripts/prep-shell.ps1`, `build-shell.ps1`, `verify-shell.ps1` (default `ProjectName 'coffin-shell-v22'`, `ShellVersion 22`, `GP8_VERSION=22`, hash-pin SHA256 dihitung ulang — lihat bawah) | Di PC: jalankan `prep-shell.ps1` / `build-shell.ps1` / `verify-shell.ps1` tanpa argumen versi → memakai `coffin-shell-v22` / 22. Hash-pin harus cocok dengan file repo v22 (bila tidak, prep/verify gagal dengan pesan mismatch). |
| D13 | Cek update shell | **Selesai** | `loader.js` — `checkUpdate()` (`fetch https://api.github.com/repos/Botchan-21/Coffin-Android/releases/latest`, sekali per load), banner update + tombol (`pendingUpdateUrl/Tag`); sebelum membuka halaman update, snapshot save dibuat (item 18) | Buka loader dengan internet aktif saat ada rilis lebih baru di GitHub → banner update muncul. Ketuk banner → save di-backup otomatis, lalu halaman rilis terbuka. Tanpa internet / sudah terbaru → tidak ada banner. |
| E14 | Display letterbox/stretch/crop + notch | **Selesai** | `mobile-init.js` — mode dibaca dari `localStorage 'tcoaal-display-mode'` tiap `scale()` + `tcoaal-ignore-notch` (jarak aman via `env(safe-area-inset-*)`); `virtual-gamepad.js` — pilihan Display di panel (`readDisplayMode`/`setDisplayMode`, event `tcoaal-display-changed`) | Di panel Game: ganti Letterbox → Stretch → Crop → tampilan game langsung berubah tanpa reload. Nyalakan "Abaikan area notch" di HP ber-notch/lubang kamera → game menjauh dari notch. |
| E15 | Layar hitam >15 dtk | **Selesai** | `watchdog.js` — `STUCK_MS = 15000`, `setTimeout(checkStuck, STUCK_MS)`, overlay `shell-watchdog` + `milestone()` | Sulit dipicu sengaja: instal game yang gagal boot / rusak hingga layar hitam >15 detik → overlay watchdog muncul dengan info diagnostik. (Bila game normal, overlay tidak pernah muncul.) |
| E16 | Laporkan masalah | **Selesai** | `loader.js` — panel "Laporkan masalah" (teks diagnostik saja: versi, perangkat, status instal, `gp-boot`/`gp-last-error`/`__shellDiag` — tanpa isi game/save) + tombol salin; `index.html` — panel lapor | Di loader, buka "Laporkan masalah" → salin teks → tempel ke GitHub Issue. Periksa teksnya: hanya versi/perangkat/status, tidak ada isi save atau file game. |
| F17 | Kontrol suara | **Selesai** (perlu uji dengar) | `virtual-gamepad.js` — volume BGM/SE/ME 0–100% (`applyVolume()` → `AudioManager._bgmVolume` dsb. + `ConfigManager`, best-effort) + "Tes suara" (`testOk`/`testFail`); `mobile-init.js` — kunci `tcoaal-quality` tidak terkait suara | Di panel Suara: geser Musik/Efek/Adegan → volume game berubah. Ketuk "Tes suara" → muncul "Suara OK — audio hidup." (atau pesan gagal bila audio belum aktif). **Belum diuji dengar di HP.** |
| F18 | Auto-backup | **Selesai** | `loader.js` — auto-backup sebelum ganti game / sebelum update (`writeAutoBackup`-style, format JSON sama seperti ekspor manual) + snapshot sebelum keluar ke halaman update; `virtual-gamepad.js` — `writeAutoBackup()`/`readAutoBackup()`/`restoreAutoBackup()` (`GP8_AUTOBACKUP_KEY`, `version: GP8_VERSION`) | Ganti file game atau ikuti banner update → backup otomatis tersimpan. Setelah crash (item 20), tawaran pulihkan muncul dari backup ini. |
| F19 | Preview save | **Selesai** | `loader.js` — parsing defensif tiap `RPG FileN` + tampilkan ringkasan (slot, waktu, isi) sebelum impor/restore | Di loader, buka ekspor/impor atau preview save → tiap slot save menampilkan info (bukan sekadar nama file). File save rusak → dilewati dengan aman, tidak crash. |
| F20 | Quick-save/load + pemulihan crash | **Selesai** | `virtual-gamepad.js` — Quick Save/Load slot khusus 99 (`quickSave()`/`quickLoad()` via `DataManager.saveGame`/`loadGame`, modal konfirmasi load `qsConfirmTitle/Msg`); pemulihan crash (`restoreTitle/Msg` — tawarkan restore dari auto-backup bila game terakhir macet/crash) | Saat bermain: Quick Save → "Quick Save tersimpan (slot khusus)." Quick Load → konfirmasi → save dimuat. Matikan paksa aplikasi saat bermain → buka lagi → tawaran "Pulihkan save?" dari backup otomatis muncul. |
| F21 | Mode kualitas + FPS | **Selesai** | `virtual-gamepad.js` — kunci `tcoaal-quality` (`renderScale` 0.75x/1x, `fpsCap` 30/60, `batterySaver`, `showFps`; `effQuality()` — hemat baterai memaksa render 0.75 + FPS 30 + getar mati; meter FPS `showFps`); `mobile-init.js` — `renderScale` dikali ke skala canvas, `fpsCap` 30 membatasi loop rAF engine via wrapper `requestAnimationFrame` | Di panel Kualitas: ubah skala render / batas FPS / hemat baterai / tampilkan FPS → perubahan langsung terlihat; FPS overlay muncul hanya saat "Tampilkan FPS" aktif. |
| F22 | Auto-pause | **Selesai** | `virtual-gamepad.js` — `autoPause()` (`visibilitychange`/`blur`/`pagehide` → lepas semua input `releaseAllInputs()` + simpan & hentikan BGM `AudioManager.saveBgm()`/`stopBgm()`); `auResume()` memutar lagi BGM yang disimpan | Saat bermain, pindah aplikasi / kunci layar → input lepas & BGM berhenti. Kembali ke game lalu sentuh layar sekali → BGM lanjut dari posisi tersimpan (audio TIDAK auto-resume sendiri). **Catatan: hanya input+audio yang dijeda, bukan scene MV.** |
| F23 | Multi-touch + deadzone/sensitivitas/getar | **Selesai** | `virtual-gamepad.js` — tracking `identifier` per jari (`actTouches`, D-Pad tiap arah melacak jarinya sendiri); `deadzone` 0–40%, `sensitivity` 50–150%, `vibrate` 0–100% di `loadSettings()`/`defSettings()` + panel Input | Tekan 2 tombol sekaligus (mis. arah + A) → keduanya bekerja bersamaan. Ubah deadzone/sensitivitas di panel Input → joystick terasa berbeda. Atur getar 0% → tidak ada getar. |
| F24 | Gamepad fisik | **Sebagian** — kode selesai + 5 perbaikan fokus (lihat CONTROL-FOCUS.md), uji jsdom 17/17 lolos, uji perangkat nyata belum ada | `virtual-gamepad.js` — Gamepad API (`physPad`, polling): A(0)=OK, B(1)=Cancel, D-pad/analog, tombol Lari/Skip/Menu; panel menampilkan status `physPadOn`/`physPadNone` | Sambungkan gamepad Bluetooth/USB ke HP → panel menampilkan "Gamepad terhubung: …" → tombol A/B/D-pad menggerakkan game. **Belum pernah diuji dengan gamepad nyata — butuh uji di HP.** |
| G | Standar overlay RPG | **Selesai** | `virtual-gamepad.js` — ukuran tombol 75–135% (dulu 0.7–1.4, clamp `0.75–1.35` di `loadSettings()`), opasitas 20–100%; tombol Lari toggle ketuk (`toggleRun()`, `dashSrc.btn`); Skip tahan / ketuk 2x kunci (`bSkip`); Menu saat dilepas (`sysList` `kind:'release'`, `sendMenu`); mode kidal (`leftHanded`, `pos.sys`); aksen RPG `#e5646e` | Di panel: geser "Ukuran tombol" 75%→135% → tombol membesar/mengecil. Ketuk LARI sekali → lari terkunci sampai diketuk lagi. Tahan SKIP → dialog cepat; ketuk 2x → kunci. Lepas tombol Menu → menu game terbuka. Nyalakan mode kidal → tombol pindah sisi. |

## Hash-pin v22 (dihitung ulang, perintah: `sha256sum` di Linux)

| File | SHA256 baru (huruf besar, seperti di script) | Pin lama |
|---|---|---|
| `shell/www/index.html` | `FFA60931778B48A2F1D2F6A0135ED04F7DE823DB2B4F180CB5808D511C4885F3` | `A7FCC346…` (v21) |
| `shell/www/loader.js` | `9DD6572AA11BD939F7DA3AE37EAF3F7D8CC14B21D1EB8E3D8678FD375763E883` | `F91AD14F…` (v21) |
| `shell/www/watchdog.js` | `07DA896D83925C6171CB23F43494FCA1DC047F40E44ADA4F28F16B041C7A58E2` | `F055E2A9…` (v21) |
| `shell/www/virtual-gamepad.js` | `52A7CFF2914D1FD6C16F718A0136A218F9B420AA6C5A70F8A278CFA987A05D32` | `2C316B0A…` (v21) |
| `shell/www/mobile-init.js` | `45A9206B7BF2758BBEE5CDBB93225B6BD18720834FBB596B2BAD67E151BABC8B` | `56339922…` (v21) |
| `shell/MainActivity.java` | `A5A7D3BAAEFB61F6F8E81EFFCE6714F889F4B1F2E71A59CB3E70626B1939FCE0` | `16D0BD05…` (v21) |
| `shell/www/shell-loader.js` | `A344FE909C4BA68A93D4E90422A53BF634215389CDAB79BFAF27D4376F988A6C` | `5CF36196…` (sudah basi sejak v21) |

Catatan hash:

- `shell-loader.js` **tidak berubah di v22** (tidak ada di `git diff`).
  Pin lamanya sudah tidak cocok dengan file di HEAD (`git show
  HEAD:shell/www/shell-loader.js | sha256sum` = `A344FE90…`), jadi pin
  itu sudah basi sejak v21 — diperbaiki di sini karena kalau tidak,
  `prep-shell.ps1` akan gagal pada file yang tidak disentuh v22.
- Hash **APK** dan hash **backup APK** (`coffin-shell*.apk`,
  `coffin-build16.apk` di `verify-shell.ps1`) **tidak dihitung ulang /
  tidak diubah** — tidak ada APK v22 yang dibangun di VM ini, jadi tidak
  ada yang bisa diverifikasi. `verify-shell.ps1` tetap memakai pin
  backup v18/v19 apa adanya.
- Pin `virtual-gamepad.js` di atas adalah hash SETELAH rebuild panel 2026-12-05 (52A7CFF2…); pin setelah perbaikan fokus kontrol (750A6D33…) dan pin v22 awal (9D919C79…) sudah tidak berlaku.
- `watchdog.js` tidak punya hash-pin di `verify-shell.ps1` (hanya cek isi
  `shell-watchdog` / `SceneManager._scene` / `logDiag`) — pinnya hanya
  ada di `prep-shell.ps1` dan sudah diperbarui.
- Semua pin di atas dihitung dari file working tree final (setelah kode
  dibekukan), bukan dari tebakan.

## File yang berubah di v22 (final, `git status` 2026-12-04)

- Kode (agent Native/Loader/Gamepad, dibekukan): `shell/MainActivity.java`,
  `shell/www/index.html`, `shell/www/loader.js`, `shell/www/mobile-init.js`,
  `shell/www/virtual-gamepad.js`, `shell/www/watchdog.js`.
- Penutup (tugas ini): `README.md`, `shell/scripts/prep-shell.ps1`,
  `shell/scripts/build-shell.ps1`, `shell/scripts/verify-shell.ps1`,
  `SCOPE-V22.md` (baru), `OUT-OF-SCOPE.md` (baru).
- `overlay-mockup.html` (untracked, file panduan) dibiarkan apa adanya.

## Tambahan 2026-12-04 malam: launcher "Rak cerita" + orientasi (lihat LAUNCHER.md)

- Launcher dibangun ulang dari mockup portrait
  (`Mockup_Launcher_Potrait_5_jqef.html`, source of truth): rak cerita,
  sticky-note Game/Save/Ruang kosong, tombol utama `#zip` (pick → play),
  poster 3/4 dengan 2 art bawaan yang sudah di-crop art-only
  (`shell/www/art/art-tv.jpg` 1459×702, `art-portraits.jpg` 527×336).
- Transisi sobekan kertas antar art: art lama terbelah diagonal bergerigi
  (9 segmen, offset tetap), 2 potong terlepas berlawanan arah 750 ms, art
  baru terlihat di baliknya, bingkai bergoyang kecil di akhir; warna tombol
  memudar ke palet art baru 400 ms; pemicu: ketuk, geser kiri/kanan, atau
  otomatis 8 detik (berhenti saat disentuh); reduced-motion → ganti langsung.
  Pin baru: `index.html` 00C43AF0…, `loader.js` D0B1A828…;
  `test-launcher.mjs` 48/48 PASS.
- Orientasi: launcher `PORTRAIT` (tidak bisa landscape), game tetap
  `SENSOR_LANDSCAPE` (switch di `loadGame()` / `showLoader()`).
- Semua perilaku loader v22 dipertahankan (bahasa ikut HP, pengingat
  ekspor + auto-backup, konfirmasi impor, ruang kosong, preview save,
  panduan, update check, lapor masalah, progress, debug).
- Pin SHA256 baru: `index.html` CCEB9452…, `loader.js` 1AF7ED41…,
  `art-tv.jpg` 104C6BD9…, `art-portraits.jpg` 38A06460… (di
  `prep-shell.ps1` + `verify-shell.ps1`; `www` 8 file, `assets/public`
  10 file). `test-launcher.mjs` 40/40 PASS.
- Belum dites di HP: poster + animasi sobek di WebView, rotasi
  portrait↔landscape saat masuk/keluar game, `tones()` di WebView.

## Tambahan 2026-12-05: dua perbaikan dari tes di HP (APK v22 pertama)

- Label fanart di poster salah memakai string tombol ZIP ("Pick ZIP
  file") — sekarang kunci sendiri `pickArt`: "Pasang fanart" / "Pick
  art". Penyebab: `applyLang()` memetakan `data-t="pick"` ke kunci
  `pick` (tombol utama ZIP).
- **Bug serius: tombol "Ganti file game" di panel game tidak berbuat
  apa-apa di HP.** Penyebab di `MainActivity.java`: method bridge
  `ShellBridge.showLoader()` memanggil `showLoader()` polos, yang di
  dalam inner class berarti memanggil dirinya sendiri — rekursi tak
  berujung → `StackOverflowError`, dan panggilan JS gagal diam-diam.
  Diperbaiki jadi `MainActivity.this.showLoader()`; panggilan yang sama
  di dalam `resetGame()` ("Hapus game") juga diperbaiki — tombol itu
  tadinya rusak dengan cara yang sama. `goLoader()` di
  `virtual-gamepad.js` sendiri sudah benar (memanggil
  `CoffinShell.showLoader()`), jadi tidak diubah.
- Pin baru: `loader.js` 467964D1…; `test-launcher.mjs` 50/50 PASS.
  APK perlu di-build ulang (build-release.sh) dan dikirim lagi.

## Tambahan 2026-12-05: Panel Pengaturan di-build ulang dari mockup

- Mockup: `panel-mockup.html` (dari user). Penyebab clipping sisi
  kanan di HP (Test sound, chip "30", "Arrange buttons" terpotong):
  grid kontrol 2 kolom `1fr 1fr` + baris `.gp-row` (label
  min-width 118px + range + output, min-content ~300px) melebihi
  kolom ~239px, tanpa `min-width:0`, lalu `.gp-pbody` (flex,
  min-width:auto) dan panel `overflow:hidden` memotong sisanya.
  Detail lengkap + pemetaan mockup di `PANEL.md`.
- Yang berubah (hanya `shell/www/virtual-gamepad.js`, 596 -> 605
  baris): nav mockup (baris atas portrait / kolom kiri 160px di
  landscape >=560px via media query CSS — `gp-land`/`updateLand()`
  dihapus), grid auto-fit `minmax(min(100%,260px),1fr)`, section
  kartu + `h2`, slider full-width di bawah label, chip
  `aria-pressed` (helper `setPressed()`), status `#gp-msg`.
  Dihapus: duplikat footer `#gp-change-game-foot`/`#gp-close-foot`,
  header `.gp-ph`, tab kiri `.gp-tabs`, tombol kembali `.gp-back`,
  baris "Bahasa ›" — semua diganti nav tab. Semua perilaku v22
  dipertahankan (termasuk `goLoader()` -> `CoffinShell.showLoader()`,
  probe bahasa dinamis, konfirmasi + auto-backup).
- Pin baru: `virtual-gamepad.js`
  52A7CFF2914D1FD6C16F718A0136A218F9B420AA6C5A70F8A278CFA987A05D32
  (di `prep-shell.ps1` + `verify-shell.ps1`).
- Gate baru `tools/gates/test-panel.mjs` 60/60 PASS;
  `test-physpad.mjs` 17/17, `test-launcher.mjs` 50/50;
  `jsdom-gate.mjs` 21/31 dan `smoke-dom.mjs` 20/31 — sama seperti
  baseline sebelum rebuild (keduanya sudah basi sejak v22).
- APK perlu di-build ulang (build-release.sh) dan dikirim lagi;
  konfirmasi visual akhir tetap butuh HP (lihat PANEL.md).
