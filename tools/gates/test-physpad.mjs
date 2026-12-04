// Tes gamepad fisik (fokus kontrol, jsdom) untuk shell/www/virtual-gamepad.js.
// Jalankan dari tools/gates/ (di sana ada node_modules/jsdom):
//   node test-physpad.mjs
// Menguji dengan mock navigator.getGamepads: A, deadzone, hysteresis lari,
// konflik analog vs D-pad, putus koneksi saat tombol ditahan, Select.
// BUKAN pengganti uji gamepad nyata di HP (lihat CONTROL-FOCUS.md).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/coffin-v22/tools/gates/smoke-dom.mjs');
const { JSDOM } = require('jsdom');
const code = fs.readFileSync('/home/hatch/workspace/coffin-v22/shell/www/virtual-gamepad.js','utf8');
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body><div id="game"></div></body></html>', { url:'https://localhost/', pretendToBeVisual:true, runScripts:'outside-only' });
const w = dom.window;
w.navigator.vibrate = () => true;
let mockPad = null;
w.navigator.getGamepads = () => mockPad ? [mockPad] : [];
w.Input = { keyMapper:{38:'up',40:'down',37:'left',39:'right',90:'ok',88:'cancel',27:'menu',34:'ff',16:'shift'}, _currentState:{}, _latestButton:null, _pressedTime:0 };
w.DataManager = { isDatabaseLoaded:()=>true, loadDataFile:null };
w.SceneManager = { _scene:{ constructor:{ name:'Scene_Title' } } };
w.Graphics = { boxWidth:816, boxHeight:624 };
w.localStorage.setItem('tcoaal-gp-settings', JSON.stringify({show:{move:true,a:true,b:true,ff:true},opacity:0.9,size:1.0,pos:{move:null,act:null,sys:null},masterTouched:false,deadzone:40,sensitivity:100,vibrate:0,leftHanded:false}));
w.localStorage.setItem('tcoaal-lang','en');
w.eval(code);
await new Promise(r=>setTimeout(r,300));
const T = w.__gp22test;
if(!T){ console.log('FAIL: no __gp22test'); process.exit(1); }
const st = () => w.Input._currentState;
const mkPad = () => ({ id:'Xbox Wireless Controller', index:0, connected:true, buttons:Array.from({length:17},()=>({pressed:false,value:0})), axes:[0,0] });
const setBtn = (i,v) => { mockPad.buttons[i].pressed=v; mockPad.buttons[i].value=v?1:0; };
let pass=0, fail=0;
const chk=(name,cond,extra='')=>{ if(cond){pass++;console.log('PASS',name)} else {fail++;console.log('FAIL',name,extra, JSON.stringify(st()))} };
const poll=()=>T.physPoll();

// 1. A press/release
mockPad=mkPad(); T.physStart(); setBtn(0,true); poll(); chk('A menekan ok', st().ok===true);
setBtn(0,false); poll(); chk('A lepas ok', !st().ok);
// 2. Deadzone 40%: analog 0.3 tidak gerak, 0.5 gerak ke atas
mockPad.axes=[0,-0.3]; poll(); chk('deadzone 40% blokir mag 0.3', !st().up);
mockPad.axes=[0,-0.5]; poll(); chk('analog mag 0.5 -> up', st().up===true);
mockPad.axes=[0,0]; poll(); chk('analog netral -> up lepas', !st().up);
// 3. Hysteresis lari: 0.85 lari, 0.70 tetap lari, 0.60 jalan
mockPad.axes=[0,-0.85]; poll(); chk('analog 0.85 -> lari (shift)', st().shift===true);
mockPad.axes=[0,-0.70]; poll(); chk('analog 0.70 tetap lari', st().shift===true);
mockPad.axes=[0,-0.60]; poll(); chk('analog 0.60 kembali jalan', !st().shift);
// 4. Konflik analog vs D-pad: analog up, D-pad kiri, lepas D-pad -> kembali up
mockPad.axes=[0,-0.9]; poll(); chk('analog up dulu', st().up===true);
setBtn(14,true); poll(); chk('D-pad kiri menang atas analog', st().left===true && !st().up);
setBtn(14,false); poll(); chk('lepas D-pad -> kembali analog up', st().up===true && !st().left);
mockPad.axes=[0,0]; poll();
// 5. Putus saat tahan A + atas -> semua lepas
setBtn(0,true); mockPad.axes=[0,-0.9]; poll(); chk('sebelum putus: ok+up aktif', st().ok===true && st().up===true);
mockPad=null; w.dispatchEvent(new w.Event('gamepaddisconnected'));
chk('putus gamepad: ok lepas', !st().ok);
chk('putus gamepad: up lepas', !st().up);
chk('putus gamepad: shift lepas', !st().shift);
// 6. Select (8) saat dilepas -> panel pengaturan terbuka
mockPad=mkPad(); T.physStart();
const panel = w.document.querySelector('.gp-panel');
setBtn(8,true); poll(); chk('Select ditekan belum buka panel', !panel.classList.contains('open'));
setBtn(8,false); poll(); chk('Select dilepas buka panel', panel.classList.contains('open'));
T.physStop();
console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail?1:0);
