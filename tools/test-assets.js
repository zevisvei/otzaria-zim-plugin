// Verifies the generated engine wrappers are in sync with their sources and that the
// init-handler patch point app.js relies on still exists (a mismatch must fail CI/build,
// not surface as an init timeout in the host).
// Run:  node tools/test-assets.js   (after tools/wrap-assets.ps1 / build.ps1 regenerated the files)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const js = path.join(__dirname, '..', 'js');
const lf = (s) => s.split('\r\n').join('\n');
const src = lf(fs.readFileSync(path.join(js, 'libzim-wasm.js'), 'utf8'));
const wasm = fs.readFileSync(path.join(js, 'libzim-wasm.wasm'));

const needle = 'Module={};Module["onRuntimeInitialized"]=';
assert(src.includes(needle), 'libzim-wasm.js: init-handler needle missing');
assert(fs.readFileSync(path.join(js, 'app.js'), 'utf8').includes(needle), 'app.js: needle differs from the one the build checks');

const ctx = { self: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(js, 'libzim-wasm-source.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(js, 'libzim-wasm-data.js'), 'utf8'), ctx);
assert.strictEqual(lf(ctx.self.__libzimWasmSource), src, 'libzim-wasm-source.js is out of date - run build.ps1 and commit');
assert(Buffer.from(ctx.self.__libzimWasmBase64, 'base64').equals(wasm), 'libzim-wasm-data.js does not match libzim-wasm.wasm - run build.ps1 and commit');

// the shipped package must not carry the raw engine files twice
const build = fs.readFileSync(path.join(__dirname, '..', 'build.ps1'), 'utf8');
assert(!/Copy-Item[^\n]*libzim-wasm\.(js|wasm)['"]/.test(build.replace(/libzim-wasm-(source|data)\.js/g, '')), 'build.ps1 must not package the raw libzim-wasm.js/.wasm');
console.log('asset tests passed');
