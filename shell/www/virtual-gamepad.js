//=============================================================================
// virtual-gamepad.js — Gamepad v22 (Coffin of Andy and Leyley, shell)
//=============================================================================
// v22 (2026-12-04):
//  1. GP8_VERSION 22. Label boot "GP v22" HANYA tampil saat mode Debug
//     (CoffinShell.isDebug() true, atau localStorage 'tcoaal-debug' = '1').
//  2. Bahasa awal ikut perangkat: resolveAutoLang()/getLang() fallback 'en'
//     (bukan 'id'); pilihan manual pemain tetap dipertahankan.
//  3. PANEL_LANG mencakup 5 bahasa (id/en/es/pt-br/vi). Panel untuk
//     es/pt-br/vi memakai label English (bukan klaim terjemahan panel).
//     Switch bahasa game tetap via probe data-<lang>/System.json; bahasa
//     yang datanya tidak ada ditandai "segera" dan TIDAK di-reload.
//  4. Ganti bahasa selalu lewat konfirmasi (item 10): tombol
//     "Simpan & ganti bahasa" membuat auto-backup dulu (item 18), lalu
//     reload; "Batal" membatalkan. setLang() sendiri tidak lagi dipanggil
//     langsung dari UI.
//  5. Tombol "Reset tata letak" di panel (item 6): posisi/ukuran/opasitas
//     kembali ke bawaan (size 1.0, opacity 0.9) setelah konfirmasi.
//  6. Overlay RPG sesuai overlay-mockup.html (mode RPG SAJA — tanpa mode
//     Aksi 3D): A primer 76, B sekunder 60, Lari tersier 56, Skip/Menu/
//     Pengaturan sistem 44 (dp, dikali skala stage->viewport); area sentuh
//     +7dp tiap sisi; pusat terdekat menang bila tumpang tindih; tombol
//     sistem (Menu, Pengaturan) aktif saat DILEPAS; Lari = toggle ketuk;
//     Skip = tahan, ketuk 2x untuk kunci; Menu kembali (kirim Esc saat
//     dilepas); D-pad 4 arah + zona mati tengah; multi-touch penuh +
//     jempol boleh meluncur antar tombol aksi; semua kunci dilepas saat
//     pause/blur.
//  7. Multi-touch (item 23): tracking identifier per jari untuk semua
//     tombol + joystick (tidak ada lagi changedTouches[0] global yang
//     menimpa jari lain); audit blockTouch: sentuhan di luar overlay
//     gamepad tetap diblokir, TAPI overlay konfirmasi (#gp-confirm) dan
//     overlay watchdog (#shell-stuck) dikecualikan agar tombolnya bisa
//     disentuh. Pengaturan: deadzone, sensitivitas joystick, getar.
//  8. Gamepad fisik (item 24): Gamepad API — A(0)=OK, B(1)=Cancel,
//     D-pad(12-15)/analog kiri=gerak, Start(9)=Menu, bahu 4/6/3=lari,
//     5/7/2=FF. Status "Gamepad terhubung: <id>" di panel.
//  9. Display (item 14): letterbox/stretch/crop + "Abaikan area notch",
//     tersimpan di 'tcoaal-display-mode' / 'tcoaal-ignore-notch',
//     diterapkan mobile-init.js tanpa reload (event + re-scale).
// 10. Suara (item 17): volume BGM/SE/ME terpisah (0-100%) + Tes suara.
//     Diterapkan ke AudioManager._bgmVolume dsb. + ConfigManager (best
//     effort, try/catch); tersimpan di 'tcoaal-volume'.
// 11. Kualitas (item 21): render scale 0.75x/1x, batas FPS 30/60, hemat
//     baterai (render 0.75 + FPS 30 + getar mati), overlay FPS + frame
//     time opsional. Key 'tcoaal-quality' dibaca mobile-init.js.
// 12. Auto-pause (item 22): visibilitychange/blur/pagehide -> lepas semua
//     kunci + simpan & hentikan BGM; audio TIDAK auto-resume — BGM
//     diputar lagi pada sentuhan pertama (auResume).
// 13. Quick Save/Load (item 20): slot khusus 99 (DataManager.saveGame /
//     loadGame) — TIDAK terlihat di daftar save judul (slot 1-20) dan
//     TIDAK menimpa slot pemain. Quick Save hanya saat bermain; Quick
//     Load butuh konfirmasi. Pemulihan crash: saat boot, bila ada
//     'tcoaal-last-crash' (ditulis watchdog saat macet >15 dtk, atau
//     init gagal) + auto-backup valid, tawarkan restore — tidak diam-diam.
// 14. Ukuran tombol 75-135% (dulu 0.7-1.4), opasitas 20-100% (tetap),
//     mode kidal, aksen RPG #e5646e.
// 15. Panel Pengaturan di-build ulang 2026-12-05 dari mockup
//     panel-mockup.html (source of truth): nav atas/kolom kiri via media
//     query CSS (bukan lagi class gp-land dari JS), isi panel grid
//     auto-fit + section kartu, slider full-width di bawah label.
//     Penyebab clipping di HP (lihat PANEL.md): grid kontrol 2 kolom
//     '1fr 1fr' + .gp-row (label min-width 118px + range + output) yang
//     min-content-nya ~300px melebihi kolom ~239px, tanpa min-width:0,
//     lalu .gp-pbody (flex, min-width:auto) dan panel overflow:hidden
//     memotong sisi kanan. Semua string/kunci localStorage/perilaku
//     panel tetap sama; yang hilang hanya duplikat footer portrait
//     (#gp-change-game-foot, #gp-close-foot) dan tombol kembali Bahasa
//     (.gp-back) + baris "Bahasa ›" — nav tab menggantikannya.
// Perilaku v21 yang dipertahankan: blockTouch, auResume, reassertZ,
// watchdog boot mark, error capture, edit mode drag, setMode joy/pad,
// installLangPatch (fallback data-en), credit "Ported by Botchan21".
//=============================================================================
(function(){'use strict';
var GP8_GAME="coffin";
var GP8_DEFAULT_SHOW=true;
var GP8_SETTINGS_KEY="tcoaal-gp-settings";
var GP8_LANG_KEY="tcoaal-lang";
var GP8_DISABLE_TOUCH=true;
var GP8_VERSION=22;
var GP8_MODE_KEY='tcoaal-gp-mode';
var GP8_DISPLAY_KEY='tcoaal-display-mode';
var GP8_NOTCH_KEY='tcoaal-ignore-notch';
var GP8_QUALITY_KEY='tcoaal-quality';
var GP8_VOLUME_KEY='tcoaal-volume';
var GP8_AUTOBACKUP_KEY='tcoaal-autobackup';
var GP8_QUICKSAVE_KEY='tcoaal-quicksave';
var GP8_CRASH_KEY='tcoaal-last-crash';
var GP8_CRASH_OFFERED_KEY='tcoaal-crash-offered';
var GP8_DEBUG_KEY='tcoaal-debug';
var GP8_QUICK_SLOT=99;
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
var vis=false,hidTimer=null,con=null,dpadEl=null,joyEl=null,actEl=null,sysEl=null,panelEl=null,backdropEl=null,optJoy=null,optPad=null;
var bA=null,bB=null,bFF=null,bRun=null,bSkip=null,bMenu=null,gearEl=null;
var dUp=null,dDown=null,dLeft=null,dRight=null;
var chkMaster=null,chkMove=null,chkA=null,chkB=null,chkFF=null;
var chipMaster=null,chipMove=null,chipA=null,chipB=null,chipFF=null;
var opSlider=null,opLabel=null,sizeSlider=null,sizeLabel=null;
var editDoneBtn=null,creditEl=null;
var editMode=false,dragEl=null,dragElKey=null,dragOffX=0,dragOffY=0,lastErr='',errCount=0;
var K={up:38,down:40,left:37,right:39,ok:90,cancel:88,menu:27,ff:34,shift:16};
var act={};
var gpBootEl=null,gpLastErrEl=null;
// --- Debug: label boot hanya tampil saat mode Debug. Di build rilis
// (CoffinShell.isDebug() false / tidak ada bridge + tidak ada flag
// localStorage 'tcoaal-debug') label disembunyikan; pencatatan ke
// localStorage 'gp-boot' + console tetap jalan untuk diagnostik.
function gpIsDebug(){try{if(window.CoffinShell&&typeof window.CoffinShell.isDebug==='function')return !!window.CoffinShell.isDebug()}catch(e){}try{var f=localStorage.getItem(GP8_DEBUG_KEY);if(f==='1'||f==='true')return true}catch(e){}return false}
function gpMarkBoot(txt){try{if(gpBootEl)gpBootEl.textContent='GP v'+GP8_VERSION+' '+txt;try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':'+txt+':'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION+' '+txt)}catch(_){}}catch(e){}}
try{if(gpIsDebug()){gpBootEl=document.createElement('div');gpBootEl.id='gp-boot';gpBootEl.textContent='GP v'+GP8_VERSION;gpBootEl.style.cssText='position:fixed;left:4px;bottom:4px;z-index:99998;font-size:10px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(0,0,0,0.6);padding:2px 6px;border-radius:4px;pointer-events:none';(document.body||document.documentElement).appendChild(gpBootEl)}try{localStorage.setItem('gp-boot','v'+GP8_VERSION+':boot:'+Date.now())}catch(_){}try{console.log('[gp] boot v'+GP8_VERSION)}catch(_){}}catch(e){}
function gpReportError(msg){try{errCount++;var m=String(msg||'').slice(0,500);lastErr=m;if(!gpLastErrEl){gpLastErrEl=document.createElement('div');gpLastErrEl.id='gp-last-error';gpLastErrEl.style.cssText='position:fixed;left:4px;top:4px;z-index:99999;font-size:11px;font-family:Arial,sans-serif;color:#ffffff;background:rgba(180,0,0,0.9);padding:6px 8px;border-radius:6px;pointer-events:none;max-width:92vw;word-break:break-word';(document.body||document.documentElement).appendChild(gpLastErrEl)}gpLastErrEl.textContent='GP ERROR: '+m;try{localStorage.setItem('gp-last-error',m)}catch(_){}try{console.error('[gp] init failed:',m)}catch(_){}}catch(e){}}
// --- Audio resume: dipanggil dari gesture pemain (sentuhan/klik/tombol).
// Juga memutar lagi BGM yang disimpan saat auto-pause (item 22): audio
// TIDAK pernah auto-resume sendiri saat kembali dari background.
var autoPaused=false,savedBgm=null;
function auResume(){try{if(window.WebAudio&&WebAudio._context&&WebAudio._context.state==='suspended'&&typeof WebAudio._context.resume==='function'){WebAudio._context.resume()}}catch(e){}try{if(autoPaused&&savedBgm&&window.AudioManager&&typeof AudioManager.playBgm==='function'){var bgm=savedBgm;savedBgm=null;autoPaused=false;try{AudioManager.playBgm(bgm,bgm.pos||0)}catch(e2){try{AudioManager.playBgm(bgm)}catch(e3){}}}else if(autoPaused){autoPaused=false}}catch(e){}}
window.addEventListener('touchstart',auResume,true);window.addEventListener('touchend',auResume,true);window.addEventListener('mousedown',auResume,true);window.addEventListener('keydown',auResume,true);
try{window.addEventListener('error',function(e){try{errCount++;var m=String((e&&e.message)||e||'').slice(0,120);if(e&&e.filename)m+=' @ '+(e.filename.split('/').pop())+':'+(e.lineno||'?');lastErr=m}catch(_){}})}catch(_){}
// --- blockTouch (audit v22): sentuhan di luar overlay gamepad diblokir
// agar input sentuh game tidak bentrok dengan tombol virtual. AUDIT:
// pengecekan per-target (isGpTarget) TIDAK memblokir jari kedua di tombol
// berbeda — tiap tombol punya handler sendiri + tracking identifier.
// PENGECUALIAN: overlay konfirmasi gamepad (#gp-confirm) dan overlay
// "Game macet?" watchdog (#shell-stuck) BUKAN bagian #gp-con tapi
// tombolnya harus bisa disentuh — tanpa pengecualian ini, preventDefault
// di touchstart mematikan klik pada kedua overlay itu.
function isGpTarget(t){try{if(!con)return true;if(t===editDoneBtn)return true;var el=t;while(el){if(el===con)return true;if(el.id==='gp-confirm'||el.id==='shell-stuck')return true;el=el.parentNode}return false}catch(e){return false}}
function blockTouch(ev){if(!GP8_DISABLE_TOUCH)return;try{if(isGpTarget(ev.target))return;ev.stopPropagation();ev.preventDefault()}catch(e){}}
if(GP8_DISABLE_TOUCH){window.addEventListener('touchstart',blockTouch,true);window.addEventListener('touchmove',blockTouch,true);window.addEventListener('touchend',blockTouch,true);window.addEventListener('touchcancel',blockTouch,true);window.addEventListener('pointerdown',blockTouch,true);window.addEventListener('mousedown',blockTouch,true);window.addEventListener('mousemove',blockTouch,true);window.addEventListener('mouseup',blockTouch,true)}
var mode='pad';
try{var sm=localStorage.getItem(GP8_MODE_KEY);if(sm==='joy'||sm==='pad')mode=sm;}catch(e){}
// --- settings v22: size 0.75-1.35 (dulu 0.7-1.4), pos.sys BARU,
// deadzone/sensitivity/vibrate/leftHanded BARU (item 23 + G).
function defSettings(){return {show:{move:GP8_DEFAULT_SHOW,a:GP8_DEFAULT_SHOW,b:GP8_DEFAULT_SHOW,ff:true},opacity:0.9,size:1.0,pos:{move:null,act:null,sys:null},masterTouched:false,deadzone:15,sensitivity:100,vibrate:100,leftHanded:false}}
var settings=defSettings();
function loadSettings(){try{var raw=localStorage.getItem(GP8_SETTINGS_KEY);if(raw){var s=JSON.parse(raw);if(s&&typeof s==='object'){var d=defSettings();if(s.show&&typeof s.show==='object'){d.show.move=!!s.show.move;d.show.a=!!s.show.a;d.show.b=!!s.show.b;if(typeof s.show.ff==='boolean')d.show.ff=s.show.ff}if(typeof s.opacity==='number'&&isFinite(s.opacity))d.opacity=Math.max(0.2,Math.min(1,s.opacity));if(typeof s.size==='number'&&isFinite(s.size))d.size=Math.max(0.75,Math.min(1.35,s.size));if(s.pos&&typeof s.pos==='object'){if(s.pos.move&&typeof s.pos.move.x==='number'&&typeof s.pos.move.y==='number')d.pos.move={x:s.pos.move.x,y:s.pos.move.y};if(s.pos.act&&typeof s.pos.act.x==='number'&&typeof s.pos.act.y==='number')d.pos.act={x:s.pos.act.x,y:s.pos.act.y};if(s.pos.sys&&typeof s.pos.sys.x==='number'&&typeof s.pos.sys.y==='number')d.pos.sys={x:s.pos.sys.x,y:s.pos.sys.y}}if(typeof s.masterTouched==='boolean')d.masterTouched=s.masterTouched;if(typeof s.deadzone==='number'&&isFinite(s.deadzone))d.deadzone=Math.max(0,Math.min(40,s.deadzone));if(typeof s.sensitivity==='number'&&isFinite(s.sensitivity))d.sensitivity=Math.max(50,Math.min(150,s.sensitivity));if(typeof s.vibrate==='number'&&isFinite(s.vibrate))d.vibrate=Math.max(0,Math.min(100,s.vibrate));if(typeof s.leftHanded==='boolean')d.leftHanded=s.leftHanded;settings=d}}}catch(e){}}
function saveSettings(){try{localStorage.setItem(GP8_SETTINGS_KEY,JSON.stringify(settings))}catch(e){}}
function resetLayout(){settings.pos={move:null,act:null,sys:null};settings.size=1.0;settings.opacity=0.9;saveSettings();applySettings()}
// --- Bahasa: default ikut perangkat, fallback 'en' (bukan 'id').
// Pilihan manual pemain (nilai tersimpan selain 'auto') selalu menang.
function resolveAutoLang(){try{var nav=(navigator.language||navigator.userLanguage||'en').toLowerCase();if(nav.indexOf('id')===0)return 'id';if(nav.indexOf('en')===0)return 'en';if(nav.indexOf('es')===0)return 'es';if(nav.indexOf('pt')===0)return 'pt-br';if(nav.indexOf('vi')===0)return 'vi';return 'en'}catch(e){return 'en'}}
function getLang(){try{var l=localStorage.getItem(GP8_LANG_KEY);if(l==='auto')return resolveAutoLang();if(LANG_CODES.indexOf(l)>=0)return l;return resolveAutoLang()}catch(e){return 'en'}}
function getLangRaw(){try{var l=localStorage.getItem(GP8_LANG_KEY);return l||'auto'}catch(e){return 'auto'}}
// setLang() = saklar tingkat rendah: tulis + reload. HANYA dipanggil
// setelah pemain menyetujui di dialog konfirmasi (requestLangChange).
// UI tidak boleh memanggil setLang() langsung (item 10).
function setLang(code){try{localStorage.setItem(GP8_LANG_KEY,code)}catch(e){}try{window.location.reload()}catch(e){}}
// PANEL_LANG: id + en lengkap. es/pt-br/vi memakai label English yang
// sama (bukan klaim terjemahan panel yang tidak ada); nama bahasa di
// daftar bahasa tetap dalam bahasa aslinya (LANGS di atas).
var PANEL_LANG={id:{title:'Pengaturan',mode:'Mode gerak',runHint:'Joystick: dorong jauh untuk lari • D-Pad: tap 2x lalu tahan arah untuk lari',show:'Tombol di layar',all:'Semua kontrol',move:'Gerak',a:'A · Interact',b:'B · Batal',ff:'Maju cepat',opacity:'Transparansi',size:'Ukuran tombol',edit:'Atur posisi tombol',language:'Bahasa',game:'Game',search:'Cari bahasa',auto:'Otomatis (ikut perangkat)',soon:'segera',inUse:'dipakai',addLang:'Tambah bahasa',addLangHint:'Pilih file ZIP paket bahasa (data-es / data-vi / data-pt-br). Game mendeteksi otomatis setelah terpasang.',close:'Tutup',done:'Selesai',changeGame:'Ganti file game',back:'‹ Kembali',verGamepad:'Gamepad',verLang:'Bahasa game',display:'Tampilan',letterbox:'Letterbox',stretch:'Stretch',crop:'Crop',ignoreNotch:'Abaikan area notch',ignoreNotchHint:'Beri jarak aman dari notch, lubang kamera, dan layar lipat.',sound:'Suara',bgmVol:'Musik (BGM)',seVol:'Efek suara (SE)',meVol:'Musik adegan (ME)',testSound:'Tes suara',testOk:'Suara OK — audio hidup.',testFail:'Suara gagal — sentuh layar lalu tes lagi.',quality:'Kualitas',renderScale:'Skala render',fpsCap:'Batas FPS',batterySaver:'Hemat baterai',showFps:'Tampilkan FPS',input:'Input',deadzone:'Zona mati joystick',sensitivity:'Sensitivitas joystick',vibrate:'Getar',leftHanded:'Mode kidal',physPad:'Gamepad fisik',physPadNone:'Tidak ada gamepad terhubung',physPadOn:'Gamepad terhubung: ',resetLayout:'Reset tata letak',resetConfirmTitle:'Reset tata letak?',resetConfirmMsg:'Posisi, ukuran, dan opasitas tombol kembali ke bawaan.',quickSave:'Quick Save',quickLoad:'Quick Load',langConfirmTitle:'Ganti bahasa?',langConfirmMsg:'Progres yang belum di-save bisa hilang saat game dimuat ulang. Backup otomatis akan dibuat dulu sebelum ganti.',saveSwitch:'Simpan & ganti bahasa',cancelBtn:'Batal',langSoonMsg:'Bahasa ini belum tersedia di perangkat. Tetap di bahasa sekarang.',restoreTitle:'Pulihkan save?',restoreMsg:'Game terakhir kali macet atau crash. Pulihkan save dari backup otomatis terakhir?',restoreBtn:'Pulihkan',ignoreBtn:'Abaikan',qsSaved:'Quick Save tersimpan (slot khusus).',qsLoaded:'Quick Save dimuat.',qsNoSave:'Belum ada save di game.',qsNeedGame:'Quick Save hanya bisa dipakai saat bermain.',qsNoQuick:'Belum ada Quick Save.',qsConfirmTitle:'Muat Quick Save?',qsConfirmMsg:'Progres yang belum di-save akan hilang. Lanjutkan?',runBtn:'LARI',skipBtn:'SKIP'},en:{title:'Settings',mode:'Movement mode',runHint:'Joystick: push far to run • D-Pad: double-tap then hold a direction to run',show:'On-screen buttons',all:'All controls',move:'Move',a:'A · Interact',b:'B · Cancel',ff:'Fast-forward',opacity:'Transparency',size:'Button size',edit:'Arrange buttons',language:'Language',game:'Game',search:'Search language',auto:'Automatic (follow device)',soon:'soon',inUse:'in use',addLang:'Add language',addLangHint:'Choose a language pack ZIP (data-es / data-vi / data-pt-br). The game detects it automatically once installed.',close:'Close',done:'Done',changeGame:'Change game file',back:'‹ Back',verGamepad:'Gamepad',verLang:'Game language',display:'Display',letterbox:'Letterbox',stretch:'Stretch',crop:'Crop',ignoreNotch:'Ignore notch area',ignoreNotchHint:'Keep a safe distance from the notch, camera hole, and foldable screens.',sound:'Sound',bgmVol:'Music (BGM)',seVol:'Sound effects (SE)',meVol:'Scene music (ME)',testSound:'Test sound',testOk:'Sound OK — audio is alive.',testFail:'Sound failed — touch the screen, then test again.',quality:'Quality',renderScale:'Render scale',fpsCap:'FPS cap',batterySaver:'Battery saver',showFps:'Show FPS',input:'Input',deadzone:'Joystick deadzone',sensitivity:'Joystick sensitivity',vibrate:'Vibration',leftHanded:'Left-handed mode',physPad:'Physical gamepad',physPadNone:'No gamepad connected',physPadOn:'Gamepad connected: ',resetLayout:'Reset layout',resetConfirmTitle:'Reset layout?',resetConfirmMsg:'Button positions, size, and opacity return to defaults.',quickSave:'Quick Save',quickLoad:'Quick Load',langConfirmTitle:'Change language?',langConfirmMsg:'Unsaved progress may be lost when the game reloads. An automatic backup will be made first.',saveSwitch:'Save & change language',cancelBtn:'Cancel',langSoonMsg:'This language is not available on the device yet. Staying on the current language.',restoreTitle:'Restore save?',restoreMsg:'The game crashed or got stuck last time. Restore the save from the last automatic backup?',restoreBtn:'Restore',ignoreBtn:'Ignore',qsSaved:'Quick Save stored (dedicated slot).',qsLoaded:'Quick Save loaded.',qsNoSave:'No save in the game yet.',qsNeedGame:'Quick Save only works while playing.',qsNoQuick:'No Quick Save yet.',qsConfirmTitle:'Load Quick Save?',qsConfirmMsg:'Unsaved progress will be lost. Continue?',runBtn:'RUN',skipBtn:'SKIP'}};
PANEL_LANG.es=PANEL_LANG.en;
PANEL_LANG['pt-br']=PANEL_LANG.en;
PANEL_LANG.vi=PANEL_LANG.en;
function pl(k){try{var g=getLang();var L=PANEL_LANG[g]||PANEL_LANG.en;if(L&&L[k]!==undefined)return L[k]}catch(e){}return PANEL_LANG.en[k]}
function installLangPatch(){try{if(!window.DataManager||!DataManager.loadDataFile)return false;if(DataManager.loadDataFile._gpLangPatched)return true;DataManager.loadDataFile=function(name,src){var lang=getLang();var triedEn=(lang==='en');function fetchLang(l,fallback){var url='data-'+l+'/'+src;var xhr=new XMLHttpRequest();xhr.open('GET',url);xhr.overrideMimeType('application/json');xhr.onload=function(){if(xhr.status<400){try{window[name]=JSON.parse(xhr.responseText)}catch(e){window[name]=null}DataManager.onLoad(window[name])}else if(fallback&&!triedEn){triedEn=true;fetchLang('en',false)}else{DataManager._errorUrl=DataManager._errorUrl||url}};xhr.onerror=function(){if(fallback&&!triedEn){triedEn=true;fetchLang('en',false)}else{DataManager._errorUrl=DataManager._errorUrl||url}};window[name]=null;xhr.send()};fetchLang(lang,true)};DataManager.loadDataFile._gpLangPatched=true;return true}catch(e){return false}}
function isTitleScene(){try{return !!(window.SceneManager&&SceneManager._scene&&SceneManager._scene.constructor&&SceneManager._scene.constructor.name==='Scene_Title')}catch(e){return false}}
function btnName(k){try{if(window.Input&&Input.keyMapper){return Input.keyMapper[k]||null}}catch(e){}return null}
function setInp(k,down){try{var n=btnName(k);if(n&&window.Input&&Input._currentState){Input._currentState[n]=down;if(down){Input._latestButton=n;Input._pressedTime=0}}}catch(e){}}
function dsp(k,t){var e=new KeyboardEvent(t,{keyCode:k,which:k,bubbles:true,cancelable:true});document.dispatchEvent(e);return e}

// --- Skala stage (mockup 800x360) -> viewport sebenarnya. Semua ukuran
// tombol (dp) dikali skala ini + settings.size. JANGAN hardcode 800x360.
function stageScale(){try{var s=Math.min(window.innerWidth/800,window.innerHeight/360);if(!isFinite(s)||s<=0)return 1;return Math.max(0.6,Math.min(2,s))}catch(e){return 1}}
// --- Getar: intensitas dari settings.vibrate (0-100%); hemat baterai
// mematikan getar. Semua vibrate lewat helper ini.
function buzz(ms){try{var inten=settings.vibrate;if(effQuality().batterySaver)inten=0;if(inten>0&&navigator.vibrate)navigator.vibrate(Math.round(ms*inten/100))}catch(e){}}
// --- Lari: tiga sumber Shift digabung (joystick, D-pad double-tap,
// tombol Lari, gamepad fisik). applyDash hanya mengirim key event bila
// hasil gabungannya berubah.
var lastTap={dir:null,end:0},dashSrc={pad:false,joy:false,btn:false,phys:false},dashPadDir=null,dashApplied=false;
function applyDash(){try{var on=!!(dashSrc.pad||dashSrc.joy||dashSrc.btn||dashSrc.phys);if(on===dashApplied)return;dashApplied=on;setInp(16,on);dsp(16,on?'keydown':'keyup')}catch(e){}}
function isDirKey(k){return k==='up'||k==='down'||k==='left'||k==='right'}
function pr(k){if(editMode)return;auResume();if(!act[k]){act[k]=true;setInp(K[k],true);dsp(K[k],'keydown');shwOp();rst();if(isDirKey(k)&&!physApplying){var now=Date.now();if(lastTap.dir===k&&now-lastTap.end<=300){dashSrc.pad=true;dashPadDir=k;applyDash()}}}}
function rel(k){if(act[k]){act[k]=false;setInp(K[k],false);dsp(K[k],'keyup');rst();if(isDirKey(k)&&!physApplying){if(dashSrc.pad&&dashPadDir===k){dashSrc.pad=false;dashPadDir=null;applyDash()}lastTap={dir:k,end:Date.now()}}}}
function shwOp(){if(con){con.style.opacity='1'}}
function rst(){if(hidTimer)clearTimeout(hidTimer)}
function shw(){if(!con)return;con.style.display='flex';con.style.opacity='1';vis=true}
// --- Tombol Lari (toggle ketuk) + Skip (tahan / ketuk 2x kunci).
var skipLocked=false,lastSkipTap=0;
function toggleRun(){dashSrc.btn=!dashSrc.btn;applyDash();if(bRun)bRun.classList.toggle('lock',dashSrc.btn);if(dashSrc.btn)buzz(15)}
function skipPress(){var now=Date.now();if(skipLocked){skipLocked=false;if(bSkip)bSkip.classList.remove('lock');rel('ff')}else if(now-lastSkipTap<300){skipLocked=true;if(bSkip)bSkip.classList.add('lock')}pr('ff')}
function skipRelease(){if(!skipLocked)rel('ff');lastSkipTap=Date.now()}
// Tombol sistem (Menu) aktif saat DILEPAS: kirim Esc keydown, lalu keyup
// ~80ms kemudian agar minimal satu frame game melihatnya ditekan.
function sendMenu(){try{setInp(27,true);dsp(27,'keydown');setTimeout(function(){try{setInp(27,false);dsp(27,'keyup')}catch(e){}},80)}catch(e){}}
// Lepas SEMUA kunci (dipakai auto-pause/blur + saat panel dibuka).
function releaseAllInputs(){try{for(var k in act){if(act[k])rel(k)}}catch(e){}try{joyReset()}catch(e){}dashSrc.pad=false;dashSrc.joy=false;dashSrc.btn=false;dashSrc.phys=false;dashPadDir=null;try{if(typeof physPad!=='undefined'&&physPad){physPad.prevBtn=[];physPad.prevDir={up:false,down:false,left:false,right:false};physPad.prevAxisDir='none';physPad.prevPhysDir='none';physPad.prevPhysRun=false;physPad.prevFF=false;physPad.prevPhysDash=false}}catch(e){}try{applyDash()}catch(e){}try{skipLocked=false;if(bSkip)bSkip.classList.remove('lock')}catch(e){}try{if(bRun)bRun.classList.remove('lock')}catch(e){}}
// --- Joystick v22: magnitudo + hysteresis + dead zone + sumbu dominan
// (sama seperti v21) + deadzone/sensitivitas dari settings (item 23).
// analogDir(dx,dy,last): 'up'|'down'|'left'|'right'|'none'. Rasio dominan 1.2;
// bila tidak dominan, pertahankan arah terakhir (anti zig-zag diagonal).
function analogDir(dx,dy,last){var ax=Math.abs(dx),ay=Math.abs(dy);if(ax>=ay*1.2)return dx>0?'right':'left';if(ay>=ax*1.2)return dy>0?'down':'up';return last||'none'}
// runNext(mag,run): masuk lari di 0.80, kembali jalan di bawah 0.65.
function runNext(mag,run){if(!run&&mag>=0.80)return true;if(run&&mag<0.65)return false;return run}
var joyTouch=null,joyCX=0,joyCY=0,joyKnob=null,joyRing=null;
var joyDir={up:false,down:false,left:false,right:false},joyLastDir='none',joyRun=false;
function joyMaxR(){return 35*stageScale()*settings.size}
function joyCenter(){return 66*stageScale()*settings.size}
function joyApplyDir(dir,run){var nd={up:dir==='up',down:dir==='down',left:dir==='left',right:dir==='right'};for(var d in nd){if(nd[d]!==joyDir[d]){joyDir[d]=nd[d];setInp(K[d],nd[d]);dsp(K[d],nd[d]?'keydown':'keyup')}}if(run!==joyRun){joyRun=run;dashSrc.joy=run;applyDash();if(joyEl)joyEl.classList.toggle('run',run);if(run)buzz(15)}}
function joyReset(){if(joyKnob){var c=joyCenter();joyKnob.style.left=c+'px';joyKnob.style.top=c+'px'}joyLastDir='none';joyApplyDir('none',false);joyTouch=null}
function joyMove(t){var sens=settings.sensitivity/100;var dx=(t.clientX-joyCX)*sens,dy=(t.clientY-joyCY)*sens;var maxR=joyMaxR();var len=Math.sqrt(dx*dx+dy*dy);if(len>maxR){dx=dx*maxR/len;dy=dy*maxR/len;len=maxR}var c=joyCenter();if(joyKnob){joyKnob.style.left=(c+dx)+'px';joyKnob.style.top=(c+dy)+'px'}var mag=len/maxR;if(mag<settings.deadzone/100){joyLastDir='none';joyApplyDir('none',false);return}var dir=analogDir(dx,dy,joyLastDir==='none'?null:joyLastDir);if(dir!=='none')joyLastDir=dir;joyApplyDir(dir,runNext(mag,joyRun))}
// --- Daftar sentuhan aktif per tombol (multi-touch, item 23): ambil
// daftar sentuhan dari event; bila event bukan TouchEvent (mis. Event
// polos dari harness), sintesis satu sentuhan dari clientX/clientY.
function touchesOf(ev){try{if(ev.changedTouches&&ev.changedTouches.length)return ev.changedTouches}catch(e){}return [{identifier:0,clientX:(ev.clientX||0),clientY:(ev.clientY||0)}]}
function saveMode(){try{localStorage.setItem(GP8_MODE_KEY,mode)}catch(e){}}
// Chip aktif ditandai aria-pressed (gaya mockup) + class 'on' (kompat lama).
function setPressed(el,on){if(!el)return;el.classList.toggle('on',!!on);try{el.setAttribute('aria-pressed',on?'true':'false')}catch(e){}}
function updatePanel(){setPressed(optJoy,mode==='joy');setPressed(optPad,mode==='pad')}
function applyPos(el,pos){if(!el)return;if(pos){el.style.left=pos.x+'px';el.style.top=pos.y+'px';el.style.bottom='auto';el.style.right='auto'}else{el.style.left='';el.style.top='';el.style.bottom='';el.style.right=''}}
// --- Display (item 14): mode dibaca mobile-init.js tiap scale().
function readDisplayMode(){try{var m=localStorage.getItem(GP8_DISPLAY_KEY);if(m==='letterbox'||m==='stretch'||m==='crop')return m}catch(e){}return 'letterbox'}
function setDisplayMode(m){try{localStorage.setItem(GP8_DISPLAY_KEY,m)}catch(e){}try{window.dispatchEvent(new Event('tcoaal-display-changed'))}catch(e){}syncDisplayUI()}
function readIgnoreNotch(){try{return localStorage.getItem(GP8_NOTCH_KEY)==='1'}catch(e){return false}}
function setIgnoreNotch(v){try{localStorage.setItem(GP8_NOTCH_KEY,v?'1':'0')}catch(e){}try{window.dispatchEvent(new Event('tcoaal-display-changed'))}catch(e){}syncDisplayUI()}
// --- Suara (item 17): volume BGM/SE/ME 0-100%. Diterapkan ke
// AudioManager._bgmVolume dsb. + ConfigManager (bila ada) — best effort,
// try/catch, jangan crash bila engine belum siap. ConfigManager.save()
// hanya dipanggil saat slider dilepas (event 'change'), bukan tiap input.
var volume={bgm:100,se:100,me:100};
function loadVolume(){try{var v=JSON.parse(localStorage.getItem(GP8_VOLUME_KEY)||'null');if(v&&typeof v==='object'){if(typeof v.bgm==='number'&&isFinite(v.bgm))volume.bgm=Math.max(0,Math.min(100,v.bgm));if(typeof v.se==='number'&&isFinite(v.se))volume.se=Math.max(0,Math.min(100,v.se));if(typeof v.me==='number'&&isFinite(v.me))volume.me=Math.max(0,Math.min(100,v.me))}}catch(e){}}
function saveVolume(){try{localStorage.setItem(GP8_VOLUME_KEY,JSON.stringify(volume))}catch(e){}}
function applyVolume(){try{if(window.AudioManager){if(typeof AudioManager._bgmVolume!=='undefined')AudioManager._bgmVolume=volume.bgm;if(typeof AudioManager._seVolume!=='undefined')AudioManager._seVolume=volume.se;if(typeof AudioManager._meVolume!=='undefined')AudioManager._meVolume=volume.me;var bb=AudioManager._bgmBuffer;if(bb&&typeof bb.volume==='number')bb.volume=volume.bgm/100;var sb=AudioManager._seBuffer;if(sb&&typeof sb.volume==='number')sb.volume=volume.se/100;var mb=AudioManager._meBuffer;if(mb&&typeof mb.volume==='number')mb.volume=volume.me/100}}catch(e){}try{if(window.ConfigManager){ConfigManager.bgmVolume=volume.bgm;ConfigManager.seVolume=volume.se;ConfigManager.meVolume=volume.me}}catch(e){}}
function saveConfigVolume(){try{if(window.ConfigManager&&typeof ConfigManager.save==='function')ConfigManager.save()}catch(e){}}
// Tes suara: resume AudioContext (membuktikan audio hidup lagi setelah
// HP terkunci) lalu mainkan bip singkat via oscillator. Bila engine
// belum membuat AudioContext, buat konteks sementara.
function testBeep(){auResume();var msgEl=null;try{msgEl=document.getElementById('gp-sound-status')}catch(e){}function done(ok){try{var tx=ok?pl('testOk'):pl('testFail');if(msgEl)msgEl.textContent=tx;var m=document.getElementById('gp-msg');if(m)m.textContent=tx}catch(e){}}try{var AC=window.AudioContext||window.webkitAudioContext;var ctx=null;if(window.WebAudio&&WebAudio._context){ctx=WebAudio._context;if(ctx.state==='suspended'&&typeof ctx.resume==='function')ctx.resume()}if(!ctx&&AC)ctx=new AC();if(!ctx){done(false);return}var osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.value=660;var peak=Math.max(0.001,0.25*(volume.se/100));g.gain.setValueAtTime(0.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(peak,ctx.currentTime+0.02);g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.25);osc.connect(g);g.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+0.3);done(true)}catch(e){done(false)}}
// --- Kualitas (item 21): key 'tcoaal-quality' dibaca mobile-init.js.
// batterySaver memaksa render 0.75 + FPS 30 + getar mati (di effQuality).
var quality={renderScale:1,fpsCap:0,batterySaver:false,showFps:false};
function loadQuality(){try{var q=JSON.parse(localStorage.getItem(GP8_QUALITY_KEY)||'null');if(q&&typeof q==='object'){if(typeof q.renderScale==='number'&&isFinite(q.renderScale))quality.renderScale=Math.max(0.75,Math.min(1,q.renderScale));if(q.fpsCap===30||q.fpsCap===60)quality.fpsCap=q.fpsCap;if(typeof q.batterySaver==='boolean')quality.batterySaver=q.batterySaver;if(typeof q.showFps==='boolean')quality.showFps=q.showFps}}catch(e){}}
function saveQuality(){try{localStorage.setItem(GP8_QUALITY_KEY,JSON.stringify(quality))}catch(e){}try{window.dispatchEvent(new Event('tcoaal-quality-changed'))}catch(e){}}
function effQuality(){var q={renderScale:quality.renderScale,fpsCap:quality.fpsCap,batterySaver:quality.batterySaver,showFps:quality.showFps};if(q.batterySaver){q.fpsCap=30;q.renderScale=Math.min(q.renderScale,0.75)}return q}
// --- Auto-backup (item 18): snapshot JSON format SAMA seperti ekspor
// manual loader (RPG FileN/Global/Config + tcoaal-lang). JANGAN timpa
// backup valid dengan snapshot kosong (tidak ada save sama sekali).
function collectSaveSnapshot(){var saves={},found=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(!k)continue;if(k==='RPG Global'||k==='RPG Config'||k.indexOf('RPG File')===0){saves[k]=localStorage.getItem(k);found++}}}catch(e){}return {saves:saves,found:found}}
function writeAutoBackup(){try{var s=collectSaveSnapshot();if(!s.found)return false;var snap={version:GP8_VERSION,savedAt:new Date().toISOString(),lang:getLangRaw(),saves:s.saves};localStorage.setItem(GP8_AUTOBACKUP_KEY,JSON.stringify(snap));return true}catch(e){return false}}
function readAutoBackup(){try{var raw=localStorage.getItem(GP8_AUTOBACKUP_KEY);if(!raw)return null;var o=JSON.parse(raw);if(!o||!o.saves||typeof o.saves!=='object')return null;var n=0;for(var k in o.saves)n++;if(!n)return null;return o}catch(e){return null}}
function restoreAutoBackup(){try{var o=readAutoBackup();if(!o)return false;for(var k in o.saves){try{localStorage.setItem(k,o.saves[k])}catch(e2){}}if(o.lang){try{localStorage.setItem(GP8_LANG_KEY,o.lang)}catch(e3){}}return true}catch(e){return false}}
// --- Overlay konfirmasi kecil (dipakai ganti bahasa, reset layout,
// quick load, pemulihan crash). Satu komponen, di atas panel.
var confirmEl=null;
function gpShowConfirm(o){try{if(!confirmEl){confirmEl=document.createElement('div');confirmEl.id='gp-confirm';confirmEl.innerHTML='<div class="gp-cbox"><div class="gp-ct" id="gp-ct"></div><div class="gp-cm" id="gp-cm"></div><div class="gp-cbtns" id="gp-cb"></div></div>';(document.body||document.documentElement).appendChild(confirmEl);confirmEl.addEventListener('touchstart',function(e){e.stopPropagation()},false)}var t=document.getElementById('gp-ct');if(t)t.textContent=o.title||'';var m=document.getElementById('gp-cm');if(m)m.textContent=o.msg||'';var box=document.getElementById('gp-cb');if(box){box.innerHTML='';var btns=o.buttons||[];for(var i=0;i<btns.length;i++){(function(b){var btn=document.createElement('div');btn.className='gp-cbtn'+(b.primary?' primary':'');btn.textContent=b.label;bindTap(btn,function(){gpHideConfirm();if(b.fn)b.fn()});box.appendChild(btn)})(btns[i])}}confirmEl.style.display='flex'}catch(e){}}
function gpHideConfirm(){try{if(confirmEl)confirmEl.style.display='none'}catch(e){}}
// --- Ganti bahasa dengan konfirmasi (item 10). Bila data bahasa belum
// ter-probe, probe dulu; bila data tidak ada, tampilkan "segera" dan
// JANGAN reload (tetap di bahasa lama).
function showLangConfirm(code){gpShowConfirm({title:pl('langConfirmTitle'),msg:pl('langConfirmMsg'),buttons:[{label:pl('saveSwitch'),primary:true,fn:function(){writeAutoBackup();setLang(code)}},{label:pl('cancelBtn'),fn:function(){}}]})}
function requestLangChange(code){try{if(!code)return;if(code===getLangRaw())return;if(code==='auto'&&getLangRaw()==='auto')return;var st=langAvail[code];if(code!=='auto'&&st==='no'){gpShowConfirm({title:pl('langConfirmTitle'),msg:pl('langSoonMsg'),buttons:[{label:pl('cancelBtn'),primary:true}]});return}if(code!=='auto'&&!st){probeOne(code,function(s){if(s==='no'){gpShowConfirm({title:pl('langConfirmTitle'),msg:pl('langSoonMsg'),buttons:[{label:pl('cancelBtn'),primary:true}]})}else{showLangConfirm(code)}});return}showLangConfirm(code)}catch(e){}}
// --- Quick Save/Load (item 20): slot khusus 99 via DataManager.
// Slot 99 TIDAK muncul di daftar save judul (slot 1-20) sehingga TIDAK
// PERNAH menimpa slot save pemain. Quick Save = progres live di memori
// (bukan salinan save lama): hanya bisa saat bermain (Scene_Map/Menu/
// Battle). Quick Load memuat slot 99 lalu pindah ke Scene_Map.
function inGameScene(){try{return !!(window.SceneManager&&SceneManager._scene&&SceneManager._scene.constructor&&/Scene_Map|Scene_Menu|Scene_Battle/.test(SceneManager._scene.constructor.name))}catch(e){return false}}
function setQsStatus(t){try{var el=document.getElementById('gp-qs-status');if(el)el.textContent=t||'';var m=document.getElementById('gp-msg');if(m)m.textContent=t||''}catch(e){}}
function quickSave(){try{if(!window.DataManager||typeof DataManager.saveGame!=='function'||!inGameScene()){setQsStatus(pl('qsNeedGame'));return}var ok=false;try{DataManager.saveGame(GP8_QUICK_SLOT);try{ok=!!localStorage.getItem('RPG File'+GP8_QUICK_SLOT)}catch(e2){ok=false}}catch(e){ok=false}if(ok){try{localStorage.setItem(GP8_QUICKSAVE_KEY,JSON.stringify({slot:GP8_QUICK_SLOT,savedAt:new Date().toISOString()}))}catch(e){}setQsStatus(pl('qsSaved'))}else{setQsStatus(pl('qsNeedGame'))}}catch(e){setQsStatus(pl('qsNeedGame'))}}
function doQuickLoad(){try{if(window.DataManager&&typeof DataManager.loadGame==='function'){DataManager.loadGame(GP8_QUICK_SLOT);if(window.$gameSystem&&typeof $gameSystem.onAfterLoad==='function')$gameSystem.onAfterLoad();if(window.SceneManager&&typeof SceneManager.goto==='function'&&window.Scene_Map)SceneManager.goto(Scene_Map);setQsStatus(pl('qsLoaded'))}else{setQsStatus(pl('qsNoQuick'))}}catch(e){setQsStatus(pl('qsNeedGame'))}}
function quickLoad(){try{var has=false;try{has=!!localStorage.getItem('RPG File'+GP8_QUICK_SLOT)}catch(e){}if(!has){setQsStatus(pl('qsNoQuick'));return}gpShowConfirm({title:pl('qsConfirmTitle'),msg:pl('qsConfirmMsg'),buttons:[{label:pl('quickLoad'),primary:true,fn:function(){doQuickLoad()}},{label:pl('cancelBtn'),fn:function(){}}]})}catch(e){}}
// --- Pemulihan crash (item 20): tawarkan restore dari auto-backup bila
// boot ini mendeteksi crash (flag 'tcoaal-last-crash' dari watchdog /
// init gagal, atau 'gp-last-error' dari sesi sebelumnya). JANGAN restore
// diam-diam; tawarkan sekali per penanda (marker 'tcoaal-crash-offered').
function checkCrashRestore(){try{var bk=readAutoBackup();if(!bk){try{localStorage.removeItem(GP8_CRASH_KEY)}catch(e){}return}var crash=null,offered=null;try{crash=localStorage.getItem(GP8_CRASH_KEY)}catch(e){}try{offered=localStorage.getItem(GP8_CRASH_OFFERED_KEY)}catch(e){}var trig=null;if(crash&&crash!==offered)trig='crash:'+crash;else{var err=null;try{err=localStorage.getItem('gp-last-error')}catch(e){}if(err&&('err:'+err)!==offered)trig='err:'+err}if(!trig)return;try{localStorage.setItem(GP8_CRASH_OFFERED_KEY,trig)}catch(e){}gpShowConfirm({title:pl('restoreTitle'),msg:pl('restoreMsg'),buttons:[{label:pl('restoreBtn'),primary:true,fn:function(){if(restoreAutoBackup()){try{localStorage.removeItem(GP8_CRASH_KEY)}catch(e){}try{window.location.reload()}catch(e2){}}}},{label:pl('ignoreBtn'),fn:function(){try{localStorage.removeItem(GP8_CRASH_KEY)}catch(e){}}}]})}catch(e){}}
// --- Auto-pause (item 22): kehilangan fokus -> lepas semua kunci +
// simpan & hentikan BGM. Audio TIDAK auto-resume; BGM diputar lagi
// pada sentuhan pertama lewat auResume. (Sisi native onPause dikerjakan
// agent lain; MV tidak punya API pause scene, jadi game tetap jalan di
// background tapi tanpa input yang nyangkut.)
function autoPause(){try{releaseAllInputs()}catch(e){}try{if(window.AudioManager&&typeof AudioManager.saveBgm==='function'){savedBgm=AudioManager.saveBgm()}}catch(e){savedBgm=null}try{if(window.AudioManager&&typeof AudioManager.stopBgm==='function'){AudioManager.stopBgm()}}catch(e){}autoPaused=true}
document.addEventListener('visibilitychange',function(){try{if(document.hidden)autoPause()}catch(e){}});
window.addEventListener('blur',function(){try{autoPause()}catch(e){}});
window.addEventListener('pagehide',function(){try{autoPause()}catch(e){}});
// --- FPS meter (item 21): hanya saat showFps aktif. Hitung dari
// requestAnimationFrame; tampilkan FPS + frame time. TIDAK ada klaim
// suhu CPU (tidak ada API-nya).
var fpsEl=null,fpsOn=false,fpsFrames=0,fpsLast=0;
function fpsTick(t){if(!fpsOn)return;fpsFrames++;var now=(typeof t==='number')?t:0;if(!now){try{now=performance.now()}catch(e){now=Date.now()}}if(!fpsLast)fpsLast=now;var dt=now-fpsLast;if(dt>=500){var fps=Math.round(fpsFrames*1000/dt);var ms=(dt/fpsFrames).toFixed(1);if(fpsEl)fpsEl.textContent='FPS '+fps+' · '+ms+' ms';fpsFrames=0;fpsLast=now}try{requestAnimationFrame(fpsTick)}catch(e){}}
function setFpsOverlay(on){fpsOn=on;if(on){if(!fpsEl){fpsEl=document.createElement('div');fpsEl.id='gp-fps';(document.body||document.documentElement).appendChild(fpsEl)}fpsEl.style.display='block';fpsFrames=0;fpsLast=0;try{requestAnimationFrame(fpsTick)}catch(e){}}else if(fpsEl){fpsEl.style.display='none'}}
// --- Gamepad fisik (item 24, fokus kontrol): Gamepad API, tambahan di atas kontrol
// virtual (virtual TIDAK dihapus). Mapping standar:
// A(0)=OK, B(1)=Cancel, D-pad(12-15)/analog kiri=gerak, Start(9)=Menu,
// Select(8)=Pengaturan, bahu 4/6 + Y(3)=lari (tahan), bahu 5/7 + X(2)=FF (tahan).
// Perbaikan fokus: (a) analog memakai deadzone/sensitivitas dari settings
// (bukan hardcode 0.25) + hysteresis lari runNext() seperti joystick virtual;
// (b) arah analog DAN D-pad digabung jadi satu arah yang diinginkan — D-pad
// menang bila ditekan — supaya lepas salah satunya tidak mematikan arah yang
// masih ditahan sumber lain; (c) tombol sistem (Start/Select) aktif saat
// DILEPAS, sesuai aturan mockup; (d) putus koneksi / gamepad hilang melepaskan
// SEMUA input fisik (tombol tidak nyangkut); (e) polling pakai setInterval
// 16 ms, bukan requestAnimationFrame, supaya FPS cap 30 di mobile-init.js
// tidak memperlambat polling input.
// physApplying=true saat physPoll memanggil pr()/rel() arah, supaya arah
// fisik tidak memicu logika double-tap lari D-pad virtual di pr()/rel().
var physPad={id:null,connected:false,prevBtn:[],prevDir:{up:false,down:false,left:false,right:false},prevAxisDir:'none',prevAxisRun:false,prevPhysDash:false,prevFF:false,prevPhysDir:'none',prevPhysRun:false,timerId:0,rafId:0};
var physApplying=false;
function anyGamepad(){try{var ps=(navigator.getGamepads)?navigator.getGamepads():null;if(ps){for(var i=0;i<ps.length;i++){if(ps[i])return true}}}catch(e){}return false}
function updatePhysStatus(){try{var el=document.getElementById('gp-physpad');if(!el)return;el.textContent=physPad.connected?(pl('physPadOn')+(physPad.id||'gamepad')):pl('physPadNone')}catch(e){}}
function physReleaseAll(){try{releaseAllInputs()}catch(e){}try{physPad.prevBtn=[];physPad.prevDir={up:false,down:false,left:false,right:false};physPad.prevAxisDir='none';physPad.prevPhysDir='none';physPad.prevPhysRun=false;physPad.prevFF=false;physPad.prevPhysDash=false}catch(e){}}
function physPoll(){try{var pads=null;try{pads=(navigator.getGamepads)?navigator.getGamepads():null}catch(e){}var pad=null;if(pads){for(var i=0;i<pads.length;i++){if(pads[i]){pad=pads[i];break}}}if(!pad){if(physPad.connected){physReleaseAll();physPad.connected=false;updatePhysStatus()}return}physPad.connected=true;physPad.id=pad.id||'gamepad';var b=pad.buttons||[];function pressed(idx){try{return !!(b[idx]&&(b[idx].pressed||b[idx].value>0.5))}catch(e){return false}}var cur=[pressed(0),pressed(1),pressed(2),pressed(3),pressed(4),pressed(5),pressed(6),pressed(7),pressed(8),pressed(9),pressed(12),pressed(13),pressed(14),pressed(15)];var prev=physPad.prevBtn;function edge(idx,key){if(cur[idx]&&!prev[idx])pr(key);if(!cur[idx]&&prev[idx])rel(key)}edge(0,'ok');edge(1,'cancel');if(!cur[9]&&prev[9])sendMenu();if(!cur[8]&&prev[8])onGear();var dashHeld=cur[4]||cur[6]||cur[3];var ffHeld=cur[5]||cur[7]||cur[2];if(ffHeld!==physPad.prevFF){physPad.prevFF=ffHeld;if(ffHeld)pr('ff');else rel('ff')}var ax=0,ay=0;try{var axes=pad.axes||[];ax=axes[0]||0;ay=axes[1]||0}catch(e){}var sens=1;try{sens=(settings&&typeof settings.sensitivity==='number'?settings.sensitivity:100)/100}catch(e){}ax=ax*sens;ay=ay*sens;var mag=Math.sqrt(ax*ax+ay*ay);if(mag>1)mag=1;var dead=0.15;try{dead=(settings&&typeof settings.deadzone==='number'?settings.deadzone:15)/100}catch(e){}var adir='none';if(mag>=dead){adir=analogDir(ax,ay,physPad.prevAxisDir==='none'?null:physPad.prevAxisDir);if(adir!=='none')physPad.prevAxisDir=adir}else{adir='none';physPad.prevAxisDir='none'}var run=runNext(mag,physPad.prevPhysRun);physPad.prevPhysRun=run;var dpadDir='none';if(cur[10])dpadDir='up';else if(cur[11])dpadDir='down';else if(cur[12])dpadDir='left';else if(cur[13])dpadDir='right';var want=dpadDir!=='none'?dpadDir:adir;if(want!==physPad.prevPhysDir){physApplying=true;try{if(physPad.prevPhysDir!=='none')rel(physPad.prevPhysDir);if(want!=='none')pr(want)}catch(e){}physApplying=false;physPad.prevPhysDir=want}var physDash=dashHeld||run;if(physDash!==physPad.prevPhysDash){physPad.prevPhysDash=physDash;dashSrc.phys=physDash;applyDash()}physPad.prevBtn=cur;updatePhysStatus()}catch(e){}}
function physStart(){try{if(physPad.timerId)return;physPad.timerId=setInterval(physPoll,16)}catch(e){}}
function physStop(){try{if(physPad.timerId)clearInterval(physPad.timerId)}catch(e){}physPad.timerId=0;physPad.rafId=0}
window.addEventListener('gamepadconnected',function(ev){try{physPad.id=(ev.gamepad&&ev.gamepad.id)||'gamepad';physPad.connected=true;updatePhysStatus();physStart()}catch(e){}});
window.addEventListener('gamepaddisconnected',function(){try{physReleaseAll();physPad.connected=false;physPad.id=null;updatePhysStatus();if(!anyGamepad())physStop()}catch(e){}});

// --- Tap-vs-scroll (perbaikan scroll tab Bahasa, 30 Nov): tombol/baris panel
// TIDAK BOLEH preventDefault di touchstart — itu mematikan scroll native
// bila drag dimulai dari tombol/baris itu. Pola: catat posisi di touchstart;
// bila jari bergeser >10px = scroll, abaikan; bila tidak bergeser, jalankan
// aksi di touchend (preventDefault di sana menekan synthetic click ganda).
// Ditambah fallback 'click' agar tombol panel juga bisa dipakai dengan
// mouse (desktop/harness); di perangkat sentuh, preventDefault di touchend
// menekan click sintetis sehingga aksi tidak jalan dua kali.
function bindTap(el,fn){if(!el)return;var sx=0,sy=0,mv=false;
el.addEventListener('touchstart',function(ev){mv=false;try{var t=ev.changedTouches[0];sx=t.clientX;sy=t.clientY}catch(e){}},false);
el.addEventListener('touchmove',function(ev){try{var t=ev.changedTouches[0];if(Math.abs(t.clientX-sx)>10||Math.abs(t.clientY-sy)>10)mv=true}catch(e){}},false);
el.addEventListener('touchend',function(ev){if(mv)return;try{ev.preventDefault();ev.stopPropagation()}catch(e){}fn.call(el,ev)},false);
el.addEventListener('click',function(ev){try{fn.call(el,ev)}catch(e){}},false)}
function bindTs(id,fn){bindTap(document.getElementById(id),fn)}
// --- Hit-test klaster tombol (mockup): area sentuh = radius + 7dp;
// bila tumpang tindih, pusat TERDEKAT menang (bukan z-index).
function hitBtn(list,x,y){var best=null,bd=1e9;var pad=7*stageScale();for(var i=0;i<list.length;i++){var b=list[i];if(!b.el)continue;if(b.el.style.display==='none')continue;var r=b.el.getBoundingClientRect();var cx=r.left+r.width/2,cy=r.top+r.height/2;var rad=Math.max(r.width,r.height)/2+pad;var d=Math.hypot(x-cx,y-cy);if(d<=rad&&d<bd){bd=d;best=b}}return best}
var actList=[],sysList=[],actTouches={},sysTouches={};
function pressAct(b){if(b.kind==='moment'){b.el.classList.add('a');pr(b.key)}else if(b.kind==='toggle'){b.el.classList.add('a')}}
function releaseAct(b){if(b.kind==='moment'){b.el.classList.remove('a');rel(b.key)}else if(b.kind==='toggle'){b.el.classList.remove('a')}}
function pressSys(b){b.el.classList.add('a');if(b.kind==='skip')skipPress()}
function releaseSys(b){b.el.classList.remove('a');if(b.kind==='skip')skipRelease()}
var s=document.createElement('style');s.textContent=
'#gp-con{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99990;pointer-events:none}.gp-dpad{position:fixed;bottom:24px;left:12px;width:160px;height:160px;z-index:99999;touch-action:none}.gp-db{position:absolute;width:50px;height:50px;border-radius:12px;background:rgba(30,10,10,0.78);border:2px solid rgba(241,232,210,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:bold;color:#F1E8D2;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-db:active,.gp-db.a{background:rgba(229,100,110,0.92);border-color:#ffffff;transform:scale(0.92)}.gp-du{top:0;left:55px}.gp-dd{bottom:0;left:55px}.gp-dl{top:55px;left:0}.gp-dr{top:55px;right:0}.gp-act{position:fixed;bottom:20px;right:12px;width:190px;height:170px;z-index:99999;touch-action:none;display:block}.gp-sys{position:fixed;top:0;right:0;z-index:99999;touch-action:none}.gp-btn{position:absolute;border-radius:50%;border:3px solid rgba(255,255,255,0.85);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ffffff;text-shadow:0 1px 2px rgba(0,0,0,0.8);-webkit-user-select:none;user-select:none;transition:all .1s}.gp-btn:active,.gp-btn.a{transform:scale(0.9);filter:brightness(1.4)}.gp-btn.lock::after{content:"";position:absolute;inset:-6px;border:2px solid #e5646e;border-radius:inherit;pointer-events:none}.gp-btn .gp-ic{font-size:26px;line-height:1.05}.gp-btn .gp-lb{font-size:12px;font-weight:bold;line-height:1.1}.gp-a{width:74px;height:74px;right:0;bottom:0;background:rgba(46,139,50,0.88);border-color:rgba(140,255,150,0.95)}.gp-b{width:56px;height:56px;right:104px;bottom:72px;background:rgba(198,40,40,0.88);border-color:rgba(255,140,140,0.95)}.gp-b .gp-ic{font-size:22px}.gp-ff{width:44px;height:44px;right:14px;bottom:106px;background:rgba(103,58,183,0.88);border-color:rgba(190,160,255,0.95)}.gp-ff .gp-ic{font-size:15px}.gp-tb{position:fixed;top:50%;right:3px;transform:translateY(-50%);z-index:99999;width:32px;height:32px;border-radius:8px;background:rgba(30,10,10,0.85);border:2px solid rgba(241,232,210,0.75);box-shadow:0 2px 8px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font-size:14px;color:#F1E8D2;touch-action:none;pointer-events:auto;-webkit-user-select:none;user-select:none;cursor:pointer;opacity:1}.gp-tb{border-radius:12px;transform:none}.gp-joy{position:fixed;bottom:24px;left:12px;width:170px;height:170px;border-radius:50%;background:rgba(30,10,10,0.78);border:2px solid rgba(241,232,210,0.65);box-shadow:0 2px 8px rgba(0,0,0,0.55);z-index:99999;touch-action:none;display:none}.gp-joy.run{border-color:#FFD54F;box-shadow:0 0 0 4px rgba(229,100,110,0.55),0 0 24px rgba(255,213,79,0.6)}.gp-ring{position:absolute;left:-9px;top:-9px;right:-9px;bottom:-9px;border-radius:50%;border:3px solid transparent;pointer-events:none}.gp-joy.run .gp-ring{border-color:#FFD54F}.gp-knob{position:absolute;left:85px;top:85px;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(229,100,110,0.92);border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.55);pointer-events:none}.gp-joy.run .gp-knob{background:rgba(255,213,79,0.95)}.gp-backdrop{position:fixed;top:0;left:0;width:100%;height:100%;z-index:99998;pointer-events:auto;display:none}.gp-panel{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:99999;width:100%;max-width:min(860px,94vw);height:min(520px,88vh);max-height:88vh;display:none;flex-direction:column;background:#141211;border:2px solid #e8dcc4;border-radius:3px 18px 3px 18px;overflow-x:hidden;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;color:#e8dcc4;font-family:Georgia,"Times New Roman",serif;pointer-events:auto;text-align:left}.gp-panel.open{display:flex}.gp-nav{display:flex;gap:6px;padding:10px;border-bottom:1.5px dashed rgba(232,220,196,0.33);flex-shrink:0}.gp-tab{flex:1;padding:10px 8px;background:none;border:0;cursor:pointer;font:inherit;color:#e8dcc4;text-align:center;border-radius:2px}.gp-tab[aria-selected="true"]{background:#e8dcc4;color:#141211;font-weight:700;transform:rotate(-1.5deg);clip-path:polygon(0 6%,96% 0,100% 100%,3% 94%)}.gp-tab.gp-x{flex:0 0 auto;border:1.5px solid #c4607e;border-radius:3px 14px}.gp-pbody{flex:1;min-height:0;min-width:0;overflow-y:auto;overflow-x:hidden;padding:14px;touch-action:pan-y;overscroll-behavior:contain}.gp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:18px 14px;align-items:start}.gp-sec{border:1px solid rgba(232,220,196,0.25);padding:18px 12px 12px;position:relative;min-width:0;margin-top:6px}.gp-sec>h2{position:absolute;top:-11px;left:10px;font-size:12px;background:#7fae5a;color:#141211;padding:2px 10px;transform:rotate(-1.5deg);margin:0;font-weight:700}.gp-sec:nth-child(even)>h2{background:#c4607e;transform:rotate(1.5deg)}.gp-chips{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0;min-width:0}.gp-chip{border:1.5px solid rgba(232,220,196,0.44);padding:8px 12px;border-radius:2px 11px;background:none;color:#e8dcc4;font:inherit;cursor:pointer;min-width:0;overflow-wrap:break-word}.gp-chip[aria-pressed="true"]{background:#c4607e;border-color:#c4607e;color:#141211;font-weight:700}.gp-chip .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}.gp-lab{display:grid;grid-template-columns:1fr auto;gap:2px 8px;margin:10px 0;min-width:0}.gp-lab output{font-size:13px;text-align:right}.gp-lab input[type=range]{grid-column:1/-1;width:100%;height:24px;accent-color:#7fae5a;min-width:0}.gp-opv{font-size:13px;text-align:right}.gp-qlab{margin:10px 0 2px;font-size:14px}.gp-hint{display:block;opacity:.65;font-size:12px;margin:6px 0;line-height:1.5}.gp-sbtn{display:block;width:100%;padding:13px;margin-bottom:10px;border:1.5px solid #c4607e;border-radius:3px 16px;background:none;color:#e8dcc4;font:inherit;cursor:pointer;text-align:center;min-width:0;white-space:normal;overflow-wrap:break-word}.gp-sbtn.go{background:#7fae5a;border-color:#7fae5a;color:#141211;font-weight:700}.gp-sbtn.ghost{border-color:rgba(232,220,196,0.44);background:rgba(255,255,255,0.06)}.gp-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0}.gp-row2 .gp-sbtn{margin-bottom:0}.gp-search{width:100%;box-sizing:border-box;background:none;border:1.5px solid #e8dcc4;padding:11px;margin-bottom:6px;border-radius:2px;color:#e8dcc4;font:inherit;min-width:0}.gp-lang{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:11px 8px;border-bottom:1px dashed rgba(232,220,196,0.25);cursor:pointer;min-width:0;background:none;color:#e8dcc4;font:inherit}.gp-lang.sel{background:#e8dcc4;color:#141211}.gp-lang.dis{opacity:.45;cursor:default}.gp-lname{font-size:15px}.gp-lnat{font-size:12px;opacity:.65}.gp-lang.sel .gp-lnat{opacity:.8}.gp-tag{font-size:11px;border:1px solid currentColor;border-radius:999px;padding:2px 8px;white-space:nowrap;flex-shrink:0}.gp-tag.ok{color:#7BC47F;border-color:#7BC47F}.gp-lang.sel .gp-tag.ok{color:#141211;border-color:#141211}.gp-msg{min-height:20px;text-align:center;font-style:italic;color:#7fae5a;font-size:12px;padding:2px}@media (orientation:landscape) and (min-width:560px){.gp-panel{flex-direction:row}.gp-nav{flex-direction:column;width:160px;flex-shrink:0;border-bottom:0;border-right:1.5px dashed rgba(232,220,196,0.33)}.gp-nav .gp-tab{flex:none;text-align:left;padding:12px}.gp-nav .gp-x{margin-top:auto;text-align:center}}#gp-editdone{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99992;padding:8px 18px;border-radius:16px;background:rgba(76,175,80,0.9);border:2px solid #fff;color:#fff;font-size:15px;font-weight:bold;font-family:Arial,sans-serif;pointer-events:auto;display:none;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.55)}.gp-editing .gp-dpad,.gp-editing .gp-joy,.gp-editing .gp-act,.gp-editing .gp-sys{outline:3px dashed rgba(76,175,80,0.95);outline-offset:6px}#port-credit{position:fixed;top:12px;right:16px;z-index:99991;font-size:13px;font-family:Arial,sans-serif;color:rgba(255,255,255,0.75);text-shadow:0 1px 3px rgba(0,0,0,0.9);pointer-events:none;display:none;letter-spacing:0.5px}#gp-confirm{position:fixed;top:0;left:0;width:100%;height:100%;z-index:100000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,0.55);pointer-events:auto}.gp-cbox{width:320px;max-width:88vw;background:rgba(19,15,16,0.98);border:1px solid rgba(241,232,210,0.6);border-radius:16px;padding:18px;color:#F1E8D2;font-family:Arial,Helvetica,sans-serif;text-align:left}.gp-ct{font-size:17px;font-weight:bold;margin-bottom:8px}.gp-cm{font-size:14px;line-height:1.5;color:#D8D2C4;margin-bottom:14px}.gp-cbtns{display:flex;flex-direction:column;gap:8px}.gp-cbtn{padding:12px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(241,232,210,0.3);color:#F1E8D2;font-size:15px;text-align:center;cursor:pointer}.gp-cbtn.primary{background:rgba(229,100,110,0.9);border-color:#e5646e;color:#fff;font-weight:bold}#gp-fps{position:fixed;left:4px;bottom:28px;z-index:99998;font:11px monospace;color:#8f8;background:rgba(0,0,0,0.6);padding:2px 6px;border-radius:4px;pointer-events:none;display:none}.gp-run .gp-ic{font-size:22px}.gp-skip .gp-ic{font-size:15px}.gp-menu .gp-ic{font-size:20px}';
document.head.appendChild(s);
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined&&txt!==null)e.textContent=txt;return e}
function init(){
con=document.createElement('div');con.id='gp-con';con.style.cssText='display:none;position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none';
var d=document.createElement('div');d.className='gp-dpad';d.style.pointerEvents='auto';d.style.zIndex='99999';dpadEl=d;
// D-Pad: tiap arah melacak identifier jarinya sendiri (item 23) —
// jari kedua di arah lain tidak tertukar, dan lepasnya satu jari tidak
// mematikan arah yang masih ditahan jari lain.
function mk(c,l,k){var e=document.createElement('div');e.className=c;e.innerHTML=l;e._tid=null;e.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();var t=touchesOf(ev)[0];if(e._tid!==null)return;e._tid=t.identifier;e.classList.add('a');pr(k)});e.addEventListener('touchend',function(ev){ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier===e._tid){e._tid=null;e.classList.remove('a');rel(k)}}});e.addEventListener('touchcancel',function(){e._tid=null;e.classList.remove('a');rel(k)});return e}
dUp=mk('gp-db gp-du','\u25B2','up');dDown=mk('gp-db gp-dd','\u25BC','down');dLeft=mk('gp-db gp-dl','\u25C0','left');dRight=mk('gp-db gp-dr','\u25B6','right');
d.appendChild(dUp);d.appendChild(dDown);d.appendChild(dLeft);d.appendChild(dRight);
// Klaster aksi kanan-bawah (mockup RPG): A primer, B sekunder, Lari
// tersier. Handler di level kontainer (bukan per tombol) agar: (1)
// hit-test memakai pusat terdekat bila area sentuh tumpang tindih,
// (2) jempol boleh meluncur antar tombol aksi tanpa diangkat.
var a=document.createElement('div');a.className='gp-act';a.style.pointerEvents='auto';a.style.zIndex='99999';actEl=a;
function mkActBtn(cls,inner){var e=document.createElement('div');e.className=cls;e.innerHTML=inner;return e}
bA=mkActBtn('gp-btn gp-a','<span class="gp-ic">\u261D</span><span class="gp-lb">A</span>');
bB=mkActBtn('gp-btn gp-b','<span class="gp-ic">\u2715</span><span class="gp-lb">B</span>');
bRun=mkActBtn('gp-btn gp-run','<span class="gp-ic">\u00BB</span><span class="gp-lb">'+pl('runBtn')+'</span>');
a.appendChild(bA);a.appendChild(bB);a.appendChild(bRun);
actList=[{key:'ok',el:bA,kind:'moment'},{key:'cancel',el:bB,kind:'moment'},{key:'run',el:bRun,kind:'toggle'}];
a.addEventListener('touchstart',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();auResume();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var b=hitBtn(actList,t.clientX,t.clientY);if(b){actTouches[t.identifier]={b:b,moved:false};pressAct(b)}}},false);
a.addEventListener('touchmove',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var tr=actTouches[t.identifier];if(!tr)continue;var b2=hitBtn(actList,t.clientX,t.clientY);if(b2!==tr.b){tr.moved=true;if(tr.b)releaseAct(tr.b);if(b2&&b2.kind==='moment'){tr.b=b2;pressAct(b2)}else{tr.b=null}}}},false);
function actEnd(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var tr=actTouches[t.identifier];if(!tr)continue;delete actTouches[t.identifier];if(tr.b){if(tr.b.kind==='moment'){releaseAct(tr.b)}else if(tr.b.kind==='toggle'){tr.b.el.classList.remove('a');if(!tr.moved)toggleRun()}}}}
a.addEventListener('touchend',actEnd,false);
a.addEventListener('touchcancel',actEnd,false);
// Klaster sistem kanan-atas (mockup RPG): Skip, Pengaturan, Menu.
// Tombol sistem aktif saat DILEPAS (bukan saat ditekan).
var sy=document.createElement('div');sy.className='gp-sys';sy.style.pointerEvents='auto';sy.style.zIndex='99999';sysEl=sy;
bSkip=mkActBtn('gp-btn gp-ff gp-skip','<span class="gp-ic">\u25B6\u25B6</span><span class="gp-lb">'+pl('skipBtn')+'</span>');
bFF=bSkip;
var tb=document.createElement('div');tb.className='gp-tb';tb.textContent='\u2699';tb.style.pointerEvents='auto';tb.style.zIndex='99999';gearEl=tb;
bMenu=mkActBtn('gp-btn gp-menu','<span class="gp-ic">\u2630</span>');
sy.appendChild(bSkip);sy.appendChild(tb);sy.appendChild(bMenu);
sysList=[{key:'ff',el:bSkip,kind:'skip'},{key:'gear',el:tb,kind:'release',fn:onGear},{key:'menu',el:bMenu,kind:'release',fn:sendMenu}];
sy.addEventListener('touchstart',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();auResume();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var b=hitBtn(sysList,t.clientX,t.clientY);if(b){sysTouches[t.identifier]={b:b,moved:false};pressSys(b)}}},false);
sy.addEventListener('touchmove',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var tr=sysTouches[t.identifier];if(!tr)continue;var b2=hitBtn(sysList,t.clientX,t.clientY);if(b2!==tr.b){tr.moved=true;if(tr.b)releaseSys(tr.b);tr.b=null}}},false);
function sysEnd(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var tr=sysTouches[t.identifier];if(!tr)continue;delete sysTouches[t.identifier];var b=tr.b;if(!b)continue;if(b.kind==='skip'){releaseSys(b)}else if(b.kind==='release'){b.el.classList.remove('a');if(!tr.moved&&b.fn)b.fn()}}}
function sysCancel(ev){if(editMode)return;try{ev.preventDefault();ev.stopPropagation()}catch(e){}var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){var t=ts[i];var tr=sysTouches[t.identifier];if(!tr)continue;delete sysTouches[t.identifier];if(tr.b)releaseSys(tr.b)}}
sy.addEventListener('touchend',sysEnd,false);
sy.addEventListener('touchcancel',sysCancel,false);
var j=document.createElement('div');j.className='gp-joy';j.style.pointerEvents='auto';j.style.zIndex='99999';joyEl=j;
joyRing=document.createElement('div');joyRing.className='gp-ring';j.appendChild(joyRing);
var kn=document.createElement('div');kn.className='gp-knob';joyKnob=kn;j.appendChild(kn);
addDragStart(d,'move');addDragStart(j,'move');addDragStart(a,'act');addDragStart(sy,'sys');
// Joystick: hanya jari pertama yang mengendalikan; touchend dari jari
// lain diabaikan (perbaikan v22: dulu joyReset() jalan untuk semua
// touchend di joystick, mematikan kendali jari pertama).
j.addEventListener('touchstart',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();auResume();var t=touchesOf(ev)[0];if(joyTouch!==null)return;joyTouch=t.identifier;var rc=j.getBoundingClientRect();joyCX=rc.left+rc.width/2;joyCY=rc.top+rc.height/2;joyMove(t)});
j.addEventListener('touchmove',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier===joyTouch)joyMove(ts[i])}});
j.addEventListener('touchend',function(ev){if(editMode)return;ev.preventDefault();ev.stopPropagation();var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier===joyTouch)joyReset()}});
j.addEventListener('touchcancel',function(ev){var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier===joyTouch)joyReset()}});
var bd=document.createElement('div');bd.className='gp-backdrop';backdropEl=bd;
bd.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();closePanel()});
// --- Panel Pengaturan v22 ---
var p=document.createElement('div');p.className='gp-panel';panelEl=p;
p.addEventListener('touchstart',function(e){e.stopPropagation()},false);
p.addEventListener('click',function(e){e.stopPropagation()},false);
p.innerHTML=
'<nav class="gp-nav" role="tablist">'+
'<button class="gp-tab on" role="tab" data-view="kontrol" aria-selected="true" data-pl="title"></button>'+
'<button class="gp-tab" role="tab" data-view="bahasa" aria-selected="false" data-pl="language"></button>'+
'<button class="gp-tab" role="tab" data-view="game" aria-selected="false" data-pl="game"></button>'+
'<button class="gp-tab gp-x" id="gp-nav-close" data-pl="close"></button>'+
'</nav>'+
'<div class="gp-pbody">'+
'<div id="gp-v-kontrol" class="gp-grid">'+
'<section class="gp-sec"><h2 data-pl="mode"></h2>'+
'<div class="gp-chips"><button class="gp-chip" id="gp-opt-joy" aria-pressed="false"><span class="dot" style="background:#F1E8D2"></span>Joystick</button><button class="gp-chip" id="gp-opt-pad" aria-pressed="false"><span class="dot" style="background:#F1E8D2"></span>D-Pad</button></div>'+
'<small class="gp-hint" data-pl="runHint"></small></section>'+
'<section class="gp-sec"><h2 data-pl="show"></h2>'+
'<div class="gp-chips">'+
'<button class="gp-chip" id="gp-chip-master" aria-pressed="false"><span class="dot" style="background:#F1E8D2"></span><span data-pl="all"></span></button>'+
'<button class="gp-chip" id="gp-chip-move" aria-pressed="false"><span class="dot" style="background:#F1E8D2"></span><span data-pl="move"></span></button>'+
'<button class="gp-chip" id="gp-chip-a" aria-pressed="false"><span class="dot" style="background:#7BC47F"></span><span data-pl="a"></span></button>'+
'<button class="gp-chip" id="gp-chip-b" aria-pressed="false"><span class="dot" style="background:#F08A7E"></span><span data-pl="b"></span></button>'+
'<button class="gp-chip" id="gp-chip-ff" aria-pressed="false"><span class="dot" style="background:#A58BEA"></span><span data-pl="ff"></span></button>'+
'</div>'+
'<label class="gp-lab"><span data-pl="opacity"></span><output class="gp-opv" id="gp-opv"></output><input type="range" id="gp-op" min="0.2" max="1" step="0.05"></label>'+
'<label class="gp-lab"><span data-pl="size"></span><output class="gp-opv" id="gp-sizev"></output><input type="range" id="gp-size" min="0.75" max="1.35" step="0.05"></label>'+
'</section>'+
'<section class="gp-sec"><h2 data-pl="display"></h2>'+
'<div class="gp-chips">'+
'<button class="gp-chip" id="gp-disp-letterbox" aria-pressed="false"><span data-pl="letterbox"></span></button>'+
'<button class="gp-chip" id="gp-disp-stretch" aria-pressed="false"><span data-pl="stretch"></span></button>'+
'<button class="gp-chip" id="gp-disp-crop" aria-pressed="false"><span data-pl="crop"></span></button>'+
'</div>'+
'<div class="gp-chips"><button class="gp-chip" id="gp-notch" aria-pressed="false"><span data-pl="ignoreNotch"></span></button></div>'+
'<small class="gp-hint" data-pl="ignoreNotchHint"></small></section>'+
'<section class="gp-sec"><h2 data-pl="sound"></h2>'+
'<label class="gp-lab"><span data-pl="bgmVol"></span><output class="gp-opv" id="gp-vol-bgmv"></output><input type="range" id="gp-vol-bgm" min="0" max="100" step="1"></label>'+
'<label class="gp-lab"><span data-pl="seVol"></span><output class="gp-opv" id="gp-vol-sev"></output><input type="range" id="gp-vol-se" min="0" max="100" step="1"></label>'+
'<label class="gp-lab"><span data-pl="meVol"></span><output class="gp-opv" id="gp-vol-mev"></output><input type="range" id="gp-vol-me" min="0" max="100" step="1"></label>'+
'<button class="gp-sbtn ghost" id="gp-test-sound" data-pl="testSound"></button>'+
'<small class="gp-hint" id="gp-sound-status"></small></section>'+
'<section class="gp-sec"><h2 data-pl="quality"></h2>'+
'<div class="gp-qlab" data-pl="renderScale"></div><div class="gp-chips"><button class="gp-chip" id="gp-q-rs75" aria-pressed="false">0.75x</button><button class="gp-chip" id="gp-q-rs100" aria-pressed="false">1x</button></div>'+
'<div class="gp-qlab" data-pl="fpsCap"></div><div class="gp-chips"><button class="gp-chip" id="gp-q-fps30" aria-pressed="false">30</button><button class="gp-chip" id="gp-q-fps60" aria-pressed="false">60</button></div>'+
'<div class="gp-chips"><button class="gp-chip" id="gp-q-batt" aria-pressed="false"><span data-pl="batterySaver"></span></button><button class="gp-chip" id="gp-q-fps" aria-pressed="false"><span data-pl="showFps"></span></button></div>'+
'</section>'+
'<section class="gp-sec"><h2 data-pl="input"></h2>'+
'<label class="gp-lab"><span data-pl="deadzone"></span><output class="gp-opv" id="gp-in-deadv"></output><input type="range" id="gp-in-dead" min="0" max="40" step="1"></label>'+
'<label class="gp-lab"><span data-pl="sensitivity"></span><output class="gp-opv" id="gp-in-sensv"></output><input type="range" id="gp-in-sens" min="50" max="150" step="5"></label>'+
'<label class="gp-lab"><span data-pl="vibrate"></span><output class="gp-opv" id="gp-in-vibv"></output><input type="range" id="gp-in-vib" min="0" max="100" step="5"></label>'+
'<div class="gp-chips"><button class="gp-chip" id="gp-in-left" aria-pressed="false"><span data-pl="leftHanded"></span></button></div>'+
'<small class="gp-hint" id="gp-physpad"></small>'+
'<div class="gp-row2"><button class="gp-sbtn ghost" id="gp-reset-layout" data-pl="resetLayout"></button><button class="gp-sbtn ghost" id="gp-edit"></button></div>'+
'</section>'+
'</div>'+
'<div id="gp-v-bahasa" style="display:none">'+
'<input type="search" class="gp-search" id="gp-lang-search" placeholder="">'+
'<div class="gp-lang" id="gp-lang-auto"><div><div class="gp-lname" data-pl="auto"></div></div><span class="gp-tag"></span></div>'+
'<div id="gp-lang-list"></div>'+
'<button class="gp-sbtn go" id="gp-add-lang" data-pl="addLang"></button>'+
'<small class="gp-hint" data-pl="addLangHint"></small>'+
'</div>'+
'<div id="gp-v-game" style="display:none">'+
'<button class="gp-sbtn go" id="gp-quick-save" data-pl="quickSave"></button>'+
'<button class="gp-sbtn ghost" id="gp-quick-load" data-pl="quickLoad"></button>'+
'<small class="gp-hint" id="gp-qs-status"></small>'+
'<button class="gp-sbtn" id="gp-change-game"></button>'+
'<small class="gp-hint" id="gp-ver-info"></small>'+
'<button class="gp-sbtn ghost" id="gp-close-game" data-pl="close"></button>'+
'</div>'+
'<p class="gp-msg" id="gp-msg" role="status"></p>'+
'</div>';
// PENTING: panel harus sudah menempel di document SEBELUM getElementById
// dipakai untuk refs/listener di bawah.
con.appendChild(d);con.appendChild(j);con.appendChild(a);con.appendChild(sy);con.appendChild(bd);con.appendChild(p);document.body.appendChild(con);
// refs
optJoy=document.getElementById('gp-opt-joy');optPad=document.getElementById('gp-opt-pad');
chkMaster={checked:false};chkMove={checked:false};chkA={checked:false};chkB={checked:false};chkFF={checked:false};
chipMaster=document.getElementById('gp-chip-master');chipMove=document.getElementById('gp-chip-move');chipA=document.getElementById('gp-chip-a');chipB=document.getElementById('gp-chip-b');chipFF=document.getElementById('gp-chip-ff');
opSlider=document.getElementById('gp-op');opLabel=document.getElementById('gp-opv');
sizeSlider=document.getElementById('gp-size');sizeLabel=document.getElementById('gp-sizev');
bindTs('gp-opt-joy',function(){setMode('joy')});bindTs('gp-opt-pad',function(){setMode('pad')});
function toggleShow(key){settings.show[key]=!settings.show[key];settings.masterTouched=true;applySettings();saveSettings()}
function toggleAll(){var v=!(settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff);settings.show.move=v;settings.show.a=v;settings.show.b=v;settings.show.ff=v;settings.masterTouched=true;applySettings();saveSettings()}
bindTs('gp-chip-master',toggleAll);bindTs('gp-chip-move',function(){toggleShow('move')});bindTs('gp-chip-a',function(){toggleShow('a')});bindTs('gp-chip-b',function(){toggleShow('b')});bindTs('gp-chip-ff',function(){toggleShow('ff')});
if(opSlider)opSlider.addEventListener('input',function(){var v=parseFloat(opSlider.value);if(!isNaN(v)){settings.opacity=Math.max(0.2,Math.min(1,v));applySettings();saveSettings()}});
if(sizeSlider)sizeSlider.addEventListener('input',function(){var v=parseFloat(sizeSlider.value);if(!isNaN(v)){settings.size=Math.max(0.75,Math.min(1.35,v));applySettings();saveSettings()}});
bindTs('gp-disp-letterbox',function(){setDisplayMode('letterbox')});
bindTs('gp-disp-stretch',function(){setDisplayMode('stretch')});
bindTs('gp-disp-crop',function(){setDisplayMode('crop')});
bindTs('gp-notch',function(){setIgnoreNotch(!readIgnoreNotch())});
bindVol('gp-vol-bgm','bgm');bindVol('gp-vol-se','se');bindVol('gp-vol-me','me');
bindTs('gp-test-sound',testBeep);
bindTs('gp-q-rs75',function(){quality.renderScale=0.75;saveQuality();syncQualityUI()});
bindTs('gp-q-rs100',function(){quality.renderScale=1;saveQuality();syncQualityUI()});
bindTs('gp-q-fps30',function(){quality.fpsCap=30;saveQuality();syncQualityUI()});
bindTs('gp-q-fps60',function(){quality.fpsCap=60;saveQuality();syncQualityUI()});
bindTs('gp-q-batt',function(){quality.batterySaver=!quality.batterySaver;if(quality.batterySaver){quality.fpsCap=30;quality.renderScale=0.75}saveQuality();syncQualityUI()});
bindTs('gp-q-fps',function(){quality.showFps=!quality.showFps;saveQuality();setFpsOverlay(quality.showFps);syncQualityUI()});
bindRange('gp-in-dead','deadzone',0,40);
bindRange('gp-in-sens','sensitivity',50,150);
bindRange('gp-in-vib','vibrate',0,100);
bindTs('gp-in-left',function(){settings.leftHanded=!settings.leftHanded;saveSettings();applySettings();syncInputUI()});
bindTs('gp-reset-layout',function(){gpShowConfirm({title:pl('resetConfirmTitle'),msg:pl('resetConfirmMsg'),buttons:[{label:pl('resetLayout'),primary:true,fn:function(){resetLayout();syncPanelControls()}},{label:pl('cancelBtn'),fn:function(){}}]})});
bindTs('gp-quick-save',quickSave);
bindTs('gp-quick-load',quickLoad);
bindTs('gp-edit',function(){closePanel();enterEditMode()});
bindTs('gp-add-lang',pickLangPack);
bindTs('gp-change-game',goLoader);
var _cg1=document.getElementById('gp-change-game');if(_cg1)_cg1.setAttribute('data-gp-wired','1');
bindTs('gp-close-game',closePanel);bindTs('gp-nav-close',closePanel);
var tabs=[];try{tabs=p.querySelectorAll('.gp-tab[data-view]')}catch(e){tabs=[]}for(var ti=0;ti<tabs.length;ti++){(function(t){bindTap(t,function(){showView(t.getAttribute('data-view'))})})(tabs[ti])}
var autoEl=document.getElementById('gp-lang-auto');if(autoEl)bindTap(autoEl,function(){requestLangChange('auto')});
var searchEl=document.getElementById('gp-lang-search');if(searchEl)searchEl.addEventListener('input',function(){var q=(searchEl.value||'').toLowerCase();var rows=document.querySelectorAll('#gp-lang-list .gp-lang');for(var i=0;i<rows.length;i++){var nm=rows[i].textContent.toLowerCase();rows[i].style.display=(q===''||nm.indexOf(q)>=0)?'flex':'none'}});
creditEl=document.createElement('div');creditEl.id='port-credit';creditEl.textContent='Ported by Botchan21';document.body.appendChild(creditEl);
editDoneBtn=document.createElement('div');editDoneBtn.id='gp-editdone';editDoneBtn.textContent=pl('done');editDoneBtn.addEventListener('touchstart',function(ev){ev.preventDefault();ev.stopPropagation();exitEditMode()});document.body.appendChild(editDoneBtn);
applyPanelLang();
loadSettings();
loadVolume();
loadQuality();
applySettings();
applyVolume();
setMode(mode);
installLangPatch();
var langTries=0;var langIv=setInterval(function(){if(installLangPatch()||++langTries>=30){clearInterval(langIv)}},100);
setInterval(function(){var isTitle=isTitleScene();if(getLang()!==panelLang){panelLang=getLang();applyPanelLang()}if(creditEl)creditEl.style.display=isTitle?'block':'none';updateSkipVis();updatePhysStatus()},500);
window.addEventListener('resize',function(){applyLayout()});
if(anyGamepad())physStart();
setFpsOverlay(quality.showFps);
renderLangs();
shw();
checkCrashRestore();
}
function bindVol(id,key){var s=document.getElementById(id);if(!s)return;s.addEventListener('input',function(){var v=parseInt(s.value,10);if(isNaN(v))return;volume[key]=Math.max(0,Math.min(100,v));saveVolume();applyVolume();syncVolumeUI()});s.addEventListener('change',function(){saveConfigVolume()})}
function bindRange(id,key,min,max){var s=document.getElementById(id);if(!s)return;s.addEventListener('input',function(){var v=parseInt(s.value,10);if(isNaN(v))return;settings[key]=Math.max(min,Math.min(max,v));saveSettings();syncInputUI()})}
// --- Layout overlay RPG (mockup, stage 800x360 -> viewport):
// ukuran dp * f, f = stageScale() * settings.size; posisi sebagai offset
// dari tepi viewport (kanan/bawah untuk klaster kanan, dst.). Jarak visual
// antar tombol mengikuti posisi mockup (min. 8dp). Mode kidal mencerminkan
// klaster gerak <-> aksi dan klaster sistem ke kiri.
// querySelector aman untuk harness DOM minimal (tanpa querySelector).
function qsIn(el,sel){try{if(el&&typeof el.querySelector==='function')return el.querySelector(sel)}catch(e){}return null}
function setBtn(e,px,r,b){if(!e)return;e.style.width=px+'px';e.style.height=px+'px';e.style.right=r+'px';e.style.bottom=b+'px';var ic=qsIn(e,'.gp-ic');if(ic)ic.style.fontSize=Math.round(px*0.35)+'px';var lb=qsIn(e,'.gp-lb');if(lb)lb.style.fontSize=Math.round(px*0.16)+'px'}
function setBtnTop(e,px,r,t){if(!e)return;e.style.width=px+'px';e.style.height=px+'px';e.style.right=r+'px';e.style.top=t+'px';e.style.fontSize=Math.round(px*0.45)+'px';var ic=qsIn(e,'.gp-ic');if(ic)ic.style.fontSize=Math.round(px*0.35)+'px';var lb=qsIn(e,'.gp-lb');if(lb)lb.style.fontSize=Math.round(px*0.16)+'px'}
function applyLayout(){var f=stageScale()*settings.size;var lh=!!settings.leftHanded;
if(dpadEl){var ds=148*f;dpadEl.style.width=ds+'px';dpadEl.style.height=ds+'px';if(settings.pos.move){applyPos(dpadEl,settings.pos.move)}else{dpadEl.style.top='';dpadEl.style.bottom=(38*f)+'px';if(lh){dpadEl.style.left='';dpadEl.style.right=(48*f)+'px'}else{dpadEl.style.right='';dpadEl.style.left=(48*f)+'px'}}}
var db=[dUp,dDown,dLeft,dRight];for(var i=0;i<db.length;i++){if(db[i]){db[i].style.width=(46*f)+'px';db[i].style.height=(46*f)+'px';db[i].style.fontSize=(18*f)+'px'}}
if(dUp){dUp.style.left=(51*f)+'px'}if(dDown){dDown.style.left=(51*f)+'px'}if(dLeft){dLeft.style.top=(51*f)+'px'}if(dRight){dRight.style.top=(51*f)+'px'}
if(joyEl){var js=132*f;joyEl.style.width=js+'px';joyEl.style.height=js+'px';if(settings.pos.move){applyPos(joyEl,settings.pos.move)}else{joyEl.style.top='';joyEl.style.bottom=(38*f)+'px';if(lh){joyEl.style.left='';joyEl.style.right=(48*f)+'px'}else{joyEl.style.right='';joyEl.style.left=(48*f)+'px'}}}
if(joyKnob){var ks=62*f;joyKnob.style.width=ks+'px';joyKnob.style.height=ks+'px';joyKnob.style.margin=(-31*f)+'px 0 0 '+(-31*f)+'px';var c=joyCenter();joyKnob.style.left=c+'px';joyKnob.style.top=c+'px'}
if(actEl){actEl.style.width=(206*f)+'px';actEl.style.height=(210*f)+'px';if(settings.pos.act){applyPos(actEl,settings.pos.act)}else{actEl.style.top='';actEl.style.bottom='0px';if(lh){actEl.style.left='0px';actEl.style.right=''}else{actEl.style.right='0px';actEl.style.left=''}}}
setBtn(bA,76*f,58*f,56*f);setBtn(bB,60*f,146*f,34*f);setBtn(bRun,56*f,42*f,154*f);
if(sysEl){sysEl.style.width=(172*f)+'px';sysEl.style.height=(58*f)+'px';if(settings.pos.sys){applyPos(sysEl,settings.pos.sys)}else{sysEl.style.bottom='';sysEl.style.top='0px';if(lh){sysEl.style.left='0px';sysEl.style.right=''}else{sysEl.style.right='0px';sysEl.style.left=''}}}
setBtnTop(bSkip,44*f,128*f,14*f);setBtnTop(gearEl,44*f,74*f,14*f);setBtnTop(bMenu,44*f,20*f,14*f)}
function applySize(){applyLayout()}
function setChip(el,on){setPressed(el,on)}
function syncDisplayUI(){try{var m=readDisplayMode();var ids={letterbox:'gp-disp-letterbox',stretch:'gp-disp-stretch',crop:'gp-disp-crop'};for(var k in ids){var e=document.getElementById(ids[k]);setPressed(e,m===k)}var n=document.getElementById('gp-notch');setPressed(n,readIgnoreNotch())}catch(e){}}
function syncVolumeUI(){try{var map={bgm:['gp-vol-bgm','gp-vol-bgmv'],se:['gp-vol-se','gp-vol-sev'],me:['gp-vol-me','gp-vol-mev']};for(var k in map){var s=document.getElementById(map[k][0]);if(s)s.value=String(volume[k]);var l=document.getElementById(map[k][1]);if(l)l.textContent=volume[k]+'%'}}catch(e){}}
function syncQualityUI(){try{var rs75=document.getElementById('gp-q-rs75');setPressed(rs75,quality.renderScale<=0.75);var rs100=document.getElementById('gp-q-rs100');setPressed(rs100,quality.renderScale>0.75);var f30=document.getElementById('gp-q-fps30');setPressed(f30,effQuality().fpsCap===30);var f60=document.getElementById('gp-q-fps60');setPressed(f60,effQuality().fpsCap!==30);var bt=document.getElementById('gp-q-batt');setPressed(bt,quality.batterySaver);var fp=document.getElementById('gp-q-fps');setPressed(fp,quality.showFps)}catch(e){}}
function syncInputUI(){try{var d=document.getElementById('gp-in-dead');if(d)d.value=String(settings.deadzone);var dl=document.getElementById('gp-in-deadv');if(dl)dl.textContent=settings.deadzone+'%';var s=document.getElementById('gp-in-sens');if(s)s.value=String(settings.sensitivity);var sl=document.getElementById('gp-in-sensv');if(sl)sl.textContent=settings.sensitivity+'%';var v=document.getElementById('gp-in-vib');if(v)v.value=String(settings.vibrate);var vl=document.getElementById('gp-in-vibv');if(vl)vl.textContent=settings.vibrate+'%';var lh=document.getElementById('gp-in-left');setPressed(lh,settings.leftHanded)}catch(e){}}
function syncPanelControls(){try{if(chkMaster)chkMaster.checked=settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff;setChip(chipMaster,settings.show.move&&settings.show.a&&settings.show.b&&settings.show.ff);if(chkMove)chkMove.checked=settings.show.move;setChip(chipMove,settings.show.move);if(chkA)chkA.checked=settings.show.a;setChip(chipA,settings.show.a);if(chkB)chkB.checked=settings.show.b;setChip(chipB,settings.show.b);if(chkFF)chkFF.checked=settings.show.ff;setChip(chipFF,settings.show.ff);if(opSlider)opSlider.value=String(settings.opacity);if(opLabel)opLabel.textContent=Math.round(settings.opacity*100)+'%';if(sizeSlider)sizeSlider.value=String(settings.size);if(sizeLabel)sizeLabel.textContent=Math.round(settings.size*100)+'%'}catch(e){}try{syncDisplayUI()}catch(e){}try{syncVolumeUI()}catch(e){}try{syncQualityUI()}catch(e){}try{syncInputUI()}catch(e){}try{updatePhysStatus()}catch(e){}}
// Skip hanya relevan saat dialog: tampilkan bila $gameMessage.isBusy().
// Bila game belum siap / API tidak bisa dideteksi -> tampilkan selalu
// (dan didokumentasikan di laporan).
function dialogActive(){try{if(window.$gameMessage&&typeof $gameMessage.isBusy==='function')return !!$gameMessage.isBusy()}catch(e){}return null}
function updateSkipVis(){try{if(editMode)return;if(!bSkip)return;var d=dialogActive();var show=settings.show.ff&&(d===null||d===true);bSkip.style.display=show?'flex':'none'}catch(e){}}
function applySettings(){var sh=settings.show;if(dpadEl)dpadEl.style.display=(sh.move&&mode==='pad')?'block':'none';if(joyEl)joyEl.style.display=(sh.move&&mode==='joy')?'block':'none';if(bA)bA.style.display=sh.a?'flex':'none';if(bB)bB.style.display=sh.b?'flex':'none';if(bRun)bRun.style.display=sh.move?'flex':'none';if(actEl)actEl.style.display=(sh.a||sh.b||sh.move)?'block':'none';if(sysEl)sysEl.style.display='block';var op=settings.opacity;if(dpadEl)dpadEl.style.opacity=String(op);if(joyEl)joyEl.style.opacity=String(op);if(actEl)actEl.style.opacity=String(op);if(sysEl)sysEl.style.opacity=String(op);updateSkipVis();applyLayout();syncPanelControls()}
function setMode(m){mode=(m==='joy')?'joy':'pad';saveMode();applySettings();joyReset();updatePanel()}
var curView='kontrol';
// (dihapus 2026-12-05) updateLand/gp-land: orientasi portrait/landscape
// panel kini murni media query CSS mockup; showView() tidak peduli orientasi.
function showView(v){curView=v;try{var views=['kontrol','bahasa','game'];for(var i=0;i<views.length;i++){var el=document.getElementById('gp-v-'+views[i]);if(el)el.style.display=(views[i]===v)?'':'none'}var tabs=document.querySelectorAll('.gp-tab[data-view]');for(var j=0;j<tabs.length;j++){var on=tabs[j].getAttribute('data-view')===v;tabs[j].classList.toggle('on',on);tabs[j].setAttribute('aria-selected',on?'true':'false')}if(v==='bahasa')probeLangs()}catch(e){}}
function closePanel(){if(panelEl)panelEl.classList.remove('open');if(backdropEl)backdropEl.style.display='none'}
function openPanel(){if(panelEl){panelEl.classList.add('open');showView('kontrol');probeLangs()}if(backdropEl)backdropEl.style.display='block';updatePanel();syncPanelControls()}
function togglePanel(){if(!panelEl)return;if(panelEl.classList.contains('open')){closePanel()}else{openPanel()}}
function onGear(){auResume();if(editMode){exitEditMode();return}if(panelEl&&panelEl.classList.contains('open')){closePanel();return}openPanel()}
function enterEditMode(){editMode=true;if(dpadEl&&mode==='pad')dpadEl.style.display='block';if(joyEl&&mode==='joy')joyEl.style.display='block';if(actEl)actEl.style.display='block';if(sysEl)sysEl.style.display='block';if(bA)bA.style.display='flex';if(bB)bB.style.display='flex';if(bRun)bRun.style.display='flex';if(bSkip)bSkip.style.display='flex';if(bMenu)bMenu.style.display='flex';if(gearEl)gearEl.style.display='flex';if(con)con.classList.add('gp-editing');if(editDoneBtn)editDoneBtn.style.display='block'}
function exitEditMode(){editMode=false;dragEl=null;dragElKey=null;if(con)con.classList.remove('gp-editing');if(editDoneBtn)editDoneBtn.style.display='none';saveSettings();applySettings()}
var dragTouchId=null;
function addDragStart(el,key){el.addEventListener('touchstart',function(ev){if(!editMode)return;ev.preventDefault();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();else ev.stopPropagation();var t=touchesOf(ev)[0];var rc=el.getBoundingClientRect();dragEl=el;dragElKey=key;dragTouchId=t.identifier;dragOffX=t.clientX-rc.left;dragOffY=t.clientY-rc.top},true)}
window.addEventListener('touchmove',function(ev){if(!editMode||!dragEl)return;var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier!==dragTouchId)continue;ev.preventDefault();var t=ts[i];var w=dragEl.offsetWidth||150,h=dragEl.offsetHeight||150;var x=t.clientX-dragOffX,y=t.clientY-dragOffY;x=Math.max(0,Math.min(window.innerWidth-w,x));y=Math.max(0,Math.min(window.innerHeight-h,y));dragEl.style.left=x+'px';dragEl.style.top=y+'px';dragEl.style.bottom='auto';dragEl.style.right='auto'}},true);
window.addEventListener('touchend',function(ev){if(!editMode||!dragEl)return;var ts=touchesOf(ev);for(var i=0;i<ts.length;i++){if(ts[i].identifier!==dragTouchId)continue;var key=dragElKey;var x=parseInt(dragEl.style.left,10);var y=parseInt(dragEl.style.top,10);if(!isNaN(x)&&!isNaN(y)){settings.pos[key]={x:x,y:y};if(key==='move'){applyPos(dpadEl,settings.pos.move);applyPos(joyEl,settings.pos.move)}}saveSettings();dragEl=null;dragElKey=null;dragTouchId=null}},true);
// --- Bahasa: probe ketersediaan folder data-<lang> (sekali per sesi) ---
var langAvail={},langProbed=false;
function probeLangs(){if(langProbed)return;langProbed=true;for(var i=0;i<LANG_CODES.length;i++){probeOne(LANG_CODES[i])}}
function probeOne(code,cb){try{var xhr=new XMLHttpRequest();xhr.open('GET','data-'+code+'/System.json');xhr.timeout=4000;xhr.onload=function(){langAvail[code]=(xhr.status<400)?'ok':'no';renderLangs();if(cb)cb(langAvail[code])};xhr.onerror=function(){langAvail[code]='no';renderLangs();if(cb)cb('no')};xhr.ontimeout=function(){langAvail[code]='no';renderLangs();if(cb)cb('no')};xhr.send()}catch(e){langAvail[code]='no';renderLangs();if(cb)cb('no')}}
function renderLangs(){try{var list=document.getElementById('gp-lang-list');if(!list)return;var raw=getLangRaw();var html='';for(var i=0;i<LANGS.length;i++){var L=LANGS[i];var st=langAvail[L.code]||'?';var cls='gp-lang';var tag='';var disAttr='';if(raw===L.code)cls+=' sel';if(st==='no'){cls+=' dis';disAttr=' aria-disabled="true"';tag='<span class="gp-tag">'+pl('soon')+'</span>'}else if(raw===L.code){tag='<span class="gp-tag ok">'+pl('inUse')+'</span>'}else if(st==='ok'){tag=''}html+='<div class="'+cls+'"'+disAttr+' data-code="'+L.code+'"><div><div class="gp-lname">'+L.name+'</div><div class="gp-lnat">'+L.native+'</div></div>'+tag+'</div>'}list.innerHTML=html;var rows=list.querySelectorAll('.gp-lang');for(var j=0;j<rows.length;j++){bindTap(rows[j],onLangRow)}var autoEl=document.getElementById('gp-lang-auto');if(autoEl){autoEl.classList.toggle('sel',raw==='auto');var at=qsIn(autoEl,'.gp-tag');if(at)at.textContent=(raw==='auto')?pl('inUse'):''}}catch(e){}}
function onLangRow(ev){try{var code=this.getAttribute('data-code');if(!code)return;if(langAvail[code]==='no')return;requestLangChange(code)}catch(e){}}
// --- Paket bahasa drop-in ("Tambah bahasa", v21): tombol di panel Bahasa
// memanggil bridge native CoffinShell.pickLangPack(); setelah shell selesai,
// window.__langPackDone(kode) dipanggil -> probe ulang + ganti otomatis
// bila cocok dengan bahasa perangkat (mode Otomatis) atau bahasa yang
// sudah dipilih manual (requestLangChange meminta konfirmasi dulu).
function pickLangPack(){try{if(window.CoffinShell&&window.CoffinShell.pickLangPack){window.CoffinShell.pickLangPack()}else{gpReportError('Tambah bahasa: CoffinShell tidak tersedia (bukan di aplikasi?)')}}catch(e){gpReportError('pickLangPack: '+(e&&e.message||e))}}
function onLangPackDone(code){try{var b=document.getElementById('gp-add-lang');if(b)b.textContent=pl('addLang');langProbed=false;probeLangs();if(getLangRaw()==='auto'&&resolveAutoLang()===code){requestLangChange(code);return}if(getLangRaw()===code){requestLangChange(code)}}catch(e){}}
window.__langPackDone=function(code){onLangPackDone(code)};
window.__shellError=function(msg){try{gpReportError('shell: '+msg)}catch(e){}};
window.__shellProgress=function(pct,msg){try{var b=document.getElementById('gp-add-lang');if(b&&pct<100)b.textContent=pl('addLang')+' '+pct+'%'}catch(e){}};
function goLoader(){try{if(window.CoffinShell&&window.CoffinShell.showLoader){window.CoffinShell.showLoader();return}}catch(e){}try{window.location.href='https://localhost/'}catch(e2){}}
var panelLang='id';
function applyPanelLang(){try{var L=PANEL_LANG[getLang()]||PANEL_LANG.en;var els=document.querySelectorAll('[data-pl]');for(var i=0;i<els.length;i++){var k=els[i].getAttribute('data-pl');if(L[k]!==undefined)els[i].textContent=L[k]}var se=document.getElementById('gp-lang-search');if(se)se.placeholder=L.search||'';var cg=document.getElementById('gp-change-game');if(cg)cg.textContent=L.changeGame;var ed=document.getElementById('gp-edit');if(ed)ed.textContent=L.edit;var clg=document.getElementById('gp-close-game');if(clg)clg.textContent=L.close;var vi=document.getElementById('gp-ver-info');if(vi)vi.textContent=L.verGamepad+' v'+GP8_VERSION+' • '+L.verLang+': '+getLang();if(bRun){var rl=qsIn(bRun,'.gp-lb');if(rl)rl.textContent=L.runBtn}if(bSkip){var sl=qsIn(bSkip,'.gp-lb');if(sl)sl.textContent=L.skipBtn}renderLangs();syncDisplayUI();syncVolumeUI();syncQualityUI();syncInputUI();updatePhysStatus()}catch(e2){}}
function reassertZ(){if(!con||!vis)return;con.style.zIndex='99990';con.style.display='flex';if(con.style.opacity!=='1')con.style.opacity='1';var els=[dpadEl,joyEl,actEl,sysEl];for(var i=0;i<els.length;i++){if(els[i]){els[i].style.zIndex='99999';els[i].style.pointerEvents='auto'}}}
var initDone=false,initTries=0;
function cleanupGpDom(){try{var ids=['gp-con','port-credit','gp-editdone','gp-confirm','gp-fps'];for(var i=0;i<ids.length;i++){var el=document.getElementById(ids[i]);if(el&&el.parentNode)el.parentNode.removeChild(el)}}catch(e){}}
function initSafe(){if(initDone)return;try{init();initDone=true;gpMarkBoot('OK')}catch(e){gpReportError('init: '+(e&&e.stack||e));try{localStorage.setItem(GP8_CRASH_KEY,String(Date.now()))}catch(_){}if(++initTries<2){cleanupGpDom();setTimeout(initSafe,800)}}}
window.addEventListener('load',function(){setTimeout(reassertZ,600);setInterval(reassertZ,500);setTimeout(function(){try{if(!document.getElementById('gp-con')){if(!document.getElementById('gp-last-error'))gpReportError('watchdog: gp-con still missing after load');initSafe()}}catch(e){}},2500)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSafe);else initSafe();
window.__gp22test={analogDir:analogDir,runNext:runNext,version:GP8_VERSION,getLang:getLang,resolveAutoLang:resolveAutoLang,LANGS:LANGS,pickLangPack:pickLangPack,onLangPackDone:onLangPackDone,requestLangChange:requestLangChange,writeAutoBackup:writeAutoBackup,readAutoBackup:readAutoBackup,restoreAutoBackup:restoreAutoBackup,quickSave:quickSave,quickLoad:quickLoad,effQuality:effQuality,stageScale:stageScale,readDisplayMode:readDisplayMode,setDisplayMode:setDisplayMode,physPad:physPad,physPoll:physPoll,physReleaseAll:physReleaseAll,physStart:physStart,physStop:physStop};
window.__gp21test=window.__gp22test;
})();
