# Out of Scope v22 — Coffin-Android (shell v22)

Hal-hal yang **sengaja TIDAK diubah** di v22 karena tidak ada di daftar
scope 1–24+G. Bila ada yang terlihat "kurang", periksa dulu daftar ini
sebelum menganggapnya bug v22 — kemungkinan besar memang di luar scope.

## 1. Mode Aksi 3D — tidak dibuat

- Tidak ada tombol **Serang / Lompat / Jongkok / Item / Kamera** dan
  tidak ada mode Aksi 3D apa pun. Overlay v22 adalah **mode RPG saja**,
  sesuai `overlay-mockup.html` (panduan): tombol A primer, B sekunder,
  Lari tersier, Skip/Menu/Pengaturan sistem — itu saja.
- Tidak ada perubahan skema kontrol untuk gameplay aksi; game ini RPG
  Maker MV dan kontrolnya tetap D-pad/joystick + A/B/FF/Lari/Skip/Menu.

## 2. Fitur dari saran sebelumnya yang tidak masuk daftar 1–24+G

- **Terjemahan panel gamepad untuk es/pt-br/vi tidak dibuat** — panel
  untuk bahasa Spanyol/Portugis/Vietnam tetap memakai label English
  (bukan klaim terjemahan panel). Yang diterjemahkan hanya teks game
  (via paket `data-<lang>/`) dan label panel id/en.
- **Audio tidak auto-resume sendiri** — setelah auto-pause, BGM baru
  diputar lagi pada sentuhan pertama (`auResume`); tidak ada pemutaran
  otomatis saat kembali ke aplikasi.
- **Quick Save (slot 99) tidak terlihat di daftar save judul** (slot
  1–20) dan tidak menimpa slot pemain — itu disengaja, bukan bug.
- **"Bersihkan cache" di overlay watchdog hanya menghapus CacheStorage
  web + reload** — cache native WebView TIDAK dibersihkan; overlay
  menjelaskan bahwa itu hanya bisa dilakukan dengan menutup aplikasi
  sepenuhnya.
- **Aksi overlay watchdog (Restart / Bersihkan cache / Instal ulang
  game / Tutup) tidak menghapus save** — save tinggal di localStorage.
- Tidak ada fitur baru lain di luar item 1–24+G (mis. tidak ada
  perekam layar, tidak ada cloud save, tidak ada mod/cheat, tidak ada
  perubahan pada isi game, cerita, atau aset).

## 3. Perubahan di luar file yang tercantum — tidak dilakukan

File yang **boleh** berubah di v22 (dan hanya itu):

- Kode: `shell/MainActivity.java`, `shell/www/index.html`,
  `shell/www/loader.js`, `shell/www/mobile-init.js`,
  `shell/www/virtual-gamepad.js`, `shell/www/watchdog.js`.
- Penutup: `README.md`, `shell/scripts/prep-shell.ps1`,
  `shell/scripts/build-shell.ps1`, `shell/scripts/verify-shell.ps1`,
  `SCOPE-V22.md`, `OUT-OF-SCOPE.md`.

Yang **tidak** diubah:

- `shell/www/shell-loader.js` — tidak berubah di v22 (hash-pin-nya di
  `prep-shell.ps1` memang sudah basi sejak v21 dan diperbaiki sebagai
  koreksi pin, bukan sebagai perubahan file).
- `tools/gates/*` — hanya dijalankan, tidak diedit. Gate jsdom/smoke
  tetap memakai cek-cek lama (9 cek gagal sejak baseline v21) dan
  belum diperbarui untuk v22.
- `tools/gamepad/*`, file build/Gradle lain, `AndroidManifest.xml`,
  `capacitor.config.json`, `keystore*`, ikon mipmap — tidak disentuh.
- `overlay-mockup.html` (untracked, file panduan) — dibiarkan apa adanya.
- Tidak ada file baru selain `SCOPE-V22.md` dan `OUT-OF-SCOPE.md`.

## 4. Hal yang dilaporkan agent kode sebagai tidak diubah

- **Perilaku v21 yang dipertahankan** (tidak diubah di v22): `blockTouch`,
  `auResume`, `reassertZ`, watchdog boot mark, error capture, edit mode
  drag, `setMode` joy/pad, `installLangPatch` (fallback `data-en`),
  credit "Ported by Botchan21".
- **Tidak ada kompilasi Gradle / Android SDK di VM** — tidak ada APK v22
  yang dibangun; `MainActivity.java` belum terbukti terkompilasi.
- **Tidak ada pengujian di perangkat nyata** — tidak ada uji gamepad
  fisik, uji dengar volume, atau uji instalasi di HP untuk v22.
- **Tidak ada perubahan pada game itu sendiri** — tidak ada perubahan
  data, skrip game, terjemahan dialog, atau aset; v22 hanya mengubah
  shell Android + loader + overlay kontrol.
- **Tidak ada push ke GitHub, tidak ada PR** — semua perubahan v22 hanya
  ada sebagai working tree di branch lokal `v22-scope`.
