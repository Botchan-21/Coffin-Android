/* Coffin Shell v22 - diagnostic watchdog (injected FIRST into the game page).
 * Captures errors + failed requests + boot status (scene, database, font,
 * canvas) and shows them in a small overlay. No dependencies, never
 * throws into the game. In release builds (debug OFF) it only records into
 * window.__shellDiag, with no overlay and no XHR wrapping.
 * v22 (2026-12-04): layar hitam / macet >15 detik sejak boot -> overlay
 * "Game macet?" (ID+EN) dengan aksi Restart / Bersihkan cache / Instal
 * ulang game / Tutup. Semua aksi TIDAK menghapus save (save tinggal di
 * localStorage; reload maupun kembali ke loader tidak menyentuhnya).
 * "Bersihkan cache" hanya menghapus CacheStorage web + reload, dan
 * menjelaskan bahwa cache native WebView hanya bisa dibersihkan dengan
 * menutup aplikasi sepenuhnya — JANGAN diklaim membersihkan cache native.
 * Saat macet terdeteksi, localStorage 'tcoaal-last-crash' ditulis supaya
 * gamepad di boot berikutnya bisa menawarkan restore dari auto-backup;
 * bila game pulih sendiri, overlay hilang dan flag dibersihkan. */
(function () {
  'use strict';
  var t0 = Date.now();
  var STUCK_MS = 15000;
  var CRASH_KEY = 'tcoaal-last-crash';
  var diag = {
    startedAt: new Date().toISOString(),
    errors: [], failed: [], reqOk: 0, reqFail: 0,
    scene: null, dbLoaded: null, fontCheck: null,
    canvas: null, milestones: []
  };
  window.__shellDiag = diag;
  function now() { return ((Date.now() - t0) / 1000).toFixed(1) + 's'; }
  function milestone(m) {
    diag.milestones.push(now() + ' ' + m);
    if (diag.milestones.length > 40) diag.milestones.shift();
  }
  function isDebug() {
    try {
      if (window.CoffinShell && window.CoffinShell.isDebug) return !!window.CoffinShell.isDebug();
    } catch (e) {}
    return true; // without a bridge (desktop harness): show it
  }
  var DEBUG = false;
  try { DEBUG = isDebug(); } catch (e) { DEBUG = true; }
  function toNative(line) {
    try {
      if (window.CoffinShell && window.CoffinShell.logDiag) window.CoffinShell.logDiag(String(line));
    } catch (e) {}
  }
  function addError(kind, msg) {
    var line = now() + ' ' + kind + ': ' + msg;
    diag.errors.push(line);
    if (diag.errors.length > 30) diag.errors.shift();
    toNative(line);
    render();
  }
  function addFailed(url, status) {
    var line = now() + ' FAIL ' + status + ' ' + url;
    diag.failed.push(line);
    if (diag.failed.length > 30) diag.failed.shift();
    diag.reqFail++;
    toNative(line);
    render();
  }
  // --- capture JS errors + resource errors (capture phase) ---
  window.addEventListener('error', function (ev) {
    try {
      if (ev && ev.target && ev.target !== window) {
        var u = ev.target.src || ev.target.href || (ev.target.tagName || '?');
        addFailed(String(u), 'resource-error');
        return;
      }
      addError('onerror', (ev.message || '?') + ' @ ' + (ev.filename || '?') + ':' + (ev.lineno || '?'));
    } catch (e) {}
  }, true);
  window.addEventListener('unhandledrejection', function (ev) {
    try { addError('unhandledrejection', String((ev && ev.reason && (ev.reason.message || ev.reason)) || '?')); } catch (e) {}
  });
  // --- wrap XHR (debug only): record URL + status + duration ---
  if (DEBUG && window.XMLHttpRequest) {
    try {
      var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) {
        try { this.__shellMeta = { m: m, u: String(u), t: Date.now() }; } catch (e) {}
        return XO.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function () {
        var self = this;
        try {
          var done = function () {
            try {
              var meta = self.__shellMeta || { m: '?', u: '?', t: Date.now() };
              var ms = Date.now() - meta.t;
              if (self.status >= 400 || self.status === 0) addFailed(meta.u, 'HTTP ' + self.status + ' ' + ms + 'ms');
              else { diag.reqOk++; }
            } catch (e) {}
          };
          self.addEventListener('load', done);
          self.addEventListener('error', function () {
            try {
              var meta = self.__shellMeta || { m: '?', u: '?', t: Date.now() };
              addFailed(meta.u, 'XHR-error ' + (Date.now() - meta.t) + 'ms');
            } catch (e) {}
          });
        } catch (e) {}
        return XS.apply(this, arguments);
      };
    } catch (e) {}
  }
  // --- overlay ---
  var box = null;
  function render() {
    if (!DEBUG) return;
    try {
      if (!box) {
        box = document.createElement('div');
        box.id = 'shell-watchdog';
        box.style.cssText = 'position:fixed;left:6px;top:6px;z-index:999999;max-width:62vw;max-height:42vh;overflow:auto;background:rgba(0,0,0,0.78);color:#8f8;font:11px/1.45 monospace;padding:8px 10px;border:1px solid #484;border-radius:8px;white-space:pre-wrap;word-break:break-all;pointer-events:auto;';
        var x = document.createElement('span');
        x.textContent = ' [x]';
        x.style.cssText = 'color:#f88;cursor:pointer;float:right;';
        x.addEventListener('click', function () { try { box.style.display = 'none'; } catch (e) {} });
        box.appendChild(x);
        (document.body || document.documentElement).appendChild(box);
      }
      if (box.style.display === 'none') return;
      var L = [];
      L.push('DIAG t=' + now() + ' scene=' + (diag.scene || '?') + ' db=' + diag.dbLoaded + ' font=' + diag.fontCheck);
      L.push('canvas=' + (diag.canvas || '?') + ' reqOK=' + diag.reqOk + ' reqFAIL=' + diag.reqFail);
      if (diag.errors.length) L.push('ERRORS:\n' + diag.errors.slice(-5).join('\n'));
      if (diag.failed.length) L.push('FAILED:\n' + diag.failed.slice(-5).join('\n'));
      var tail = box.querySelector('span');
      box.textContent = L.join('\n');
      box.insertBefore(tail, box.firstChild);
    } catch (e) {}
  }
  // --- stuck / black-screen overlay (v22): 15 detik sejak boot, scene
  // masih Scene_Boot (atau belum ada scene) ATAU canvas belum tampil.
  // Bilingual ID+EN. Bisa ditutup. Aksi-aksi di bawah TIDAK menghapus
  // save: reload dan kembali ke loader tidak menyentuh localStorage.
  var stuckBox = null, stuckShown = false;
  function gameRunning() {
    try {
      var sc = null;
      if (window.SceneManager && SceneManager._scene) sc = SceneManager._scene.constructor.name;
      if (sc && sc !== 'Scene_Boot') return true;
      return false;
    } catch (e) { return false; }
  }
  function canvasVisible() {
    try {
      var c = document.querySelector('canvas');
      if (!c) return false;
      if (!(c.width > 0 && c.height > 0)) return false;
      var r = c.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    } catch (e) { return false; }
  }
  function isStuck() { return !gameRunning() || !canvasVisible(); }
  function hideStuck() {
    try { if (stuckBox) stuckBox.style.display = 'none'; } catch (e) {}
  }
  function showStuck() {
    if (stuckShown) return;
    stuckShown = true;
    try { localStorage.setItem(CRASH_KEY, String(Date.now())); } catch (e) {}
    milestone('stuck overlay shown (scene=' + (diag.scene || '?') + ')');
    try {
      stuckBox = document.createElement('div');
      stuckBox.id = 'shell-stuck';
      stuckBox.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:1000001;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.72);pointer-events:auto;font-family:Arial,Helvetica,sans-serif;';
      var card = document.createElement('div');
      card.style.cssText = 'width:330px;max-width:88vw;background:rgba(19,15,16,0.98);border:1px solid rgba(241,232,210,0.6);border-radius:16px;padding:18px;color:#F1E8D2;text-align:left;';
      var title = document.createElement('div');
      title.style.cssText = 'font-size:17px;font-weight:bold;margin-bottom:8px;';
      title.textContent = 'Game macet? / Game stuck?';
      var msg = document.createElement('div');
      msg.style.cssText = 'font-size:14px;line-height:1.5;color:#D8D2C4;margin-bottom:6px;';
      msg.textContent = 'Game belum berjalan setelah 15 detik. / The game hasn\u2019t started after 15 seconds.';
      var safe = document.createElement('div');
      safe.style.cssText = 'font-size:13px;line-height:1.5;color:#7BC47F;margin-bottom:14px;';
      safe.textContent = 'Save Anda aman \u2014 aksi di bawah tidak menghapus save. / Your saves are safe \u2014 the actions below don\u2019t delete saves.';
      var note = document.createElement('div');
      note.id = 'shell-stuck-note';
      note.style.cssText = 'font-size:12px;line-height:1.5;color:#A8A092;margin-bottom:10px;display:none;';
      card.appendChild(title); card.appendChild(msg); card.appendChild(safe); card.appendChild(note);
      function mkBtn(label, fn) {
        var b = document.createElement('div');
        b.textContent = label;
        b.style.cssText = 'padding:12px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(241,232,210,0.3);color:#F1E8D2;font-size:15px;text-align:center;cursor:pointer;margin-bottom:8px;';
        b.addEventListener('click', function () { try { fn(); } catch (e) {} });
        card.appendChild(b);
        return b;
      }
      var rb = mkBtn('Restart / Restart', function () {
        try { window.location.reload(); } catch (e) {}
      });
      rb.style.cssText += 'background:rgba(229,100,110,0.9);border-color:#e5646e;color:#fff;font-weight:bold;';
      mkBtn('Bersihkan cache / Clear cache', function () {
        try {
          if (window.caches && caches.keys) {
            caches.keys().then(function (ks) {
              for (var i = 0; i < ks.length; i++) { try { caches.delete(ks[i]); } catch (e) {} }
            });
          }
        } catch (e) {}
        try {
          note.style.display = 'block';
          note.textContent = 'Cache web dibersihkan, memuat ulang\u2026 Catatan: cache native WebView hanya bisa dibersihkan dengan menutup aplikasi sepenuhnya. / Web cache cleared, reloading\u2026 Note: the native WebView cache can only be cleared by fully closing the app.';
        } catch (e) {}
        setTimeout(function () { try { window.location.reload(); } catch (e) {} }, 800);
      });
      mkBtn('Instal ulang game / Reinstall game', function () {
        try {
          if (window.CoffinShell && window.CoffinShell.showLoader) { window.CoffinShell.showLoader(); return; }
        } catch (e) {}
        try { window.location.href = 'https://localhost/'; } catch (e2) {}
      });
      mkBtn('Tutup / Close', function () { hideStuck(); });
      stuckBox.appendChild(card);
      (document.body || document.documentElement).appendChild(stuckBox);
    } catch (e) {}
  }
  function checkStuck() {
    try {
      if (isStuck()) showStuck();
    } catch (e) {}
  }
  setTimeout(checkStuck, STUCK_MS);
  // --- poll boot status ---
  function poll() {
    try {
      var sc = null;
      if (window.SceneManager && SceneManager._scene) sc = SceneManager._scene.constructor.name;
      if (sc !== diag.scene) {
        if (sc) milestone('scene -> ' + sc);
        diag.scene = sc;
      }
      try {
        if (window.DataManager && DataManager.isDatabaseLoaded) diag.dbLoaded = !!DataManager.isDatabaseLoaded();
      } catch (e) {}
      try {
        if (document.fonts) diag.fontCheck = !!document.fonts.check('10px "GameFont"');
      } catch (e) {}
      try {
        var c = document.querySelector('canvas');
        if (c) {
          var r = c.getBoundingClientRect();
          diag.canvas = 'x=' + Math.round(r.left) + ' y=' + Math.round(r.top) + ' w=' + Math.round(r.width) + ' h=' + Math.round(r.height) + ' bmp=' + (c.width || 0) + 'x' + (c.height || 0);
        } else diag.canvas = 'none';
      } catch (e) {}
      // Bila game pulih setelah overlay macet tampil, sembunyikan overlay
      // dan bersihkan penanda crash (tidak perlu tawaran restore di boot
      // berikutnya).
      if (stuckShown && stuckBox && stuckBox.style.display !== 'none' && !isStuck()) {
        hideStuck();
        try { localStorage.removeItem(CRASH_KEY); } catch (e) {}
        milestone('recovered after stuck overlay');
      }
    } catch (e) {}
    render();
  }
  milestone('watchdog start (debug=' + DEBUG + ')');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { milestone('DOMContentLoaded'); });
  setInterval(poll, 500);
  poll();
  try { console.log('[shell] watchdog aktif (debug=' + DEBUG + ')'); } catch (e) {}
})();
