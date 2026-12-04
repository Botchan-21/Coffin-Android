// Tes Panel Pengaturan v22 (rebuild dari panel-mockup.html) — jsdom.
// Jalankan dari tools/gates/ (di sana ada node_modules/jsdom):
//   node test-panel.mjs
// Menguji: buka/tutup panel, tab Settings/Language/Game, chip single-select
// + toggle, slider + output %, pencarian bahasa, bahasa "soon" tetap
// nonaktif, tombol Game (Change game file -> CoffinShell.showLoader),
// edit mode + reset, dan aturan CSS anti-clip horizontal.
// BUKAN pengganti uji visual di HP (lihat PANEL.md).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/coffin-v22/tools/gates/smoke-dom.mjs');
const { JSDOM } = require('jsdom');
const code = fs.readFileSync('/home/hatch/workspace/coffin-v22/shell/www/virtual-gamepad.js', 'utf8');
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body><div id="game"></div></body></html>', { url: 'https://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const w = dom.window;
w.navigator.vibrate = () => true;
w.navigator.getGamepads = () => [];
w.Input = { keyMapper: { 38: 'up', 40: 'down', 37: 'left', 39: 'right', 90: 'ok', 88: 'cancel', 27: 'menu', 34: 'ff', 16: 'shift' }, _currentState: {}, _latestButton: null, _pressedTime: 0 };
w.DataManager = { isDatabaseLoaded: () => true, loadDataFile: null };
w.SceneManager = { _scene: { constructor: { name: 'Scene_Title' } } };
w.Graphics = { boxWidth: 816, boxHeight: 624 };
// Probe bahasa: id/en ada (200), es/pt-br/vi belum ada (404) — seperti HP
// tanpa paket bahasa terpasang.
class FakeXHR {
  constructor() { this.timeout = 0; this.status = 0; this.onload = null; this.onerror = null; this.ontimeout = null; }
  open(m, url) { this._url = url; }
  send() {
    const ok = /data-(id|en)\//.test(this._url || '');
    setTimeout(() => { this.status = ok ? 200 : 404; if (this.onload) this.onload(); }, 0);
  }
}
w.XMLHttpRequest = FakeXHR;
let showLoaderCalls = 0;
w.CoffinShell = { showLoader() { showLoaderCalls++; } };
w.localStorage.setItem('tcoaal-lang', 'en');
w.eval(code);
await new Promise((r) => setTimeout(r, 300));
const T = w.__gp22test;
let pass = 0, fail = 0;
const chk = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const byId = (id) => w.document.getElementById(id);
const q = (s) => w.document.querySelector(s);
const qa = (s) => [...w.document.querySelectorAll(s)];
const click = (el) => { if (!el) return false; el.dispatchEvent(new w.Event('click', { bubbles: true, cancelable: true })); return true; };
const setRange = (el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!T) { console.log('FAIL: no __gp22test'); process.exit(1); }
chk('__gp22test ada', !!T);
chk('#gp-con ada', !!byId('gp-con'));
const panel = q('.gp-panel');
chk('.gp-panel ada', !!panel);
chk('#gp-editdone ada', !!byId('gp-editdone'));
chk('#gp-msg (status mockup) ada', !!byId('gp-msg'));

// --- Semua kontrol wajib ada (inventory perilaku v22) ---
const needIds = ['gp-nav-close', 'gp-opt-joy', 'gp-opt-pad', 'gp-chip-master', 'gp-chip-move', 'gp-chip-a', 'gp-chip-b', 'gp-chip-ff',
  'gp-op', 'gp-opv', 'gp-size', 'gp-sizev', 'gp-disp-letterbox', 'gp-disp-stretch', 'gp-disp-crop', 'gp-notch',
  'gp-vol-bgm', 'gp-vol-bgmv', 'gp-vol-se', 'gp-vol-sev', 'gp-vol-me', 'gp-vol-mev', 'gp-test-sound', 'gp-sound-status',
  'gp-q-rs75', 'gp-q-rs100', 'gp-q-fps30', 'gp-q-fps60', 'gp-q-batt', 'gp-q-fps',
  'gp-in-dead', 'gp-in-deadv', 'gp-in-sens', 'gp-in-sensv', 'gp-in-vib', 'gp-in-vibv', 'gp-in-left', 'gp-physpad',
  'gp-reset-layout', 'gp-edit', 'gp-lang-search', 'gp-lang-auto', 'gp-lang-list', 'gp-add-lang',
  'gp-quick-save', 'gp-quick-load', 'gp-qs-status', 'gp-change-game', 'gp-ver-info', 'gp-close-game'];
const missing = needIds.filter((id) => !byId(id));
chk('semua kontrol panel ada (' + needIds.length + ' id)', missing.length === 0, 'hilang: ' + missing.join(','));
chk('6 section di tampilan kontrol', qa('#gp-v-kontrol .gp-sec').length === 6, 'dapat ' + qa('#gp-v-kontrol .gp-sec').length);
chk('label section mengikuti mockup (Movement mode/On-screen buttons/Display/Sound/Quality/Input)',
  ['Movement mode', 'On-screen buttons', 'Display', 'Sound', 'Quality', 'Input'].every((h) => qa('#gp-v-kontrol .gp-sec > h2').some((e) => e.textContent === h)));

// --- Buka panel lewat gear (touchstart+touchend, hit-test dengan rect stub) ---
chk('panel tertutup di awal', !panel.classList.contains('open'));
const sys = q('.gp-sys');
const sysBtns = qa('.gp-sys > *');
const rects = [{ left: 0, top: 0, width: 44, height: 44 }, { left: 60, top: 0, width: 44, height: 44 }, { left: 120, top: 0, width: 44, height: 44 }];
sysBtns.forEach((el, i) => { const r = rects[i]; el.getBoundingClientRect = () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top }); });
const gear = q('.gp-tb');
const touchAt = (type, x, y) => { const ev = new w.Event(type, { bubbles: true, cancelable: true }); ev.clientX = x; ev.clientY = y; gear.dispatchEvent(ev); };
touchAt('touchstart', 82, 22); touchAt('touchend', 82, 22);
chk('gear membuka panel', panel.classList.contains('open'));
await sleep(150); // probe bahasa (XHR stub) selesai

// --- Tab switching ---
const tab = (v) => q('.gp-tab[data-view="' + v + '"]');
const vis = (id) => { const el = byId(id); return el && el.style.display !== 'none'; };
click(tab('bahasa'));
chk('tab Language: tampil bahasa, kontrol sembunyi', vis('gp-v-bahasa') && !vis('gp-v-kontrol'));
chk('tab Language aria-selected', tab('bahasa').getAttribute('aria-selected') === 'true' && tab('kontrol').getAttribute('aria-selected') === 'false');
click(tab('game'));
chk('tab Game: tampil game, bahasa sembunyi', vis('gp-v-game') && !vis('gp-v-bahasa'));
click(tab('kontrol'));
chk('tab Settings: tampil kontrol + class gp-grid', vis('gp-v-kontrol') && byId('gp-v-kontrol').classList.contains('gp-grid'));

// --- Chip single-select: Movement mode ---
chk('mode awal pad (aria-pressed)', byId('gp-opt-pad').getAttribute('aria-pressed') === 'true');
click(byId('gp-opt-joy'));
chk('klik Joystick -> joy aktif, pad mati', byId('gp-opt-joy').getAttribute('aria-pressed') === 'true' && byId('gp-opt-pad').getAttribute('aria-pressed') === 'false' && w.localStorage.getItem('tcoaal-gp-mode') === 'joy');
click(byId('gp-opt-pad'));
chk('klik D-Pad -> kembali pad', byId('gp-opt-pad').getAttribute('aria-pressed') === 'true' && w.localStorage.getItem('tcoaal-gp-mode') === 'pad');

// --- Chip toggle: tombol A di layar ---
chk('chip A awal aktif', byId('gp-chip-a').getAttribute('aria-pressed') === 'true');
click(byId('gp-chip-a'));
chk('klik chip A -> mati + tersimpan', byId('gp-chip-a').getAttribute('aria-pressed') === 'false' && JSON.parse(w.localStorage.getItem('tcoaal-gp-settings')).show.a === false);
click(byId('gp-chip-a'));
chk('klik chip A lagi -> hidup', byId('gp-chip-a').getAttribute('aria-pressed') === 'true');

// --- Slider + output % ---
setRange(byId('gp-op'), 0.5);
chk('slider opasitas 0.5 -> output 50%', byId('gp-opv').textContent === '50%', byId('gp-opv').textContent);
setRange(byId('gp-in-dead'), 25);
chk('slider deadzone 25 -> output 25%', byId('gp-in-deadv').textContent === '25%', byId('gp-in-deadv').textContent);
setRange(byId('gp-vol-bgm'), 30);
chk('slider BGM 30 -> output 30%', byId('gp-vol-bgmv').textContent === '30%', byId('gp-vol-bgmv').textContent);
setRange(byId('gp-in-sens'), 120);
chk('slider sensitivitas 120 -> output 120%', byId('gp-in-sensv').textContent === '120%', byId('gp-in-sensv').textContent);

// --- Display single-select + toggle notch ---
click(byId('gp-disp-stretch'));
chk('klik Stretch -> stretch aktif, letterbox mati', byId('gp-disp-stretch').getAttribute('aria-pressed') === 'true' && byId('gp-disp-letterbox').getAttribute('aria-pressed') === 'false' && w.localStorage.getItem('tcoaal-display-mode') === 'stretch');
click(byId('gp-disp-letterbox'));
chk('klik Letterbox -> kembali', byId('gp-disp-letterbox').getAttribute('aria-pressed') === 'true');

// --- Quality chips ---
click(byId('gp-q-rs75'));
chk('klik 0.75x -> aktif', byId('gp-q-rs75').getAttribute('aria-pressed') === 'true' && byId('gp-q-rs100').getAttribute('aria-pressed') === 'false');
click(byId('gp-q-fps30'));
chk('klik FPS 30 -> aktif', byId('gp-q-fps30').getAttribute('aria-pressed') === 'true' && byId('gp-q-fps60').getAttribute('aria-pressed') === 'false');
click(byId('gp-q-rs100')); click(byId('gp-q-fps60'));

// --- Tes suara + Quick Save (status muncul) ---
click(byId('gp-test-sound'));
chk('tes suara menulis status', (byId('gp-sound-status').textContent || '').length > 0, byId('gp-sound-status').textContent);
click(tab('game'));
click(byId('gp-quick-save'));
chk('quick save di title -> status "hanya saat bermain"', (byId('gp-qs-status').textContent || '').indexOf('hanya bisa dipakai saat bermain') >= 0 || (byId('gp-qs-status').textContent || '').indexOf('only works while playing') >= 0, byId('gp-qs-status').textContent);
chk('status juga tercermin di #gp-msg', byId('gp-msg').textContent === byId('gp-qs-status').textContent);

// --- Bahasa: probe, search, soon nonaktif, ganti butuh konfirmasi ---
click(tab('bahasa'));
const rows = () => qa('#gp-lang-list .gp-lang');
chk('5 baris bahasa ter-render', rows().length === 5, 'dapat ' + rows().length);
const rowByCode = (c) => rows().find((r) => r.getAttribute('data-code') === c);
chk('es/pt-br/vi ditandai soon + nonaktif', ['es', 'pt-br', 'vi'].every((c) => { const r = rowByCode(c); return r && r.classList.contains('dis') && (r.textContent || '').indexOf('soon') >= 0; }));
chk('id/en aktif (tanpa soon)', ['id', 'en'].every((c) => { const r = rowByCode(c); return r && !r.classList.contains('dis'); }));
const search = byId('gp-lang-search');
search.value = 'indo'; search.dispatchEvent(new w.Event('input', { bubbles: true }));
chk('search "indo" -> hanya 1 baris terlihat', rows().filter((r) => r.style.display !== 'none').length === 1, rows().filter((r) => r.style.display !== 'none').map((r) => r.getAttribute('data-code')).join(','));
search.value = ''; search.dispatchEvent(new w.Event('input', { bubbles: true }));
chk('search dikosongkan -> semua baris terlihat', rows().filter((r) => r.style.display !== 'none').length === 5);
const confirmEl = () => byId('gp-confirm');
click(rowByCode('es'));
chk('klik bahasa soon -> tidak ada dialog konfirmasi', !confirmEl() || confirmEl().style.display !== 'flex');
chk('klik bahasa soon -> bahasa tidak berubah', w.localStorage.getItem('tcoaal-lang') === 'en');
click(rowByCode('id'));
chk('klik Bahasa Indonesia -> dialog konfirmasi ganti bahasa muncul', confirmEl() && confirmEl().style.display === 'flex' && (byId('gp-ct') || {}).textContent === 'Change language?');
const cancelBtn = () => qa('#gp-cb .gp-cbtn').find((b) => b.textContent === 'Cancel');
click(cancelBtn());
chk('Batal di dialog -> dialog tertutup, bahasa tetap en', (!confirmEl() || confirmEl().style.display !== 'flex') && w.localStorage.getItem('tcoaal-lang') === 'en');

// --- Game: Change game file -> CoffinShell.showLoader ---
click(tab('game'));
click(byId('gp-change-game'));
chk('Change game file memanggil CoffinShell.showLoader', showLoaderCalls === 1, 'calls=' + showLoaderCalls);
chk('info versi tampil (Gamepad v22)', (byId('gp-ver-info').textContent || '').indexOf('Gamepad v22') >= 0, byId('gp-ver-info').textContent);

// --- Reset layout: konfirmasi, lalu batal ---
click(tab('kontrol'));
click(byId('gp-reset-layout'));
chk('Reset layout -> dialog konfirmasi muncul', confirmEl() && confirmEl().style.display === 'flex' && (byId('gp-ct') || {}).textContent === 'Reset layout?');
click(cancelBtn());
chk('Batal reset -> dialog tertutup', !confirmEl() || confirmEl().style.display !== 'flex');

// --- Edit mode (Arrange buttons) ---
click(byId('gp-edit'));
chk('Arrange buttons -> panel tertutup + tombol Selesai muncul', !panel.classList.contains('open') && byId('gp-editdone').style.display === 'block');
byId('gp-editdone').dispatchEvent(new w.Event('touchstart', { bubbles: true, cancelable: true }));
chk('Selesai -> keluar edit mode', byId('gp-editdone').style.display === 'none');

// --- FPS overlay toggle ---
touchAt('touchstart', 82, 22); touchAt('touchend', 82, 22);
chk('gear membuka panel lagi', panel.classList.contains('open'));
click(byId('gp-q-fps'));
chk('Show FPS -> overlay tampil', byId('gp-fps') && byId('gp-fps').style.display === 'block');
click(byId('gp-q-fps'));
chk('Show FPS lagi -> overlay sembunyi', byId('gp-fps').style.display === 'none');

// --- Tutup via nav Close ---
click(byId('gp-nav-close'));
chk('tombol Close di nav menutup panel', !panel.classList.contains('open'));

// --- Aturan CSS anti-clip (akar masalah di HP) ---
const cssText = qa('style').map((e) => e.textContent || '').join('\n');
const ruleOf = (sel) => { const i = cssText.indexOf(sel + '{'); return i >= 0 ? cssText.slice(i, cssText.indexOf('}', i)) : ''; };
const panelCss = ruleOf('.gp-panel');
chk('CSS .gp-panel: overflow-x hidden + overflow-y auto + pan-y', panelCss.includes('overflow-x:hidden') && panelCss.includes('overflow-y:auto') && panelCss.includes('touch-action:pan-y'), panelCss.slice(0, 200));
chk('CSS .gp-panel: lebar mockup (max-width 860px, bukan 680px tetap)', panelCss.includes('max-width:min(860px,94vw)') && !cssText.includes('width:680px'));
const pbodyCss = ruleOf('.gp-pbody');
chk('CSS .gp-pbody: min-width 0 + overflow-x hidden', pbodyCss.includes('min-width:0') && pbodyCss.includes('overflow-x:hidden'));
const gridCss = ruleOf('.gp-grid');
chk('CSS .gp-grid: auto-fit minmax(min(100%,260px),1fr)', gridCss.includes('repeat(auto-fit,minmax(min(100%,260px),1fr))'));
const secCss = ruleOf('.gp-sec');
chk('CSS .gp-sec: min-width 0', secCss.includes('min-width:0'));
chk('CSS: media query landscape >=560px + nav 160px', cssText.includes('@media (orientation:landscape) and (min-width:560px)') && cssText.includes('width:160px'));
chk('CSS: tidak ada class gp-land fungsional', !cssText.includes('.gp-panel.gp-land') && !code.includes("contains('gp-land')"));
chk('CSS: tidak ada baris lama min-width 118px', !cssText.includes('min-width:118px'));
const wideInline = qa('.gp-panel *').filter((el) => el.style && el.style.width);
chk('tidak ada elemen panel dengan inline width', wideInline.length === 0, wideInline.map((e) => e.id || e.className).join(','));
const fixedW = [...cssText.matchAll(/width:(\d+)px/g)].map((m) => Number(m[1])).filter((n) => n > 0);
chk('tidak ada lebar tetap > panel di CSS panel', !fixedW.some((n) => n > 860), 'lebar: ' + fixedW.join(','));

console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
