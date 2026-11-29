// Runs the REAL libzim WASM dispatcher (js/libzim-wasm.js) under Node against a tiny ZIM and checks:
//   - content bytes/MIME are correct and the returned buffer is an independent, transferred ArrayBuffer
//   - Embind handles are released: WASM heap does not grow over repeated reads/searches (T05)
//   - redirects, missing entries, structured errors, search/suggest results (Hebrew)
// Usage:  python tools/make-test-zim.py <dir>/t.zim && node tools/test-worker.js <dir>/t.zim
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const zim = process.argv[2];
if (!zim || !fs.existsSync(zim)) { console.log('test-worker: no ZIM given, skipped'); process.exit(0); }
const R = path.join(__dirname, '..', 'js');
let js = fs.readFileSync(path.join(R, 'libzim-wasm.js'), 'utf8');
const needle = 'Module={};Module["onRuntimeInitialized"]=';
assert(js.includes(needle), 'init needle missing');
js = js.replace(needle, 'Module={wasmBinary:self.__wb,locateFile:function(p){return p;}};Module["onRuntimeInitialized"]=');
global.__dirname = __dirname; global.self = global; global.require = require;
let handler = null;
global.addEventListener = (t, f) => { if (t === 'message') handler = f; };
global.__wb = new Uint8Array(fs.readFileSync(path.join(R, 'libzim-wasm.wasm')));
const quiet = ['log', 'debug', 'warn'].map((k) => [k, console[k]]);
const mute = () => quiet.forEach(([k]) => { console[k] = () => {}; });
const unmute = () => quiet.forEach(([k, f]) => { console[k] = f; });
mute();
(0, eval)(js);
function call(data) { return new Promise((res) => { handler({ data, ports: [{ postMessage: (m, t) => res({ m, t: t || [] }) }] }); }); }

(async () => {
  const abs = path.resolve(zim);
  const dir = path.dirname(abs).split(path.sep).join('/') + '/';
  await call({ action: 'init', files: [{ name: path.basename(abs), readMode: 'electron', path: dir }], wasmBinary: global.__wb });
  const M = global.Module;

  // content + transfer
  let r = await call({ action: 'getEntryByPath', path: 'i.png', follow: true });
  assert.strictEqual(r.m.mimetype, 'image/png');
  assert.strictEqual(r.m.content.length, 100000);
  assert(r.m.content.every((b) => b === 0x78), 'content bytes');
  assert.strictEqual(r.t.length, 1, 'buffer must be transferred');
  assert(r.t[0] === r.m.content.buffer && r.t[0] !== M.HEAPU8.buffer, 'transferred buffer must be independent of the WASM heap');
  r = await call({ action: 'getEntryByPath', path: 'Home', follow: true });
  assert(/text\/html/.test(r.m.mimetype) && r.m.content.length > 0);
  r = await call({ action: 'getEntryByPath', path: 'R', follow: false });
  assert(r.m.isRedirect && r.m.redirectPath === 'Home');
  r = await call({ action: 'getEntryByPath', path: 'R', follow: true });
  assert(/text\/html/.test(r.m.mimetype));
  r = await call({ action: 'getEntryByPath', path: 'nope', follow: true });
  assert.strictEqual(r.m.mimetype, 'unknown');
  r = await call({ action: 'nonexistentAction' });
  assert(r.m.__workerError && /action_unavailable/.test(r.m.__workerError));

  // search / suggest
  r = await call({ action: 'searchWithSnippets', text: 'שלום', numResults: 5 });
  assert(r.m.results.length > 0 && /<b>שלום<\/b>/.test(r.m.results[0].snippet), 'snippet');
  r = await call({ action: 'search', text: 'שלום', numResults: 5 });
  assert(r.m.results.length > 0);
  r = await call({ action: 'suggest', text: 'דף', numResults: 5 });
  assert(r.m.suggestions.length === 5);

  // handle release: the heap must stay flat across many repeated operations
  const round = async () => {
    for (let i = 0; i < 400; i++) {
      await call({ action: 'getEntryByPath', path: 'i.png', follow: true });
      await call({ action: 'getEntryByPath', path: 'R', follow: false });
      if (i % 4 === 0) {
        await call({ action: 'searchWithSnippets', text: 'שלום', numResults: 20 });
        await call({ action: 'search', text: 'שלום', numResults: 20 });
        await call({ action: 'suggest', text: 'דף', numResults: 20 });
      }
    }
  };
  await round();                                   // warm-up
  const h0 = M.HEAPU8.length;
  await round();
  await round();
  const h1 = M.HEAPU8.length;
  unmute();
  assert(h1 - h0 <= 8 * 1048576, 'WASM heap grew by ' + (h1 - h0) + ' bytes over repeated calls — Embind handles leak');
  console.log('worker tests passed (heap ' + h0 + ' -> ' + h1 + ')');
  process.exit(0);
})().catch((e) => { unmute(); console.error(e); process.exit(1); });
