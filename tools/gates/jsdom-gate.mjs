// JSDOM GATE (main) for Coffin virtual-gamepad.js v12 (B17, build 16; B18: baked 17; B20: baked 20).
// Replaces the vm harness (smoke-dom.mjs) as the main gate: a REAL DOM
// (real HTML parser + DOM + event loop + localStorage, like the jsdom
// B15 /tmp/b15-jsdom/test.mjs + interact.mjs). Page + scripts are served
// via a local HTTP server (like Capacitor serving https://localhost/);
// minimal game stub: SceneManager._scene = Scene_Title, DataManager, Input,
// Window_TitleCommand with 5 commands.
// Usage: node jsdom-gate.mjs <file-vg.js> [--mobile-init <path>]
//        [--fetch reject|v16|v17|v18] [--seed '{"k":"v"}']
//   --mobile-init default: mobile-init.js in the same folder as this gate.
//   --fetch reject = offline (no fetch call may happen);
//   --fetch v16/v17/v18 = the stub serves a remote version file with that version
//     (older / same / newer than the baked GP8_VERSION). The gamepad makes no
//     network requests of its own, so in ALL modes no fetch call may happen -
//     the stub only proves the gamepad never phones home, even when a newer
//     version is served.
// Exit 0 if all asserts pass, 1 if any fails.
// NEGATIVE CONTROL: this gate MUST FAIL on old v11 code (still patching
// title + hardcoded ID labels + touch-action:none + .gp-dc) - if it passes
// on old code, the gate is invalid.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from 'jsdom';
const { JSDOM, VirtualConsole } = pkg;

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--'));
if (!file) { console.error('Usage: node jsdom-gate.mjs <file-vg.js> [--mobile-init <path>] [--fetch reject|v16|v17|v18] [--seed \'{...}\']'); process.exit(2); }
const getOpt = (name, def) => {
  const i = argv.indexOf(name);
  return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def;
};
const gateDir = path.dirname(fileURLToPath(import.meta.url));
const miPath = getOpt('--mobile-init', path.join(gateDir, 'mobile-init.js'));
const fetchMode = getOpt('--fetch', 'reject');
const seedArg = argv.find((a) => a.startsWith('--seed='));
const seed = seedArg ? JSON.parse(seedArg.slice(7)) : {};
if (fetchMode !== 'reject' && fetchMode !== 'v16' && fetchMode !== 'v17' && fetchMode !== 'v18') { console.error('JSDOM-GATE FAIL: --fetch must be reject|v16|v17|v18, got: ' + fetchMode); process.exit(2); }

const vgCode = fs.readFileSync(file, 'utf8');
const miCode = fs.readFileSync(miPath, 'utf8');
const verMatch = vgCode.match(/var GP8_VERSION=(\d+);/);
const bakedVersion = verMatch ? Number(verMatch[1]) : null;
const vgName = file.split(/[/\\]/).pop();

const stubs = `
<script>
function SceneManager() {}
SceneManager._scene = { constructor: { name: 'Scene_Title' } };
var DataManager = { loadDataFile: function(){}, onLoad: function(){} };
var Input = { keyMapper: {38:'up',40:'down',37:'left',39:'right',90:'ok',88:'cancel',27:'menu'}, _currentState: {} };
function Window_TitleCommand() {}
Window_TitleCommand.prototype.makeCommandList = function () {
  this._list = [
    { name: 'Permainan Baru', symbol: 'newGame' },
    { name: 'Lanjutkan', symbol: 'continue' },
    { name: 'Pengaturan', symbol: 'options' },
    { name: 'Credits', symbol: 'credits' },
    { name: 'Quit Game', symbol: 'exitGame' },
  ];
};
</script>`;
const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Test</title>
<style>body { touch-action: manipulation; } canvas { touch-action: none; }</style>
<script src="/mobile-init.js"></script>
<script src="/vg-under-test.js"></script>
</head><body style="background-color: black">
<div id="game"><canvas width="816" height="624"></canvas></div>
${stubs}
</body></html>`;

const server = http.createServer((req, res) => {
  if (req.url === '/test.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); }
  else if (req.url === '/mobile-init.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }); res.end(miCode); }
  else if (req.url === '/vg-under-test.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }); res.end(vgCode); }
  else { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const errors = [];
const navErrors = [];
const consoleLogs = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => {
  const msg = String((e && e.stack) || (e && e.message) || e);
  if (msg.indexOf('Not implemented: navigation') >= 0) navErrors.push(msg);
  else errors.push('JSDOM-ERROR: ' + msg);
});
vc.on('error', (...a) => errors.push('CONSOLE-ERROR: ' + a.join(' ')));
vc.on('log', (...a) => consoleLogs.push(a.join(' ')));

const fetchCalls = [];
const dom = await JSDOM.fromURL(`http://127.0.0.1:${port}/test.html`, {
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  virtualConsole: vc,
  beforeParse(window) {
    for (const [k, v] of Object.entries(seed)) window.localStorage.setItem(k, v);
    window.__gpFetchCalls = fetchCalls;
    window.fetch = (url) => {
      fetchCalls.push(String(url));
      if (fetchMode === 'reject') return Promise.reject(new Error('offline (stub)'));
      if (fetchMode === 'v16') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 16, name: '1.6', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
      if (fetchMode === 'v17') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 17, name: '1.7', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
      if (fetchMode === 'v18') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 18, name: '1.8', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
      return Promise.reject(new Error('fetch stub: unknown mode'));
    };
  },
});
await new Promise((r) => {
  const to = setTimeout(() => r(), 9000);
  dom.window.addEventListener('load', () => setTimeout(() => { clearTimeout(to); r(); }, 3200));
});
const { document } = dom.window;
const byId = (id) => document.getElementById(id);
const q = (s) => document.querySelector(s);
const disp = (el) => (el ? (el.style.display || '(default)') : '(none)');
const bootEl = byId('gp-boot');
const bootLs = dom.window.localStorage.getItem('gp-boot');
const errEl = byId('gp-last-error');
const con = byId('gp-con');
const credit = byId('port-credit');
const langBtn = byId('lang-btn');
const gear = q('.gp-tb');
const panel = q('.gp-panel');
const actEls = [...document.querySelectorAll('.gp-act > div')].map((e) => e.textContent);

// v12 interaction: gear -> panel must open (phase 1: initial language labels);
// then change lang in localStorage + wait 900 ms (500 ms guard interval
// -> applyPanelLang) -> phase 2: opposite language labels. Only after that
// does langBtn toggle.
const initialLang = seed['tcoaal-lang'] || 'id';
const otherLang = initialLang === 'id' ? 'en' : 'id';
const LABELS_ID = ['Kontrol', 'Tampilkan tombol', 'Semua kontrol', 'Kontrol gerak (Joystick/D-Pad)', 'Tombol A', 'Tombol B', 'Tombol Menu', 'Opasitas tombol', 'Edit posisi (seret tombol)', 'Audio (diagnostik)', 'Tes bunyi', 'Tutup'];
const LABELS_EN = ['Controls', 'Show buttons', 'All controls', 'Move controls (Joystick/D-Pad)', 'A Button', 'B Button', 'Menu Button', 'Button opacity', 'Edit layout (drag buttons)', 'Audio (diagnostics)', 'Test sound', 'Close'];
const labelsFor = (lang) => (lang === 'en' ? LABELS_EN : LABELS_ID);
let gearOpensPanel = false;
if (gear && panel) {
  gear.dispatchEvent(new dom.window.Event('touchstart', { bubbles: true, cancelable: true }));
  gearOpensPanel = panel.style.display === 'block';
}
const panelTextOf = () => (panel ? panel.textContent : '');
const audDivs = () => [...document.querySelectorAll('.gp-aud div')];
const audErrOf = () => { const d = audDivs(); return d[2] ? d[2].textContent : null; };
const audMsgOf = () => { const d = audDivs(); return d[3] ? d[3].textContent : null; };
const beepBtnOf = () => [...document.querySelectorAll('.gp-sbtn')].find((e) => e.textContent === 'Tes bunyi' || e.textContent === 'Test sound');
const clickBeep = () => { const b = beepBtnOf(); if (b) b.dispatchEvent(new dom.window.Event('touchstart', { bubbles: true, cancelable: true })); };
const editDoneOf = () => { const e = byId('gp-editdone'); return e ? e.textContent : null; };
clickBeep();
const phase1 = { lang: initialLang, panelText: panelTextOf(), editDone: editDoneOf(), audErr: audErrOf(), audMsg: audMsgOf() };
dom.window.localStorage.setItem('tcoaal-lang', otherLang);
await new Promise((r) => setTimeout(r, 900));
clickBeep();
const phase2 = { lang: otherLang, panelText: panelTextOf(), editDone: editDoneOf(), audErr: audErrOf(), audMsg: audMsgOf() };
// Panel + D-pad CSS (v12): the .gp-panel rule from the IIFE's style element
// (the first style in head is the test page's style, not the IIFE's).
const cssText = [...document.querySelectorAll('style')].map((e) => e.textContent || '').join('\n');
const panelCssStart = cssText.indexOf('.gp-panel{');
const panelCss = panelCssStart >= 0 ? cssText.slice(panelCssStart, cssText.indexOf('}', panelCssStart)) : '';
const dpadEl = q('.gp-dpad');
const dpadKids = dpadEl ? [...dpadEl.children] : [];
// Interaction: langBtn -> toggles localStorage (+ reload, recorded as a nav error).
const langBefore = dom.window.localStorage.getItem('tcoaal-lang');
let langAfter = langBefore;
if (langBtn) {
  langBtn.dispatchEvent(new dom.window.Event('touchstart', { bubbles: true, cancelable: true }));
  langAfter = dom.window.localStorage.getItem('tcoaal-lang');
}
// Title command translation: ID vs EN mode (getLang is read live).
const titleNames = () => {
  const tw = Object.create(dom.window.Window_TitleCommand.prototype);
  dom.window.Window_TitleCommand.prototype.makeCommandList.call(tw);
  return tw._list.map((c) => c.name);
};
dom.window.localStorage.setItem('tcoaal-lang', 'id');
const namesId = titleNames();
dom.window.localStorage.setItem('tcoaal-lang', 'en');
const namesEn = titleNames();

const checks = [];
const chk = (label, ok) => checks.push({ label, ok: !!ok });
chk('no JS errors (jsdom/console, except reload navigation)', errors.length === 0);
chk('GP8_VERSION readable from IIFE', bakedVersion !== null);
chk('#gp-con exists', !!con);
chk('#gp-con visible (display flex)', con && con.style.display === 'flex');
chk('#port-credit exists + visible on title', credit && credit.style.display === 'block');
chk('#lang-btn exists + visible on title', langBtn && langBtn.style.display === 'block');
chk('#gp-boot marker exists + text GP v' + bakedVersion + ' OK', bootEl && bootEl.textContent === ('GP v' + bakedVersion + ' OK'));
chk("localStorage gp-boot = v' + bakedVersion + ':OK:...'", bootLs && bootLs.indexOf('v' + bakedVersion + ':OK:') === 0);
chk("console.log '[gp] boot v' + bakedVersion recorded", consoleLogs.some((l) => l.indexOf('[gp] boot v' + bakedVersion) >= 0));
chk('#gp-last-error absent (init succeeded)', !errEl);
chk('gear (.gp-tb) exists', !!gear);
chk('gear opens the settings panel', gearOpensPanel);
chk('D-pad visible (pad mode)', q('.gp-dpad') && q('.gp-dpad').style.display === 'block');
chk('A/B/menu pad visible + 3 buttons + order menu,A,B', q('.gp-act') && q('.gp-act').style.display === 'flex' && document.querySelectorAll('.gp-btn').length === 3 && actEls.length === 3 && actEls[0] === '\u2261' && actEls[1] === 'A' && actEls[2] === 'B');
chk('EN/ID button toggles localStorage', langBtn && langAfter !== null && langAfter !== langBefore);
chk('installTitleLangPatch absent from IIFE (v10 title patch removed)', !vgCode.includes('installTitleLangPatch'));
chk("'Kredit'/'Keluar Permainan' absent from IIFE", !vgCode.includes('Kredit') && !vgCode.includes('Keluar Permainan'));
chk('title ID: Credits/Quit Game stay English (title patch removed)', namesId.join('|') === 'Permainan Baru|Lanjutkan|Pengaturan|Credits|Quit Game');
chk('title EN: Credits/Quit Game stay English', namesEn.join('|') === 'Permainan Baru|Lanjutkan|Pengaturan|Credits|Quit Game');
chk('panel CSS: touch-action pan-y + overflow-y auto', panelCss.includes('touch-action:pan-y') && panelCss.includes('overflow-y:auto'));
chk('panel CSS: overscroll-behavior contain', panelCss.includes('overscroll-behavior:contain'));
chk('.gp-dc absent (element + CSS)', !q('.gp-dc') && !cssText.includes('.gp-dc'));
chk('D-pad has exactly 4 children, all .gp-db', dpadKids.length === 4 && dpadKids.every((e) => e.className.split(' ').includes('gp-db')));
chk('initial language panel labels (' + phase1.lang + ') correct', labelsFor(phase1.lang).every((t) => phase1.panelText.includes(t)) && !labelsFor(otherLang).some((t) => phase1.panelText.includes(t)));
chk('opposite language panel labels (' + phase2.lang + ') correct after language change (interval guard)', labelsFor(phase2.lang).every((t) => phase2.panelText.includes(t)) && !labelsFor(phase1.lang).some((t) => phase2.panelText.includes(t)));
chk('Done button follows language', phase1.editDone === (phase1.lang === 'id' ? 'Selesai' : 'Done') && phase2.editDone === (phase2.lang === 'id' ? 'Selesai' : 'Done'));
chk('audio diagnostics follow language (Last error)', phase1.audErr === (phase1.lang === 'id' ? 'Error terakhir: -' : 'Last error: -') && phase2.audErr === (phase2.lang === 'id' ? 'Error terakhir: -' : 'Last error: -'));
chk('Test sound message follows language', phase1.audMsg === (phase1.lang === 'id' ? 'AudioContext belum dibuat' : 'AudioContext not created yet') && phase2.audMsg === (phase2.lang === 'id' ? 'AudioContext belum dibuat' : 'AudioContext not created yet'));
chk('no fetch( call in the gamepad code', !vgCode.includes('fetch('));
chk('no window.open call in the gamepad code', !vgCode.includes('window.open'));
chk('no fetch call at runtime in any fetch mode (gamepad makes no requests)', fetchCalls.length === 0);

const report = {
  gate: 'jsdom-gate.mjs', file: vgName, fetchMode, seed, bakedVersion,
  jsErrors: errors, navErrors: navErrors.length, consoleLogs,
  con: disp(con), credit: disp(credit), langBtn: disp(langBtn),
  gpBoot: bootEl ? bootEl.textContent : '(none)',
  gpBootLs: bootLs, gpLastError: errEl ? errEl.textContent : null,
  gear: !!gear, gearOpensPanel, dpad: disp(q('.gp-dpad')), joy: disp(q('.gp-joy')),
  act: disp(q('.gp-act')), btnCount: document.querySelectorAll('.gp-btn').length,
  actOrder: actEls, panel: disp(panel),
  langToggle: { before: langBefore, after: langAfter, reloadAttempted: navErrors.length > 0 },
  titleId: namesId, titleEn: namesEn, fetchCalls, panelCss, dpadKids: dpadKids.length, labelsPhase1: phase1, labelsPhase2: phase2,
  bodyChildren: [...document.body.children].map((e) => e.tagName + '#' + (e.id || '') + '.' + (e.className || '')),
  checks,
  pass: checks.every((c) => c.ok),
};
console.log(JSON.stringify(report, null, 2));
console.log('JSDOM-GATE ' + (report.pass ? 'PASS' : 'FAIL') + ' (' + checks.filter((c) => c.ok).length + '/' + checks.length + ' checks)');
server.close();
process.exit(report.pass ? 0 : 1);
