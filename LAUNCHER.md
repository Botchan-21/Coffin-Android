# Launcher v22 — "Rak cerita" (portrait)

Source of truth: `workspace/user/files/Mockup_Launcher_Potrait_5_jqef.html`
(disimpan juga sebagai referensi di chat; mockup overlay gamepad lama ada di
`overlay-mockup.html`). Launcher dibangun ulang dari mockup itu — bukan
sekadar ganti warna: struktur, class, dan perilaku mockup dipertahankan,
lalu semua perilaku loader v22 dipasang di atasnya.

## Yang berubah vs loader lama

| Sebelum (v21) | Sesudah (v22 launcher) |
|---|---|
| Kartu gelap landscape, Arial | Rak cerita portrait, Georgia serif, kertas `--paper` / tinta `--ink`, max-width 420px |
| Status game/save/ruang kosong di 3 kotak | Dua sticky-note miring (Game / Save) + satu note lebar (Ruang kosong) |
| Tombol "Pilih file ZIP" + "Mainkan" terpisah | Satu tombol utama `#zip`: "Pilih file ZIP" kalau belum ada game, jadi "Mainkan" kalau game terpasang |
| Tanpa poster | Poster 3/4 miring −1.2°, tepi sobek, 2 art bawaan + fanart pilihan pemain |
| Tanpa panduan/lapor di launcher | Tab Panduan + Laporkan masalah, banner update, what's-new, progress bar, modal — semua dalam bahasa kertas mockup |

## Poster & dua art

- `shell/www/art/art-tv.jpg` (1459×702) — crop dari screenshot TV
  (Andy & Leyley di sofa). Hanya frame art-nya; kotak dialog "TV: Some of
  you maaaaay…" dan margin hitam di bawah **dibuang**.
- `shell/www/art/art-portraits.jpg` (527×336) — crop dari screenshot
  potret (Andrew & Ashley). Hanya kedua frame potret; mata-mata merah
  melayang dan kotak dialog Ashley **dibuang**.
- Poster default: art TV. Ketuk poster (atau Enter/Space saat fokus) untuk
  ganti art. "Pasang fanart" memilih gambar sendiri dari HP — gambar itu
  ikut dalam siklus ketukan berikutnya.
- Art landscape di poster portrait: `object-fit: contain` (bukan `cover`
  seperti mockup) supaya wajah tidak terpotong tepi poster; area kosong
  jadi bingkai `#3a3430` seperti passe-partout. Ini satu-satunya
  penyimpangan sengaja dari mockup — dicatat di sini, bukan disembunyikan.
- Aksen `--a`/`--b` diambil dari art yang sedang tampil (`tones()`,
  fungsi mockup sendiri, dipanggil saat art dimuat). Kalau canvas tidak
  tersedia, aksen kembali ke default mockup.
- Kalau gambar gagal dimuat, SVG ngengat mockup tampil sebagai fallback.

## Transisi sobekan kertas

Pemicu ganti art (semuanya menjalankan sobekan yang sama):

- **Ketuk poster** (atau Enter/Space saat fokus) → art berikut.
- **Geser poster ke samping** (min. 50 px, dominan horizontal):
  geser kiri → art berikut, geser kanan → art sebelumnya. Geser kecil
  bukan swipe, tidak ganti art.
- **Otomatis tiap 8 detik** (`startAutoplay()` / `stopAutoplay()`).
  Berhenti begitu pemain menyentuh poster — ketuk, geser, atau pilih
  fanart — dan tidak jalan lagi di sesi itu. Diam juga saat tab tidak
  terlihat (`document.hidden`).

Saat ganti art:

1. Art baru dimasukkan ke `#img` **di balik** art lama.
2. Art lama terbelah jadi dua potong sepanjang garis sobek diagonal
   bergerigi (dari kanan-atas ke kiri-bawah, 9 segmen, offset tetap —
   bukan acak — supaya hasilnya sama di setiap HP). Potongan dibuat di
   `loader.js` (`jaggedClip()` + `transitionToArt()`).
3. Potong atas meluncur ke kanan-atas (+14% / −16%, putar +5°), potong
   bawah ke kiri-bawah (−14% / +16°, putar −5°), keduanya memudar selama
   **750 ms**; tepi sobek diberi `drop-shadow` supaya terasa seperti kertas.
4. Setelah 800 ms potongan dihapus dari DOM (`tearing` flag mencegah
   ketukan bertumpuk menumpuk potongan), lalu **bingkai poster bergoyang
   kecil** sekali (`.wobble`, keyframe 300 ms dari basis −1,2°) dan kembali.
5. **Warna tombol ikut memudar ke palet art baru dalam 400 ms**
   (`.main`/`.tab`/`#msg`/`#bar`/`#btn-debug`/`.note::before` punya
   `transition` 400 ms; `tones()` mengganti `--a`/`--b` saat art baru
   dimuat, jadi tidak loncat).
6. Kalau HP disetel "reduced motion", ganti art langsung tanpa animasi.
   Fanart pilihan pemain ikut dalam siklus (di ujung daftar), bukan
   dibuang setelah sekali putaran.
## Orientasi: launcher portrait, game landscape

- `MainActivity.onCreate()`: `SCREEN_ORIENTATION_PORTRAIT` — launcher
  tidak bisa landscape.
- `loadGame()`: `SCREEN_ORIENTATION_SENSOR_LANDSCAPE` sebelum
  `setServerBasePath` — game tetap landscape 1920×1080, panel & gamepad
  tidak berubah.
- `showLoader()`: kembali ke `PORTRAIT` sebelum `setServerAssetPath`.
- Manifest tidak mengunci orientasi; runtime request adalah satu-satunya
  titik kontrol. `prep-shell.ps1` memeriksa kedua konstanta itu ada di
  `MainActivity.java`.

## Yang dipertahankan dari loader v22 (tidak ada yang hilang)

Bahasa awal ikut HP (fallback EN, bukan ID), kunci `tcoaal-lang` yang sama
dengan gamepad; pengingat ekspor + auto-backup sebelum ganti ZIP;
konfirmasi impor; info ruang kosong (~1,1 GB); preview save (slot,
playtime, map, tanggal); panduan ZIP; cek update GitHub + changelog;
lapor masalah (diagnostik saja, tanpa file game); progress install;
debug toggle. Semua string tetap ID/EN via `[data-t]` mockup.

## File

- `shell/www/index.html` — mockup + hook v22 (`#poster`, `#img`,
  `#art-name`, `#gs`, `#save-info`, `#space-info`, `#progress/#bar`,
  `#zip`, `#btn-remove`, panel panduan/lapor, modal).
- `shell/www/loader.js` — logika v22 di atas DOM mockup; `showArt()`,
  `cycleArt()`, `transitionToArt()`, `jaggedClip()`, `tones()`.
- `shell/www/art/art-tv.jpg`, `art-portraits.jpg` — art bawaan (total
  ~171 KB di APK).
- `shell/scripts/prep-shell.ps1` — `www` sekarang 8 file (6 shell + 2
  art), pin SHA256 baru untuk `index.html`/`loader.js`/kedua art, cek
  mockup (`[data-l]`, `#poster`, `#zip`, referensi art) + cek orientasi.
- `shell/scripts/verify-shell.ps1` — `assets/public` sekarang 10 file
  (8 shell + 2 art), pin art diperiksa; `art/` lolos larangan aset game
  (larangan hanya `data|img|audio|js`).

## Uji

- `tools/gates/test-launcher.mjs` — **48/48 PASS** (jsdom, mock
  `CoffinShell`): bahasa ID/EN, tombol pick-vs-play, siklus poster,
  transisi sobek (2 potong muncul → dibersihkan), preview save, modal
  ekspor, debug, progress, panduan, laporan.
- Simulasi gambar transisi (tengah animasi, PIL) dicek visual — geometri
  sobekan benar; rendering akhir (clip-path + transisi di WebView)
  **harus dicek di HP**.
- Belum dites di HP: tampilan poster di layar Infinix, animasi sobek di
  WebView nyata, rotasi saat masuk/keluar game (portrait ↔ landscape),
  dan `tones()` di WebView (canvas `getImageData` same-origin).

## Catatan

- APK tetap "asset-free" dalam arti tidak berisi file game; dua art
  launcher adalah satu-satunya gambar di `assets/public`.
- Jangan push sebelum user bilang OK (aturan yang sama seperti v22).
