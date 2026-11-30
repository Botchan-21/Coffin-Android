//=============================================================================
// virtual-gamepad.js — Gamepad v21 (Coffin of Andy and Leyley, shell)
//=============================================================================
// v21 (2026-11-30, keputusan owner 17:40 WIB):
//  1. Tombol Menu (hamburger) DIHAPUS total. B (X/Esc) sudah = Menu/Cancel
//     (rpg_core.js: key 27 dan 88 sama-sama 'escape'), jadi tidak ada fungsi
//     yang hilang. Sekalian memperbaiki bug v20: `var bM` di init() membayangi
//     bM luar sehingga checkbox Menu mati (Menu selalu muncul).
//  2. Pill bahasa "ID" mengambang DIHAPUS (menutupi judul). Bahasa pindah ke
//     panel Pengaturan > Bahasa.
//  3. Tombol aksi disusun BUSUR mengikuti jempol kanan (bukan sejajar):
//     A terbesar (hijau, ikon tangan, Interact Z/E/Space), B (merah, X,
//     Menu/Cancel X/Esc), Maju cepat kecil (ungu, tahan = F/PageDown,
//     mempercepat dialog; YEP_MessageCore isFastForward = pagedown ditekan).
//  4. Lari: Joystick magnitudo — <70% jalan, >80% lari (hysteresis: masuk
//     80%, kembali jalan 65%), dead zone 15%, arah analog -> 4 arah via
//     sumbu dominan (anti zig-zag); cincin luar menyala merah/kuning +
//     getar haptic sekali saat masuk mode lari. D-Pad: double-tap lalu
//     tahan arah untuk lari. Lari = Shift (isDashButtonPressed); bila
//     ConfigManager.alwaysDash aktif, Shift membalik jadi jalan.
//  5. Panel Pengaturan didesain ulang sesuai HTML owner (tema gelap merah,
//     portrait 1 kolom + landscape tab Kontrol/Bahasa/Suara/Game, sub-panel
//     Bahasa + Diagnostik suara, slider ukuran tombol baru). Tanpa font
//     eksternal (offline WebView) — fallback font sistem.
//  6. Bahasa: 5 bahasa di panel (ID, EN, ES, PT-BR, VI) + Otomatis.
//     ES/PT/VI dari ZIP owner masih berupa sumber terjemahan (.cld /
//     dialogue.txt), BUKAN folder data-<lang> — panel menandai yang belum
//     tersedia sebagai "segera" (probe data-<lang>/System.json) sampai
//     folder datanya ada. Mekanisme data-<lang> kini fallback ke data-en
//     bila satu file tidak ada.
//  7. Kunci landscape ditangani sisi native (MainActivity + manifest),
//     bukan di file ini.
// Perilaku v20 yang dipertahankan: blockTouch, auResume, reassertZ,
// watchdog boot mark, error capture (kini + jumlah galat & file:line),
// edit mode drag, setMode joy/pad, installLangPatch (panel Suara + Tes bunyi
// DIHAPUS 30 Nov atas permintaan owner; penangkap error tetap ada),
// credit "Ported by Botchan21".
//=============================================================================
(function(){'use strict';
var GP8_GAME="coffin";
var GP8_DEFAULT_SHOW=true;
var GP8_SETTINGS_KEY="tcoaal-gp-settings";
var GP8_LANG_KEY="tcoaal-lang";
var GP8_DISABLE_TOUCH=true;
var GP8_VERSION=21;
var GP8_MODE_KEY='tcoaal-gp-mode';
// Bahasa yang dikenal panel. Folder data: data-id, data-en, data-es,
// data-pt-br, data-vi. 'auto' = ikut bahasa perangkat.
var LANGS=[
  {code:'id',name:'Bahasa Indonesia',native:'Indonesian'},
  {code:'en',name:'English',native:'English'},
  {code:'es',name:'Español',native:'Spanish'},
  {code:'pt-br',name:'Português (Brasil)',native:'Portuguese'},
  {code:'vi',name:'Tiếng Việt',native:'Vietnamese'}
];
var LANG_CODES=['id','en','es','pt-br','vi'];
var vis=false,hidTimer=null,con=null,dpadEl=null,joyEl=null,actEl=null,panelEl=null,backdropEl=null,optJoy=null,optPad=null;
var bA=null,bB=null,bFF=null;
var dUp=null,dDown=null,dLeft=null,dRight=null;
var chkMaster=null,chkMove=null,chkA=null,chkB=null,chkFF=null;
var chipMaster=null,chipMove=null,chipA=null,chipB=null,chipFF=null;
var opSlider=null,opLabel=null,sizeSlider=null,sizeLabel=null;
var editDoneBtn=null,creditEl=null;
var editMode=false,dragEl=null,dragElKey=null,dragOffX=0,dragOffY=0,lastErr='',errCount=0;
var K={up:38,down:40,left:37,right:39,ok:90,cancel:88,menu:27,ff:34,shift:16};
var act={};
var gpBootEl=null,gpLastErrEl=null;
function gpMarkBoot(txt){try{if(gpBootEl)gpBootEl.textContent='GP v'+GP8_VERSION+' '+txt;try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':'+txt+':'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION+' '+txt)}catch(_){}}catch(e){}}
try{gpBootEl=document.createElement('div');gpBootEl.id='gp-boot';gpBootEl.textContent='GP v'+GP8_VERSION;gpBootEl.style.cssText='position:fixed;left:4px;bottom:4px;z-index:99998;font-size:10px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(0,0,0,0.6);padding:2px 6px;border-radius:4px;pointer-events:none';(document.body||document.documentElement).appendChild(gpBootEl);try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':boot:'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION)}catch(_){}}catch(e){}
function gpReportError(msg){try{errCount++;var m=String(msg||'').slice(0,500);lastErr=m;if(!gpLastErrEl){gpLastErrEl=document.createElement('div');gpLastErrEl.id='gp-last-error';gpLastErrEl.style.cssText='position:fixed;left:4px;top:4px;z-index:99999;font-size:11px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(180,0,0,0.9);padding:6px 8px;border-radius:6px;pointer-events:none;max-width:92vw;word-break:break-word';(document.body||document.documentElement).appendChild(gpLastErrEl)}gpLastErrEl.textContent='GP ERROR: '+m;try{localStorage.setItem('gp-last-error',m)}catch(_){}try{console.error('[gp] init failed:',m)}catch(_){}}catch(e){}}
function auResume(){try{if(window.WebAudio&&WebAudio._context&&WebAudio._context.state==='suspended'&&typeof WebAudio._context.resume==='function'){WebAudio._context.resume()}}catch(e){}}
window.addEventListener('touchstart',auResume,true);window.addEventListener('touchend',auResume,true);window.addEventListener('mousedown',auResume,true);window.addEventListener('keydown',auResume,true);
try{window.addEventListener('error',function(e){try{errCount++;var m=String((e&&e.message)||e||'').slice(0,120);if(e&&e.filename)m+=' @ '+(e.filename.split('/').pop())+':'+(e.lineno||'?');lastErr=m}catch(_){}})}catch(_){}
function isGpTarget(t){try{if(!con)return true;if(t===editDoneBtn)return true;var el=t;while(el){if(el===con)return true;el=el.parentNode}return false}catch(e){return false}}
function blockTouch(ev){if(!GP8_DISABLE_TOUCH)return;try{if(isGpTarget(ev.target))return;ev.stopPropagation();ev.preventDefault()}catch(e){}}
if(GP8_DISABLE_TOUCH){window.addEventListener('touchstart',blockTouch,true);window.addEventListener('touchmove',blockTouch,true);window.addEventListener('touchend',blockTouch,true);window.addEventListener('touchcancel',blockTouch,true);window.addEventListener('pointerdown',blockTouch,true);window.addEventListener('mousedown',blockTouch,true);window.addEventListener('mousemove',blockTouch,true);window.addEventListener('mouseup',blockTouch,true)}
var mode='pad';
try{var sm=localStorage.getItem(GP8_MODE_KEY);if(sm==='joy'||sm==='pad')mode=sm;}catch(e){}
// --- settings v2: show.menu DIHAPUS, show.ff BARU (default ON), size BARU ---
function defSettings(){return {show:{move:GP8_DEFAULT_SHOW,a:GP8_DEFAULT_SHOW,b:GP8_DEFAULT_SHOW,ff:true},opacity:0.9,size:1.0,pos:{move:null,act:null},masterTouched:false}}
var settings=defSettings();
function loadSettings(){try{var raw=localStorage.getItem(GP8_SETTINGS_KEY);if(raw){var s=JSON.parse(raw);if(s&&typeof s==='object'){var d=defSettings();if(s.show&&typeof s.show==='object'){d.show.move=!!s.show.move;d.show.a=!!s.show.a;d.show.b=!!s.show.b;if(typeof s.show.ff==='boolean')d.show.ff=s.show.ff}if(typeof s.opacity==='number'&&isFinite(s.opacity))d.opacity=Math.max(0.2,Math.min(1,s.opacity));if(typeof s.size==='number'&&isFinite(s.size))d.size=Math.max(0.7,Math.min(1.4,s.size));if(s.pos&&typeof s.pos==='object'){if(s.pos.move&&typeof s.pos.move.x==='number'&&typeof s.pos.move.y==='number')d.pos.move={x:s.pos.move.x,y:s.pos.move.y};if(s.pos.act&&typeof s.pos.act.x==='number'&&typeof s.pos.act.y==='number')d.pos.act={x:s.pos.act.x,y:s.pos.act.y}}if(typeof s.masterTouched==='boolean')d.masterTouched=s.masterTouched;settings=d}}}catch(e){}}
function saveSettings(){try{localStorage.setItem(GP8_SETTINGS_KEY,JSON.stringify(settings))}catch(e){}}
function resolveAutoLang(){try{var nav=(navigator.language||navigator.userLanguage||'id').toLowerCase();if(nav.indexOf('id')===0)return 'id';if(nav.indexOf('en')===0)return 'en';if(nav.indexOf('es')===0)return 'es';if(nav.indexOf('pt')===0)return 'pt-br';if(nav.indexOf('vi')===0)return 'vi';return 'id'}catch(e){return 'id'}}
function getLang(){try{var l=localStorage.getItem(GP8_LANG_KEY);if(l==='auto')return resolveAutoLang();return (LANG_CODES.indexOf(l)>=0)?l:'id'}catch(e){return 'id'}}
function getLangRaw(){try{var l=localStorage.getItem(GP8_LANG_KEY);return l||'id'}catch(e){return 'id'}}
function setLang(code){try{localStorage.setItem(GP8_LANG_KEY,code)}catch(e){}try{window.location.reload()}catch(e){}}
var PANEL_LANG={id:{title:'Pengaturan',mode:'Mode gerak',runHint:'Joystick: dorong jauh untuk lari • D-Pad: tap 2x lalu tahan arah untuk lari',show:'Tombol di layar',all:'Semua kontrol',move:'Gerak',a:'A · Interact',b:'B · Batal',ff:'Maju cepat',opacity:'Transparansi',size:'Ukuran tombol',edit:'Atur posisi tombol',language:'Bahasa',game:'Game',search:'Cari bahasa',auto:'Otomatis (ikut perangkat)',soon:'segera',inUse:'dipakai',addLang:'Tambah bahasa',addLangHint:'Pilih file ZIP paket bahasa (data-es / data-vi / data-pt-br). Game mendeteksi otomatis setelah terpasang.',close:'Tutup',done:'Selesai',changeGame:'Ganti file game',back:'‹ Kembali',verGamepad:'Gamepad',verLang:'Bahasa game'},en:{title:'Settings',mode:'Movement mode',runHint:'Joystick: push far to run • D-Pad: double-tap then hold a direction to run',show:'On-screen buttons',all:'All controls',move:'Move',a:'A · Interact',b:'B · Cancel',ff:'Fast-forward',opacity:'Transparency',size:'Button size',edit:'Arrange buttons',language:'Language',game:'Game',search:'Search language',auto:'Automatic (follow device)',soon:'soon',inUse:'in use',addLang:'Add language',addLangHint:'Choose a language pack ZIP (data-es / data-vi / data-pt-br). The game detects it automatically once installed.',close:'Close',done:'Done',changeGame:'Change game file',back:'‹ Back',verGamepad:'Gamepad',verLang:'Game language'}};
function pl(k){try{var g=getLang();var L=PANEL_LANG[(g==='id'||g==='en')?g:'en'];if(L&&L[k]!==undefined)return L[k]}catch(e){}return PANEL_LANG.id[k]}
function installLangPatch(){try{if(!window.DataManager||!DataManager.loadDataFile)return false;if(DataManager.loadDataFile._gpLangPatched)return true;DataManager.loadDataFile=function(name,src){var lang=getLang();var triedEn=(lang==='en');function fetchLang(l,fallback){var url='data-'+l+'/'+src;var xhr=new XMLHttpRequest();xhr.open('GET',url);xhr.overrideMimeType('application/json');xhr.onload=function(){if(xhr.status<400){try{window[name]=JSON.parse(xhr.responseText)}catch(e){window[name]=null}DataManager.onLoad(window[name])}else if(fallback&&!triedEn){triedEn=true;fetchLang('en',false)}else{DataManager._errorUrl=DataManager._errorUrl||url}};xhr.onerror=function(){if(fallback&&!triedEn){triedEn=true;fetchLang('en',false)}else{DataManager._errorUrl=DataManager._errorUrl||url}};window[name]=null;xhr.send()};fetchLang(lang,true)};DataManager.loadDataFile._gpLangPatched=true;return true}catch(e){return false}}
function isTitleScene(){try{return !!(window.SceneManager&&SceneManager._scene&&SceneManager._scene.constructor&&SceneManager._scene.constructor.name==='Scene_Title')}catch(e){return false}}
function btnName(k){try{if(window.Input&&Input.keyMapper){return Input.keyMapper[k]||null}}catch(e){}return null}
function setInp(k,down){try{var n=btnName(k);if(n&&window.Input&&Input._currentState){Input._currentState[n]=down;if(down){Input._latestButton=n;Input._pressedTime=0}}}catch(e){}}
function dsp(k,t){var e=new KeyboardEvent(t,{keyCode:k,which:k,bubbles:true,cancelable:true});document.dispatchEvent(e);return e}
// --- D-Pad double-tap lalu tahan = lari ---
var lastTap={dir:null,end:0},dashOn=false,dashDir=null;
function isDirKey(k){return k==='up'||k==='down'||k==='left'||k==='right'}
function pr(k){if(editMode)return;auResume();if(!act[k]){act[k]=true;setInp(K[k],true);dsp(K[k],'keydown');shwOp();rst();if(isDirKey(k)){var now=Date.now();if(lastTap.dir===k&&now-lastTap.end<=300){dashOn=true;dashDir=k;setInp(16,true);dsp(16,'keydown')}}}}
function rel(k){if(act[k]){act[k]=false;setInp(K[k],false);dsp(K[k],'keyup');rst();if(isDirKey(k)){if(dashOn&&dashDir===k){dashOn=false;dashDir=null;setInp(16,false);dsp(16,'keyup')}lastTap={dir:k,end:Date.now()}}}}
function shwOp(){if(con){con.style.opacity='1'}}
function rst(){if(hidTimer)clearTimeout(hidTimer)}
function shw(){if(!con)return;con.style.display='flex';con.style.opacity='1';vis=true}
// --- Joystick v21: magnitudo + hysteresis + dead zone + sumbu dominan ---
// analogDir(dx,dy,last): 'up'|'down'|'left'|'right'|'none'. Rasio dominan 1.2;
// bila tidak dominan, pertahankan arah terakhir (anti zig-zag diagonal).
function analogDir(dx,dy,last){var ax=Math.abs(dx),ay=Math.abs(dy);if(ax>=ay*1.2)return dx>0?'right':'left';if(ay>=ax*1.2)return dy>0?'down':'up';return last||'none'}
// runNext(mag,run): masuk lari di 0.80, kembali jalan di bawah 0.65.
function runNext(mag,run){if(!run&&mag>=0.80)return true;if(run&&mag<0.65)return false;return run}
var joyTouch=null,joyCX=0,joyCY=0,joyKnob=null,joyRing=null;
var joyDir={up:false,down:false,left:false,right:false},joyLastDir='none',joyRun=false;
function joyMaxR(){return 55*settings.size}
function joyApplyDir(dir,run){var nd={up:dir==='up',down:dir==='down',left:dir==='left',right:dir==='right'};for(var d in nd){if(nd[d]!==joyDir[d]){joyDir[d]=nd[d];setInp(K[d],nd[d]);dsp(K[d],nd[d]?'keydown':'keyup')}}if(run!==joyRun){joyRun=run;setInp(16,run);dsp(16,run?'keydown':'keyup');if(joyEl)joyEl.classList.toggle('run',run);if(run){try{if(navigator.vibrate)navigator.vibrate(15)}catch(e){}}}}
function joyReset(){if(joyKnob){var c=85*settings.size;joyKnob.style.left=c+'px';joyKnob.style.top=c+'px'}joyLastDir='none';joyApplyDir('none',false);joyTouch=null}
function joyMove(t){var dx=t.clientX-joyCX,dy=t.clientY-joyCY;var maxR=joyMaxR();var len=Math.sqrt(dx*dx+dy*dy);if(len>maxR){dx=dx*maxR/len;dy=dy*maxR/len;len=maxR}var c=85*settings.size;if(joyKnob){joyKnob.style.left=(c+dx)+'px';joyKnob.style.top=(c+dy)+'px'}var mag=len/maxR;if(mag<0.15){joyLastDir='none';joyApplyDir('none',false);return}var dir=analogDir(dx,dy,joyLastDir==='none'?null:joyLastDir);if(dir!=='none')joyLastDir=dir;joyApplyDir(dir,runNext(mag,joyRun))}
function saveMode(){try{localStorage.setItem(GP8_MODE_KEY,mode)}catch(e){}}
function updatePanel(){if(optJoy)optJoy.classList.toggle('on',mode==='joy');if(optPad)optPad.classList.toggle('on',mode==='pad')}
function applyPos(el,pos){if(!el)return;if(pos){el.style.left=pos.x+'px';el.style.top=pos.y+'px';el.style.bottom='auto';el.style.right='auto'}else{el.style.left='';el.style.top='';el.style.bottom='';el.style.right=''}}
// Ukuran tombol (0.7–1.4): semua ukuran px dihitung dari basis * size,
// jadi rect drag & hitung joystick tetap benar (tanpa transform scale).
function applySize(){var s=settings.size;if(dpadEl){dpadEl.style.width=(160*s)+'px';dpadEl.style.height=(160*s)+'px'}var db=[dUp,dDown,dLeft,dRight];for(var i=0;i<db.length;i++){if(db[i]){db[i].style.width=(50*s)+'px';db[i].style.height=(50*s)+'px';db[i].style.fontSize=(20*s)+'px'}}if(dUp){dUp.style.left=(55*s)+'px'}if(dDown){dDown.style.left=(55*s)+'px'}if(dLeft){dLeft.style.top=(55*s)+'px'}if(dRight){dRight.style.top=(55*s)+'px'}if(joyEl){joyEl.style.width=(170*s)+'px';joyEl.style.height=(170*s)+'px'}if(joyKnob){joyKnob.style.width=(64*s)+'px';joyKnob.style.height=(64*s)+'px';joyKnob.style.margin=(-32*s)+'px 0 0 '+(-32*s)+'px';var c=85*s;joyKnob.style.left=c+'px';joyKnob.style.top=c+'px'}if(actEl){actEl.style.width=(190*s)+'px';actEl.style.height=(170*s)+'px'}if(bA){bA.style.width=(74*s)+'px';bA.style.height=(74*s)+'px'}if(bB){bB.style.width=(56*s)+'px';bB.style.height=(56*s)+'px';bB.style.right=(104*s)+'px';bB.style.bottom=(72*s)+'px'}if(bFF){bFF.style.width=(44*s)+'px';bFF.style.height=(44*s)+'px';bFF.style.right=(14*s)+'px';bFF.style.bottom=(106*s)+'px'}}
function setChip(el,on){if(el)el.classList.toggle('off',!on)}
function syncPanelControls(){try{if(chkMaster)chkMaster.checked=settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff;setChip(chipMaster,settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff);if(chkMove)chkMove.checked=settings.show.move;setChip(chipMove,settings.show.move);if(chkA)chkA.checked=settings.show.a;setChip(chipA,settings.show.a);if(chkB)chkB.checked=settings.show.b;setChip(chipB,settings.show.b);if(chkFF)chkFF.checked=settings.show.ff;setChip(chipFF,settings.show.ff);if(opSlider)opSlider.value=String(settings.opacity);if(opLabel)opLabel.textContent=Math.round(settings.opacity*100)+'%';if(sizeSlider)sizeSlider.value=String(settings.size);if(sizeLabel)sizeLabel.textContent=Math.round(settings.size*100)+'%'}catch(e){}}
function applySettings(){var sh=settings.show;if(dpadEl)dpadEl.style.display=(sh.move&&mode==='pad')?'block':'none';if(joyEl)joyEl.style.display=(sh.move&&mode==='joy')?'block':'none';if(bA)bA.style.display=sh.a?'flex':'none';if(bB)bB.style.display=sh.b?'flex':'none';if(bFF)bFF.style.display=sh.ff?'flex':'none';if(actEl)actEl.style.display=(sh.a||sh.b||sh.ff)?'block':'none';var op=settings.opacity;if(dpadEl)dpadEl.style.opacity=String(op);if(joyEl)joyEl.style.opacity=String(op);if(actEl)actEl.style.opacity=String(op);if(settings.pos.move){applyPos(dpadEl,settings.pos.move);applyPos(joyEl,settings.pos.move)}if(settings.pos.act){applyPos(actEl,settings.pos.act)}applySize();syncPanelControls()}
function setMode(m){mode=(m==='joy')?'joy':'pad';saveMode();applySettings();joyReset();updatePanel()}
var curView='kontrol';
function updateLand(){try{if(panelEl){var wasLand=panelEl.classList.contains('gp-land');panelEl.classList.toggle('gp-land',window.innerWidth>window.innerHeight);if(panelEl.classList.contains('open')&&panelEl.classList.contains('gp-land')!==wasLand)showView(curView)}}catch(e){}}
function showView(v){curView=v;try{var isLand=panelEl&&panelEl.classList.contains('gp-land');var views=['kontrol','bahasa','game'];for(var i=0;i<views.length;i++){var el=document.getElementById('gp-v-'+views[i]);if(el)el.style.display=(views[i]===v)?((views[i]==='kontrol'&&isLand)?'grid':'block'):'none'}var backs=document.querySelectorAll('.gp-back');for(var b=0;b<backs.length;b++){backs[b].style.display=(v!=='kontrol'&&!isLand)?'block':'none'}var titles={kontrol:pl('title'),bahasa:pl('language'),game:pl('game')};var pt=document.getElementById('gp-pt');if(pt)pt.textContent=titles[v]||pl('title');var tabs=document.querySelectorAll('.gp-tab');for(var j=0;j<tabs.length;j++){if(tabs[j].getAttribute('data-view'))tabs[j].classList.toggle('on',tabs[j].getAttribute('data-view')===v)}if(v==='bahasa')probeLangs()}catch(e){}}
function closePanel(){if(panelEl)panelEl.classList.remove('open');if(backdropEl)backdropEl.style.display='none'}
function openPanel(){if(panelEl){panelEl.classList.add('open');updateLand();showView('kontrol');probeLangs()}if(backdropEl)backdropEl.style.display='block';updatePanel();syncPanelControls()}
function togglePanel(){if(!panelEl)return;if(panelEl.classList.contains('open')){closePanel()}else{openPanel()}}
function onGear(){auResume();if(editMode){exitEditMode();return}if(panelEl&&panelEl.classList.contains('open')){closePanel();return}openPanel()}
function enterEditMode(){editMode=true;if(dpadEl&&mode==='pad')dpadEl.style.display='block';if(joyEl&&mode==='joy')joyEl.style.display='block';if(actEl)actEl.style.display='block';if(bA)bA.style.display='flex';if(bB)bB.style.display='flex';if(bFF)bFF.style.display='flex';if(con)con.classList.add('gp-editing');if(editDoneBtn)editDoneBtn.style.display='block'}
function exitEditMode(){editMode=false;dragEl=null;dragElKey=null;if(con)con.classList.remove('gp-editing');if(editDoneBtn)editDoneBtn.style.display='none';saveSettings();applySettings()}
function addDragStart(el,key){el.addEventListener('touchstart',function(ev){if(!editMode)return;ev.preventDefault();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();else ev.stopPropagation();var t=ev.changedTouches[0];var rc=el.getBoundingClientRect();dragEl=el;dragElKey=key;dragOffX=t.clientX-rc.left;dragOffY=t.clientY-rc.top},true)}
window.addEventListener('touchmove',function(ev){if(!editMode||!dragEl)return;ev.preventDefault();var t=ev.changedTouches[0];var w=dragEl.offsetWidth||150,h=dragEl.offsetHeight||150;var x=t.clientX-dragOffX,y=t.clientY-dragOffY;x=Math.max(0,Math.min(window.innerWidth-w,x));y=Math.max(0,Math.min(window.innerHeight-h,y));dragEl.style.left=x+'px';dragEl.style.top=y+'px';dragEl.style.bottom='auto';dragEl.style.right='auto'},true);
window.addEventListener('touchend',function(ev){if(!editMode||!dragEl)return;var key=dragElKey;var x=parseInt(dragEl.style.left,10);var y=parseInt(dragEl.style.top,10);if(!isNaN(x)&&!isNaN(y)){settings.pos[key]={x:x,y:y};if(key==='move'){applyPos(dpadEl,settings.pos.move);applyPos(joyEl,settings.pos.move)}}saveSettings();dragEl=null;dragElKey=null},true);
// Panel Suara + Tes bunyi DIHAPUS 30 Nov 2026 atas permintaan owner
// (audioDiag/updateAudioDiag/testBeep dihapus; penangkap error gpReportError
// + localStorage 'gp-last-error' tetap ada untuk diagnostik).
// --- Bahasa: probe ketersediaan folder data-<lang> (sekali per sesi) ---
var langAvail={},langProbed=false;
function probeLangs(){if(langProbed)return;langProbed=true;for(var i=0;i<LANG_CODES.length;i++){probeOne(LANG_CODES[i])}}
function probeOne(code){try{var xhr=new XMLHttpRequest();xhr.open('GET','data-'+code+'/System.json');xhr.timeout=4000;xhr.onload=function(){langAvail[code]=(xhr.status<400)?'ok':'no';renderLangs()};xhr.onerror=function(){langAvail[code]='no';renderLangs()};xhr.ontimeout=function(){langAvail[code]='no';renderLangs()};xhr.send()}catch(e){langAvail[code]='no';renderLangs()}}
function renderLangs(){try{var list=document.getElementById('gp-lang-list');if(!list)return;var raw=getLangRaw();var html='';for(var i=0;i<LANGS.length;i++){var L=LANGS[i];var st=langAvail[L.code]||'?';var cls='gp-lang';var tag='';if(raw===L.code)cls+=' sel';if(st==='no'){cls+=' dis';tag='<span class="gp-tag">'+pl('soon')+'</span>'}else if(raw===L.code){tag='<span class="gp-tag ok">'+pl('inUse')+'</span>'}else if(st==='ok'){tag=''}html+='<div class="'+cls+'" data-code="'+L.code+'"><div><div class="gp-lname">'+L.name+'</div><div class="gp-lnat">'+L.native+'</div></div>'+tag+'</div>'}list.innerHTML=html;var rows=list.querySelectorAll('.gp-lang');for(var j=0;j<rows.length;j++){bindTap(rows[j],onLangRow)}var autoEl=document.getElementById('gp-lang-auto');if(autoEl){autoEl.classList.toggle('sel',raw==='auto');var at=autoEl.querySelector('.gp-tag');if(at)at.textContent=(raw==='auto')?pl('inUse'):''}}catch(e){}}
function onLangRow(ev){try{var code=this.getAttribute('data-code');if(!code)return;if(langAvail[code]==='no')return;setLang(code)}catch(e){}}
// Tap-vs-scroll (perbaikan scroll tab Bahasa, 30 Nov): tombol/baris panel
// TIDAK BOLEH preventDefault di touchstart — itu mematikan scroll native
// bila drag dimulai dari tombol/baris itu (tab Bahasa hampir seluruhnya
// baris bahasa, jadi tidak bisa di-scroll sama sekali). Pola: catat posisi
// di touchstart; bila jari bergeser >10px = scroll, abaikan; bila tidak
// bergeser, jalankan aksi di touchend (preventDefault di sana menekan
// synthetic click ganda). Berlaku untuk SEMUA kontrol panel (bindTs, tab,
// baris bahasa, baris Otomatis) — satu kelas bug, satu perbaikan.
// HARUS top-level (dipakai renderLangs yang juga top-level, bukan init).
function bindTap(el,fn){if(!el)return;var sx=0,sy=0,mv=false;
el.addEventListener('touchstart',function(ev){mv=false;try{var t=ev.changedTouches[0];sx=t.clientX;sy=t.clientY}catch(e){}},false);
el.addEventListener('touchmove',function(ev){try{var t=ev.changedTouches[0];if(Math.abs(t.clientX-sx)>10||Math.abs(t.clientY-sy)>10)mv=true}catch(e){}},false);
el.addEventListener('touchend',function(ev){if(mv)return;try{ev.preventDefault();ev.stopPropagation()}catch(e){}fn.call(el,ev)},false)}
function bindTs(id,fn){bindTap(document.getElementById(id),fn)}
// --- Paket bahasa drop-in ("Tambah bahasa", v21): tombol di panel Bahasa
// memanggil bridge native CoffinShell.pickLangPack(); setelah shell selesai,
// window.__langPackDone(kode) dipanggil -> probe ulang + ganti otomatis
// bila cocok dengan bahasa perangkat (mode Otomatis) atau bahasa yang
// sudah dipilih manual (setLang me-reload halaman game).
function pickLangPack(){try{if(window.CoffinShell&&window.CoffinShell.pickLangPack){window.CoffinShell.pickLangPack()}else{gpReportError('Tambah bahasa: CoffinShell tidak tersedia (bukan di aplikasi?)')}}catch(e){gpReportError('pickLangPack: '+(e&&e.message||e))}}
function onLangPackDone(code){try{var b=document.getElementById('gp-add-lang');if(b)b.textContent=pl('addLang');langProbed=false;probeLangs();if(getLangRaw()==='auto'&&resolveAutoLang()===code){setLang(code);return}if(getLangRaw()===code){setLang(code)}}catch(e){}}
window.__langPackDone=function(code){onLangPackDone(code)};
window.__shellError=function(msg){try{gpReportError('shell: '+msg)}catch(e){}};
window.__shellProgress=function(pct,msg){try{var b=document.getElementById('gp-add-lang');if(b&&pct<100)b.textContent=pl('addLang')+' '+pct+'%'}catch(e){}};
function goLoader(){try{if(window.CoffinShell&&window.CoffinShell.showLoader){window.CoffinShell.showLoader();return}}catch(e){}try{window.location.href='https://localhost/'}catch(e2){}}
var s=document.createElement('style');s.textContent=
'#gp-con{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99990;pointer-events:none}.gp-dpad{position:fixed;bottom:24px;left:12px;width:160px;height:160px;z-index:99999;touch-action:none}.gp-db{position:absolute;width:50px;height:50px;border-radius:12px;background:rgba(30,10,10,0.78);border:2px solid rgba(241,232,210,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:bold;color:#F1E8D2;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-db:active,.gp-db.a{background:rgba(224,74,67,0.92);border-color:#ffffff;transform:scale(0.92)}.gp-du{top:0;left:55px}.gp-dd{bottom:0;left:55px}.gp-dl{top:55px;left:0}.gp-dr{top:55px;right:0}.gp-act{position:fixed;bottom:20px;right:12px;width:190px;height:170px;z-index:99999;touch-action:none;display:block}.gp-btn{position:absolute;border-radius:50%;border:3px solid rgba(255,255,255,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-btn:active,.gp-btn.a{transform:scale(0.9);filter:brightness(1.4)}.gp-btn .gp-ic{font-size:26px;line-height:1.05}.gp-btn .gp-lb{font-size:12px;font-weight:bold;line-height:1.1}.gp-a{width:74px;height:74px;right:0;bottom:0;background:rgba(46,139,50,0.88);border-color:rgba(140,255,150,0.95)}.gp-b{width:56px;height:56px;right:104px;bottom:72px;background:rgba(198,40,40,0.88);border-color:rgba(255,140,140,0.95)}.gp-b .gp-ic{font-size:22px}.gp-ff{width:44px;height:44px;right:14px;bottom:106px;background:rgba(103,58,183,0.88);border-color:rgba(190,160,255,0.95)}.gp-ff .gp-ic{font-size:15px}.gp-tb{position:fixed;top:50%;right:3px;transform:translateY(-50%);z-index:99999;width:32px;height:32px;border-radius:8px;background:rgba(30,10,10,0.85);border:2px solid rgba(241,232,210,0.75);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:14px;color:#F1E8D2;touch-action:none;pointer-events:auto;-webkit-user-select:none;user-select:none;cursor:pointer;opacity:1}.gp-joy{position:fixed;bottom:24px;left:12px;width:170px;height:170px;border-radius:50%;background:rgba(30,10,10,0.78);border:2px solid rgba(241,232,210,0.65);box-shadow:0 2px 8px rgba(0,0,0,0.55);z-index:99999;touch-action:none;display:none}.gp-joy.run{border-color:#FFD54F;box-shadow:0 0 0 4px rgba(224,74,67,0.55),0 0 24px rgba(255,213,79,0.6)}.gp-ring{position:absolute;left:-9px;top:-9px;right:-9px;bottom:-9px;border-radius:50%;border:3px solid transparent;pointer-events:none}.gp-joy.run .gp-ring{border-color:#FFD54F}.gp-knob{position:absolute;left:85px;top:85px;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(224,74,67,0.92);border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.55);pointer-events:none}.gp-joy.run .gp-knob{background:rgba(255,213,79,0.95)}.gp-backdrop{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99998;pointer-events:auto;display:none}.gp-panel{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:99999;width:340px;max-width:92vw;max-height:86vh;overflow-y:auto;background:rgba(19,15,16,0.97);border:1px solid rgba(241,232,210,0.6);border-radius:16px;padding:14px 16px;pointer-events:auto;display:none;text-align:left;touch-action:pan-y;overscroll-behavior:contain;color:#F1E8D2;font-family:Arial,Helvetica,sans-serif}.gp-panel.open{display:block}.gp-panel.gp-land{width:680px;max-width:94vw;height:390px;max-height:88vh;display:none;flex-direction:row;padding:0;overflow:hidden}.gp-panel.gp-land.open{display:flex}.gp-ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.gp-land .gp-ph{display:none}.gp-pt{font-family:Georgia,"Times New Roman",serif;font-size:20px;font-weight:bold;color:#F1E8D2}.gp-px{width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,0.08);border:1px solid rgba(241,232,210,0.4);color:#F1E8D2;font-size:20px;display:flex;align-items:center;justify-content:center;cursor:pointer}.gp-tabs{display:none;width:150px;flex-shrink:0;flex-direction:column;background:rgba(11,8,9,0.9);border-right:1px solid rgba(241,232,210,0.25);padding:14px 10px;gap:6px}.gp-land .gp-tabs{display:flex}.gp-tab{padding:10px 12px;border-radius:10px;color:#A8A092;font-size:15px;cursor:pointer}.gp-tab.on{background:rgba(224,74,67,0.25);color:#F1E8D2;font-weight:bold}.gp-tab.tutup{margin-top:auto;background:rgba(255,255,255,0.08);color:#F1E8D2;text-align:center}.gp-pbody{flex:1;overflow-y:auto;padding:14px 16px;touch-action:pan-y}.gp-land .gp-pbody{padding:16px 18px}.gp-sec{font-size:13px;font-weight:bold;color:#A8A092;margin:14px 0 6px;text-transform:uppercase;letter-spacing:0.5px}.gp-sec:first-child{margin-top:0}.gp-opts{display:flex;gap:12px}.gp-opt{flex:1;padding:12px 6px;border-radius:12px;background:rgba(255,255,255,0.08);border:2px solid rgba(241,232,210,0.3);color:#F1E8D2;font-size:14px;cursor:pointer;text-align:center}.gp-opt.on{border-color:#E04A43;background:rgba(224,74,67,0.25)}.gp-opt .ic{font-size:26px;display:block;margin-bottom:6px}.gp-hint{font-size:12px;color:#A8A092;line-height:1.5;margin-top:8px}.gp-chips{display:flex;flex-wrap:wrap;gap:8px}.gp-chip{padding:8px 12px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid rgba(241,232,210,0.4);color:#F1E8D2;font-size:13px;cursor:pointer}.gp-chip.off{opacity:0.45}.gp-chip .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}.gp-row{display:flex;align-items:center;gap:8px;padding:6px 2px;color:#F1E8D2;font-size:14px}.gp-row input[type=range]{flex:1}.gp-opv{min-width:44px;text-align:right;font-size:13px;color:#F1E8D2}.gp-sbtn{display:block;width:100%;margin-top:10px;padding:12px 6px;border-radius:12px;background:rgba(224,74,67,0.9);border:1px solid #E04A43;color:#fff;font-size:15px;cursor:pointer;text-align:center}.gp-sbtn.ghost{background:rgba(255,255,255,0.08);border-color:rgba(241,232,210,0.3);color:#F1E8D2}.gp-aud{font-size:12px;color:#ddd;line-height:1.6;text-align:left;margin-top:4px;word-break:break-word}.gp-aud div{margin:2px 0}.gp-badge{display:none;background:#B3201F;color:#fff;font-size:11px;font-weight:bold;border-radius:999px;padding:2px 8px;margin-left:8px}.gp-navrow{display:flex;align-items:center;justify-content:space-between;padding:12px 2px;border-top:1px solid rgba(241,232,210,0.15);color:#F1E8D2;font-size:15px;cursor:pointer}.gp-land .gp-navrow{display:none}.gp-back{display:none;padding:8px 0;color:#A8A092;font-size:14px;cursor:pointer}.gp-land .gp-back{display:none!important}.gp-search{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid rgba(241,232,210,0.3);color:#F1E8D2;font-size:14px;margin:6px 0 10px;outline:none}.gp-lang{display:flex;align-items:center;justify-content:space-between;padding:12px 4px;border-bottom:1px solid rgba(241,232,210,0.12);cursor:pointer}.gp-lang.sel{background:rgba(224,74,67,0.18)}.gp-lang.dis{opacity:0.5}.gp-lname{font-size:15px}.gp-lnat{font-size:12px;color:#A8A092}.gp-tag{font-size:11px;color:#A8A092;border:1px solid rgba(241,232,210,0.3);border-radius:999px;padding:2px 8px}.gp-tag.ok{color:#7BC47F;border-color:#7BC47F}.gp-foot{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}.gp-land .gp-foot{display:none}.gp-foot .gp-sbtn{margin-top:0}.gp-land #gp-v-kontrol{grid-template-columns:1fr 1fr;gap:0 20px}#gp-editdone{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99992;padding:8px 18px;border-radius:16px;background:rgba(76,175,80,0.9);border:2px solid #fff;color:#fff;font-size:15px;font-weight:bold;font-family:Arial,sans-serif;pointer-events:auto;display:none;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.55)}.gp-editing .gp-dpad,.gp-editing .gp-joy,.gp-editing .gp-act{outline:3px dashed rgba(76,175,80,0.95);outline-offset:6px}#port-credit{position:fixed;top:12px;right:16px;z-index:99991;font-size:13px;font-family:Arial,sans-serif;color:rgba(255,255,255,0.75);text-shadow:0 1px 3px rgba(0,0,0,0.9);pointer-events:none;display:none;letter-spacing:0.5px}';
document.head.appendChild(s);
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined&&txt!==null)e.textContent=txt;return e}
function init(){
con=document.createElement('div');con.id='gp-con';con.style.cssText='display:none;position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none';
var d=document.createElement('div');d.className='gp-dpad';d.style.pointerEvents='auto';d.style.zIndex='99999';dpadEl=d;
function mk(c,l,k){var e=document.createElement('div');e.className=c;e.innerHTML=l;e.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();e.classList.add('a');pr(k)});e.addEventListener('touchend',function(ev){ev.preventDefault();ev.stopPropagation();e.classList.remove('a');rel(k)});e.addEventListener('touchcancel',function(){e.classList.remove('a');rel(k)});return e}
dUp=mk('gp-db gp-du','\u25B2','up');dDown=mk('gp-db gp-dd','\u25BC','down');dLeft=mk('gp-db gp-dl','\u25C0','left');dRight=mk('gp-db gp-dr','\u25B6','right');
d.appendChild(dUp);d.appendChild(dDown);d.appendChild(dLeft);d.appendChild(dRight);
var a=document.createElement('div');a.className='gp-act';a.style.pointerEvents='auto';a.style.zIndex='99999';actEl=a;
// Busur jempol kanan: A terbesar (bawah-kanan), B di atas-kiri A, FF di atas A.
bA=mk('gp-btn gp-a','<span class="gp-ic">\u261D</span><span class="gp-lb">A</span>','ok');
bB=mk('gp-btn gp-b','<span class="gp-ic">\u2715</span><span class="gp-lb">B</span>','cancel');
bFF=mk('gp-btn gp-ff','<span class="gp-ic">\u25B6\u25B6</span>','ff');
a.appendChild(bA);a.appendChild(bB);a.appendChild(bFF);
var tb=document.createElement('div');tb.className='gp-tb';tb.textContent='\u2699';tb.style.pointerEvents='auto';tb.style.zIndex='99999';con._tb=tb;
tb.addEventListener('touchstart',function(e){e.preventDefault();e.stopPropagation();onGear()});
var j=document.createElement('div');j.className='gp-joy';j.style.pointerEvents='auto';j.style.zIndex='99999';joyEl=j;
joyRing=document.createElement('div');joyRing.className='gp-ring';j.appendChild(joyRing);
var kn=document.createElement('div');kn.className='gp-knob';joyKnob=kn;j.appendChild(kn);
addDragStart(d,'move');addDragStart(j,'move');addDragStart(a,'act');
j.addEventListener('touchstart',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();auResume();var t=ev.changedTouches[0];joyTouch=t.identifier;var rc=j.getBoundingClientRect();joyCX=rc.left+rc.width/2;joyCY=rc.top+rc.height/2;joyMove(t)});
j.addEventListener('touchmove',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();for(var i=0;i<ev.changedTouches.length;i++){if(ev.changedTouches[i].identifier===joyTouch)joyMove(ev.changedTouches[i])}});
j.addEventListener('touchend',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();joyReset()});
j.addEventListener('touchcancel',function(){joyReset()});
var bd=document.createElement('div');bd.className='gp-backdrop';backdropEl=bd;
bd.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();closePanel()});
// --- Panel Pengaturan v21 ---
var p=document.createElement('div');p.className='gp-panel';panelEl=p;
p.addEventListener('touchstart',function(e){e.stopPropagation()},false);
p.addEventListener('click',function(e){e.stopPropagation()},false);
p.innerHTML=
'<div class="gp-ph"><div class="gp-pt" id="gp-pt"></div><div class="gp-px" id="gp-px">\u2715</div></div>'+
'<div class="gp-tabs">'+
'<div class="gp-tab on" data-view="kontrol">'+pl('title')+'</div>'+
'<div class="gp-tab" data-view="bahasa">'+pl('language')+'</div>'+

'<div class="gp-tab" data-view="game">'+pl('game')+'</div>'+
'<div class="gp-tab tutup" id="gp-tab-tutup">'+pl('close')+'</div>'+
'</div>'+
'<div class="gp-pbody">'+
'<div id="gp-v-kontrol">'+
'<div class="gp-sec" data-pl="mode"></div>'+
'<div class="gp-opts"><div class="gp-opt" id="gp-opt-joy"><span class="ic">\u25C9</span><span>Joystick</span></div><div class="gp-opt" id="gp-opt-pad"><span class="ic">\u271B</span><span>D-Pad</span></div></div>'+
'<div class="gp-hint" data-pl="runHint"></div>'+
'<div class="gp-sec" data-pl="show"></div>'+
'<div class="gp-chips">'+
'<div class="gp-chip" id="gp-chip-master"><span class="dot" style="background:#F1E8D2"></span><span data-pl="all"></span></div>'+
'<div class="gp-chip" id="gp-chip-move"><span class="dot" style="background:#F1E8D2"></span><span data-pl="move"></span></div>'+
'<div class="gp-chip" id="gp-chip-a"><span class="dot" style="background:#7BC47F"></span><span data-pl="a"></span></div>'+
'<div class="gp-chip" id="gp-chip-b"><span class="dot" style="background:#F08A7E"></span><span data-pl="b"></span></div>'+
'<div class="gp-chip" id="gp-chip-ff"><span class="dot" style="background:#A58BEA"></span><span data-pl="ff"></span></div>'+
'</div>'+
'<div class="gp-slider-block"><div class="gp-sec" data-pl="opacity"></div><div class="gp-row"><input type="range" id="gp-op" min="0.2" max="1" step="0.05"><span class="gp-opv" id="gp-opv"></span></div></div>'+
'<div class="gp-slider-block"><div class="gp-sec" data-pl="size"></div><div class="gp-row"><input type="range" id="gp-size" min="0.7" max="1.4" step="0.05"><span class="gp-opv" id="gp-sizev"></span></div></div>'+
'<div class="gp-sbtn ghost" id="gp-edit"></div>'+
'<div class="gp-navrow" id="gp-nav-lang"><span data-pl="language"></span><span>\u203A</span></div>'+

'</div>'+
'<div id="gp-v-bahasa" style="display:none">'+
'<div class="gp-back" id="gp-back-lang"></div>'+
'<input type="text" class="gp-search" id="gp-lang-search" placeholder="">'+
'<div class="gp-lang" id="gp-lang-auto"><div><div class="gp-lname" data-pl="auto"></div></div><span class="gp-tag"></span></div>'+
'<div id="gp-lang-list"></div>'+
'<div class="gp-sbtn" id="gp-add-lang" data-pl="addLang"></div>'+
'<div class="gp-hint" data-pl="addLangHint"></div>'+
'</div>'+

'<div id="gp-v-game" style="display:none">'+
'<div class="gp-sbtn gp-change-game" id="gp-change-game"></div>'+
'<div class="gp-aud" id="gp-ver-info"></div>'+
'<div class="gp-sbtn ghost" id="gp-close-game"></div>'+
'</div>'+
'</div>'+
'<div class="gp-foot"><div class="gp-sbtn gp-change-game" id="gp-change-game-foot"></div><div class="gp-sbtn ghost" id="gp-close-foot"></div></div>';
// PENTING: panel harus sudah menempel di document SEBELUM getElementById
// dipakai untuk refs/listener di bawah (sebelum perbaikan ini semua
// getElementById di init() mengembalikan null karena panel belum di-append).
con.appendChild(d);con.appendChild(j);con.appendChild(a);con.appendChild(tb);con.appendChild(bd);con.appendChild(p);document.body.appendChild(con);
// refs
optJoy=document.getElementById('gp-opt-joy');optPad=document.getElementById('gp-opt-pad');
chkMaster={checked:false};chkMove={checked:false};chkA={checked:false};chkB={checked:false};chkFF={checked:false};
chipMaster=document.getElementById('gp-chip-master');chipMove=document.getElementById('gp-chip-move');chipA=document.getElementById('gp-chip-a');chipB=document.getElementById('gp-chip-b');chipFF=document.getElementById('gp-chip-ff');
opSlider=document.getElementById('gp-op');opLabel=document.getElementById('gp-opv');
sizeSlider=document.getElementById('gp-size');sizeLabel=document.getElementById('gp-sizev');
bindTs('gp-px',closePanel);
bindTs('gp-opt-joy',function(){setMode('joy')});bindTs('gp-opt-pad',function(){setMode('pad')});
function toggleShow(key){settings.show[key]=!settings.show[key];settings.masterTouched=true;applySettings();saveSettings()}
function toggleAll(){var v=!(settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff);settings.show.move=v;settings.show.a=v;settings.show.b=v;settings.show.ff=v;settings.masterTouched=true;applySettings();saveSettings()}
bindTs('gp-chip-master',toggleAll);bindTs('gp-chip-move',function(){toggleShow('move')});bindTs('gp-chip-a',function(){toggleShow('a')});bindTs('gp-chip-b',function(){toggleShow('b')});bindTs('gp-chip-ff',function(){toggleShow('ff')});
if(opSlider)opSlider.addEventListener('input',function(){var v=parseFloat(opSlider.value);if(!isNaN(v)){settings.opacity=Math.max(0.2,Math.min(1,v));applySettings();saveSettings()}});
if(sizeSlider)sizeSlider.addEventListener('input',function(){var v=parseFloat(sizeSlider.value);if(!isNaN(v)){settings.size=Math.max(0.7,Math.min(1.4,v));applySettings();saveSettings()}});
bindTs('gp-edit',function(){closePanel();enterEditMode()});
bindTs('gp-nav-lang',function(){showView('bahasa')});
bindTs('gp-back-lang',function(){showView('kontrol')});
bindTs('gp-add-lang',pickLangPack);
bindTs('gp-change-game',goLoader);bindTs('gp-change-game-foot',goLoader);
var _cg1=document.getElementById('gp-change-game');if(_cg1)_cg1.setAttribute('data-gp-wired','1');var _cg2=document.getElementById('gp-change-game-foot');if(_cg2)_cg2.setAttribute('data-gp-wired','1');
bindTs('gp-close-game',closePanel);bindTs('gp-close-foot',closePanel);bindTs('gp-tab-tutup',closePanel);
var tabs=[];try{tabs=p.querySelectorAll('.gp-tab[data-view]')}catch(e){tabs=[]}for(var ti=0;ti<tabs.length;ti++){(function(t){bindTap(t,function(){showView(t.getAttribute('data-view'))})})(tabs[ti])}
var autoEl=document.getElementById('gp-lang-auto');if(autoEl)bindTap(autoEl,function(){setLang('auto')});
var searchEl=document.getElementById('gp-lang-search');if(searchEl)searchEl.addEventListener('input',function(){var q=(searchEl.value||'').toLowerCase();var rows=document.querySelectorAll('#gp-lang-list .gp-lang');for(var i=0;i<rows.length;i++){var nm=rows[i].textContent.toLowerCase();rows[i].style.display=(q===''||nm.indexOf(q)>=0)?'flex':'none'}});
creditEl=document.createElement('div');creditEl.id='port-credit';creditEl.textContent='Ported by Botchan21';document.body.appendChild(creditEl);
editDoneBtn=document.createElement('div');editDoneBtn.id='gp-editdone';editDoneBtn.textContent=pl('done');editDoneBtn.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();exitEditMode()});document.body.appendChild(editDoneBtn);
panelLangEls={pt:document.getElementById('gp-pt')};
applyPanelLang();
loadSettings();
applySettings();
setMode(mode);
installLangPatch();
var langTries=0;var langIv=setInterval(function(){if(installLangPatch()||++langTries>=30){clearInterval(langIv)}},100);
setInterval(function(){var isTitle=isTitleScene();if(panelLangEls&&getLang()!==panelLang){panelLang=getLang();applyPanelLang()}if(creditEl)creditEl.style.display=isTitle?'block':'none'},500);
window.addEventListener('resize',updateLand);
renderLangs();
shw();
}
var panelLangEls=null,panelLang='id';
function applyPanelLang(){try{var L=PANEL_LANG[(getLang()==='id')?'id':'en']||PANEL_LANG.id;var els=document.querySelectorAll('[data-pl]');for(var i=0;i<els.length;i++){var k=els[i].getAttribute('data-pl');if(L[k]!==undefined)els[i].textContent=L[k]}var se=document.getElementById('gp-lang-search');if(se)se.placeholder=L.search||'';var cg=document.getElementById('gp-change-game');if(cg)cg.textContent=L.changeGame;var cgf=document.getElementById('gp-change-game-foot');if(cgf)cgf.textContent=L.changeGame;var ed=document.getElementById('gp-edit');if(ed)ed.textContent=L.edit;var clg=document.getElementById('gp-close-game');if(clg)clg.textContent=L.close;var clf=document.getElementById('gp-close-foot');if(clf)clf.textContent=L.close;var bl=document.getElementById('gp-back-lang');if(bl)bl.textContent=L.back;var vi=document.getElementById('gp-ver-info');if(vi)vi.textContent=L.verGamepad+' v'+GP8_VERSION+' • '+L.verLang+': '+getLang();if(panelEl){var pt=document.getElementById('gp-pt');if(pt){var titles={kontrol:L.title,bahasa:L.language,game:L.game};pt.textContent=titles[curView]||L.title}}renderLangs()}catch(e2){}}
function reassertZ(){if(!con||!vis)return;con.style.zIndex='99990';con.style.display='flex';if(con.style.opacity!=='1')con.style.opacity='1';var els=[dpadEl,joyEl,actEl,con._tb];for(var i=0;i<els.length;i++){if(els[i]){els[i].style.zIndex='99999';els[i].style.pointerEvents='auto'}}}
var initDone=false,initTries=0;
function cleanupGpDom(){try{var ids=['gp-con','port-credit','gp-editdone'];for(var i=0;i<ids.length;i++){var el=document.getElementById(ids[i]);if(el&&el.parentNode)el.parentNode.removeChild(el)}}catch(e){}}
function initSafe(){if(initDone)return;try{init();initDone=true;gpMarkBoot('OK')}catch(e){gpReportError('init: '+(e&&e.stack||e));if(++initTries<2){cleanupGpDom();setTimeout(initSafe,800)}}}
window.addEventListener('load',function(){setTimeout(reassertZ,600);setInterval(reassertZ,500);setTimeout(function(){try{if(!document.getElementById('gp-con')){if(!document.getElementById('gp-last-error'))gpReportError('watchdog: gp-con still missing after load');initSafe()}}catch(e){}},2500)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSafe);else initSafe();
window.__gp21test={analogDir:analogDir,runNext:runNext,version:GP8_VERSION,getLang:getLang,LANGS:LANGS,pickLangPack:pickLangPack,onLangPackDone:onLangPackDone};
})();
