# Gates for virtual-gamepad.js

Two runtime gates that every generated gamepad file must pass before it
is shipped (see `../gamepad/README.md`). They run the gamepad in a real
DOM and assert the overlay actually works — checking strings alone is
not enough (that lesson cost builds 11–14 their overlay).

- `jsdom-gate.mjs` — the primary gate: real DOM (jsdom), a local HTTP
  server, a minimal game stub (`SceneManager._scene = Scene_Title`,
  `DataManager`, `Input`, title window). Usage:

```
node jsdom-gate.mjs <file-vg.js> [--mobile-init <path>] [--fetch reject|v17|v18]
```

- `smoke-dom.mjs` — the second layer: minimal DOM harness without
  jsdom. Usage:

```
node smoke-dom.mjs <file.js> [--ready loading|complete] [--fetch reject|v17|v18]
```

`--fetch reject` simulates offline; `v17`/`v18` simulate a remote
version file with that version number (older / same / newer than the
`GP8_VERSION` baked into the file). The gamepad makes no network
requests of its own, so in EVERY mode the gates assert that no fetch
call happens and no banner appears — the stub only proves the gamepad
never phones home, even when a newer version is served.

## Setup

```
cd tools/gates
npm install
```

This installs `jsdom` (see `package.json`). Node 24 is required.
