/* Coffin Shell v18 - diagnostic watchdog (injected FIRST into the game page).
 * Captures errors + failed requests + boot status (scene, database, font,
 * canvas) and shows them in a small overlay. No dependencies, never
 * throws into the game. In release builds (debug OFF) it only records into
 * window.__shellDiag, with no overlay and no XHR wrapping. */
(function () {
  'use strict';
  var t0 = Date.now();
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
    } catch (e) {}
    render();
  }
  milestone('watchdog start (debug=' + DEBUG + ')');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { milestone('DOMContentLoaded'); });
  setInterval(poll, 500);
  poll();
  try { console.log('[shell] watchdog aktif (debug=' + DEBUG + ')'); } catch (e) {}
})();
