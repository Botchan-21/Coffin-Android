# Gamepad generator

The touch controls (D-pad / joystick, A / B, menu, gear panel, EN/ID
toggle, "Ported by Botchan21" credit) are a single
self-contained script, `shell/www/virtual-gamepad.js`. It is **generated**,
not hand-written. The single source of truth is `gp12-core.mjs`:

- `gp12-core.mjs` — the gamepad core: `buildGameScript(cfg)` returns a
  pure-ASCII IIFE. It contains the whole overlay (DOM, CSS, input
  handling, settings, language dictionaries, audio
  diagnostics). `GP8_CONFIGS` holds the per-game configuration
  (`coffin` and `summer`).
- `gen-gamepad.mjs` — the generator. Run it to reproduce the shipped file:

```
cd tools/gamepad
node gen-gamepad.mjs --game coffin --version 20 --out virtual-gamepad.js
```

The output must be byte-identical to `shell/www/virtual-gamepad.js`
(SHA256 `2C316B0A6DF571DA16A4195DF72BC4B033FD482D054A5D4849CA3432AE2BB8F9`
for v20). If it is not, the shipped file was hand-edited or generated
with a different core — do not ship it.

## Versioning

`--version` is baked into the file as `GP8_VERSION` and shown in the
`gp-boot` diagnostic marker (`GP v<version> OK`). It is the **shell
build number**, not the game version. Bump it for every shell release
and keep it in sync with `MainActivity.SHELL_VERSION`. The gamepad
makes no network requests of its own.

## Gates

Every generated file must pass the gates in `../gates/` before it is
shipped (see `../gates/README.md`): `jsdom-gate.mjs` (real DOM) and
`smoke-dom.mjs` (minimal DOM harness), each with `--fetch reject`,
`v17` and `v18`. The gates are the reason a one-line DOM mistake
(`insertBefore` on a node that is not a child yet) can never again
ship silently — it threw in a real DOM and killed the whole overlay
in builds 11–14.
