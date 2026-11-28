// Gamepad v12 - SHARED CORE (v11 + scrollable panel + removed title patch + panel labels follow language + removed .gp-dc).
// Exports buildGameScript(cfg) -> IIFE string (pure ASCII, no backtick / ${}).
// NEW v11 (B16, build 15) - ROOT CAUSE FIX (B15 PROVEN in jsdom):
//   (j) ONE LINE: MENU_BLOCK_SRC 'a.insertBefore(bM,bA);' -> 'a.appendChild(bM);'.
//       insertBefore throws DOMException NotFoundError in a real DOM because
//       bA is not yet a child of a (appendChild(bA) comes one line later). The throw in
//       init() before appendChild(con)/installLangPatch/installTitleLangPatch
//       explains the totally missing overlay + title staying "Credits"/"Quit Game"
//       in builds 11/12/13/14. Final order stays menu, A, B (like v5).
//   (k) INSTRUMENTATION (B15 SS10): #gp-boot marker as the first statement of the
//       IIFE (small div "GP v15" + localStorage 'gp-boot' + console.log);
//       after init() succeeds the marker becomes "GP v15 OK". Init errors are written to
//       the visible <div id="gp-last-error"> + localStorage 'gp-last-error'
//       + console.error; the load watchdog + 2.5 s writes the marker if #gp-con
//       is still missing. Without this, a silent failure like v10 cannot be
//       distinguished from "script not loaded" on the device (empty logcat).
// NEW v12 (B17, build 16) - latest user changes 16:31 + 16:33 WIB:
//   (l) PANEL SCROLLABLE in landscape: CSS .gp-panel touch-action:none
//       -> touch-action:pan-y + overscroll-behavior:contain (overflow-y:auto
//       + max-height:84vh already present). touch-action:none makes the browser
//       not handle touch scroll gestures. The blockTouch listener
//       (capture-phase window) still excludes touches inside #gp-con
//       (the panel is a child of #gp-con, checked by isGpTarget) and edit-mode drag
//       still guards on editMode. Touch scroll cannot be fully tested in jsdom
//       (no layout engine) - final verification stays on the phone.
//   (m) REMOVED v10 title patch (user decision): installTitleLangPatch()
//       + its call + retry removed entirely. Title menu in ID mode is back to
//       ['Permainan Baru','Lanjutkan','Pengaturan','Credits','Quit Game'].
//   (n) PANEL LABELS FOLLOW LANGUAGE (EN/ID): PANEL_LANG id/en dictionary for ALL
//       user-visible panel strings (title, sections, checkboxes, buttons,
//       audio diagnostics, Test sound message); picked at init() via getLang().
//       toggleLang() reloads the page so the next init() uses the
//       new language; a cheap guard in the 500 ms interval (applyPanelLang())
//       refreshes labels if getLang() changes without a reload.
//       'Ported by Botchan21', 'Joystick', 'D-Pad', 'EN/ID',
//       'AudioContext:', 'BGM:' stay unchanged (same in both languages).
//   (o) REMOVED .gp-dc (user item 16:33 WIB): the purely decorative D-pad center circle
//       (pointer-events:none, no listener/function). Its CSS
//       has NO position:absolute (unlike .gp-db), so top/left
//       are ignored and it renders at the top-left corner of the .gp-dpad container,
//       not in the center. In v5 it was barely visible (white fill 0.10); since
//       v8 the dark fill + white border made it clearly visible. Removed
//       entirely (element + CSS rule), not display:none.
// cfg: { game:'summer'|'coffin', showMenu:bool, defaultShow:bool,
//        settingsKey:string, langKey:string,
//        version:number (baked per build; shown in the gp-boot diagnostic marker) }

// Based on v7 (Summer, patch-gamepad-sm-v7.mjs) + v5 (Coffin, patch-gamepad.mjs).
// All v1-v7 fixes KEPT: setInp + KeyboardEvent, stopPropagation,
// solid v6 colors, 500ms reassert, gear touchstart-only + pointer-events auto,
// Joystick/D-Pad mode panel + localStorage 'tcoaal-gp-mode', credit
// "Ported by Botchan21" title-only, auResume v7 (capture-phase).
// NEW v8:
//   (a) Settings panel: show/hide checkbox per button (move, A, B, Menu),
//       button opacity slider 0.1-1.0 (live preview), Edit layout button
//       (drag joystick/D-pad + A/B/menu pad, positions saved per game).
//       The gear can NEVER be hidden (way back in).
//   (b) Per-game config via cfg: Summer = no menu button + default
//       overlay HIDDEN (gear only; first gear tap shows the
//       controls + opens the panel); Coffin = menu button present + visible by default.
//   (c) EN/ID button at top center of the title screen (DOM, not game code):
//       saves the preference in localStorage, reloads; the boot patch picks the data
//       folder ('data-en/' vs 'data-id/') by overriding DataManager.loadDataFile
//       (rpg_managers.js L78, identical in both games: var url = 'data/' + src).
//   (d) Audio diagnostic readout in the panel: AudioContext.state, decode status of
//       BGM (AudioManager._currentBgm/_bgmBuffer._buffer), last error,
//       + "Test sound" button (880 Hz oscillator beep via the same context).
//   (e) Idle fade rst() to 0.5 REMOVED (replaced by the user opacity slider);
//       the 500ms reassert NO LONGER touches opacity/display of the cluster
//       (owned by applySettings), only zIndex/pointerEvents/con.
//   (f) disableTouch (per-game; Coffin=true, Summer=false): blocks the
//       TouchInput path on the canvas (touchstart/touchmove/touchend/touchcancel/
//       pointerdown + mousedown/mousemove/mouseup) via a CAPTURE-phase listener
//       on window that stopPropagation+preventDefault for targets OUTSIDE
//       the gamepad DOM (#gp-con, #lang-btn, #gp-editdone). The gamepad DOM buttons
//       (D-pad/joystick/A/B/gear/panel/EN-ID) still work because their targets
//       are inside #gp-con and their handlers use synthetic KeyboardEvents,
//       not TouchInput. Advancing dialogue via A and title navigation via D-pad+A
//       still work (Input path, not TouchInput). Coffin plugins that
//       use TouchInput: DisableMouse (already disables _onMouseDown),
//       GALV_RollCredits (OR with Input 'ok' - A can still skip),
//       YEP_CoreEngine (tap-to-select window coordinates - replaced by D-pad+A);
//       NO plugin needs TouchInput for core gameplay.
// NEW v10 (B14, build 14):
//   (h) Title command translation (v10, REMOVED in v12 - user decision
//       16:31 WIB: "Credits"/"Quit Game" stay English): installTitleLangPatch()
//       wraps Window_TitleCommand.prototype.makeCommandList and rewrites
//       the names to "Kredit"/"Keluar Permainan" when lang=id. It turned out
//       NOT to work on the device (likely a race when the title window is created);
//       the user decided to leave them English. v12 removes the function + its call
//       + its retry entirely (not a no-op).
//   (i) Init watchdog (hardening, NOT the build 13 root cause - v8/v9 code
//       proven correct in the DOM harness): initSafe() wraps init() with
//       try/catch + one 800ms retry (partial elements cleaned up first);
//       the 'load' listener + 2.5 s checks document.getElementById('gp-con')
//       and calls initSafe() if the overlay is entirely absent
//       (init never ran). Total init attempts are capped (initDone
//       + initTries<2) so there is no double loop.
// TRANSFER RULE: this file is pure ASCII. Never write raw
// non-ASCII characters (arrows/gear/etc. always as \\u escapes) - stdin transfer
// once corrupted non-ASCII UTF-8 (v4 lesson).

const MENU_BLOCK_SRC = `var bM=mk('gp-btn gp-b','\\u2261','menu');bM.style.width='40px';bM.style.height='40px';bM.style.fontSize='20px';bM.style.marginRight='6px';a.appendChild(bM);`;

const MENU_ROW_SRC = `var cMenu=mkChk(pl('menu'),'menu');chkMenu=cMenu.inp;secShow.appendChild(cMenu.row);`;

const IIFE_TEMPLATE = `(function(){'use strict';
var GP8_GAME=__GP8_GAME__;
var GP8_DEFAULT_SHOW=__GP8_DEFAULT_SHOW__;
var GP8_SETTINGS_KEY=__GP8_SETTINGS_KEY__;
var GP8_LANG_KEY=__GP8_LANG_KEY__;
var GP8_DISABLE_TOUCH=__GP8_DISABLE_TOUCH__;
var GP8_VERSION=__GP8_VERSION__;
var GP8_MODE_KEY='tcoaal-gp-mode';
var vis=false,hidTimer=null,con=null,dpadEl=null,joyEl=null,actEl=null,panelEl=null,backdropEl=null,optJoy=null,optPad=null;
var bA=null,bB=null,bM=null;
var chkMaster=null,chkMove=null,chkA=null,chkB=null,chkMenu=null,opSlider=null,opLabel=null;
var audCtxEl=null,audBgmEl=null,audErrEl=null,audMsgEl=null;
var langBtn=null,editDoneBtn=null,creditEl=null;
var editMode=false,dragEl=null,dragElKey=null,dragOffX=0,dragOffY=0,lastErr='';
var K={up:38,down:40,left:37,right:39,ok:90,cancel:88,menu:27};
var act={};
var gpBootEl=null,gpLastErrEl=null;
function gpMarkBoot(txt){try{if(gpBootEl)gpBootEl.textContent='GP v'+GP8_VERSION+' '+txt;try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':'+txt+':'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION+' '+txt)}catch(_){}}catch(e){}}
try{gpBootEl=document.createElement('div');gpBootEl.id='gp-boot';gpBootEl.textContent='GP v'+GP8_VERSION;gpBootEl.style.cssText='position:fixed;left:4px;bottom:4px;z-index:99998;font-size:10px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(0,0,0,0.6);padding:2px 6px;border-radius:4px;pointer-events:none';(document.body||document.documentElement).appendChild(gpBootEl);try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':boot:'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION)}catch(_){}}catch(e){}
function gpReportError(msg){try{var m=String(msg||'').slice(0,500);lastErr=m;if(!gpLastErrEl){gpLastErrEl=document.createElement('div');gpLastErrEl.id='gp-last-error';gpLastErrEl.style.cssText='position:fixed;left:4px;top:4px;z-index:99999;font-size:11px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(180,0,0,0.9);padding:6px 8px;border-radius:6px;pointer-events:none;max-width:92vw;word-break:break-word';(document.body||document.documentElement).appendChild(gpLastErrEl)}gpLastErrEl.textContent='GP ERROR: '+m;try{localStorage.setItem('gp-last-error',m)}catch(_){}try{console.error('[gp] init failed:',m)}catch(_){}}catch(e){}}
function auResume(){try{if(window.WebAudio&&WebAudio._context&&WebAudio._context.state==='suspended'&&typeof WebAudio._context.resume==='function'){WebAudio._context.resume()}}catch(e){}}
window.addEventListener('touchstart',auResume,true);window.addEventListener('touchend',auResume,true);window.addEventListener('mousedown',auResume,true);window.addEventListener('keydown',auResume,true);
try{window.addEventListener('error',function(e){try{lastErr=String((e&&e.message)||e||'').slice(0,120)}catch(_){}})}catch(_){}
function isGpTarget(t){try{if(!con)return true;if(t===langBtn||t===editDoneBtn)return true;var el=t;while(el){if(el===con)return true;el=el.parentNode}return false}catch(e){return false}}
function blockTouch(ev){if(!GP8_DISABLE_TOUCH)return;try{if(isGpTarget(ev.target))return;ev.stopPropagation();ev.preventDefault()}catch(e){}}
if(GP8_DISABLE_TOUCH){window.addEventListener('touchstart',blockTouch,true);window.addEventListener('touchmove',blockTouch,true);window.addEventListener('touchend',blockTouch,true);window.addEventListener('touchcancel',blockTouch,true);window.addEventListener('pointerdown',blockTouch,true);window.addEventListener('mousedown',blockTouch,true);window.addEventListener('mousemove',blockTouch,true);window.addEventListener('mouseup',blockTouch,true)}
var mode='pad';
try{var sm=localStorage.getItem(GP8_MODE_KEY);if(sm==='joy'||sm==='pad')mode=sm;}catch(e){}
function defSettings(){return {show:{move:GP8_DEFAULT_SHOW,a:GP8_DEFAULT_SHOW,b:GP8_DEFAULT_SHOW,menu:GP8_DEFAULT_SHOW},opacity:0.9,pos:{move:null,act:null},masterTouched:false}}
var settings=defSettings();
function loadSettings(){try{var raw=localStorage.getItem(GP8_SETTINGS_KEY);if(raw){var s=JSON.parse(raw);if(s&&typeof s==='object'){var d=defSettings();if(s.show&&typeof s.show==='object'){d.show.move=!!s.show.move;d.show.a=!!s.show.a;d.show.b=!!s.show.b;d.show.menu=!!s.show.menu}if(typeof s.opacity==='number'&&isFinite(s.opacity))d.opacity=Math.max(0.1,Math.min(1,s.opacity));if(s.pos&&typeof s.pos==='object'){if(s.pos.move&&typeof s.pos.move.x==='number'&&typeof s.pos.move.y==='number')d.pos.move={x:s.pos.move.x,y:s.pos.move.y};if(s.pos.act&&typeof s.pos.act.x==='number'&&typeof s.pos.act.y==='number')d.pos.act={x:s.pos.act.x,y:s.pos.act.y}}if(typeof s.masterTouched==='boolean')d.masterTouched=s.masterTouched;settings=d}}}catch(e){}}
function saveSettings(){try{localStorage.setItem(GP8_SETTINGS_KEY,JSON.stringify(settings))}catch(e){}}
function getLang(){try{var l=localStorage.getItem(GP8_LANG_KEY);return (l==='en'||l==='id')?l:'id'}catch(e){return 'id'}}
var PANEL_LANG={id:{title:'Kontrol',show:'Tampilkan tombol',all:'Semua kontrol',move:'Kontrol gerak (Joystick/D-Pad)',a:'Tombol A',b:'Tombol B',menu:'Tombol Menu',opacity:'Opasitas tombol',edit:'Edit posisi (seret tombol)',audio:'Audio (diagnostik)',beep:'Tes bunyi',close:'Tutup',done:'Selesai',lastErr:'Error terakhir:',noCtx:'tidak ada',noBgm:'tidak ada BGM',ctxNotCreated:'belum dibuat',ctxUnknown:'tidak diketahui',decoded:'ter-decode',bufNotDecoded:'buffer ada, belum ter-decode',noBuf:'belum ada buffer',sec:'dtk',noCtxBeep:'AudioContext belum dibuat',beepSent:'Beep dikirim',checkSound:'Cek suara HP.',fail:'Gagal:'},en:{title:'Controls',show:'Show buttons',all:'All controls',move:'Move controls (Joystick/D-Pad)',a:'A Button',b:'B Button',menu:'Menu Button',opacity:'Button opacity',edit:'Edit layout (drag buttons)',audio:'Audio (diagnostics)',beep:'Test sound',close:'Close',done:'Done',lastErr:'Last error:',noCtx:'none',noBgm:'no BGM',ctxNotCreated:'not created yet',ctxUnknown:'unknown',decoded:'decoded',bufNotDecoded:'buffer exists, not decoded yet',noBuf:'no buffer yet',sec:'s',noCtxBeep:'AudioContext not created yet',beepSent:'Beep sent',checkSound:'Check phone sound.',fail:'Failed:'}};
function pl(k){try{var L=PANEL_LANG[getLang()];if(L&&L[k]!==undefined)return L[k]}catch(e){}return PANEL_LANG.id[k]}
var panelLangEls=null,panelLang='id';
function applyPanelLang(){try{if(!panelLangEls)return;var L=PANEL_LANG[getLang()]||PANEL_LANG.id;var e=panelLangEls;if(e.pt)e.pt.textContent=L.title;if(e.show)e.show.textContent=L.show;if(e.all)e.all.textContent=L.all;if(e.move)e.move.textContent=L.move;if(e.a)e.a.textContent=L.a;if(e.b)e.b.textContent=L.b;if(e.menu)e.menu.textContent=L.menu;if(e.opacity)e.opacity.textContent=L.opacity;if(e.edit)e.edit.textContent=L.edit;if(e.audio)e.audio.textContent=L.audio;if(e.beep)e.beep.textContent=L.beep;if(e.close)e.close.textContent=L.close;if(e.done)e.done.textContent=L.done;updateAudioDiag()}catch(e2){}}
function installLangPatch(){try{if(!window.DataManager||!DataManager.loadDataFile)return false;if(DataManager.loadDataFile._gpLangPatched)return true;DataManager.loadDataFile=function(name,src){var lang=getLang();var url='data-'+lang+'/'+src;var xhr=new XMLHttpRequest();xhr.open('GET',url);xhr.overrideMimeType('application/json');xhr.onload=function(){if(xhr.status<400){window[name]=JSON.parse(xhr.responseText);DataManager.onLoad(window[name])}};xhr.onerror=this._mapLoader||function(){DataManager._errorUrl=DataManager._errorUrl||url};window[name]=null;xhr.send()};DataManager.loadDataFile._gpLangPatched=true;return true}catch(e){return false}}

function toggleLang(){try{var cur=getLang();var next=(cur==='id')?'en':'id';localStorage.setItem(GP8_LANG_KEY,next)}catch(e){}try{window.location.reload()}catch(e){}}
function isTitleScene(){try{return !!(window.SceneManager&&SceneManager._scene&&SceneManager._scene.constructor&&SceneManager._scene.constructor.name==='Scene_Title')}catch(e){return false}}
function btnName(k){try{if(window.Input&&Input.keyMapper){return Input.keyMapper[k]||null}}catch(e){}return null}
function setInp(k,down){try{var n=btnName(k);if(n&&window.Input&&Input._currentState){Input._currentState[n]=down;if(down){Input._latestButton=n;Input._pressedTime=0}}}catch(e){}}
function dsp(k,t){var e=new KeyboardEvent(t,{keyCode:k,which:k,bubbles:true,cancelable:true});document.dispatchEvent(e);return e}
function pr(k){if(editMode)return;auResume();if(!act[k]){act[k]=true;setInp(K[k],true);dsp(K[k],'keydown');shwOp();rst()}}
function rel(k){if(act[k]){act[k]=false;setInp(K[k],false);dsp(K[k],'keyup');rst()}}
function shwOp(){if(con){con.style.opacity='1'}}
function rst(){if(hidTimer)clearTimeout(hidTimer)}
function shw(){if(!con)return;con.style.display='flex';con.style.opacity='1';vis=true}
var joyTouch=null,joyCX=0,joyCY=0,joyKnob=null;
var joyDir={up:false,down:false,left:false,right:false};
function joyApply(dx,dy){var dz=10;var nd={up:dy<-dz,down:dy>dz,left:dx<-dz,right:dx>dz};for(var d in nd){if(nd[d]!==joyDir[d]){joyDir[d]=nd[d];setInp(K[d],nd[d]);dsp(K[d],nd[d]?'keydown':'keyup')}}}
function joyReset(){if(joyKnob){joyKnob.style.left='75px';joyKnob.style.top='75px'}joyApply(0,0);joyTouch=null}
function joyMove(t){var dx=t.clientX-joyCX,dy=t.clientY-joyCY;var len=Math.sqrt(dx*dx+dy*dy);var maxR=40;if(len>maxR){dx=dx*maxR/len;dy=dy*maxR/len}if(joyKnob){joyKnob.style.left=(75+dx)+'px';joyKnob.style.top=(75+dy)+'px'}joyApply(dx,dy)}
function saveMode(){try{localStorage.setItem(GP8_MODE_KEY,mode)}catch(e){}}
function updatePanel(){if(optJoy)optJoy.classList.toggle('on',mode==='joy');if(optPad)optPad.classList.toggle('on',mode==='pad')}
function applyPos(el,pos){if(!el)return;if(pos){el.style.left=pos.x+'px';el.style.top=pos.y+'px';el.style.bottom='auto';el.style.right='auto'}else{el.style.left='';el.style.top='';el.style.bottom='';el.style.right=''}}
function syncPanelControls(){try{if(chkMaster){chkMaster.checked=settings.show.move&&settings.show.a&&settings.show.b}if(chkMove)chkMove.checked=settings.show.move;if(chkA)chkA.checked=settings.show.a;if(chkB)chkB.checked=settings.show.b;if(chkMenu)chkMenu.checked=settings.show.menu;if(opSlider)opSlider.value=String(settings.opacity);if(opLabel)opLabel.textContent=Math.round(settings.opacity*100)+'%'}catch(e){}}
function applySettings(){var sh=settings.show;if(dpadEl)dpadEl.style.display=(sh.move&&mode==='pad')?'block':'none';if(joyEl)joyEl.style.display=(sh.move&&mode==='joy')?'block':'none';if(bA)bA.style.display=sh.a?'flex':'none';if(bB)bB.style.display=sh.b?'flex':'none';if(bM)bM.style.display=sh.menu?'flex':'none';if(actEl)actEl.style.display=(sh.a||sh.b||sh.menu)?'flex':'none';var op=settings.opacity;if(dpadEl)dpadEl.style.opacity=String(op);if(joyEl)joyEl.style.opacity=String(op);if(actEl)actEl.style.opacity=String(op);if(settings.pos.move){applyPos(dpadEl,settings.pos.move);applyPos(joyEl,settings.pos.move)}if(settings.pos.act){applyPos(actEl,settings.pos.act)}syncPanelControls()}
function setMode(m){mode=(m==='joy')?'joy':'pad';saveMode();applySettings();joyReset();updatePanel()}
function closePanel(){if(panelEl)panelEl.style.display='none';if(backdropEl)backdropEl.style.display='none'}
function openPanel(){if(panelEl){panelEl.style.display='block';updateAudioDiag()}if(backdropEl)backdropEl.style.display='block';updatePanel();syncPanelControls()}
function togglePanel(){if(!panelEl)return;if(panelEl.style.display==='block'){closePanel()}else{openPanel()}}
function onGear(){auResume();if(editMode){exitEditMode();return}if(panelEl&&panelEl.style.display==='block'){closePanel();return}if(GP8_GAME==='summer'&&!settings.masterTouched&&!settings.show.move&&!settings.show.a&&!settings.show.b){settings.show.move=true;settings.show.a=true;settings.show.b=true;settings.show.menu=true;settings.masterTouched=true;saveSettings();applySettings()}openPanel()}
function enterEditMode(){editMode=true;if(dpadEl&&mode==='pad')dpadEl.style.display='block';if(joyEl&&mode==='joy')joyEl.style.display='block';if(actEl)actEl.style.display='flex';if(bA)bA.style.display='flex';if(bB)bB.style.display='flex';if(bM)bM.style.display='flex';if(con)con.classList.add('gp-editing');if(editDoneBtn)editDoneBtn.style.display='block';if(langBtn)langBtn.style.display='none'}
function exitEditMode(){editMode=false;dragEl=null;dragElKey=null;if(con)con.classList.remove('gp-editing');if(editDoneBtn)editDoneBtn.style.display='none';saveSettings();applySettings()}
function addDragStart(el,key){el.addEventListener('touchstart',function(ev){if(!editMode)return;ev.preventDefault();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();else ev.stopPropagation();var t=ev.changedTouches[0];var rc=el.getBoundingClientRect();dragEl=el;dragElKey=key;dragOffX=t.clientX-rc.left;dragOffY=t.clientY-rc.top},true)}
window.addEventListener('touchmove',function(ev){if(!editMode||!dragEl)return;ev.preventDefault();var t=ev.changedTouches[0];var w=dragEl.offsetWidth||150,h=dragEl.offsetHeight||150;var x=t.clientX-dragOffX,y=t.clientY-dragOffY;x=Math.max(0,Math.min(window.innerWidth-w,x));y=Math.max(0,Math.min(window.innerHeight-h,y));dragEl.style.left=x+'px';dragEl.style.top=y+'px';dragEl.style.bottom='auto';dragEl.style.right='auto'},true);
window.addEventListener('touchend',function(ev){if(!editMode||!dragEl)return;var key=dragElKey;var x=parseInt(dragEl.style.left,10);var y=parseInt(dragEl.style.top,10);if(!isNaN(x)&&!isNaN(y)){settings.pos[key]={x:x,y:y};if(key==='move'){applyPos(dpadEl,settings.pos.move);applyPos(joyEl,settings.pos.move)}}saveSettings();dragEl=null;dragElKey=null},true);
function audioDiag(){var r={ctx:pl('noCtx'),bgm:pl('noBgm'),err:lastErr||'-'};try{var WA=window.WebAudio;if(WA&&WA._context){r.ctx=String(WA._context.state||pl('ctxUnknown'))}else if(WA){r.ctx=pl('ctxNotCreated')}var AM=window.AudioManager;if(AM){var cur=(AM._currentBgm&&AM._currentBgm.name)||null;var buf=AM._bgmBuffer;if(buf&&buf._buffer){var dur=(buf._buffer.duration!=null)?Math.round(buf._buffer.duration):0;r.bgm=(cur||'BGM')+': '+pl('decoded')+(dur?' ('+dur+' '+pl('sec')+')':'')}else if(buf){r.bgm=(cur||'BGM')+': '+pl('bufNotDecoded')}else if(cur){r.bgm=cur+': '+pl('noBuf')}else{r.bgm=pl('noBgm')}}}catch(e){r.err=String((e&&e.message)||e)}return r}
function updateAudioDiag(){try{var d=audioDiag();if(audCtxEl)audCtxEl.textContent='AudioContext: '+d.ctx;if(audBgmEl)audBgmEl.textContent='BGM: '+d.bgm;if(audErrEl)audErrEl.textContent=pl('lastErr')+' '+d.err}catch(e){}}
function testBeep(){auResume();var msg='';try{var ctx=(window.WebAudio&&WebAudio._context);if(!ctx){msg=pl('noCtxBeep')}else{if(ctx.state==='suspended'&&typeof ctx.resume==='function'){ctx.resume()}var o=ctx.createOscillator();var g=ctx.createGain?ctx.createGain():ctx.createGainNode();g.gain.value=0.2;o.frequency.value=880;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.3);msg=pl('beepSent')+' (state: '+ctx.state+'). '+pl('checkSound')}}catch(e){msg=pl('fail')+' '+String((e&&e.message)||e)}if(audMsgEl)audMsgEl.textContent=msg;updateAudioDiag()}
var s=document.createElement('style');s.textContent=
'#gp-con{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99990;pointer-events:none}.gp-dpad{position:fixed;bottom:24px;left:12px;width:160px;height:160px;z-index:99999;touch-action:none}.gp-db{position:absolute;width:50px;height:50px;border-radius:12px;background:rgba(15,15,35,0.78);border:2px solid rgba(255,255,255,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:bold;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-db:active,.gp-db.a{background:rgba(70,130,255,0.92);border-color:#ffffff;transform:scale(0.92)}.gp-du{top:0;left:55px}.gp-dd{bottom:0;left:55px}.gp-dl{top:55px;left:0}.gp-dr{top:55px;right:0}.gp-act{position:fixed;bottom:34px;right:16px;z-index:99999;touch-action:none;display:flex;gap:10px}.gp-btn{width:60px;height:60px;border-radius:50%;border:3px solid rgba(255,255,255,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:bold;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-btn:active,.gp-btn.a{transform:scale(0.9);filter:brightness(1.4)}.gp-a{background:rgba(46,139,50,0.88);border-color:rgba(140,255,150,0.95);margin-bottom:16px}.gp-b{background:rgba(198,40,40,0.88);border-color:rgba(255,140,140,0.95)}.gp-tb{position:fixed;top:50%;right:3px;transform:translateY(-50%);z-index:99999;width:32px;height:32px;border-radius:8px;background:rgba(15,15,35,0.85);border:2px solid rgba(255,255,255,0.75);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:14px;color:#ffffff;touch-action:none;pointer-events:auto;-webkit-user-select:none;user-select:none;cursor:pointer;opacity:1}.gp-joy{position:fixed;bottom:24px;left:12px;width:150px;height:150px;border-radius:50%;background:rgba(15,15,35,0.78);border:2px solid rgba(255,255,255,0.65);box-shadow:0 2px 8px rgba(0,0,0,0.55);z-index:99999;touch-action:none;display:none}.gp-knob{position:absolute;left:75px;top:75px;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(70,130,255,0.92);border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.55);pointer-events:none}.gp-backdrop{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99998;pointer-events:auto;display:none}.gp-panel{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:99999;width:300px;max-width:92vw;max-height:84vh;overflow-y:auto;background:rgba(20,20,20,0.88);border:2px solid rgba(255,255,255,0.4);border-radius:14px;padding:16px 18px;pointer-events:auto;display:none;text-align:left;touch-action:pan-y;overscroll-behavior:contain}.gp-pt{color:#fff;font-size:16px;font-weight:bold;margin-bottom:12px;text-align:center}.gp-opts{display:flex;gap:12px;justify-content:center}.gp-opt{width:96px;padding:10px 6px;border-radius:10px;background:rgba(255,255,255,0.12);border:2px solid rgba(255,255,255,0.3);color:#fff;font-size:14px;cursor:pointer;text-align:center}.gp-opt.on{border-color:rgba(76,175,80,0.9);background:rgba(76,175,80,0.35)}.gp-opt .ic{font-size:26px;display:block;margin-bottom:6px}.gp-sec{font-size:13px;font-weight:bold;color:#fff;margin:14px 0 4px}.gp-row{display:flex;align-items:center;gap:8px;padding:5px 2px;color:#fff;font-size:14px}.gp-row input[type=checkbox]{width:18px;height:18px}.gp-row input[type=range]{flex:1}.gp-opv{min-width:44px;text-align:right;font-size:13px;color:#fff}.gp-sbtn{display:block;width:100%;margin-top:10px;padding:10px 6px;border-radius:10px;background:rgba(76,175,80,0.35);border:2px solid rgba(76,175,80,0.9);color:#fff;font-size:14px;cursor:pointer;text-align:center}.gp-sbtn.ghost{background:rgba(255,255,255,0.12);border-color:rgba(255,255,255,0.3)}.gp-aud{font-size:12px;color:#ddd;line-height:1.6;text-align:left;margin-top:4px;word-break:break-word}.gp-aud div{margin:2px 0}#lang-btn{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99991;padding:6px 14px;border-radius:16px;background:rgba(15,15,35,0.85);border:2px solid rgba(255,255,255,0.75);color:#fff;font-size:14px;font-weight:bold;font-family:Arial,sans-serif;pointer-events:auto;display:none;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.55)}#gp-editdone{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99992;padding:8px 18px;border-radius:16px;background:rgba(76,175,80,0.9);border:2px solid #fff;color:#fff;font-size:15px;font-weight:bold;font-family:Arial,sans-serif;pointer-events:auto;display:none;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.55)}.gp-editing .gp-dpad,.gp-editing .gp-joy,.gp-editing .gp-act{outline:3px dashed rgba(76,175,80,0.95);outline-offset:6px}#port-credit{position:fixed;top:12px;right:16px;z-index:99991;font-size:13px;font-family:Arial,sans-serif;color:rgba(255,255,255,0.75);text-shadow:0 1px 3px rgba(0,0,0,0.9);pointer-events:none;display:none;letter-spacing:0.5px}';
document.head.appendChild(s);
function init(){
con=document.createElement('div');con.id='gp-con';con.style.cssText='display:none;position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none';
var d=document.createElement('div');d.className='gp-dpad';d.style.pointerEvents='auto';d.style.zIndex='99999';dpadEl=d;
function mk(c,l,k){var e=document.createElement('div');e.className=c;e.textContent=l;e.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();e.classList.add('a');pr(k)});e.addEventListener('touchend',function(ev){ev.preventDefault();ev.stopPropagation();e.classList.remove('a');rel(k)});e.addEventListener('touchcancel',function(){e.classList.remove('a');rel(k)});return e}
var u=mk('gp-db gp-du','\\u25B2','up');var w=mk('gp-db gp-dd','\\u25BC','down');var l=mk('gp-db gp-dl','\\u25C0','left');var r=mk('gp-db gp-dr','\\u25B6','right');
d.appendChild(u);d.appendChild(w);d.appendChild(l);d.appendChild(r);
var a=document.createElement('div');a.className='gp-act';a.style.pointerEvents='auto';a.style.zIndex='99999';actEl=a;
var bA0=mk('gp-btn gp-a','A','ok');var bB0=mk('gp-btn gp-b','B','cancel');bA=bA0;bB=bB0;
__GP8_MENU_BLOCK__
a.appendChild(bA);a.appendChild(bB);
var tb=document.createElement('div');tb.className='gp-tb';tb.textContent='\\u2699';tb.style.pointerEvents='auto';tb.style.zIndex='99999';con._tb=tb;
tb.addEventListener('touchstart',function(e){e.preventDefault();e.stopPropagation();onGear()});
var j=document.createElement('div');j.className='gp-joy';j.style.pointerEvents='auto';j.style.zIndex='99999';joyEl=j;
var kn=document.createElement('div');kn.className='gp-knob';joyKnob=kn;j.appendChild(kn);
addDragStart(d,'move');addDragStart(j,'move');addDragStart(a,'act');
j.addEventListener('touchstart',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();auResume();var t=ev.changedTouches[0];joyTouch=t.identifier;var rc=j.getBoundingClientRect();joyCX=rc.left+rc.width/2;joyCY=rc.top+rc.height/2;joyMove(t)});
j.addEventListener('touchmove',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();for(var i=0;i<ev.changedTouches.length;i++){if(ev.changedTouches[i].identifier===joyTouch)joyMove(ev.changedTouches[i])}});
j.addEventListener('touchend',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();joyReset()});
j.addEventListener('touchcancel',function(){joyReset()});
var bd=document.createElement('div');bd.className='gp-backdrop';backdropEl=bd;
bd.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();closePanel()});
var p=document.createElement('div');p.className='gp-panel';panelEl=p;
p.addEventListener('touchstart',function(e){e.stopPropagation()},false);
p.addEventListener('click',function(e){e.stopPropagation()},false);
var pt=document.createElement('div');pt.className='gp-pt';pt.textContent=pl('title');p.appendChild(pt);
var opts=document.createElement('div');opts.className='gp-opts';
function mkOpt(label,ic,m){var o=document.createElement('div');o.className='gp-opt';var s1=document.createElement('span');s1.className='ic';s1.textContent=ic;var s2=document.createElement('span');s2.textContent=label;o.appendChild(s1);o.appendChild(s2);o.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();setMode(m);closePanel()});return o}
optJoy=mkOpt('Joystick','\\u25C9','joy');optPad=mkOpt('D-Pad','\\u271B','pad');
opts.appendChild(optJoy);opts.appendChild(optPad);p.appendChild(opts);
function mkChk(labelText,key){var row=document.createElement('label');row.className='gp-row';var inp=document.createElement('input');inp.type='checkbox';inp.addEventListener('change',function(){settings.show[key]=inp.checked;settings.masterTouched=true;applySettings();saveSettings()});var sp=document.createElement('span');sp.textContent=labelText;row.appendChild(inp);row.appendChild(sp);return {row:row,inp:inp,sp:sp}}
var secShow=document.createElement('div');var secT=document.createElement('div');secT.className='gp-sec';secT.textContent=pl('show');secShow.appendChild(secT);
var rowM0=document.createElement('label');rowM0.className='gp-row';chkMaster=document.createElement('input');chkMaster.type='checkbox';chkMaster.addEventListener('change',function(){var v=chkMaster.checked;settings.show.move=v;settings.show.a=v;settings.show.b=v;settings.show.menu=v;settings.masterTouched=true;applySettings();saveSettings()});var spM0=document.createElement('span');spM0.textContent=pl('all');rowM0.appendChild(chkMaster);rowM0.appendChild(spM0);secShow.appendChild(rowM0);
var cMove=mkChk(pl('move'),'move');chkMove=cMove.inp;secShow.appendChild(cMove.row);
var cA=mkChk(pl('a'),'a');chkA=cA.inp;secShow.appendChild(cA.row);
var cB=mkChk(pl('b'),'b');chkB=cB.inp;secShow.appendChild(cB.row);
__GP8_MENU_ROW__
p.appendChild(secShow);
var secOp=document.createElement('div');var secOpT=document.createElement('div');secOpT.className='gp-sec';secOpT.textContent=pl('opacity');secOp.appendChild(secOpT);
var rowOp=document.createElement('div');rowOp.className='gp-row';opSlider=document.createElement('input');opSlider.type='range';opSlider.min='0.1';opSlider.max='1';opSlider.step='0.05';opSlider.addEventListener('input',function(){var v=parseFloat(opSlider.value);if(!isNaN(v)){settings.opacity=Math.max(0.1,Math.min(1,v));applySettings();saveSettings()}});opLabel=document.createElement('span');opLabel.className='gp-opv';opLabel.textContent='90%';rowOp.appendChild(opSlider);rowOp.appendChild(opLabel);secOp.appendChild(rowOp);p.appendChild(secOp);
var btnEdit=document.createElement('div');btnEdit.className='gp-sbtn';btnEdit.textContent=pl('edit');btnEdit.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();closePanel();enterEditMode()});p.appendChild(btnEdit);
var secAud=document.createElement('div');var secAudT=document.createElement('div');secAudT.className='gp-sec';secAudT.textContent=pl('audio');secAud.appendChild(secAudT);
var audBox=document.createElement('div');audBox.className='gp-aud';
audCtxEl=document.createElement('div');audBgmEl=document.createElement('div');audErrEl=document.createElement('div');audMsgEl=document.createElement('div');
audBox.appendChild(audCtxEl);audBox.appendChild(audBgmEl);audBox.appendChild(audErrEl);audBox.appendChild(audMsgEl);secAud.appendChild(audBox);
var btnBeep=document.createElement('div');btnBeep.className='gp-sbtn ghost';btnBeep.textContent=pl('beep');btnBeep.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();testBeep()});secAud.appendChild(btnBeep);
p.appendChild(secAud);
var btnClose=document.createElement('div');btnClose.className='gp-sbtn ghost';btnClose.textContent=pl('close');btnClose.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();closePanel()});p.appendChild(btnClose);
con.appendChild(d);con.appendChild(j);con.appendChild(a);con.appendChild(tb);con.appendChild(bd);con.appendChild(p);document.body.appendChild(con);
creditEl=document.createElement('div');creditEl.id='port-credit';creditEl.textContent='Ported by Botchan21';document.body.appendChild(creditEl);
langBtn=document.createElement('div');langBtn.id='lang-btn';langBtn.textContent='EN';langBtn.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();toggleLang()});document.body.appendChild(langBtn);
editDoneBtn=document.createElement('div');editDoneBtn.id='gp-editdone';editDoneBtn.textContent=pl('done');editDoneBtn.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();exitEditMode()});document.body.appendChild(editDoneBtn);
panelLangEls={pt:pt,show:secT,all:spM0,move:cMove.sp,a:cA.sp,b:cB.sp,menu:(typeof cMenu!=='undefined'&&cMenu?cMenu.sp:null),opacity:secOpT,edit:btnEdit,audio:secAudT,beep:btnBeep,close:btnClose,done:editDoneBtn};
panelLang=getLang();
loadSettings();
applySettings();
setMode(mode);
installLangPatch();
var langTries=0;var langIv=setInterval(function(){if(installLangPatch()||++langTries>=30){clearInterval(langIv)}},100);
setInterval(function(){var isTitle=isTitleScene();if(panelLangEls&&getLang()!==panelLang){panelLang=getLang();applyPanelLang()}if(creditEl)creditEl.style.display=isTitle?'block':'none';if(langBtn){if(isTitle&&!editMode){langBtn.style.display='block';try{langBtn.textContent=(getLang()==='id')?'EN':'ID'}catch(e){}}else{langBtn.style.display='none'}}if(panelEl&&panelEl.style.display==='block'){updateAudioDiag()}},500);
shw();
}
function reassertZ(){if(!con||!vis)return;con.style.zIndex='99990';con.style.display='flex';if(con.style.opacity!=='1')con.style.opacity='1';var els=[dpadEl,joyEl,actEl,con._tb];for(var i=0;i<els.length;i++){if(els[i]){els[i].style.zIndex='99999';els[i].style.pointerEvents='auto'}}}
var initDone=false,initTries=0;
function cleanupGpDom(){try{var ids=['gp-con','port-credit','lang-btn','gp-editdone'];for(var i=0;i<ids.length;i++){var el=document.getElementById(ids[i]);if(el&&el.parentNode)el.parentNode.removeChild(el)}}catch(e){}}
function initSafe(){if(initDone)return;try{init();initDone=true;gpMarkBoot('OK')}catch(e){gpReportError('init: '+(e&&e.stack||e));if(++initTries<2){cleanupGpDom();setTimeout(initSafe,800)}}}
window.addEventListener('load',function(){setTimeout(reassertZ,600);setInterval(reassertZ,500);setTimeout(function(){try{if(!document.getElementById('gp-con')){if(!document.getElementById('gp-last-error'))gpReportError('watchdog: gp-con still missing after load');initSafe()}}catch(e){}},2500)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSafe);else initSafe();
})();`;

export function buildGameScript(cfg) {
  const game = cfg.game === 'coffin' ? 'coffin' : 'summer';
  const showMenu = game === 'coffin' ? true : !!cfg.showMenu;
  const defaultShow = game === 'coffin' ? true : !!cfg.defaultShow;
  const disableTouch = game === 'coffin' ? true : !!cfg.disableTouch;
  const settingsKey = game === 'coffin' ? 'tcoaal-gp-settings' : 'sm-gp-settings';
  const langKey = game === 'coffin' ? 'tcoaal-lang' : 'sm-lang';
  const version = (typeof cfg.version === 'number' && isFinite(cfg.version) && cfg.version >= 0 && Math.floor(cfg.version) === cfg.version) ? cfg.version : 0;
  let s = IIFE_TEMPLATE;
  s = s.split('__GP8_GAME__').join(JSON.stringify(game));
  s = s.split('__GP8_VERSION__').join(String(version));
  s = s.split('__GP8_DEFAULT_SHOW__').join(defaultShow ? 'true' : 'false');
  s = s.split('__GP8_DISABLE_TOUCH__').join(disableTouch ? 'true' : 'false');
  s = s.split('__GP8_SETTINGS_KEY__').join(JSON.stringify(settingsKey));
  s = s.split('__GP8_LANG_KEY__').join(JSON.stringify(langKey));
  s = s.split('__GP8_MENU_BLOCK__').join(showMenu ? MENU_BLOCK_SRC : '');
  s = s.split('__GP8_MENU_ROW__').join(showMenu ? MENU_ROW_SRC : '');
  if (s.indexOf('__GP8_') >= 0) throw new Error('GP8 token not replaced: ' + s.slice(s.indexOf('__GP8_'), s.indexOf('__GP8_') + 30));
  if (/`/.test(s) || /\$\{/.test(s)) throw new Error('GP8: IIFE contains backtick/${} (breaks the capacitor.js template literal)');
  if (/[^\x00-\x7F]/.test(s)) throw new Error('GP8: IIFE contains raw non-ASCII characters');
  return s;
}

export const GP8_CONFIGS = {
  summer: { game: 'summer', showMenu: false, defaultShow: false, disableTouch: false, settingsKey: 'sm-gp-settings', langKey: 'sm-lang' },
  coffin: { game: 'coffin', showMenu: true, defaultShow: true, disableTouch: true, settingsKey: 'tcoaal-gp-settings', langKey: 'tcoaal-lang' },
};

