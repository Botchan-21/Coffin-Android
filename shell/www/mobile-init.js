/**
 * RPG2Android - Mobile Initialization Script (B18: centering fix; v22)
 * Scales the game canvas to the phone screen. Mode: letterbox (default),
 * dibaca dari localStorage 'tcoaal-display-mode' (letterbox/stretch/crop)
 * setiap scale() — ganti mode di panel gamepad langsung terlihat tanpa
 * reload (panel mengirim event 'tcoaal-display-changed').
 *
 * v22: + 'tcoaal-ignore-notch' (beri jarak aman dari notch/lubang kamera/
 * layar lipat via env(safe-area-inset-*)); + 'tcoaal-quality' JSON
 * {renderScale, fpsCap, batterySaver, showFps} — renderScale dikali ke
 * skala canvas, fpsCap (30) membatasi loop rAF engine lewat wrapper
 * requestAnimationFrame (tanpa cap, wrapper meneruskan apa adanya).
 *
 * B18 FIX (build 16 bug: canvas shifted right ~78 layout px /
 * ~92 physical px on the user's phone; 1280x720 game with YEP_CoreEngine, measured canvas
 * 1535x863, left 335, right 1870, center 1102 vs screen center 1024):
 * - window.innerWidth/innerHeight is the LAYOUT viewport. In immersive
 *   mode template (SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
 *   LAYOUT_FULLSCREEN) the layout viewport covers the area UNDER the nav bar /
 *   status bar. When the system bars are shown (overlay, visible in the screenshot:
 *   nav bar on the right edge + status bar on top), the VISIBLE area is
 *   narrower than the layout viewport -> a canvas centered on innerWidth
 *   looks shifted right by ~half the hidden strip's width.
 * - scale() now uses window.visualViewport (width/height +
 *   offsetLeft/offsetTop) when available: that is the VISIBLE viewport.
 *   Fallback: document.documentElement.clientWidth/clientHeight, then
 *   innerWidth/innerHeight. Canvas position = visual viewport offset +
 *   (visible size - canvas size)/2, so it is correct both when the system bars
 *   are shown and when hidden (offset 0, size = innerWidth).
 * - #game is also resized to the visible viewport (position:fixed, left/top =
 *   visual viewport offset). The MV engine (_centerElement: position:absolute,
 *   margin:auto on #game) also centers on the visible area, not 100vw,
 *   so engine positioning and mobile-init no longer conflict.
 * - scale() is re-asserted every 500 ms (idempotent: writes style only when
 *   the value changes) because the engine can overwrite the canvas position; plus
 *   visualViewport.resize/scroll listeners alongside resize/orientationchange.
 * Without zoom / without overlay bars, visualViewport == innerWidth, so
 * behavior is exactly the same as the old version (no regression).
 */
(function(){'use strict';
var MODE="letterbox";
var DEV_W=0,DEV_H=0;
var QUALITY_KEY='tcoaal-quality';
var qualityCache={renderScale:1,fpsCap:0,batterySaver:false,showFps:false};
function readQuality(){try{var q=JSON.parse(localStorage.getItem(QUALITY_KEY)||'null');if(q&&typeof q==='object'){var rs=1,fc=0;if(typeof q.renderScale==='number'&&isFinite(q.renderScale))rs=Math.max(0.75,Math.min(1,q.renderScale));if(q.fpsCap===30||q.fpsCap===60)fc=q.fpsCap;var bs=!!q.batterySaver;if(bs){fc=30;rs=Math.min(rs,0.75)}qualityCache={renderScale:rs,fpsCap:fc,batterySaver:bs,showFps:!!q.showFps}}}catch(e){}}
function readDisplayMode(){try{var m=localStorage.getItem('tcoaal-display-mode');if(m==='letterbox'||m==='stretch'||m==='crop')return m}catch(e){}return MODE}
function readIgnoreNotch(){try{return localStorage.getItem('tcoaal-ignore-notch')==='1'}catch(e){return false}}
// --- FPS cap (v22): bungkus requestAnimationFrame global. Bila fpsCap
// 30, callback dijadwalkan ulang via setTimeout supaya frame tidak lebih
// cepat dari ~33ms (loop utama engine MV memanggil requestAnimationFrame
// global tiap tick, jadi cap ini membatasi FPS engine). Bila tidak ada
// cap, wrapper meneruskan ke rAF asli tanpa perubahan perilaku.
// cancelAnimationFrame ikut dibungkus agar id timer tertunda bisa dibatalkan.
var _raf=null,_caf=null,_rafSeq=0,_rafPending={},_rafLast=0;
try{if(typeof window.requestAnimationFrame==='function')_raf=window.requestAnimationFrame.bind(window)}catch(e){}
try{if(typeof window.cancelAnimationFrame==='function')_caf=window.cancelAnimationFrame.bind(window)}catch(e){}
function rafNow(){try{if(window.performance&&performance.now)return performance.now()}catch(e){}return Date.now()}
if(_raf){
  window.requestAnimationFrame=function(cb){
    if(typeof cb!=='function')return _raf(cb);
    var cap=qualityCache.fpsCap||0;
    if(!cap||cap>=60)return _raf(cb);
    var now=rafNow();
    var wait=(1000/cap)-(now-_rafLast);
    if(wait<=0){_rafLast=now;return _raf(cb)}
    var id=++_rafSeq;
    _rafPending[id]=setTimeout(function(){delete _rafPending[id];_rafLast=rafNow();try{_raf(cb)}catch(e){}},wait);
    return id;
  };
  window.cancelAnimationFrame=function(id){
    if(_rafPending[id]){try{clearTimeout(_rafPending[id])}catch(e){}delete _rafPending[id];return}
    if(_caf)_caf(id);
  };
}
var style=document.createElement('style');
style.textContent='html,body{margin:0!important;padding:0!important;overflow:hidden!important;background:#000!important;width:100%;height:100%;position:fixed;top:0;left:0}#game,.gameCanvas,canvas{display:block;image-rendering:auto}#game{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;background:#000}';
document.head.appendChild(style);
function visibleViewport(){
  var vv=window.visualViewport;
  if(vv&&vv.width>0&&vv.height>0)return{x:vv.offsetLeft||0,y:vv.offsetTop||0,w:vv.width,h:vv.height};
  var de=document.documentElement;
  if(de&&de.clientWidth>0&&de.clientHeight>0)return{x:0,y:0,w:de.clientWidth,h:de.clientHeight};
  return{x:0,y:0,w:window.innerWidth,h:window.innerHeight};
}
function setPx(el,prop,val){var v=Math.round(val)+'px';if(el.style[prop]!==v)el.style[prop]=v;}
function setStr(el,prop,val){if(el.style[prop]!==val)el.style[prop]=val;}
// Probe safe-area insets (notch/lubang kamera) via env(). Bila WebView
// tidak mendukung env(), padding terhitung 0 -> tidak ada perubahan.
var notchProbe=null;
function safeInsets(){
  var z={t:0,r:0,b:0,l:0};
  try{
    if(!notchProbe){
      notchProbe=document.createElement('div');
      notchProbe.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-right:env(safe-area-inset-right,0px);padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px);';
      (document.body||document.documentElement).appendChild(notchProbe);
    }
    var cs=window.getComputedStyle?getComputedStyle(notchProbe):null;
    if(cs){
      z.t=parseInt(cs.paddingTop,10)||0;
      z.r=parseInt(cs.paddingRight,10)||0;
      z.b=parseInt(cs.paddingBottom,10)||0;
      z.l=parseInt(cs.paddingLeft,10)||0;
    }
  }catch(e){}
  return z;
}
function scale(){var c=document.querySelector('canvas');if(!c)return;
readQuality();
var vp=visibleViewport();
var sw=DEV_W>0?DEV_W:vp.w,sh=DEV_H>0?DEV_H:vp.h;
var ox0=DEV_W>0?0:vp.x,oy0=DEV_H>0?0:vp.y;
// Abaikan area notch: kecilkan area pakai + geser origin sebesar insets.
if(readIgnoreNotch()){
  var ins=safeInsets();
  ox0+=ins.l;oy0+=ins.t;
  sw=Math.max(1,sw-ins.l-ins.r);sh=Math.max(1,sh-ins.t-ins.b);
}
var gw=(window.Graphics&&(Graphics.boxWidth||Graphics._width||Graphics.width))||c.width||816;
var gh=(window.Graphics&&(Graphics.boxHeight||Graphics._height||Graphics.height))||c.height||624;
if(gw<=0||gh<=0){gw=c.width||816;gh=c.height||624}
if(gw<=0||gh<=0)return;
var rs=qualityCache.renderScale||1;
var sx=sw/gw,sy=sh/gh,s,ox,oy,m=readDisplayMode();
switch(m){case'stretch':s=1;ox=ox0+(sw-sw*rs)/2;oy=oy0+(sh-sh*rs)/2;setStr(c,'position','fixed');setPx(c,'left',ox);setPx(c,'top',oy);setPx(c,'width',sw*rs);setPx(c,'height',sh*rs);setStr(c,'objectFit','fill');break;
case'crop':s=Math.max(sx,sy)*rs;ox=ox0+(sw-gw*s)/2;oy=oy0+(sh-gh*s)/2;setStr(c,'objectFit','cover');break;
default:s=Math.min(sx,sy)*rs;ox=ox0+(sw-gw*s)/2;oy=oy0+(sh-gh*s)/2;setStr(c,'objectFit','contain');break}
if(m!=='stretch'){setStr(c,'position','fixed');setPx(c,'left',ox);setPx(c,'top',oy);setPx(c,'width',gw*s);setPx(c,'height',gh*s);setStr(c,'transformOrigin','0 0');}
// The MV engine (_centerElement) overwrites the canvas with margin:auto + inset:0,
// which centers the canvas on the LAYOUT viewport and ignores the explicit
// left/top above. Neutralize it: margin 0 + right/bottom auto so that
// left/top + width/height from scale() determine the position.
setStr(c,'margin','0');setStr(c,'right','auto');setStr(c,'bottom','auto');
var game=document.getElementById('game');
if(game){setStr(game,'position','fixed');setPx(game,'left',ox0);setPx(game,'top',oy0);setPx(game,'width',sw);setPx(game,'height',sh);}}
var tries=0;function tryScale(){var c=document.querySelector('canvas');if(c&&c.width>0&&c.height>0){scale();return}tries++;if(tries<30)setTimeout(tryScale,300)}
window.addEventListener('load',function(){setTimeout(tryScale,200);setTimeout(tryScale,800);setTimeout(tryScale,2000)});
window.addEventListener('resize',function(){setTimeout(scale,200)});
if(window.screen&&window.screen.orientation)window.screen.orientation.addEventListener('change',function(){setTimeout(scale,400)});
if(window.visualViewport){
  window.visualViewport.addEventListener('resize',function(){setTimeout(scale,100)});
  window.visualViewport.addEventListener('scroll',function(){setTimeout(scale,100)});
}
// Panel gamepad mengirim event ini saat display/kualitas berubah:
// re-scale langsung (tanpa menunggu interval 500ms, tanpa reload).
window.addEventListener('tcoaal-display-changed',function(){setTimeout(scale,50)});
window.addEventListener('tcoaal-quality-changed',function(){readQuality();setTimeout(scale,50)});
setInterval(function(){scale();},500);
function onReady(){var c=document.querySelector('canvas');if(c&&c.width>0&&c.height>0)scale();var obs=new MutationObserver(function(){var c2=document.querySelector('canvas');if(c2&&c2.width>0&&c2.height>0){scale();obs.disconnect()}});obs.observe(document.body||document.documentElement,{childList:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady);else onReady();
})();
