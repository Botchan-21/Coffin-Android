# Fokus Kontrol + Gamepad Fisik — v22

Audit + perbaikan terfokus pada kontrol virtual dan gamepad fisik, di atas
v22-scope. Semua perubahan hanya di `shell/www/virtual-gamepad.js` (+ hash-pin
di `shell/scripts/prep-shell.ps1` / `verify-shell.ps1` yang dihitung ulang)
dan dokumen ini + `tools/gates/test-physpad.mjs`. Tidak ada push ke GitHub.

## 1. Mapping gamepad fisik (standar, Xbox / PS / 8BitDo)

| Input fisik | Aksi di game |
|---|---|
| A / Cross (0) | OK / Konfirmasi (Z) |
| B / Circle (1) | Cancel / Batal (X, = Menu di RPG Maker MV) |
| X / Square (2), RB (5), RT (7) | FF / Maju cepat (tahan) |
| Y / Triangle (3), LB (4), LT (6) | Lari (tahan) |
| D-pad (12–15) | Gerak 4 arah |
| Analog kiri | Gerak 4 arah (sumbu dominan, anti zig-zag) |
| Analog kiri didorong ≥80% | Lari, kembali jalan di bawah 65% (hysteresis) |
| Start (9) | Menu — aktif saat tombol **dilepas** |
| Select / Back (8) | Pengaturan overlay — aktif saat tombol **dilepas** |

Catatan: tombol 10/11 (klik stick) sengaja tidak dipetakan. Tidak ada
remapping tombol di v22 — itu di luar scope yang diminta pengguna.

## 2. Bug yang ditemukan di kode v22 awal — dan perbaikannya

Semua di `shell/www/virtual-gamepad.js`, fungsi `physPoll()` /
`physStart()` / `physStop()` / `pr()` / `rel()` / `releaseAllInputs()`.

1. **Tombol nyangkut saat gamepad putus.** Handler `gamepaddisconnected`
   dan `physPoll()` saat pad hilang hanya mereset flag, tanpa melepas
   tombol yang sedang ditahan — `Input._currentState` tetap `true`,
   karakter jalan terus. Perbaikan: `physReleaseAll()` (memanggil
   `releaseAllInputs()` + mereset state fisik) dipanggil di kedua jalur itu.
2. **Analog vs D-pad saling mematikan.** Analog dan D-pad sama-sama
   memanggil `pr()`/`rel()` untuk arah yang sama lewat satu flag `act[]`.
   Tahan analog ke atas, tekan D-pad kiri, lalu lepas D-pad → arah atas
   ikut lepas padahal analog masih ditahan. Perbaikan: kedua sumber
   digabung jadi satu arah yang diinginkan (D-pad menang bila ditekan),
   baru diterapkan sebagai satu diff.
3. **Deadzone analog hardcode 0.25, sensitivitas diabaikan.** Padahal
   panel sudah punya pengaturan deadzone 0–40% dan sensitivitas 50–150%
   untuk joystick virtual. Perbaikan: analog fisik memakai
   `settings.deadzone` / `settings.sensitivity` yang sama.
4. **Lari analog tanpa hysteresis.** Ambang lari dulu `mag >= 0.8`
   mentah — di sekitar 0.8 lari berkedip hidup-mati. Perbaikan: pakai
   `runNext()` yang sama dengan joystick virtual (masuk 0.80, keluar 0.65).
5. **Arah fisik memicu dash double-tap D-pad virtual.** `pr()` arah
   dari gamepad ikut logika `lastTap` D-pad virtual. Perbaikan: flag
   `physApplying` — saat `physPoll()` menerapkan arah, logika double-tap
   di `pr()`/`rel()` dilewati.
6. **Polling input ikut FPS cap.** `physPoll()` dijadwalkan lewat
   `requestAnimationFrame`, yang dibungkus mobile-init.js untuk FPS cap 30
   — polling jadi 30 Hz saat hemat baterai. Perbaikan: polling pakai
   `setInterval(physPoll, 16)` (~60 Hz, independen dari cap FPS).
7. **Start aktif saat ditekan, Select belum dipetakan.** Sesuai aturan
   mockup (tombol sistem aktif saat dilepas), Start kini aktif saat
   dilepas; Select (8) dipetakan ke Pengaturan overlay, juga saat dilepas.

## 3. Kontrol virtual — hasil audit (tidak ada bug baru ditemukan)

- Multi-touch per jari: D-pad tiap arah melacak `identifier` jarinya
  sendiri (`mk()`), klaster aksi memakai hit-test pusat-terdekat +7dp dan
  jempol boleh meluncur antar tombol aksi tanpa diangkat.
- Lari: ketuk tombol LARI untuk kunci; joystick >80% / D-pad double-tap
  tetap sebagai alternatif. Skip: tahan, ketuk 2x untuk kunci.
- Tombol sistem (Menu, Pengaturan, Skip) aktif saat dilepas.
- Semua kunci (lari/skip/arah) dilepas saat Pause, blur, atau
  `visibilitychange` (`releaseAllInputs()` via `autoPause()`).
- Ukuran tombol 75–135%, opasitas 20–100%, getar 0–100%, mode kidal,
  reset tata letak — sudah ada di v22.

## 4. Verifikasi yang sudah dilakukan (bukan di HP)

- `node --check shell/www/virtual-gamepad.js` — lolos.
- `tools/gates/test-physpad.mjs` (jsdom, mock `navigator.getGamepads`) —
  **17/17 lolos**: A tekan/lepas, deadzone 40% (mag 0.3 diblokir, 0.5
  jalan), hysteresis lari (0.85 lari, 0.70 tetap lari, 0.60 jalan),
  konflik analog vs D-pad, putus saat tahan A+atas (semua lepas),
  Select ditekan belum buka panel / dilepas buka panel.
  Jalankan dari `tools/gates/`: `node test-physpad.mjs`.
- Gate lama: jsdom-gate 21/31, smoke-dom 20/31 — sama seperti v22 final,
  tidak ada regresi baru (11 cek gagal yang sama, gate usang).

## 5. Yang MASIH harus diuji di HP (belum bisa di VM)

Bangun APK v22 di PC Windows dulu, lalu:

1. **Pairing:** Xbox Wireless (Bluetooth), DualSense PS5 (Bluetooth +
   USB OTG), 8BitDo (mode X-input; coba juga D-input dan Switch bila
   ada). Periksa panel menampilkan "Gamepad terhubung: …".
2. **Tiap tombol:** A/B/X/Y, LB/RB, LT/RT, Start, Select, D-pad,
   analog kiri. Periksa tidak ada tombol yang tertukar di tiap
   gamepad (khususnya 8BitDo mode Switch: mapping bisa berbeda).
3. **Tahan + putus:** tahan arah + A, matikan gamepad / putuskan
   Bluetooth di tengah jalan — karakter harus berhenti, tidak nyangkut.
4. **Analog + D-pad bersamaan:** tahan analog atas, tekan-lepas D-pad
   kiri — harus kembali ke atas, bukan berhenti.
5. **Deadzone:** atur deadzone 40% di panel Input, gerakkan analog
   sedikit — karakter tidak boleh bergerak sendiri (drift).
6. **FPS cap 30 + gamepad:** nyalakan Hemat baterai, main dengan
   gamepad — input harus tetap responsif (polling kini independen).
7. **WebView:** catat versi Android System WebView di HP uji — Gamepad
   API di WebView butuh Chrome/WebView modern; bila gamepad tidak
   terdeteksi sama sekali di HP lama, itu batas WebView, bukan bug mapping.
8. **Baterai/latensi:** main 15 menit dengan gamepad, periksa tidak ada
   input ganda (A terpencet dua kali) atau delay yang terasa.

## 6. Hash-pin yang diperbarui

`shell/www/virtual-gamepad.js` berubah oleh perbaikan ini, jadi pin
SHA256 dihitung ulang (`sha256sum`):
`750A6D33CD128F5BD48CA63EEE96799C83EF490C84F7CFB96DD441756F64513F`
— diperbarui di `shell/scripts/prep-shell.ps1`, `verify-shell.ps1`,
dan tabel hash di `SCOPE-V22.md`. Pin v22 awal (`9D919C79…`) tidak
berlaku lagi.
