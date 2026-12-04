// Tes launcher portrait (mockup "Rak cerita" sebagai source of truth)
// untuk shell/www/index.html + loader.js. Jalankan dari tools/gates/:
//   node test-launcher.mjs
// Menguji dengan mock window.CoffinShell: bahasa ID/EN, tombol utama
// pick-vs-play, poster fanart (2 art bawaan), preview save, modal
// pengingat ekspor, debug toggle, progress install.
// BUKAN pengganti uji di HP (orientasi portrait/landscape nyata,
// WebView, dan tampilan poster harus dicek di perangkat — lihat
// LAUNCHER.md).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/coffin-v22/tools/gates/smoke-dom.mjs');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync('/home/hatch/workspace/coffin-v22/shell/www/index.html', 'utf8');
const code = fs.readFileSync('/home/hatch/workspace/coffin-v22/shell/www/loader.js', 'utf8');
const dom = new JSDOM(html, { url: 'https://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const w = dom.window;
const d = w.document;

let status = { installed: false, shellVersion: 22, debug: false, freeBytes: 5e9, requiredBytesEstimate: 1200000000 };
const calls = [];
w.CoffinShell = {
  getStatus: () => JSON.stringify(status),
  pickZip: () => calls.push('pickZip'),
  playGame: () => calls.push('playGame'),
  resetGame: () => calls.push('resetGame'),
  exportSavesToFile: () => calls.push('export'),
  importSavesFromFile: () => calls.push('importPick'),
  importSaves: () => '{}',
  isDebug: () => status.debug,
  setDebug: (v) => { status.debug = !!v; calls.push('setDebug:' + v); },
  setUiLang: (l) => calls.push('setUiLang:' + l),
};
w.localStorage.setItem('tcoaal-lang', 'id');
w.eval(code);

let pass = 0, fail = 0;
const chk = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};
const txt = (id) => (d.getElementById(id) || {}).textContent || '';
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

// 1. Boot (belum ada game, bahasa id)
chk('judul mockup "Rak cerita"', txt('art-name') !== '' && d.querySelector('[data-t="title"]').textContent === 'Rak cerita');
chk('tombol utama "Pilih file ZIP"', txt('zip') === 'Pilih file ZIP');
chk('status game "Belum ada game terpasang."', txt('gs') === 'Belum ada game terpasang.');
chk('status save "Tidak ada save di HP ini."', txt('save-info') === 'Tidak ada save di HP ini.');
chk('ruang kosong statis/terhitung tampil', txt('space-info').length > 10, txt('space-info'));
chk('tombol hapus game tersembunyi saat belum ada game', d.getElementById('btn-remove').style.display === 'none');
chk('poster default art TV', d.getElementById('img').getAttribute('src') === 'art/art-tv.jpg');
chk('label fanart "Pasang fanart", bukan "Pilih file ZIP"', d.querySelector('.pick span').textContent === 'Pasang fanart', d.querySelector('.pick span').textContent);
chk('bahasa id aktif (aria-pressed)', d.querySelector('[data-l="id"]').getAttribute('aria-pressed') === 'true');

// 1b. Putar otomatis aktif saat boot (8 detik, berhenti saat disentuh)
chk('autoplay aktif saat boot', w.__launcher22test.isAutoplayOn());

// 2. Ganti bahasa ke EN
click(d.querySelector('[data-l="en"]'));
chk('judul EN "Story shelf"', d.querySelector('[data-t="title"]').textContent === 'Story shelf');
chk('tombol utama EN "Pick ZIP file"', txt('zip') === 'Pick ZIP file');
chk('label fanart EN "Pick art"', d.querySelector('.pick span').textContent === 'Pick art', d.querySelector('.pick span').textContent);
chk('aria-pressed pindah ke EN', d.querySelector('[data-l="en"]').getAttribute('aria-pressed') === 'true');
click(d.querySelector('[data-l="id"]'));
chk('kembali ke ID', txt('zip') === 'Pilih file ZIP');

// 3. Poster: ketuk -> ganti art, ketuk lagi -> kembali
click(d.getElementById('poster'));
chk('poster ketuk 1 -> art portraits', d.getElementById('img').getAttribute('src') === 'art/art-portraits.jpg');
chk('nama art portraits tampil', txt('art-name') === 'Potret — Andrew & Ashley', txt('art-name'));
click(d.getElementById('poster'));
chk('poster ketuk 2 -> kembali art TV', d.getElementById('img').getAttribute('src') === 'art/art-tv.jpg');
chk('nama art TV tampil', txt('art-name') === 'TV — Andy & Leyley', txt('art-name'));
// Transisi sobekan kertas: ketuk -> 2 potong art lama, lalu hilang
click(d.getElementById('poster'));
const pieces = d.querySelectorAll('.tear-piece');
chk('sobekan: 2 potong art lama muncul', pieces.length === 2, 'pieces=' + pieces.length);
chk('sobekan: potongan berisi art lama (TV)', pieces.length === 2
  && pieces[0].querySelector('img').getAttribute('src').includes('art-tv.jpg')
  && pieces[1].querySelector('img').getAttribute('src').includes('art-tv.jpg'));
chk('sobekan: art baru sudah di balik potongan', d.getElementById('img').getAttribute('src') === 'art/art-portraits.jpg');
await new Promise((r) => setTimeout(r, 900));
chk('sobekan: potongan dibersihkan setelah animasi', d.querySelectorAll('.tear-piece').length === 0);
click(d.getElementById('poster')); // kembali ke TV untuk tes berikutnya
await new Promise((r) => setTimeout(r, 900));
// Goyangan bingkai di akhir sobekan (750 ms + goyang 300 ms)
chk('bingkai bergoyang setelah sobekan', d.getElementById('poster').classList.contains('wobble'));
await new Promise((r) => setTimeout(r, 500));
chk('goyangan berhenti', !d.getElementById('poster').classList.contains('wobble'));
// Geser poster: kiri = art berikut, kanan = kembali; geser menghentikan autoplay
w.__launcher22test.startAutoplay();
chk('autoplay bisa dinyalakan lagi (untuk tes)', w.__launcher22test.isAutoplayOn());
const pe = (type, x, y) => { const e = new w.Event(type, { bubbles: true }); e.clientX = x; e.clientY = y; return e; };
const poster = d.getElementById('poster');
poster.dispatchEvent(pe('pointerdown', 200, 300));
poster.dispatchEvent(pe('pointerup', 120, 300));
chk('swipe kiri -> art portraits', d.getElementById('img').getAttribute('src') === 'art/art-portraits.jpg');
chk('swipe menghentikan autoplay', !w.__launcher22test.isAutoplayOn());
await new Promise((r) => setTimeout(r, 900));
poster.dispatchEvent(pe('pointerdown', 120, 300));
poster.dispatchEvent(pe('pointerup', 200, 300));
chk('swipe kanan -> kembali art TV', d.getElementById('img').getAttribute('src') === 'art/art-tv.jpg');
// Geser kecil (<50px) bukan swipe: tidak ganti art
poster.dispatchEvent(pe('pointerdown', 200, 300));
poster.dispatchEvent(pe('pointerup', 180, 300));
chk('geser kecil bukan swipe', d.getElementById('img').getAttribute('src') === 'art/art-tv.jpg');
// tones() di jsdom: canvas getContext null -> harus ditelan, bukan crash
let tonesOk = true;
try { d.getElementById('img').dispatchEvent(new w.Event('load')); } catch (e) { tonesOk = false; }
chk('img load tanpa canvas tidak crash (tones ditelan)', tonesOk);

// 4. Game terpasang -> tombol utama jadi "Mainkan", hapus game muncul
status = { installed: true, shellVersion: 22, debug: false, zipName: 'game.zip', zipSize: 535000000, gameFiles: 1234, gameVersion: 22, freeBytes: 5e9, requiredBytesEstimate: 1200000000 };
w.__shellError('refresh');
chk('status game terpasang tampil', txt('gs').includes('game.zip') && txt('gs').includes('1234'), txt('gs'));
chk('tombol utama jadi "Mainkan"', txt('zip') === 'Mainkan', txt('zip'));
chk('tombol hapus game muncul', d.getElementById('btn-remove').style.display === 'block');
click(d.getElementById('zip'));
chk('klik "Mainkan" memanggil playGame', calls.includes('playGame'));

// 5. Preview save: seed 1 slot, refresh, cek preview
w.localStorage.setItem('RPG File1', JSON.stringify({ playtime: 3661, mapId: 5, timestamp: 1764790000000 }));
w.__shellError('refresh');
chk('preview save: Slot 1 + playtime', txt('save-info').includes('Slot 1') && txt('save-info').includes('1j 01m'), txt('save-info'));

// 6. Pilih ZIP saat ada save -> modal pengingat ekspor muncul
calls.length = 0;
click(d.getElementById('zip')); // mode masih play -> playGame; paksa mode pick dulu
status.installed = false;
w.__shellError('refresh');
click(d.getElementById('zip'));
chk('modal pengingat ekspor muncul', d.getElementById('modal-overlay').style.display === 'flex');
chk('modal menyebut 1 slot save', txt('modal-text').includes('1'), txt('modal-text'));
const modalBtns = d.querySelectorAll('#modal-buttons button');
click(modalBtns[0]); // Lanjutkan
chk('"Lanjutkan" memanggil pickZip', calls.includes('pickZip'));
chk('modal tertutup setelah pilih', d.getElementById('modal-overlay').style.display === 'none');

// 7. Debug toggle
click(d.getElementById('btn-debug'));
chk('debug ON dipanggil', calls.some((c) => c === 'setDebug:true'));
chk('tombol debug jadi ON', txt('btn-debug').includes('ON'));

// 8. Progress install
w.__shellProgress(50, 'Memasang game...');
chk('progress bar 50%', d.getElementById('bar').style.width === '50%');
chk('pesan install tampil', txt('msg') === 'Memasang game...');
w.__shellError('Gagal');
chk('error menyembunyikan progress', d.getElementById('progress').style.display === 'none');

// 9. Panel panduan bisa dibuka
click(d.getElementById('btn-guide'));
chk('panel panduan terbuka', d.getElementById('guide-panel').style.display === 'block');
chk('isi panduan menyebut index.html', txt('guide-content').includes('index.html'));
click(d.getElementById('btn-guide-close'));
chk('panel panduan tertutup', d.getElementById('guide-panel').style.display === 'none');

// 10. Panel lapor masalah berisi diagnostik tanpa file game
click(d.getElementById('btn-report'));
const rep = d.getElementById('report-text').value;
chk('laporan berisi Shell 22', rep.includes('Shell: 22'), rep.slice(0, 120));
chk('laporan menegaskan tanpa file game', rep.includes('TIDAK berisi file game'));

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
