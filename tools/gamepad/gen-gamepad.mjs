// Generate virtual-gamepad.js from gp12-core.mjs (single source of truth).
// Usage:
//   node gen-gamepad.mjs --game coffin --version 20 [--out virtual-gamepad.js]
//   --game: coffin | summer (see GP8_CONFIGS in gp12-core.mjs)
//   --version: integer >= 0, baked into the APK as GP8_VERSION and shown
//     in the gp-boot diagnostic marker ('GP v<version> OK').
//   --out: output path (default: virtual-gamepad.js in the current folder).
// The output is a pure-ASCII IIFE; run `node --check` on it before use
// (this script does that automatically).
// The file shipped in the repo (shell/www/virtual-gamepad.js, v20) must be
// byte-identical to the output of:
//   node gen-gamepad.mjs --game coffin --version 20
// (SHA256 2C316B0A6DF571DA16A4195DF72BC4B033FD482D054A5D4849CA3432AE2BB8F9).
// If it is not, the shipped file was hand-edited or generated with a
// different core — do not ship it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildGameScript, GP8_CONFIGS } from './gp12-core.mjs';

const argv = process.argv.slice(2);
const getOpt = (name, def) => {
  const eq = argv.find((a) => a.startsWith(name + '='));
  if (eq) return eq.slice(name.length + 1);
  const i = argv.indexOf(name);
  return (i >= 0 && argv[i + 1]) ? argv[i + 1] : def;
};
const game = getOpt('--game', 'coffin');
if (!GP8_CONFIGS[game]) {
  console.error('FAIL: --game must be coffin or summer');
  process.exit(1);
}
const version = Number(getOpt('--version', '20'));
if (!Number.isInteger(version) || version < 0) {
  console.error('FAIL: --version must be an integer >= 0');
  process.exit(1);
}
const out = getOpt('--out', 'virtual-gamepad.js');
const cfg = { ...GP8_CONFIGS[game], version };
const iife = buildGameScript(cfg);
if (/[^\x00-\x7F]/.test(iife)) {
  console.error('FAIL: generated IIFE contains non-ASCII characters');
  process.exit(1);
}
fs.writeFileSync(out, iife, 'utf8');
try {
  execFileSync(process.execPath, ['--check', out], { stdio: 'pipe' });
} catch (e) {
  console.error('FAIL: node --check failed on generated file:', String(e.stderr || e.message).slice(0, 1000));
  process.exit(1);
}
console.log(`generated ${out} (game=${game} version=${version}, ${iife.length} byte)`);
console.log('node --check: OK');
