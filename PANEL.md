# Panel Pengaturan v22 — rebuild dari mockup

Sumber: `panel-mockup.html` (file mockup dari user, 2026-12-05).
File yang diubah: `shell/www/virtual-gamepad.js` saja
(605 baris; tadinya 596). `MainActivity.java`, `loader.js`, dan
`index.html` TIDAK disentuh. APK masih perlu di-build ulang
(parent agent) — APK di HP saat ini masih panel lama.

## Yang diperbaiki: clipping sisi kanan di HP

Di screenshot tes HP, sisi kanan panel terpotong: tombol "Test sound",
chip "30" (FPS cap), dan tombol "Arrange buttons" keluar dari panel.

### Akar masalah (dari CSS lama)

1. Tampilan kontrol di landscape adalah grid 2 kolom
   (`#gp-v-kontrol`, `display:grid` dari `showView()` +
   `.gp-land #gp-v-kontrol{grid-template-columns:1fr 1fr}`),
   tetapi item grid punya `min-width:auto` bawaan — item tidak mau
   mengecil di bawah min-content-nya.
2. Baris `.gp-row` (label `min-width:118px` + range input yang lebar
   intrinsiknya ~129px + output `min-width:44px`) punya min-content
   ~300px, sementara tiap kolom grid di panel 680px hanya ~239px.
   Kolom dipaksa melebar, grid total melampaui badan panel.
3. `.gp-pbody` adalah flex item dengan `min-width:auto`, jadi ikut
   tidak mau mengecil; `.gp-panel.gp-land` punya `overflow:hidden`
   (bukan scroll) + lebar tetap 680px — kelebihan konten terpotong
   di tepi kanan panel, persis seperti di screenshot.
4. Tidak ada `min-width:0` di mana pun, dan range input tidak punya
   `min-width:0`.

### Perbaikan (dari mockup)

- Grid kontrol: `repeat(auto-fit,minmax(min(100%,260px),1fr))` —
  kolom runtuh jadi satu bila badan panel sempit.
- `min-width:0` di `.gp-pbody`, `.gp-grid`, `.gp-sec`, chip, dan
  input; `.gp-pbody` + `.gp-panel` punya `overflow-x:hidden`
  (scroll hanya vertikal).
- Slider memakai struktur label mockup: `grid 1fr/auto`, range
  `grid-column:1/-1; width:100%` di bawah label — tidak ada lagi
  label `min-width:118px` yang berebut lebar dengan slider.
- Panel: `max-width:min(860px,94vw)`, `height:min(520px,88vh)`
  (angka mockup; tadinya lebar tetap 680px di landscape).
- Nav portrait/landscape murni media query CSS
  `@media (orientation:landscape) and (min-width:560px)` — nav jadi
  kolom kiri 160px; class `gp-land` dari JS dan `updateLand()`
  dihapus.

## Pemetaan mockup -> panel nyata

| Mockup | Panel nyata |
|---|---|
| `.panel` | `.gp-panel` (tetap `position:fixed`, tetap ada aturan literal `.gp-panel{` dengan `touch-action:pan-y` + `overflow-y:auto` untuk gate lama) |
| `nav` + tab `[aria-selected]` | `.gp-nav` + `.gp-tab[data-view]`; `aria-selected` + class `on` sama-sama di-toggle `showView()` |
| `.body` | `.gp-pbody` |
| `.grid` + `section` + `h2` | `#gp-v-kontrol.gp-grid` + `section.gp-sec` + `h2` (teks dari `[data-pl]`, jadi ikut PANEL_LANG id/en) |
| `.chips` + `.chip[aria-pressed]` | `.gp-chips` + `button.gp-chip`; state lewat `setPressed()` (aria-pressed + class `on`) |
| `label` + `output` + range | `label.gp-lab` (id slider/output tidak berubah) |
| `.big` / `.big.go` | `.gp-sbtn` / `.gp-sbtn.go`; `.gp-sbtn.ghost` dipertahankan untuk tombol sekunder |
| `.row` (Reset + Arrange) | `.gp-row2` |
| `.lg` + `::after "in use"/"soon"` | `.gp-lang` + `<span class="gp-tag">` eksplisit — lihat "Konflik" di bawah |
| `input[type=search]#q` | `#gp-lang-search` (`type="search"`) |
| `#msg` | `#gp-msg` (baru; status Quick Save & Tes suara juga dicerminkan ke sini) |

## Yang dipertahankan (semua perilaku v22)

- Tab Settings/Language/Game + Close (nav; Close juga ada di tab Game
  sebagai `#gp-close-game`).
- Mode gerak Joystick/D-Pad + hint; chip visibilitas tombol
  (All/Move/A/B/FF) + Transparansi + Ukuran tombol; Edit/Arrange
  (drag tombol) + Reset layout + modal konfirmasi.
- Display Letterbox/Stretch/Crop + Ignore notch + hint.
- Suara BGM/SE/ME + Tes suara.
- Kualitas: render scale 0.75x/1x, FPS cap 30/60, Battery saver,
  Show FPS (+ overlay FPS).
- Input: deadzone/sensitivitas/getar + Left-handed + status
  gamepad fisik (`#gp-physpad`).
- Bahasa: search, Automatic (follow device), 5 bahasa; ES/PT-BR/VI
  tetap "soon"/nonaktif sampai probe `data-<lang>/System.json`
  menemukannya (dinamis via `probeLangs`/`renderLangs`); ganti bahasa
  selalu lewat modal konfirmasi + auto-backup dulu.
- Game: Quick Save/Load (+konfirmasi Load), Change game file tetap
  memanggil `goLoader()` -> `CoffinShell.showLoader()` (perbaikan
  rekursi 2026-12-05 tidak disentuh), info versi `#gp-ver-info`.
- Buka/tutup via tombol gear, Start/Menu (gamepad fisik), Close;
  watchdog/`gp-boot`/`gp-last-error`; ekspor `window.__gp22test`
  tidak berubah; semua kunci localStorage sama; engine input,
  `physPoll`, dan hook RPG Maker tidak disentuh.

## Yang dihapus (sengaja, diganti nav)

- Duplikat footer portrait `#gp-change-game-foot` dan
  `#gp-close-foot` — tombol yang sama sudah ada sekali di tab Game
  (`#gp-change-game`, `#gp-close-game`); footer tidak ada di mockup.
- Header portrait `.gp-ph` (judul + tombol X) dan tab kiri
  `.gp-tabs` — diganti satu nav mockup (baris atas di portrait,
  kolom kiri di landscape).
- Tombol kembali Bahasa `.gp-back` dan baris "Bahasa ›"
  (`#gp-nav-lang`) — nav tab selalu terlihat, jadi tidak perlu.
- Gate lama (jsdom-gate/smoke-dom) tidak pernah memakai ID-ID di
  atas; `test-panel.mjs` yang baru menguji tombol tunggalnya.

## Konflik mockup vs perilaku (perilaku menang)

1. **Badge bahasa.** Mockup memakai `::after{content:"in use"/"soon"}`
   (teks Inggris hardcode). Panel nyata memakai `<span class="gp-tag">`
   eksplisit berisi `pl('inUse')`/`pl('soon')` ("dipakai"/"segera" saat
   panel berbahasa Indonesia) — jadi label tetap mengikuti bahasa
   panel, bukan hardcode Inggris.
2. **Bahasa nonaktif.** Mockup men-disable ES/PT-BR/VI secara statis
   (`disabled`). Panel nyata men-disable secara dinamis dari hasil
   probe: bila paket bahasa terpasang, barisnya aktif dan bisa dipilih.
3. **Judul section.** Mockup menulis "Movement"; panel memakai string
   PANEL_LANG yang ada ("Movement mode" / "Mode gerak") supaya tidak
   ada string baru yang belum diterjemahkan.
4. **Status `#msg`.** Mockup hanya punya satu baris status panel.
   Panel nyata mempertahankannya sebagai `#gp-msg`, tapi status
   per-section (`#gp-qs-status`, `#gp-sound-status`) tetap ada dan
   isinya dicerminkan ke `#gp-msg`.

## Tes

- Baru: `tools/gates/test-panel.mjs` — **60/60 lolos** (tab, chip,
  slider+output, search, soon nonaktif, Change game file ->
  mock `CoffinShell.showLoader`, edit mode, reset, FPS overlay,
  aturan CSS anti-clip).
- `test-physpad.mjs` 17/17, `test-launcher.mjs` 50/50.
- `jsdom-gate.mjs` 21/31 dan `smoke-dom.mjs` 20/31 — SAMA seperti
  baseline sebelum rebuild (keduanya sudah basi sejak v22: mereka
  mengharapkan label v12, `#lang-btn`, dan `#gp-boot` yang memang
  disembunyikan; bukan regresi dari rebuild ini).

## Yang masih butuh HP (tidak bisa diverifikasi di jsdom)

- Tampilan nyata: apakah "Test sound", chip "30", dan "Arrange
  buttons" sekarang muat penuh di layar Infinix (landscape); apakah
  grid runtuh jadi 1 kolom dengan benar di portrait; apakah media
  query `(orientation:landscape) and (min-width:560px)` memindahkan
  nav ke kolom kiri di WebView (jsdom tidak mengevaluasi media
  query — hanya keberadaan aturannya yang dites).
- Sentuhan nyata: scroll vertikal badan panel dengan jari (bindTap
  vs scroll), drag tombol di edit mode, dan apakah tombol-tombol
  panel mudah disentuh di ukuran barunya.
- Perilaku yang tidak berubah tapi tetap layak dicek ulang di HP:
  ganti bahasa (konfirmasi + auto-backup), Quick Save/Load,
  Change game file -> kembali ke launcher.

## Cara tes di HP (setelah APK baru di-build)

1. Pasang APK baru, buka game, buka panel (gear).
2. Landscape: gulir ke bawah — semua section harus terlihat penuh
   tanpa ada yang terpotong di kanan (cek "Test sound", "30",
   "Arrange buttons"); nav harus jadi kolom kiri.
3. Nav bar atas (portrait) tidak bisa dicapai di dalam game — game
   memaksa landscape — jadi yang dites adalah nav kolom kiri di
   landscape (langkah 2).
4. Ganti tab, ubah slider, ganti bahasa ke Indonesia (konfirmasi
   muncul), kembali ke Settings — semua harus tetap bekerja.
