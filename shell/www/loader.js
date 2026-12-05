/* Coffin Shell v22 - loader UI (index.html). Pure JS, no engine dependency.
 * Talks to the native side through window.CoffinShell (added by MainActivity
 * with addJavascriptInterface). Degrades gracefully when opened outside the
 * app (CoffinShell absent): shows a notice instead of crashing.
 *
 * v18: the game is served by Bridge.setServerBasePath at origin https://localhost/
 * (same as the loader & build 16) -> localStorage is shared, build 16 saves
 * are readable without migration. The loader shows the number of save slots found
 * + save export/import buttons + a debug toggle (chrome://inspect).
 *
 * v19: the language switch is made CLEARLY visible — two large
 * "Indonesia" / "English" buttons above the card (replacing the small "EN"
 * button from v18 that was easy to miss). All UI strings (status, save info, all
 * buttons, notes, messages) follow the selected language, without a reload.
 * The language is stored in localStorage under the key 'tcoaal-lang' (default 'id') —
 * the SAME key the gamepad reads on the game page, so the switch in the loader
 * and the switch in the game (EN/ID button on the title) are a single source of truth:
 * changing the language in the loader means the game uses that language too.
 *
 * v22 launcher redesign (this file + index.html): the launcher UI is the
 * portrait mockup (Mockup_Launcher_Potrait_5_jqef.html) as source of truth
 * — "Rak cerita" shelf, torn-paper notes, fanart poster. All v22 loader
 * behaviour below is preserved and re-wired onto the mockup's DOM
 * ([data-t] strings, [data-l] language buttons, #zip main button that
 * becomes "Jalankan game" when a game is installed, #poster fanart).
 * Launcher is portrait-only; the game stays landscape (MainActivity
 * switches orientation in loadGame()/showLoader()).
 *
 * v22 (this file only):
 * - (1) shows the free space needed before installing, from getStatus()
 *   freeBytes/requiredBytesEstimate when the native side provides them,
 *   otherwise a static ~1.1 GB figure (game ~590 MB + ZIP ~535 MB).
 * - (4) reminds the player to export saves before picking a new ZIP, and
 *   asks for confirmation (naming old vs imported slot counts) before an
 *   import overwrites existing saves. No silent overwrite anymore.
 * - (5) first-run language follows the phone (navigator.language:
 *   id/en/es/pt-br/vi, anything else -> en, NOT id), synced to native via
 *   CoffinShell.setUiLang() when present. A manual choice is never overridden.
 *   Strings exist only for id/en, so other languages fall back to English.
 * - (9) in-app Guide panel: correct ZIP structure, how to make a correct ZIP
 *   on PC (7-Zip, forward slashes, no PowerShell Compress-Archive), size /
 *   free space, and what to do on an index.html error.
 * - (13) in-app shell update check against GitHub Releases (short timeout,
 *   silent failure offline, never blocks the loader, never auto-installs);
 *   shows a short changelog the first time a new shell version is opened
 *   (compared against localStorage 'tcoaal-last-seen-shell') and states the
 *   installed shell/gamepad versions honestly.
 * - (16) "Report an issue" button: builds a diagnostics text (shell/gamepad
 *   versions, device info, install status, gp-boot/gp-last-error/__shellDiag
 *   when available) with NO game files, copyable, plus a link to open a new
 *   GitHub Issue. Nothing is sent automatically.
 * - (18) auto-backup of saves to localStorage ('tcoaal-autobackup', same
 *   format as a manual export + timestamp) before picking a new ZIP and
 *   before opening an update link — only when at least 1 save exists, never
 *   overwriting a valid backup with an empty snapshot.
 * - (19) save preview: per-slot playtime, title/map id and timestamp when
 *   readable from the save JSON, otherwise "time not available"; corrupt
 *   slots never crash the loader. */
(function () {
  'use strict';

  var STR = {
    id: {
      title: 'Rak cerita',
      pickArt: 'Pasang fanart',
      gl: 'Game',
      sl: 'Save',
      space: 'Ruang kosong',
      update: 'Update',
      artHint: 'Ketuk poster untuk ganti art',
      artTv: 'TV — Andy & Leyley',
      artPortraits: 'Potret — Andrew & Ashley',
      artCustom: 'Fanart pilihanmu',
      checking: 'Memeriksa...',
      noGame: 'Belum ada game terpasang.',
      installed: 'Game terpasang:',
      zip: 'File ZIP',
      size: 'Ukuran',
      files: 'file',
      version: 'Versi gamepad',
      shellVer: 'Versi shell',
      pick: 'Pilih file ZIP',
      play: 'Mainkan',
      remove: 'Hapus game',
      note: 'Pilih file ZIP game, lalu run game. ZIP dihapus dari HP setelah install berhasil (copy di laptop tetap ada).',
      noShell: 'CoffinShell tidak tersedia (halaman ini dibuka di luar aplikasi).',
      cancelled: 'Pemilihan file dibatalkan.',
      installing: 'Memasang game...',
      loading: 'Game terpasang, memuat...',
      confirmRemove: 'Hapus game yang terpasang? (Save tetap ada.)',
      saves: 'Save ditemukan',
      savesNone: 'Tidak ada save di HP ini.',
      savesSlots: 'slot',
      exportSave: 'Ekspor save',
      importSave: 'Impor save',
      exportPick: 'Pilih lokasi untuk menyimpan file save…',
      importPick: 'Pilih file save yang mau diimpor…',
      exportOk: 'Save diekspor. Simpan file itu — bisa diimpor lagi setelah install ulang aplikasi.',
      exportFail: 'Gagal mengekspor save.',
      importOk: 'Save diimpor.',
      importNone: 'Tidak ada file save yang dipilih.',
      importFail: 'Gagal mengimpor save.',
      debugOn: 'Debug: ON (chrome://inspect)',
      debugOff: 'Debug: OFF',
      debugNote: 'Debug diubah. Tutup total aplikasi lalu buka lagi.',
      langLabel: 'Bahasa',
      /* v22: free space before install (item 1) */
      spaceNeed: 'Butuh ~{need} ruang kosong untuk instalasi (termasuk ZIP ~535 MB + hasil ekstrak ~590 MB). Tersedia: {free}.',
      spaceLow: 'Ruang kosong kurang — kosongkan ruang dulu sebelum memasang game.',
      spaceStatic: 'Ruang kosong yang dibutuhkan: minimal ~1,1 GB saat instalasi (game ~590 MB + ZIP ~535 MB).',
      /* v22: export reminder + import confirm (item 4) */
      pickSaveWarn: 'Kamu punya {n} slot save di HP ini. Ekspor save dulu sebelum ganti ZIP game? Kalau instalasi gagal, save lama bisa hilang.',
      continueBtn: 'Lanjutkan',
      exportFirst: 'Ekspor dulu',
      cancelBtn: 'Batal',
      importConfirm: 'Impor akan menimpa {old} slot save lama dengan {n} slot dari file impor. Save lama yang tertimpa tidak bisa dikembalikan (kecuali ada auto-backup). Lanjutkan?',
      /* v22: guide (item 9) */
      guideBtn: 'Panduan',
      guideTitle: 'Cara pasang game',
      guideClose: 'Tutup',
      guideZipTitle: '1. Struktur ZIP yang benar',
      guideZipBody: 'Di dalam ZIP harus ada index.html di folder paling atas (root), beserta folder js/, data/, data-en/, dan data-id/. Jangan membungkus semuanya dalam satu folder tambahan.',
      guideMakeTitle: '2. Cara membuat ZIP yang benar (di PC)',
      guideMakeBody: 'Pakai 7-Zip (klik kanan file game -> 7-Zip -> Add to archive…, format ZIP). Pastikan jalur di dalam ZIP memakai garis miring (/) bukan backslash (\\). JANGAN pakai PowerShell Compress-Archive atau .NET ZipFile — keduanya menyimpan backslash dan game bisa gagal dimuat.',
      guideSpaceTitle: '3. Ukuran & ruang kosong',
      guideSpaceBody: 'Game ~590 MB, ZIP ~535 MB. Sediakan ruang kosong minimal ~1,1 GB saat instalasi (ZIP + salinan + hasil ekstrak). ZIP dihapus dari HP setelah instalasi berhasil.',
      guideErrTitle: '4. Kalau muncul error index.html',
      guideErrBody: 'Biasanya ZIP salah struktur: pastikan index.html ada di root ZIP, bukan di dalam subfolder. Buat ulang ZIP dari ISI folder game (pilih semua file di dalam folder, bukan foldernya), lalu coba lagi.',
      /* v22: update check (item 13) */
      updateAvail: 'Update tersedia: {v} — {notes}',
      updateCompat: 'Terpasang: shell {shell}, gamepad {game}. ZIP game harus dibuat untuk shell ini (data-en/data-id).',
      updateView: 'Lihat di GitHub',
      updateLater: 'Nanti',
      updateNew: 'Baru di {v}: {notes}',
      updateDismiss: 'Tutup',
      /* v22: report an issue (item 16) */
      reportBtn: 'Laporkan masalah',
      reportTitle: 'Laporkan masalah',
      reportNote: 'Teks di bawah ini berisi info teknis (versi, perangkat, status instalasi) — TIDAK berisi file game atau isi save. Salin lalu tempel di GitHub Issues.',
      reportCopy: 'Salin',
      reportCopied: 'Disalin.',
      reportCopyFail: 'Gagal menyalin — salin manual dari kotak teks.',
      reportOpen: 'Buka GitHub Issues',
      reportClose: 'Tutup',
      unknown: 'tidak diketahui',
      yes: 'ya',
      no: 'tidak',
      reportInstalled: 'Game terpasang',
      reportLang: 'Bahasa',
      reportScreen: 'Layar',
      reportFree: 'Ruang kosong',
      reportSaves: 'Save',
      reportNoGameFiles: 'Catatan: teks ini TIDAK berisi file game atau isi save.',
      /* v22: auto-backup (item 18) */
      autoBackupOk: 'Auto-backup save dibuat ({time}). Disimpan di HP ini saja (bukan cloud).',
      /* v22: save preview (item 19) */
      savePlaytime: '{h}j {m}m',
      saveMap: 'Map {id}',
      saveNoTime: 'waktu tidak tersedia',
      saveUnreadable: 'tidak bisa dibaca',
      saveMore: '…dan {n} slot lain'
    },
    en: {
      title: 'Story shelf',
      pickArt: 'Pick art',
      gl: 'Game',
      sl: 'Save',
      space: 'Free space',
      update: 'Update',
      artHint: 'Tap the poster to switch art',
      artTv: 'TV — Andy & Leyley',
      artPortraits: 'Portraits — Andrew & Ashley',
      artCustom: 'Your fanart',
      checking: 'Checking...',
      noGame: 'No game installed yet.',
      installed: 'Game installed:',
      zip: 'ZIP file',
      size: 'Size',
      files: 'files',
      version: 'Gamepad version',
      shellVer: 'Shell version',
      pick: 'Pick ZIP file',
      play: 'Play',
      remove: 'Remove game',
      note: 'Select the game ZIP file, then run the game. The ZIP is deleted from the phone after a successful install (your copy on the laptop stays).',
      noShell: 'CoffinShell not available (this page was opened outside the app).',
      cancelled: 'File pick cancelled.',
      installing: 'Installing game...',
      loading: 'Game installed, loading...',
      confirmRemove: 'Remove the installed game? (Saves are kept.)',
      saves: 'Saves found',
      savesNone: 'No saves on this phone.',
      savesSlots: 'slots',
      exportSave: 'Export saves',
      importSave: 'Import saves',
      exportPick: 'Choose where to save the save file…',
      importPick: 'Choose the save file to import…',
      exportOk: 'Saves exported. Keep that file — you can import it again after reinstalling the app.',
      exportFail: 'Failed to export saves.',
      importOk: 'Saves imported.',
      importNone: 'No save file chosen.',
      importFail: 'Failed to import saves.',
      debugOn: 'Debug: ON (chrome://inspect)',
      debugOff: 'Debug: OFF',
      debugNote: 'Debug changed. Fully close the app, then reopen it.',
      langLabel: 'Language',
      /* v22: free space before install (item 1) */
      spaceNeed: 'Needs ~{need} free space to install (including ZIP ~535 MB + extracted ~590 MB). Available: {free}.',
      spaceLow: 'Not enough free space — free up space before installing the game.',
      spaceStatic: 'Free space needed: at least ~1.1 GB during installation (game ~590 MB + ZIP ~535 MB).',
      /* v22: export reminder + import confirm (item 4) */
      pickSaveWarn: 'You have {n} save slot(s) on this phone. Export your saves first before replacing the game ZIP? If the install fails, old saves could be lost.',
      continueBtn: 'Continue',
      exportFirst: 'Export first',
      cancelBtn: 'Cancel',
      importConfirm: 'Importing will overwrite {old} old save slot(s) with {n} slot(s) from the import file. Overwritten old saves cannot be recovered (unless an auto-backup exists). Continue?',
      /* v22: guide (item 9) */
      guideBtn: 'Guide',
      guideTitle: 'How to install the game',
      guideClose: 'Close',
      guideZipTitle: '1. Correct ZIP structure',
      guideZipBody: 'Inside the ZIP there must be an index.html at the very top (root), along with the js/, data/, data-en/ and data-id/ folders. Do not wrap everything inside one extra folder.',
      guideMakeTitle: '2. How to make a correct ZIP (on PC)',
      guideMakeBody: 'Use 7-Zip (right-click the game files -> 7-Zip -> Add to archive…, ZIP format). Make sure paths inside the ZIP use forward slashes (/) not backslashes (\\). Do NOT use PowerShell Compress-Archive or .NET ZipFile — both store backslashes and the game may fail to load.',
      guideSpaceTitle: '3. Size & free space',
      guideSpaceBody: 'Game ~590 MB, ZIP ~535 MB. Keep at least ~1.1 GB free during installation (ZIP + copy + extracted files). The ZIP is deleted from the phone after a successful install.',
      guideErrTitle: '4. If you get an index.html error',
      guideErrBody: 'Usually the ZIP has the wrong structure: make sure index.html is at the ZIP root, not inside a subfolder. Rebuild the ZIP from the CONTENTS of the game folder (select all files inside the folder, not the folder itself), then try again.',
      /* v22: update check (item 13) */
      updateAvail: 'Update available: {v} — {notes}',
      updateCompat: 'Installed: shell {shell}, gamepad {game}. The game ZIP must be made for this shell (data-en/data-id).',
      updateView: 'View on GitHub',
      updateLater: 'Later',
      updateNew: 'New in {v}: {notes}',
      updateDismiss: 'Close',
      /* v22: report an issue (item 16) */
      reportBtn: 'Report an issue',
      reportTitle: 'Report an issue',
      reportNote: 'The text below contains technical info (versions, device, install status) — it does NOT contain game files or save contents. Copy it and paste it into a GitHub Issue.',
      reportCopy: 'Copy',
      reportCopied: 'Copied.',
      reportCopyFail: 'Could not copy — please copy manually from the text box.',
      reportOpen: 'Open GitHub Issues',
      reportClose: 'Close',
      unknown: 'unknown',
      yes: 'yes',
      no: 'no',
      reportInstalled: 'Game installed',
      reportLang: 'Language',
      reportScreen: 'Screen',
      reportFree: 'Free space',
      reportSaves: 'Saves',
      reportNoGameFiles: 'Note: this text does NOT contain game files or save contents.',
      /* v22: auto-backup (item 18) */
      autoBackupOk: 'Auto-backup of saves created ({time}). Stored on this phone only (not in the cloud).',
      /* v22: save preview (item 19) */
      savePlaytime: '{h}h {m}m',
      saveMap: 'Map {id}',
      saveNoTime: 'time not available',
      saveUnreadable: 'unreadable',
      saveMore: '…and {n} more slot(s)'
    }
  };

  /* Latest status from the bridge, so applyLang() can re-render
   * #status + the debug button in the new language without waiting for refresh(). */
  var lastStatus = null;
  var lastDebug = false;
  var updateChecked = false;   /* v22 item 13: check GitHub Releases once per load */
  var pendingImport = null;    /* v22 item 4: import data waiting for confirmation */
  var pendingUpdateUrl = null; /* v22 item 13 */
  var pendingUpdateTag = null; /* v22 item 13 */

  /* --- v22 launcher: bundled fanart poster (mockup source of truth).
   * Two cropped arts ship in art/ (art-tv.jpg, art-portraits.jpg —
   * cropped from the player's screenshots so only the art shows, no
   * dialogue box, no black bars, no floating eyes). Tapping the poster
   * cycles them; "Pasang fanart" picks a custom image, which joins the
   * cycle until the player taps past it. tones() is the mockup's own
   * accent extractor: --a/--b follow the art on display. The moth SVG
   * stays as the fallback if a bundled image fails to load. --- */
  var ARTS = [
    { src: 'art/art-tv.jpg', nameKey: 'artTv' },
    { src: 'art/art-portraits.jpg', nameKey: 'artPortraits' }
  ];
  var artIndex = 0;
  var customArt = null; /* { src, name } once the player picks a file */
  function tones(img) {
    var c = document.createElement('canvas'); c.width = c.height = 48;
    var x = c.getContext('2d'); x.drawImage(img, 0, 0, 48, 48);
    var d = x.getImageData(0, 0, 48, 48).data;
    var bins = Array.from({ length: 12 }, function () { return { w: 0, h: 0, s: 0 }; });
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      var M = Math.max(r, g, b), m = Math.min(r, g, b), D = M - m, l = (M + m) / 2;
      if (D < .12 || l < .15 || l > .9) continue;
      var h = M === r ? ((g - b) / D + 6) % 6 : M === g ? (b - r) / D + 2 : (r - g) / D + 4;
      h *= 60; var n = bins[Math.floor(h / 30) % 12];
      n.w += D; n.h += h * D; n.s += D / (1 - Math.abs(2 * l - 1)) * D;
    }
    var top = bins.filter(function (n) { return n.w > 1; }).sort(function (p, q) { return q.w - p.w; });
    if (!top.length) return ['#cdbd9a', '#a8957a'];
    var col = function (n, s) {
      return 'hsl(' + ((n.h / n.w + (s || 0)) % 360) + ' ' + Math.max(35, Math.min(70, n.s / n.w * 100)) + '% 62%)';
    };
    return [col(top[0]), top[1] ? col(top[1]) : col(top[0], 40)];
  }
  function applyTonesFrom(img) {
    try {
      var ab = tones(img);
      var s = document.documentElement.style;
      s.setProperty('--a', ab[0]);
      s.setProperty('--b', ab[1]);
    } catch (e) { /* canvas may be unavailable: keep the mockup defaults */ }
  }
  /* Daftar art yang sedang berlaku: 2 bawaan + fanart pilihan pemain
   * (kalau ada). artIndex menunjuk ke daftar ini, jadi geser ke kiri /
   * kanan dan putar otomatis tinggal menggeser indeks. */
  function artList() {
    var list = [];
    for (var i = 0; i < ARTS.length; i++) {
      list.push({ src: ARTS[i].src, name: t(ARTS[i].nameKey) });
    }
    if (customArt) list.push({ src: customArt.src, name: t('artCustom') });
    return list;
  }
  function currentArt() {
    var list = artList();
    return list[artIndex % list.length];
  }
  function artName() {
    return currentArt().name;
  }
  function showArt() {
    var im = el('img'), svg = el('art'), name = el('art-name');
    if (!im) return;
    var src = currentArt().src;
    if (name) name.textContent = artName();
    im.onload = function () {
      if (svg) svg.style.display = 'none';
      im.hidden = false;
      applyTonesFrom(im);
    };
    im.onerror = function () {
      im.hidden = true;
      if (svg) { svg.style.display = 'block'; svg.removeAttribute('hidden'); }
    };
    if (im.getAttribute('src') !== src) im.src = src;
    else { if (svg) svg.style.display = 'none'; applyTonesFrom(im); }
  }
  /* dir: +1 = art berikut, -1 = art sebelumnya. Dipakai ketuk poster,
   * geser poster, dan putar otomatis. */
  function cycleArt(dir) {
    var list = artList();
    var d = (typeof dir === 'number' && dir < 0) ? -1 : 1;
    artIndex = (((artIndex + d) % list.length) + list.length) % list.length;
    transitionToArt();
  }

  /* --- Putar otomatis: ganti art tiap 8 detik, berhenti begitu pemain
   * menyentuh poster (ketuk, geser, atau pilih fanart) — tidak jalan lagi
   * di sesi itu. Juga diam saat tab tidak terlihat. --- */
  var autoplayTimer = null;
  function startAutoplay() {
    if (autoplayTimer) return;
    autoplayTimer = setInterval(function () {
      if (document.hidden) return;
      cycleArt(1);
    }, 8000);
  }
  function stopAutoplay() {
    if (autoplayTimer) { clearInterval(autoplayTimer); autoplayTimer = null; }
  }

  /* --- v22 launcher: transisi sobekan kertas antar art.
   * Art lama terbelah jadi dua potong sepanjang garis sobek diagonal
   * bergerigi (dari kanan-atas ke kiri-bawah); kedua potong terlepas
   * berlawanan arah dan art baru sudah menunggu di baliknya (#img
   * diganti dulu, potongan art lama menutupinya selama animasi).
   * Garis sobek dibuat di JS (offset bergerigi tetap, bukan acak, supaya
   * hasilnya sama di setiap HP). Gerakan dihormati: kalau HP disetel
   * "reduced motion", ganti art langsung tanpa animasi. --- */
  var tearing = false;
  function jaggedClip(upper) {
    /* Garis sobek: (100%,10%) -> (0%,86%) dengan 9 segmen bergerigi. */
    var off = [0, 3.5, -3, 4.5, -4, 3, -4.5, 2.5, -2, 0];
    var pts = [];
    for (var i = 0; i <= 9; i++) {
      var tt = i / 9;
      var x = 100 - 100 * tt + off[i] * 0.9;
      var y = 10 + 76 * tt + off[i] * 0.55;
      pts.push(x.toFixed(1) + '% ' + y.toFixed(1) + '%');
    }
    if (upper) return 'polygon(0% 0%, 100% 0%, ' + pts.join(', ') + ', 0% 0%)';
    return 'polygon(' + pts.slice().reverse().join(', ') + ', 100% 100%, 0% 100%)';
  }
  function transitionToArt() {
    var im = el('img');
    if (!im) { showArt(); return; }
    var nextSrc = currentArt().src;
    var curSrc = im.getAttribute('src');
    if (tearing || curSrc === nextSrc) { showArt(); return; }
    var reduced = false;
    try { reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduced) { showArt(); return; }
    tearing = true;
    var holder = im.parentNode;
    var label = holder ? holder.querySelector('.pick') : null;
    var mkPiece = function (clip) {
      var dv = document.createElement('div');
      dv.className = 'tear-piece';
      var c = document.createElement('img');
      c.src = curSrc;
      c.alt = '';
      dv.appendChild(c);
      dv.style.clipPath = clip;
      if (label) holder.insertBefore(dv, label);
      else if (holder) holder.appendChild(dv);
      return dv;
    };
    var a = mkPiece(jaggedClip(true));
    var b = mkPiece(jaggedClip(false));
    showArt(); /* art baru masuk di balik potongan art lama */
    void a.offsetWidth; /* paksa reflow supaya transisi jalan */
    a.classList.add('go-a');
    b.classList.add('go-b');
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      if (b.parentNode) b.parentNode.removeChild(b);
      tearing = false;
      /* Goyangan kecil pada bingkai di akhir sobekan (~750 ms). */
      var po = el('poster');
      if (po) {
        po.classList.add('wobble');
        setTimeout(function () { po.classList.remove('wobble'); }, 350);
      }
    }, 800);
  }

  function lang() {
    try { return localStorage.getItem('tcoaal-lang') || 'en'; } catch (e) { return 'en'; }
  }
  /* v22 item 5: first-run language follows the phone. Strings exist only for
   * id/en, so anything else maps to a code whose UI falls back to English
   * (see t() below) — never force a non-Indonesian player into Indonesian. */
  function deviceLang() {
    var nv = '';
    try { nv = (navigator.language || navigator.userLanguage || '').toLowerCase(); } catch (e) {}
    if (nv.indexOf('id') === 0) return 'id';
    if (nv.indexOf('en') === 0) return 'en';
    if (nv.indexOf('es') === 0) return 'es';
    if (nv.indexOf('pt') === 0) return 'pt-br';
    if (nv.indexOf('vi') === 0) return 'vi';
    return 'en';
  }
  function syncUiLangToNative(l) {
    try {
      var c = shell();
      if (c && c.setUiLang) c.setUiLang(l);
    } catch (e) {}
  }
  function initLang() {
    /* Only when 'tcoaal-lang' was never set: a manual choice is kept forever. */
    try {
      if (localStorage.getItem('tcoaal-lang') === null) {
        var dl = deviceLang();
        localStorage.setItem('tcoaal-lang', dl);
        syncUiLangToNative(dl);
      }
    } catch (e) {}
  }
  function t(k) {
    var l = lang();
    return (STR[l] && STR[l][k]) || STR.en[k] || STR.id[k] || k;
  }
  /* v22: simple {placeholder} substitution for STR strings. */
  function tf(k, map) {
    var s = t(k);
    if (map) for (var key in map) {
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        s = s.split('{' + key + '}').join(String(map[key]));
      }
    }
    return s;
  }
  function el(id) { return document.getElementById(id); }
  function fmtSize(n) {
    if (typeof n !== 'number' || isNaN(n) || n < 0) return '-';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
    return n + ' B';
  }
  /* v22 item 1: GB-aware size for free-space display. */
  function fmtSizeBig(n) {
    if (typeof n !== 'number' || isNaN(n) || n < 0) return '-';
    if (n >= 1073741824) return (n / 1073741824).toFixed(1) + ' GB';
    return fmtSize(n);
  }
  function shell() { return window.CoffinShell || null; }
  function pad2(n) { return ('0' + n).slice(-2); }

  /* --- saves: read from this origin's localStorage (https://localhost, same
   * as the build 16 game) -> the slot count proves old saves are readable. --- */
  function saveKeys() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        if (k === 'RPG Global' || k === 'RPG Config' || k.indexOf('RPG File') === 0) out.push(k);
      }
    } catch (e) {}
    return out;
  }
  function isFileSlot(k) {
    return k.indexOf('RPG File') === 0 && k.indexOf('bak') < 0;
  }
  function countFileSlots(keys) {
    var n = 0;
    for (var i = 0; i < keys.length; i++) if (isFileSlot(keys[i])) n++;
    return n;
  }
  function saveSummary() {
    var keys = saveKeys();
    if (!keys.length) return t('savesNone');
    return t('saves') + ': ' + countFileSlots(keys) + ' ' + t('savesSlots')
      + (keys.indexOf('RPG Global') >= 0 ? ' + Global' : '')
      + (keys.indexOf('RPG Config') >= 0 ? ' + Config' : '');
  }

  /* --- v22 item 19: save preview. Parses each 'RPG FileN' defensively
   * (try/catch, never crashes on corrupt data) and shows playtime, title /
   * map id and timestamp when readable. A bare number is shown as-is
   * ("Map 12") — never invent a location/chapter name from an id. --- */
  function findFieldDeep(obj, names, depth) {
    if (!obj || typeof obj !== 'object' || depth <= 0) return undefined;
    for (var i = 0; i < names.length; i++) {
      if (Object.prototype.hasOwnProperty.call(obj, names[i])) {
        var v = obj[names[i]];
        if (v !== null && v !== undefined) return v;
      }
    }
    for (var k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      var found = findFieldDeep(obj[k], names, depth - 1);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  function slotInfo(raw) {
    var obj;
    try { obj = JSON.parse(raw); } catch (e) { return { ok: false }; }
    if (!obj || typeof obj !== 'object') return { ok: false };
    var pt = findFieldDeep(obj, ['playtime', 'playTime', '_playtime'], 4);
    var title = findFieldDeep(obj, ['title'], 4);
    var mapId = findFieldDeep(obj, ['mapId', 'map_id', '_mapId'], 4);
    var ts = findFieldDeep(obj, ['timestamp', 'savedAt', 'saveTime', 'time'], 4);
    return {
      ok: true,
      playtime: (typeof pt === 'number' && isFinite(pt)) ? pt : null,
      title: (typeof title === 'string' && title) ? title : null,
      mapId: (typeof mapId === 'number' && isFinite(mapId)) ? mapId : null,
      ts: ts
    };
  }
  function tsToMs(ts) {
    if (typeof ts === 'number') {
      if (ts > 1e12) return ts;
      if (ts > 1e9) return ts * 1000;
      return 0;
    }
    if (typeof ts === 'string') {
      var m = Date.parse(ts);
      return isNaN(m) ? 0 : m;
    }
    return 0;
  }
  function fmtSaveTime(ts) {
    var ms = tsToMs(ts);
    if (!ms) return null;
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
      + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtPlaytime(sec) {
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    return tf('savePlaytime', { h: h, m: pad2(m) });
  }
  function saveInfoText() {
    var keys = saveKeys();
    if (!keys.length) return t('savesNone');
    var lines = [saveSummary()];
    var fileKeys = [];
    for (var i = 0; i < keys.length; i++) if (isFileSlot(keys[i])) fileKeys.push(keys[i]);
    if (!fileKeys.length) return lines.join('\n');
    var slots = [];
    for (var j = 0; j < fileKeys.length; j++) {
      var num = parseInt(fileKeys[j].replace('RPG File', ''), 10);
      var raw = null;
      try { raw = localStorage.getItem(fileKeys[j]); } catch (e) {}
      var info = raw === null ? { ok: false } : slotInfo(raw);
      slots.push({ num: isNaN(num) ? 0 : num, info: info });
    }
    /* Newest first: by save timestamp when known, else by slot number. */
    slots.sort(function (a, b) {
      var ta = a.info.ok ? tsToMs(a.info.ts) : 0;
      var tb = b.info.ok ? tsToMs(b.info.ts) : 0;
      if (ta !== tb) return tb - ta;
      return b.num - a.num;
    });
    var shown = Math.min(3, slots.length);
    for (var s = 0; s < shown; s++) {
      var sl = slots[s];
      var parts = ['Slot ' + sl.num];
      if (!sl.info.ok) {
        parts.push(t('saveUnreadable'));
      } else {
        if (sl.info.playtime !== null) parts.push(fmtPlaytime(sl.info.playtime));
        if (sl.info.title) parts.push(sl.info.title);
        else if (sl.info.mapId !== null) parts.push(tf('saveMap', { id: sl.info.mapId }));
        var when = fmtSaveTime(sl.info.ts);
        parts.push(when || t('saveNoTime'));
      }
      lines.push(parts.join(' · '));
    }
    if (slots.length > shown) lines.push(tf('saveMore', { n: slots.length - shown }));
    return lines.join('\n');
  }

  /* --- v22 item 18: auto-backup. Same format as a manual export
   * ({RPG FileN, RPG Global, RPG Config, tcoaal-lang}) + timestamp, stored in
   * localStorage only — never claimed as a file/cloud backup. Only backs up
   * when at least 1 save slot exists, so a valid backup is never replaced
   * by an empty snapshot. --- */
  function collectSaveData() {
    var data = {};
    var keys = saveKeys();
    for (var i = 0; i < keys.length; i++) {
      try { data[keys[i]] = localStorage.getItem(keys[i]); } catch (e) {}
    }
    try { data['tcoaal-lang'] = localStorage.getItem('tcoaal-lang') || ''; } catch (e) {}
    return data;
  }
  function makeAutoBackup() {
    if (countFileSlots(saveKeys()) <= 0) return false;
    try {
      var snap = { savedAt: new Date().toISOString(), data: collectSaveData() };
      localStorage.setItem('tcoaal-autobackup', JSON.stringify(snap));
      var d = new Date();
      setMsg(tf('autoBackupOk', { time: pad2(d.getHours()) + ':' + pad2(d.getMinutes()) }));
      return true;
    } catch (e) { return false; }
  }

  /* --- v22: generic modal (used by the pick reminder + import confirm).
   * buttons: [{label, value, primary}]; cb receives the chosen value. --- */
  function showModal(text, buttons, cb) {
    var ov = el('modal-overlay');
    var tx = el('modal-text');
    var box = el('modal-buttons');
    if (!ov || !tx || !box) { cb('cancel'); return; }
    tx.textContent = text;
    while (box.firstChild) box.removeChild(box.firstChild);
    buttons.forEach(function (b) {
      var btn = document.createElement('button');
      btn.className = b.primary ? 'main' : 'tab';
      btn.textContent = b.label;
      btn.addEventListener('click', function () {
        hideModal();
        cb(b.value);
      });
      box.appendChild(btn);
    });
    ov.style.display = 'flex';
  }
  function hideModal() {
    var ov = el('modal-overlay');
    if (ov) ov.style.display = 'none';
  }

  function setDebugBtn(on) {
    var b = el('btn-debug');
    if (b) {
      b.textContent = on ? t('debugOn') : t('debugOff');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  /* v22 item 9: guide panel text (rebuilt on language change). */
  function renderGuideText() {
    var c = el('guide-content');
    if (!c) return;
    c.textContent = t('guideZipTitle') + '\n' + t('guideZipBody')
      + '\n\n' + t('guideMakeTitle') + '\n' + t('guideMakeBody')
      + '\n\n' + t('guideSpaceTitle') + '\n' + t('guideSpaceBody')
      + '\n\n' + t('guideErrTitle') + '\n' + t('guideErrBody');
  }

  function applyLang() {
    var l = lang();
    /* mockup: every [data-t] element takes its string from STR. */
    var map = {
      title: 'title', pick: 'pickArt', gl: 'gl', sl: 'sl', space: 'space',
      update: 'update', artHint: 'artHint', zip: 'pick',
      exp: 'exportSave', imp: 'importSave', help: 'note',
      guideBtn: 'guideBtn', reportBtn: 'reportBtn'
    };
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-t');
      if (map[k]) nodes[i].textContent = t(map[k]);
    }
    /* mockup: [data-l] language buttons carry aria-pressed. */
    var lb = document.querySelectorAll('[data-l]');
    for (var j = 0; j < lb.length; j++) {
      lb[j].setAttribute('aria-pressed', lb[j].getAttribute('data-l') === l ? 'true' : 'false');
    }
    var an = el('art-name');
    if (an) an.textContent = artName();
    el('btn-remove').textContent = t('remove');
    el('guide-title').textContent = t('guideTitle');
    el('btn-guide-close').textContent = t('guideClose');
    el('report-title').textContent = t('reportTitle');
    el('report-note').textContent = t('reportNote');
    el('btn-report-copy').textContent = t('reportCopy');
    el('btn-report-open').textContent = t('reportOpen');
    el('btn-report-close').textContent = t('reportClose');
    el('btn-update-view').textContent = t('updateView');
    el('btn-update-dismiss').textContent = t('updateLater');
    el('btn-whatsnew-dismiss').textContent = t('updateDismiss');
    el('save-info').textContent = saveInfoText();
    renderGuideText();
    var rp = el('report-panel');
    if (rp && rp.style.display !== 'none') el('report-text').value = buildReportText();
    renderStatus(lastStatus);
    setDebugBtn(lastDebug);
    try { document.documentElement.lang = l; } catch (e) {}
    setMsg(''); // do not leave a stale message in the old language behind
  }

  /* v22 item 1: free-space line, rendered with the status. When the native
   * side does not (yet) provide freeBytes/requiredBytesEstimate, shows the
   * static figure instead of inventing numbers. */
  function renderSpaceInfo(st) {
    var box = el('space-info');
    if (!box) return;
    if (st && typeof st.freeBytes === 'number' && typeof st.requiredBytesEstimate === 'number') {
      var txt = tf('spaceNeed', {
        need: fmtSizeBig(st.requiredBytesEstimate),
        free: fmtSizeBig(st.freeBytes)
      });
      if (st.freeBytes < st.requiredBytesEstimate) txt += '\n' + t('spaceLow');
      box.textContent = txt;
    } else {
      box.textContent = t('spaceStatic');
    }
  }

  function renderStatus(st) {
    var s = el('gs');
    var zip = el('zip');
    var rm = el('btn-remove');
    renderSpaceInfo(st);
    if (!st) {
      if (s) s.textContent = t('checking');
      if (zip) { zip.textContent = t('pick'); zip.dataset.mode = 'pick'; }
      if (rm) rm.style.display = 'none';
      return;
    }
    if (!st.installed) {
      if (s) s.textContent = t('noGame');
      if (zip) { zip.textContent = t('pick'); zip.dataset.mode = 'pick'; }
      if (rm) rm.style.display = 'none';
      return;
    }
    var lines = [];
    lines.push(t('installed'));
    if (st.zipName) lines.push(t('zip') + ': ' + st.zipName);
    if (typeof st.zipSize === 'number') lines.push(t('size') + ': ' + fmtSize(st.zipSize));
    if (typeof st.gameFiles === 'number') lines.push(st.gameFiles + ' ' + t('files'));
    if (typeof st.gameVersion === 'number' && st.gameVersion > 0) lines.push(t('version') + ': v' + st.gameVersion);
    if (st.shellVersion !== undefined && st.shellVersion !== null) lines.push(t('shellVer') + ': ' + st.shellVersion);
    if (s) s.textContent = lines.join('\n');
    /* mockup: the main button becomes "Jalankan game" when installed. */
    if (zip) { zip.textContent = t('play'); zip.dataset.mode = 'play'; }
    if (rm) rm.style.display = 'block';
  }

  function refresh() {
    var c = shell();
    if (!c || !c.getStatus) {
      lastStatus = null;
      el('gs').textContent = t('noShell');
      renderSpaceInfo(null);
      el('zip').disabled = true;
      return;
    }
    try {
      var st = JSON.parse(c.getStatus());
      lastStatus = st;
      lastDebug = !!st.debug;
      renderStatus(st);
      setDebugBtn(lastDebug);
      checkUpdate(st);
    } catch (e) {
      lastStatus = null;
      el('gs').textContent = t('noShell');
      renderSpaceInfo(null);
    }
    el('save-info').textContent = saveInfoText();
  }

  function setMsg(m) { el('msg').textContent = m || ''; }
  function setProgress(pct) {
    var p = el('progress');
    if (pct === null || pct === undefined) { p.style.display = 'none'; return; }
    p.style.display = 'block';
    el('bar').style.width = Math.max(0, Math.min(100, pct)) + '%';
  }

  /* --- v22 item 13: shell update check. Fetches GitHub Releases/latest
   * with a short timeout; any failure (offline, no permission, old WebView
   * without fetch) fails silently and never blocks the loader. Never
   * auto-downloads or auto-installs anything. --- */
  function cmpVer(a, b) {
    function parts(v) {
      return String(v).replace(/^[vV]/, '').split('.').map(function (p) {
        var n = parseInt(p, 10);
        return isNaN(n) ? 0 : n;
      });
    }
    var pa = parts(a), pb = parts(b);
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var x = pa[i] || 0, y = pb[i] || 0;
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  }
  function shortNotes(body) {
    if (!body) return '';
    var s = String(body).replace(/\s+/g, ' ').trim();
    if (s.length > 200) s = s.slice(0, 200).replace(/\s+\S*$/, '') + '…';
    return s;
  }
  function markVersionSeen(v) {
    try { localStorage.setItem('tcoaal-last-seen-shell', String(v)); } catch (e) {}
  }
  function handleRelease(rel, st) {
    var tag = String(rel.tag_name || rel.name || '').trim();
    if (!tag) return;
    var cur = String(st.shellVersion);
    var notes = shortNotes(rel.body || '');
    var lastSeen = null;
    try { lastSeen = localStorage.getItem('tcoaal-last-seen-shell'); } catch (e) {}
    if (cmpVer(tag, cur) > 0) {
      pendingUpdateUrl = rel.html_url || 'https://github.com/Botchan-21/Coffin-Android/releases/latest';
      pendingUpdateTag = tag;
      var txt = tf('updateAvail', { v: tag, notes: notes || '-' });
      txt += '\n' + tf('updateCompat', {
        shell: cur,
        game: (typeof st.gameVersion === 'number' && st.gameVersion > 0) ? ('v' + st.gameVersion) : '—'
      });
      el('update-text').textContent = txt;
      el('update-banner').style.display = 'block';
    } else if (lastSeen !== cur) {
      /* First open of this (already latest) shell version: short changelog. */
      markVersionSeen(cur);
      if (notes) {
        el('whatsnew-text').textContent = tf('updateNew', { v: tag, notes: notes });
        el('whatsnew').style.display = 'block';
      }
    }
  }
  function checkUpdate(st) {
    if (updateChecked) return;
    updateChecked = true;
    if (!st || st.shellVersion === undefined || st.shellVersion === null) return;
    if (!/^\d/.test(String(st.shellVersion).replace(/^[vV]/, ''))) return;
    if (typeof fetch !== 'function') return;
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
    var timer = setTimeout(function () {
      try { if (ctrl) ctrl.abort(); } catch (e) {}
    }, 8000);
    var opts = ctrl ? { signal: ctrl.signal } : {};
    try {
      fetch('https://api.github.com/repos/Botchan-21/Coffin-Android/releases/latest', opts)
        .then(function (r) {
          clearTimeout(timer);
          if (!r.ok) throw new Error('http ' + r.status);
          return r.json();
        })
        .then(function (rel) { handleRelease(rel, st); })
        .catch(function () { clearTimeout(timer); /* silent: offline is fine */ });
    } catch (e) { clearTimeout(timer); /* silent */ }
  }

  /* --- v22 item 16: report an issue. Diagnostics only — versions, device,
   * install status, gp-boot / gp-last-error / __shellDiag when present.
   * NEVER includes game files or save contents. Nothing is sent
   * automatically: the player copies the text and opens GitHub Issues. --- */
  function trunc(s, n) {
    s = String(s);
    return s.length > n ? s.slice(0, n) + '…[truncated]' : s;
  }
  function buildReportText() {
    var st = lastStatus;
    var lines = [];
    lines.push('Coffin-Android — ' + t('reportTitle'));
    lines.push('Shell: ' + ((st && st.shellVersion !== undefined && st.shellVersion !== null) ? String(st.shellVersion) : t('unknown')));
    lines.push('Gamepad: ' + ((st && typeof st.gameVersion === 'number' && st.gameVersion > 0) ? ('v' + st.gameVersion) : t('unknown')));
    lines.push(t('reportInstalled') + ': ' + (!st ? t('unknown') : (st.installed ? t('yes') : t('no')))
      + ((st && st.zipName) ? ' (' + st.zipName + ')' : ''));
    lines.push(t('reportLang') + ': ' + lang() + ' / ' + (navigator.language || '?'));
    try { lines.push('User-Agent: ' + navigator.userAgent); } catch (e) {}
    lines.push(t('reportScreen') + ': ' + screen.width + 'x' + screen.height
      + ' (window ' + window.innerWidth + 'x' + window.innerHeight + ')');
    lines.push(t('reportFree') + ': ' + ((st && typeof st.freeBytes === 'number') ? fmtSizeBig(st.freeBytes) : t('unknown')));
    lines.push(t('reportSaves') + ': ' + saveSummary());
    try {
      var boot = localStorage.getItem('gp-boot');
      lines.push('gp-boot: ' + (boot === null ? t('unknown') : trunc(boot, 300)));
    } catch (e) { lines.push('gp-boot: ' + t('unknown')); }
    try {
      var lastErr = localStorage.getItem('gp-last-error');
      lines.push('gp-last-error: ' + (lastErr === null ? '-' : trunc(lastErr, 300)));
    } catch (e) { lines.push('gp-last-error: ' + t('unknown')); }
    try {
      lines.push('__shellDiag: ' + (typeof window.__shellDiag === 'undefined' ? '-'
        : trunc(typeof window.__shellDiag === 'string' ? window.__shellDiag : JSON.stringify(window.__shellDiag), 500)));
    } catch (e) { lines.push('__shellDiag: ' + t('unknown')); }
    lines.push('Debug: ' + (lastDebug ? 'ON' : 'OFF'));
    lines.push(t('reportNoGameFiles'));
    return lines.join('\n');
  }

  /* Called by native code during install (MainActivity posts these). */
  window.__shellProgress = function (pct, msg) {
    setProgress(pct);
    setMsg(msg || t('installing'));
  };
  window.__shellError = function (msg) {
    setProgress(null);
    setMsg(msg || 'Error');
    refresh();
  };
  window.__shellDone = function () {
    setProgress(100);
    setMsg(t('loading'));
  };
  window.__shellCancelled = function () {
    setProgress(null);
    setMsg(t('cancelled'));
  };
  window.__shellDebugSet = function (on) {
    lastDebug = !!on;
    setDebugBtn(lastDebug);
    setMsg(t('debugNote'));
  };

  function doPickZip() {
    var c = shell();
    if (!c || !c.pickZip) { setMsg(t('noShell')); return; }
    setMsg('');
    setProgress(0);
    try { c.pickZip(); } catch (e) { setMsg(String(e && e.message || e)); setProgress(null); }
  }
  function doExportSave() {
    var c = shell();
    if (!c || !c.exportSavesToFile) { setMsg(t('noShell')); return; }
    try {
      setMsg(t('exportPick'));
      c.exportSavesToFile(JSON.stringify(collectSaveData()));
    } catch (e) { setMsg(String(e && e.message || e)); }
  }

  el('zip').addEventListener('click', function () {
    /* mockup: the main button runs the game once one is installed. */
    if (el('zip').dataset.mode === 'play') {
      var c2 = shell();
      if (!c2 || !c2.playGame) { setMsg(t('noShell')); return; }
      try { c2.playGame(); } catch (e) { setMsg(String(e && e.message || e)); }
      return;
    }
    var c = shell();
    if (!c || !c.pickZip) { setMsg(t('noShell')); return; }
    var n = countFileSlots(saveKeys());
    if (n > 0) {
      /* v22 items 18+4: auto-backup first, then remind to export. */
      makeAutoBackup();
      showModal(tf('pickSaveWarn', { n: n }), [
        { label: t('continueBtn'), value: 'go', primary: true },
        { label: t('exportFirst'), value: 'export' },
        { label: t('cancelBtn'), value: 'cancel' }
      ], function (v) {
        if (v === 'go') doPickZip();
        else if (v === 'export') doExportSave();
      });
      return;
    }
    doPickZip();
  });
  el('btn-remove').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.resetGame) { setMsg(t('noShell')); return; }
    if (!window.confirm(t('confirmRemove'))) return;
    try { c.resetGame(); } catch (e) { setMsg(String(e && e.message || e)); }
  });
  /* v19 language switch: two large buttons; one 'tcoaal-lang' key,
   * the same one the gamepad reads on the game page (single source of truth).
   * v22: a manual choice is kept (initLang never runs again) and synced to
   * native via setUiLang() when the bridge provides it. */
  function setLang(l) {
    try { localStorage.setItem('tcoaal-lang', l); } catch (e) {}
    syncUiLangToNative(l);
    applyLang();
    refresh();
  }
  var langBtns = document.querySelectorAll('[data-l]');
  for (var li = 0; li < langBtns.length; li++) {
    (function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-l')); });
    })(langBtns[li]);
  }
  el('btn-debug').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.isDebug || !c.setDebug) { setMsg(t('noShell')); return; }
    try {
      var cur = !!c.isDebug();
      c.setDebug(!cur);
      lastDebug = !cur;
      setDebugBtn(lastDebug);
      setMsg(t('debugNote'));
    } catch (e) { setMsg(String(e && e.message || e)); }
  });
  el('btn-export-save').addEventListener('click', function () { doExportSave(); });
  window.__saveExportDone = function (ok) {
    setMsg(ok ? t('exportOk') : t('exportFail'));
  };
  el('btn-import-save').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.importSavesFromFile) { setMsg(t('noShell')); return; }
    try {
      setMsg(t('importPick'));
      c.importSavesFromFile();
    } catch (e) { setMsg(String(e && e.message || e)); }
  });
  /* v22 item 4: __saveImportData no longer overwrites silently. The parsed
   * import is held in pendingImport until the player confirms, naming how
   * many old slots will be overwritten and how many the file brings. */
  function applyImport(data) {
    var n = 0;
    for (var k in data) {
      if (Object.prototype.hasOwnProperty.call(data, k)) {
        try { localStorage.setItem(k, data[k]); n++; } catch (e) {}
      }
    }
    applyLang();
    refresh();
    setMsg(t('importOk') + ' (' + n + ')');
  }
  window.__saveImportData = function (ok) {
    var c = shell();
    if (!ok || !c || !c.importSaves) { setMsg(t('importNone')); return; }
    try {
      var raw = c.importSaves();
      if (!raw) { setMsg(t('importNone')); return; }
      var data = JSON.parse(raw);
      var impSlots = 0;
      for (var k in data) {
        if (Object.prototype.hasOwnProperty.call(data, k) && isFileSlot(k)) impSlots++;
      }
      var oldSlots = countFileSlots(saveKeys());
      if (oldSlots > 0 && impSlots > 0) {
        pendingImport = data;
        showModal(tf('importConfirm', { old: oldSlots, n: impSlots }), [
          { label: t('continueBtn'), value: 'go', primary: true },
          { label: t('cancelBtn'), value: 'cancel' }
        ], function (v) {
          if (v === 'go' && pendingImport) applyImport(pendingImport);
          pendingImport = null;
        });
        return;
      }
      applyImport(data);
    } catch (e) { setMsg(t('importFail') + ' ' + String(e && e.message || e)); }
  };

  /* v22 item 9: guide panel toggle. */
  el('btn-guide').addEventListener('click', function () {
    var p = el('guide-panel');
    if (!p) return;
    var show = p.style.display === 'none';
    p.style.display = show ? 'block' : 'none';
    if (show) renderGuideText();
  });
  el('btn-guide-close').addEventListener('click', function () {
    var p = el('guide-panel');
    if (p) p.style.display = 'none';
  });

  /* v22 item 16: report panel. */
  el('btn-report').addEventListener('click', function () {
    var p = el('report-panel');
    if (!p) return;
    var show = p.style.display === 'none';
    if (show) el('report-text').value = buildReportText();
    p.style.display = show ? 'block' : 'none';
  });
  el('btn-report-close').addEventListener('click', function () {
    var p = el('report-panel');
    if (p) p.style.display = 'none';
  });
  el('btn-report-copy').addEventListener('click', function () {
    var ta = el('report-text');
    var done = function () { setMsg(t('reportCopied')); };
    var fail = function () { setMsg(t('reportCopyFail')); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () {
          try { ta.select(); if (document.execCommand('copy')) done(); else fail(); }
          catch (e) { fail(); }
        });
      } else {
        ta.select();
        if (document.execCommand('copy')) done(); else fail();
      }
    } catch (e) { fail(); }
  });
  el('btn-report-open').addEventListener('click', function () {
    try { window.open('https://github.com/Botchan-21/Coffin-Android/issues/new', '_blank'); } catch (e) {}
  });

  /* v22 item 13: update banner buttons. */
  el('btn-update-view').addEventListener('click', function () {
    /* v22 item 18: snapshot the saves before leaving for the update page. */
    makeAutoBackup();
    if (pendingUpdateTag) markVersionSeen(pendingUpdateTag);
    el('update-banner').style.display = 'none';
    var url = pendingUpdateUrl || 'https://github.com/Botchan-21/Coffin-Android/releases/latest';
    try { window.open(url, '_blank'); } catch (e) {}
    setMsg(url);
  });
  el('btn-update-dismiss').addEventListener('click', function () {
    if (pendingUpdateTag) markVersionSeen(pendingUpdateTag);
    el('update-banner').style.display = 'none';
  });
  el('btn-whatsnew-dismiss').addEventListener('click', function () {
    el('whatsnew').style.display = 'none';
  });

  /* v22 launcher: tap the poster to cycle bundled arts (keyboard too). */
  var poster = el('poster');
  if (poster) {
    var suppressClick = false;
    var swipeX = null, swipeY = null;
    poster.addEventListener('click', function (e) {
      /* the "Pasang fanart" label inside the poster opens the file
       * picker instead — don't cycle when the player taps that. */
      if (e.target && e.target.closest && e.target.closest('.pick')) return;
      if (suppressClick) return;
      stopAutoplay();
      cycleArt(1);
    });
    poster.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        stopAutoplay();
        cycleArt(1);
      }
    });
    /* Geser poster ke samping: geser kiri = art berikut, geser kanan =
     * art sebelumnya (min. 50 px, dominan horizontal). Geser juga
     * menghentikan putar otomatis. Ketuk biasa tetap lewat click. */
    poster.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.pick')) return;
      swipeX = e.clientX;
      swipeY = e.clientY;
      stopAutoplay();
    });
    poster.addEventListener('pointerup', function (e) {
      if (swipeX === null) return;
      var dx = e.clientX - swipeX, dy = e.clientY - swipeY;
      swipeX = swipeY = null;
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 150);
        cycleArt(dx < 0 ? 1 : -1);
      }
    });
    poster.addEventListener('pointercancel', function () { swipeX = swipeY = null; });
  }
  var fan = el('fan');
  if (fan) {
    fan.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f);
      stopAutoplay();
      customArt = { src: url };
      artIndex = ARTS.length; /* fanart menempati ujung daftar art */
      showArt();
    });
  }

  /* Hook kecil untuk gate (test-launcher.mjs): status autoplay. */
  window.__launcher22test = {
    isAutoplayOn: function () { return !!autoplayTimer; },
    startAutoplay: startAutoplay,
    stopAutoplay: stopAutoplay,
    cycleArt: cycleArt
  };

  initLang();
  applyLang();
  showArt();
  startAutoplay();
  refresh();
})();
