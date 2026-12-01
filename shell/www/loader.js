/* Coffin Shell v19 - loader UI (index.html). Pure JS, no engine dependency.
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
 * changing the language in the loader means the game uses that language too. */
(function () {
  'use strict';

  var STR = {
    id: {
      checking: 'Memeriksa...',
      noGame: 'Belum ada game terpasang.',
      installed: 'Game terpasang:',
      zip: 'File ZIP',
      size: 'Ukuran',
      files: 'file',
      version: 'Versi gamepad',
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
      langLabel: 'Bahasa'
    },
    en: {
      checking: 'Checking...',
      noGame: 'No game installed yet.',
      installed: 'Game installed:',
      zip: 'ZIP file',
      size: 'Size',
      files: 'files',
      version: 'Gamepad version',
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
      langLabel: 'Language'
    }
  };

  /* Latest status from the bridge, so applyLang() can re-render
   * #status + the debug button in the new language without waiting for refresh(). */
  var lastStatus = null;
  var lastDebug = false;

  function lang() {
    try { return localStorage.getItem('tcoaal-lang') || 'id'; } catch (e) { return 'id'; }
  }
  function t(k) {
    var l = lang();
    return (STR[l] && STR[l][k]) || STR.id[k] || k;
  }
  function el(id) { return document.getElementById(id); }
  function fmtSize(n) {
    if (typeof n !== 'number' || isNaN(n) || n < 0) return '-';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
    return n + ' B';
  }
  function shell() { return window.CoffinShell || null; }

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
  function saveInfoText() {
    var keys = saveKeys();
    if (!keys.length) return t('savesNone');
    var files = 0;
    for (var i = 0; i < keys.length; i++) if (keys[i].indexOf('RPG File') === 0 && keys[i].indexOf('bak') < 0) files++;
    return t('saves') + ': ' + files + ' ' + t('savesSlots')
      + (keys.indexOf('RPG Global') >= 0 ? ' + Global' : '')
      + (keys.indexOf('RPG Config') >= 0 ? ' + Config' : '');
  }

  function setDebugBtn(on) {
    var b = el('btn-debug');
    if (b) b.textContent = on ? t('debugOn') : t('debugOff');
  }

  function applyLang() {
    var l = lang();
    el('lang-label').textContent = t('langLabel');
    el('btn-lang-id').classList.toggle('active', l === 'id');
    el('btn-lang-en').classList.toggle('active', l === 'en');
    el('btn-pick').textContent = t('pick');
    el('btn-play').textContent = t('play');
    el('btn-remove').textContent = t('remove');
    el('btn-export-save').textContent = t('exportSave');
    el('btn-import-save').textContent = t('importSave');
    el('note').textContent = t('note');
    el('save-info').textContent = saveInfoText();
    renderStatus(lastStatus);
    setDebugBtn(lastDebug);
    try { document.documentElement.lang = l; } catch (e) {}
    setMsg(''); // do not leave a stale message in the old language behind
  }

  function renderStatus(st) {
    var s = el('status');
    if (!st) { s.textContent = t('checking'); return; }
    if (!st.installed) {
      s.textContent = t('noGame');
      el('btn-play').style.display = 'none';
      el('btn-remove').style.display = 'none';
      return;
    }
    var lines = [];
    lines.push(t('installed'));
    if (st.zipName) lines.push(t('zip') + ': ' + st.zipName);
    if (typeof st.zipSize === 'number') lines.push(t('size') + ': ' + fmtSize(st.zipSize));
    if (typeof st.gameFiles === 'number') lines.push(st.gameFiles + ' ' + t('files'));
    if (typeof st.gameVersion === 'number' && st.gameVersion > 0) lines.push(t('version') + ': v' + st.gameVersion);
    s.textContent = lines.join('\n');
    el('btn-play').style.display = 'block';
    el('btn-remove').style.display = 'block';
  }

  function refresh() {
    var c = shell();
    if (!c || !c.getStatus) {
      lastStatus = null;
      el('status').textContent = t('noShell');
      el('btn-pick').disabled = true;
      return;
    }
    try {
      var st = JSON.parse(c.getStatus());
      lastStatus = st;
      lastDebug = !!st.debug;
      renderStatus(st);
      setDebugBtn(lastDebug);
    } catch (e) {
      lastStatus = null;
      el('status').textContent = t('noShell');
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

  el('btn-pick').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.pickZip) { setMsg(t('noShell')); return; }
    setMsg('');
    setProgress(0);
    try { c.pickZip(); } catch (e) { setMsg(String(e && e.message || e)); setProgress(null); }
  });
  el('btn-play').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.playGame) { setMsg(t('noShell')); return; }
    try { c.playGame(); } catch (e) { setMsg(String(e && e.message || e)); }
  });
  el('btn-remove').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.resetGame) { setMsg(t('noShell')); return; }
    if (!window.confirm(t('confirmRemove'))) return;
    try { c.resetGame(); } catch (e) { setMsg(String(e && e.message || e)); }
  });
  /* v19 language switch: two large buttons; one 'tcoaal-lang' key,
   * the same one the gamepad reads on the game page (single source of truth). */
  function setLang(l) {
    try { localStorage.setItem('tcoaal-lang', l); } catch (e) {}
    applyLang();
    refresh();
  }
  el('btn-lang-id').addEventListener('click', function () { setLang('id'); });
  el('btn-lang-en').addEventListener('click', function () { setLang('en'); });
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
  el('btn-export-save').addEventListener('click', function () {
    var c = shell();
    if (!c || !c.exportSavesToFile) { setMsg(t('noShell')); return; }
    try {
      var data = {};
      var keys = saveKeys();
      for (var i = 0; i < keys.length; i++) data[keys[i]] = localStorage.getItem(keys[i]);
      try { data['tcoaal-lang'] = localStorage.getItem('tcoaal-lang') || ''; } catch (e) {}
      setMsg(t('exportPick'));
      c.exportSavesToFile(JSON.stringify(data));
    } catch (e) { setMsg(String(e && e.message || e)); }
  });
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
  window.__saveImportData = function (ok) {
    var c = shell();
    if (!ok || !c || !c.importSaves) { setMsg(t('importNone')); return; }
    try {
      var raw = c.importSaves();
      if (!raw) { setMsg(t('importNone')); return; }
      var data = JSON.parse(raw);
      var n = 0;
      for (var k in data) {
        if (Object.prototype.hasOwnProperty.call(data, k)) {
          try { localStorage.setItem(k, data[k]); n++; } catch (e) {}
        }
      }
      setMsg(t('importOk') + ' (' + n + ')');
      el('save-info').textContent = saveInfoText();
    } catch (e) { setMsg(t('importFail') + ' ' + String(e && e.message || e)); }
  };

  applyLang();
  refresh();
})();
