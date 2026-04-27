# Coquilleur V2

Coquilleur is now a browser-only shellcode assembler/disassembler. There is no
Flask server, no Python backend, and no server-side processing.

The app runs as a static Vite SPA and performs all work in the browser:

- Capstone WASM for disassembly.
- Keystone.js vendored from AlexAltea for assembly.
- Graphviz WASM for client-side CFG rendering.

## Run

```sh
npm install
npm run dev
```

Then open the URL printed by Vite.

## Build

```sh
npm run build
```

The static build is emitted to `dist/` and can be served by any static file
server.

## Test

```sh
npm run test
npx playwright test
```

If Playwright browsers are not installed locally yet:

```sh
npx playwright install chromium
```

## Notes

Keystone.js is vendored in `public/vendor/keystone.min.js` from
https://alexaltea.github.io/keystone.js/. That upstream build is an Emscripten
JavaScript/asm.js build, not a separate `.wasm` file. Capstone and Graphviz are
loaded as WebAssembly.
