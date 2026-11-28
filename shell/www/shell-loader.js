/* Coffin Shell - injected into the extracted game page AFTER virtual-gamepad.js.
 * Adds a "Ganti file game / Change game file" button at the end of the gear
 * panel, returning to the loader page (CoffinShell.showLoader, or the loader
 * URL as fallback). Guards everything: if the gamepad panel never appears
 * or CoffinShell is absent (page opened in a desktop browser), it does
 * nothing and never throws. */
(function () {
  'use strict';

  var going = false;

  function lang() {
    try { return localStorage.getItem('tcoaal-lang') || 'id'; } catch (e) { return 'id'; }
  }
  function label() {
    return lang() === 'en' ? 'Change game file' : 'Ganti file game';
  }
  function goLoader() {
    if (going) return;
    going = true;
    try {
      if (window.CoffinShell && window.CoffinShell.showLoader) {
        window.CoffinShell.showLoader();
        return;
      }
    } catch (e) {}
    try { window.location.href = 'https://localhost/'; } catch (e) { going = false; }
  }
  function addBtn() {
    var p = null;
    try { p = document.querySelector('.gp-panel'); } catch (e) { return false; }
    if (!p) return false;
    if (document.getElementById('gp-change-game')) return true;
    var b = document.createElement('button');
    b.id = 'gp-change-game';
    b.className = 'gp-sbtn ghost';
    b.type = 'button';
    b.textContent = label();
    b.addEventListener('touchstart', function (e) { try { e.stopPropagation(); } catch (err) {} goLoader(); }, false);
    b.addEventListener('click', function (e) { try { e.preventDefault(); } catch (err) {} goLoader(); }, false);
    p.appendChild(b);
    return true;
  }
  function init() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      try {
        if (addBtn() || tries > 150) clearInterval(iv);
      } catch (e) {
        if (tries > 150) clearInterval(iv);
      }
    }, 200);
    setInterval(function () {
      try {
        var b = document.getElementById('gp-change-game');
        if (b) b.textContent = label();
      } catch (e) {}
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  try { console.log('[shell] shell-loader aktif'); } catch (e) {}
})();
