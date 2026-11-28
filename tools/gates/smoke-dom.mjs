// Runtime DOM smoke test for the gamepad script (B14, fixed in B16 v11, B17: v12, B18: baked 17; B20: baked 20).
// Runs the generated virtual-gamepad.js in a minimal DOM harness
// (no jsdom / no browser), then asserts the overlay is actually alive:
// con/credit/langBtn exist + are visible on the title, gear opens the panel,
// EN/ID button exists. A string-only check is NOT enough (build 13 lesson).
// v11 FIX (B16, second layer after jsdom): the El.insertBefore stub
// NOW throws NotFoundError when the reference node is not a child (per
// the DOM spec) - the old stub fell back to push and gave a false PASS
// for the build 11-14 bug.
// B20: the gamepad makes no network requests. The fetch modes are kept
// as a negative control: the stub still serves a remote version file
// (older / same / newer / 404 / bad JSON), and in EVERY mode the gate
// asserts no fetch call happens.
// DOMContentLoaded is fired inside try/catch so an init throw (v8/v9) is recorded
// as a failure, not a harness crash.
// Usage: node smoke-dom.mjs <file.js> [--ready loading|complete]
//        [--seed '{"k":"v"}'] [--fetch reject|v13|v15|v16|v17|v18|v404|badjson] [--scene Scene_Title]
// Exit 0 if all asserts pass, 1 if any fails.
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

class Style {
  constructor() { this._d = {}; }
}
function makeStyle() {
  const d = {};
  const st = new Proxy(d, {
    set(t, p, v) {
      if (p === 'cssText') {
        t.cssText = String(v);
        for (const decl of String(v).split(';')) {
          const i = decl.indexOf(':');
          if (i < 0) continue;
          const k = decl.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          if (k) t[k] = decl.slice(i + 1).trim();
        }
        return true;
      }
      t[p] = v; return true;
    },
    get(t, p) { return t[p]; },
  });
  return st;
}

let elSeq = 0;
class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.style = makeStyle();
    this.className = '';
    this.textContent = '';
    this.id = '';
    this.type = '';
    this.value = '';
    this.checked = false;
    this.min = ''; this.max = ''; this.step = '';
    this._listeners = {};
    this._uid = ++elSeq;
    const self = this;
    this.classList = {
      add(c) { const p = self.className.split(' ').filter(Boolean); if (!p.includes(c)) { p.push(c); self.className = p.join(' '); } },
      remove(c) { self.className = self.className.split(' ').filter((x) => x && x !== c).join(' '); },
      toggle(c, f) { const has = self.className.split(' ').includes(c); const want = f === undefined ? !has : !!f; if (want) self.classList.add(c); else self.classList.remove(c); return want; },
      contains(c) { return self.className.split(' ').includes(c); },
    };
  }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  insertBefore(c, ref) { if (ref !== null && ref !== undefined && !this.children.includes(ref)) { const e = new Error('The child can not be found in the parent.'); e.name = 'NotFoundError'; throw e; } c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; }
  addEventListener(t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener() {}
  dispatch(t, ev) { for (const fn of (this._listeners[t] || [])) fn(ev || fakeEvent(this)); }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }; }
}
export function fakeEvent(target) {
  return {
    target: target || null,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
    changedTouches: [{ identifier: 1, clientX: 50, clientY: 50 }],
  };
}
function walk(el, out) { out.push(el); for (const c of el.children) walk(c, out); return out; }

export async function runSmoke(scriptPath, opts = {}) {
  const code = fs.readFileSync(scriptPath, 'utf8');
  const verMatch = code.match(/var GP8_VERSION=(\d+);/);
  const bakedVersion = verMatch ? Number(verMatch[1]) : null;
  const readyState = opts.readyState || 'loading';
  const seed = opts.seed || {};
  const fetchMode = opts.fetch || 'reject';
  const sceneName = opts.scene || 'Scene_Title';
  const waitMs = opts.waitMs || 1400;
  const errors = [];
  const pageLogs = [];
  const pageConsole = {
    log: (...a) => pageLogs.push(a.join(' ')),
    error: (...a) => { pageLogs.push('ERROR: ' + a.join(' ')); errors.push('CONSOLE-ERROR: ' + a.join(' ')); },
    warn: (...a) => pageLogs.push('WARN: ' + a.join(' ')),
    info: (...a) => pageLogs.push(a.join(' ')),
  };
  const store = new Map(Object.entries(seed));
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(String(k), String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  const winListeners = {};
  const fetchCalls = [];
  const openedUrls = [];
  let reloadCalled = false;
  const fetchStub = (url) => {
    fetchCalls.push(String(url));
    if (fetchMode === 'reject') return Promise.reject(new Error('offline (stub)'));
    if (fetchMode === 'v13') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 13, name: '1.3', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Build 13' }) });
    if (fetchMode === 'v15') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 15, name: '1.5', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
    if (fetchMode === 'v16') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 16, name: '1.6', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
    if (fetchMode === 'v17') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 17, name: '1.7', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
    if (fetchMode === 'v18') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 18, name: '1.8', url: 'https://github.com/Botchan-21/Coffin-Android/releases', notes: 'Banner test (temporary)' }) });
    if (fetchMode === 'v404') return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    if (fetchMode === 'badjson') return Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new Error('bad json')) });
    return Promise.reject(new Error('fetch stub: unknown mode'));
  };
  const setTimeoutW = (fn, ms, ...a) => setTimeout(() => { try { fn(...a); } catch (e) { errors.push('TIMER THROW: ' + (e && e.stack || e)); } }, ms);
  const setIntervalW = (fn, ms, ...a) => setInterval(() => { try { fn(...a); } catch (e) { errors.push('INTERVAL THROW: ' + (e && e.stack || e)); } }, ms);
  const docListeners = {};
  const document = {
    readyState,
    head: new El('head'),
    body: new El('body'),
    createElement: (tag) => new El(tag),
    addEventListener: (t, fn) => { (docListeners[t] = docListeners[t] || []).push(fn); },
    _fire: (t) => { for (const fn of (docListeners[t] || [])) fn(); },
    querySelector: () => null,
  };
  document.getElementById = (id) => { const all = [...walk(document.body, []), ...walk(document.head, [])]; return all.find((e) => e.id === id) || null; };
  const SceneManagerStub = { _scene: { constructor: { name: sceneName } } };
  const DataManagerStub = { loadDataFile() {}, onLoad() {} };
  const InputStub = { keyMapper: {}, _currentState: {} };
  const window = {
    addEventListener: (t, fn) => { (winListeners[t] = winListeners[t] || []).push(fn); },
    location: { reload() { reloadCalled = true; } },
    open: (url, target) => { openedUrls.push({ url, target }); return null; },
    localStorage,
    // In a real browser window === global; mirror the globals onto window
    // (the script uses window.SceneManager / window.DataManager /
    // window.Input / window.WebAudio / window.AudioManager).
    SceneManager: SceneManagerStub,
    DataManager: DataManagerStub,
    Input: InputStub,
    WebAudio: undefined,
    AudioManager: undefined,
    Window_TitleCommand: TitleCommandStub,
  };
  class KeyboardEventStub { constructor(type, init) { this.type = type; this.keyCode = (init && init.keyCode) || 0; this.which = (init && init.which) || 0; } }
  class XHRStub {
    constructor() { this.status = 0; this.responseText = ''; }
    open() {} overrideMimeType() {} send() {} setRequestHeader() {}
  }
  // Window_TitleCommand stub (rpg_windows.js): 3 commands from TextManager
  // (already ID when lang=id) + 2 plugin commands (GALV "Credits", ARP
  // "Quit Game"). v12: NO longer patched (original names must stay).
  function TitleCommandStub() {}
  TitleCommandStub.prototype.makeCommandList = function () {
    this._list = [
      { name: 'Permainan Baru', symbol: 'newGame' },
      { name: 'Lanjutkan', symbol: 'continue' },
      { name: 'Pengaturan', symbol: 'options' },
      { name: 'Credits', symbol: 'credits' },
      { name: 'Quit Game', symbol: 'exitGame' },
    ];
  };
  const sandbox = {
    window, document, localStorage,
    navigator: { userAgent: 'smoke-dom/1.0' },
    fetch: fetchStub,
    setTimeout: setTimeoutW, setInterval: setIntervalW,
    clearTimeout, clearInterval,
    KeyboardEvent: KeyboardEventStub, XMLHttpRequest: XHRStub,
    console: pageConsole,
    WebAudio: undefined, AudioManager: undefined,
    SceneManager: SceneManagerStub,
    DataManager: DataManagerStub,
    Input: InputStub,
    Window_TitleCommand: TitleCommandStub,
  };
  sandbox.window = window;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  let threw = null;
  try { vm.runInContext(code, ctx, { filename: scriptPath }); } catch (e) { threw = e; errors.push('SYNC THROW: ' + (e && e.stack || e)); }
  if (readyState === 'loading') { try { document._fire('DOMContentLoaded'); } catch (e) { errors.push('DOMCONTENTLOADED THROW: ' + (e && e.stack || e)); } }
  for (const fn of (winListeners.load || [])) { try { fn(); } catch (e) { errors.push('LOAD THROW: ' + (e && e.stack || e)); } }
  await new Promise((r) => setTimeout(r, waitMs));
  const all = [...walk(document.body, []), ...walk(document.head, [])];
  const byId = (id) => all.find((e) => e.id === id);
  const byClass = (cls) => all.filter((e) => (e.className || '').split(' ').includes(cls));
  const con = byId('gp-con');
  const credit = byId('port-credit');
  const langBtn = byId('lang-btn');
  const editDone = byId('gp-editdone');
  const gear = byClass('gp-tb')[0] || null;
  const panel = byClass('gp-panel')[0] || null;
  const disp = (el) => (el ? (el.style.display === undefined || el.style.display === '' ? '(default)' : el.style.display) : '(none)');
  const report = { script: scriptPath, readyState, fetchMode, scene: sceneName, errors, threw: threw ? String(threw) : null,
    bakedVersion, pageLogs,
    con: con ? disp(con) : '(none)', credit: credit ? disp(credit) : '(none)',
    langBtn: langBtn ? disp(langBtn) : '(none)', editDone: editDone ? disp(editDone) : '(none)',
    gear: !!gear, dpad: byClass('gp-dpad')[0] ? disp(byClass('gp-dpad')[0]) : '(none)',
    joy: byClass('gp-joy')[0] ? disp(byClass('gp-joy')[0]) : '(none)',
    act: byClass('gp-act')[0] ? disp(byClass('gp-act')[0]) : '(none)',
    btnCount: byClass('gp-btn').length, panel: panel ? disp(panel) : '(none)',
    fetchCalls, reloadCalled, openedUrls,
    localStorage: Object.fromEntries(store) };
  // v12 interaction: gear -> panel opens (phase 1: initial language labels),
  // then change lang in localStorage + wait 800 ms (500 ms guard interval
  // -> applyPanelLang) -> phase 2: opposite language labels. Only after that
  // does langBtn toggle.
  const LABELS_ID = ['Kontrol', 'Tampilkan tombol', 'Semua kontrol', 'Kontrol gerak (Joystick/D-Pad)', 'Tombol A', 'Tombol B', 'Tombol Menu', 'Opasitas tombol', 'Edit posisi (seret tombol)', 'Audio (diagnostik)', 'Tes bunyi', 'Tutup'];
  const LABELS_EN = ['Controls', 'Show buttons', 'All controls', 'Move controls (Joystick/D-Pad)', 'A Button', 'B Button', 'Menu Button', 'Button opacity', 'Edit layout (drag buttons)', 'Audio (diagnostics)', 'Test sound', 'Close'];
  const labelsFor = (lang) => (lang === 'en' ? LABELS_EN : LABELS_ID);
  const initialLang = seed['tcoaal-lang'] || 'id';
  const otherLang = initialLang === 'id' ? 'en' : 'id';
  const panelTextOf = () => { if (!panel) return ''; return walk(panel, []).map((e) => e.textContent || '').join(' '); };
  const audDivsOf = () => { const a = byClass('gp-aud')[0]; return a ? a.children : []; };
  const audErrOf = () => { const d = audDivsOf(); return d[2] ? d[2].textContent : null; };
  const audMsgOf = () => { const d = audDivsOf(); return d[3] ? d[3].textContent : null; };
  const beepBtnOf = () => byClass('gp-sbtn').find((e) => e.textContent === 'Tes bunyi' || e.textContent === 'Test sound');
  const clickBeep = () => { const b = beepBtnOf(); if (b) b.dispatch('touchstart', fakeEvent(b)); };
  const editDoneOf = () => (editDone ? editDone.textContent : null);
  if (gear && panel) { gear.dispatch('touchstart', fakeEvent(gear)); report.gearOpensPanel = panel.style.display === 'block'; } else report.gearOpensPanel = false;
  clickBeep();
  const phase1 = { lang: initialLang, panelText: panelTextOf(), editDone: editDoneOf(), audErr: audErrOf(), audMsg: audMsgOf() };
  store.set('tcoaal-lang', otherLang);
  await new Promise((r) => setTimeout(r, 800));
  clickBeep();
  const phase2 = { lang: otherLang, panelText: panelTextOf(), editDone: editDoneOf(), audErr: audErrOf(), audMsg: audMsgOf() };
  report.labelsPhase1 = phase1; report.labelsPhase2 = phase2;
  if (langBtn) { const before = store.get('tcoaal-lang'); langBtn.dispatch('touchstart', fakeEvent(langBtn)); report.langToggle = { before: before ?? null, after: store.get('tcoaal-lang') ?? null, reloadCalled }; } else report.langToggle = null;
  const checks = [];
  const chk = (label, ok) => checks.push({ label, ok: !!ok });
  chk('script does not throw on load', !threw && errors.length === 0);
  chk('GP8_VERSION readable from IIFE', bakedVersion !== null);
  chk('#gp-boot marker exists', !!byId('gp-boot'));
  chk("#gp-boot text 'GP v'+version+' OK' (init succeeded)", byId('gp-boot') && byId('gp-boot').textContent === ('GP v' + bakedVersion + ' OK'));
  chk("console.log '[gp] boot v'+version recorded", pageLogs.some((l) => l.indexOf('[gp] boot v' + bakedVersion) >= 0));
  chk('#gp-last-error absent (init succeeded)', !byId('gp-last-error'));
  chk('#gp-con exists', !!con);
  chk('#gp-con visible (display flex)', con && con.style.display === 'flex');
  chk('#port-credit exists + visible on title', credit && credit.style.display === 'block');
  chk('#lang-btn exists + visible on title', langBtn && langBtn.style.display === 'block');
  chk('gear (.gp-tb) exists', !!gear);
  chk('D-pad visible (pad mode)', byClass('gp-dpad')[0] && byClass('gp-dpad')[0].style.display === 'block');
  chk('A/B/menu pad visible', byClass('gp-act')[0] && byClass('gp-act')[0].style.display === 'flex');
  chk('gear opens the settings panel', report.gearOpensPanel);
  chk('EN/ID button toggles + reloads', report.langToggle && report.langToggle.after !== report.langToggle.before && reloadCalled);
  chk('no fetch( call in the gamepad code', !code.includes('fetch('));
  chk('no window.open call in the gamepad code', !code.includes('window.open'));
  chk('no fetch call at runtime in any fetch mode (gamepad makes no requests)', fetchCalls.length === 0);
  // Title commands (v12): the v10 title patch was REMOVED - in both ID and EN mode
  // they stay Credits/Quit Game (English, per the user's decision). getLang() is read live.
  // Panel + D-pad CSS (v12): the IIFE's style element in head.
  const styleEls = [...walk(document.head, [])].filter((e) => e.tagName === 'STYLE');
  const cssText = styleEls.map((e) => e.textContent || '').join('\n');
  const panelCssStart = cssText.indexOf('.gp-panel{');
  const panelCss = panelCssStart >= 0 ? cssText.slice(panelCssStart, cssText.indexOf('}', panelCssStart)) : '';
  const dpadEl = byClass('gp-dpad')[0] || null;
  const dpadKids = dpadEl ? dpadEl.children : [];
  report.panelCss = panelCss; report.dpadKids = dpadKids.length;
  const titleNames = () => { const tw = Object.create(TitleCommandStub.prototype); tw._list = []; TitleCommandStub.prototype.makeCommandList.call(tw); return tw._list.map((c) => c.name); };
  store.set('tcoaal-lang', 'id');
  const namesId = titleNames();
  store.set('tcoaal-lang', 'en');
  const namesEn = titleNames();
  report.titleLang = { id: namesId, en: namesEn };
  chk('installTitleLangPatch absent from IIFE (v10 title patch removed)', !code.includes('installTitleLangPatch'));
  chk("'Kredit'/'Keluar Permainan' absent from IIFE", !code.includes('Kredit') && !code.includes('Keluar Permainan'));
  chk('title ID: Credits/Quit Game stay English (title patch removed)', namesId.join('|') === 'Permainan Baru|Lanjutkan|Pengaturan|Credits|Quit Game');
  chk('title EN: Credits/Quit Game stay English', namesEn.join('|') === 'Permainan Baru|Lanjutkan|Pengaturan|Credits|Quit Game');
  chk('panel CSS: touch-action pan-y + overflow-y auto', panelCss.includes('touch-action:pan-y') && panelCss.includes('overflow-y:auto'));
  chk('panel CSS: overscroll-behavior contain', panelCss.includes('overscroll-behavior:contain'));
  chk('.gp-dc absent (element + CSS)', !code.includes('gp-dc') && byClass('gp-dc').length === 0);
  chk('D-pad has exactly 4 children, all .gp-db', dpadKids.length === 4 && dpadKids.every((e) => (e.className || '').split(' ').includes('gp-db')));
  chk('initial language panel labels (' + phase1.lang + ') correct', labelsFor(phase1.lang).every((t) => phase1.panelText.includes(t)) && !labelsFor(otherLang).some((t) => phase1.panelText.includes(t)));
  chk('opposite language panel labels (' + phase2.lang + ') correct after language change (interval guard)', labelsFor(phase2.lang).every((t) => phase2.panelText.includes(t)) && !labelsFor(phase1.lang).some((t) => phase2.panelText.includes(t)));
  chk('Done button follows language', phase1.editDone === (phase1.lang === 'id' ? 'Selesai' : 'Done') && phase2.editDone === (phase2.lang === 'id' ? 'Selesai' : 'Done'));
  chk('audio diagnostics follow language (Last error)', phase1.audErr === (phase1.lang === 'id' ? 'Error terakhir: -' : 'Last error: -') && phase2.audErr === (phase2.lang === 'id' ? 'Error terakhir: -' : 'Last error: -'));
  chk('Test sound message follows language', phase1.audMsg === (phase1.lang === 'id' ? 'AudioContext belum dibuat' : 'AudioContext not created yet') && phase2.audMsg === (phase2.lang === 'id' ? 'AudioContext belum dibuat' : 'AudioContext not created yet'));
  report.checks = checks;
  report.pass = checks.every((c) => c.ok);
  return report;
}

function parseArgs(argv) {
  const o = { file: null, readyState: 'loading', fetch: 'reject', scene: 'Scene_Title', seed: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ready') o.readyState = argv[++i];
    else if (a === '--fetch') o.fetch = argv[++i];
    else if (a === '--scene') o.scene = argv[++i];
    else if (a === '--seed') o.seed = JSON.parse(argv[++i]);
    else if (!o.file) o.file = a;
  }
  return o;
}

// B17 FIX (build 16): old CLI guard
// `import.meta.url === 'file://' + process.argv[1]` NEVER matches on
// Windows (argv contains backslashes + 'file://C:\...' vs import.meta.url
// 'file:///C:/...'), so `node smoke-dom.mjs ...` exits 0 WITHOUT
// running a single check - the smoke gate on EVOX was vacuous since
// build 11 (a "PASS" on EVOX was not evidence; the only real smoke validation
// so far came from local Linux runs). The new guard uses
// pathToFileURL (which produces the correct file:///C:/... on Windows and
// file:///... on Linux).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const o = parseArgs(process.argv.slice(2));
  if (!o.file) { console.error('Usage: node smoke-dom.mjs <file.js> [--ready loading|complete] [--fetch reject|v13|v15|v16|v17|v18|v404|badjson] [--scene Scene_Title] [--seed \'{...}\']'); process.exit(2); }
  runSmoke(o.file, o).then((r) => {
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.pass ? 0 : 1);
  });
}
