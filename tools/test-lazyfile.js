// Regression test for the patched Emscripten lazy-file reader in js/libzim-wasm.js:
//   - sizes above 2 GiB are not truncated (no `|0`)
//   - the 1 MiB chunk cache is bounded (LRU) and re-reads evicted chunks correctly
//   - Range responses are validated (206 length, 200 full body, ignored-Range error)
// Run:  node tools/test-lazyfile.js
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'libzim-wasm.js'), 'utf8');
const a = src.indexOf('function LazyUint8Array(){');
const b = src.indexOf('if(typeof XMLHttpRequest!="undefined"){if(!ENVIRONMENT_IS_WORKER)', a);
assert(a > 0 && b > a, 'lazy-file block not found (libzim-wasm.js layout changed)');
const block = src.slice(a, b);

function makeLazy(opts) {
  const requests = [];
  class XHR {
    open(m, u) { this.m = m; }
    setRequestHeader(k, v) { this.range = v; }
    overrideMimeType() {}
    send() {
      requests.push(this.range);
      const r = opts.server(this.range);
      this.status = r.status;
      this.response = r.body.buffer.slice(r.body.byteOffset, r.body.byteOffset + r.body.length);
    }
    getResponseHeader() { return null; }
  }
  const factory = new Function('self', 'XMLHttpRequest', 'url', 'out', 'intArrayFromString',
    block + '; return LazyUint8Array;');
  const L = factory({ __zimSize: opts.size, __zimChunkBudget: opts.budget }, XHR, 'http://x/y.zim', () => {}, () => []);
  const lz = new L();
  lz.cacheLength();
  return { lz, requests };
}

const MiB = 1048576;
const rangeOf = (h) => { const m = /bytes=(\d+)-(\d+)/.exec(h); return [Number(m[1]), Number(m[2])]; };
const honest = (h) => { const [f, t] = rangeOf(h); return { status: 206, body: new Uint8Array(t - f + 1).fill(f / MiB) }; };

// 1. big sizes are preserved
for (const size of [2 * 1024 * MiB, 3 * 1024 * MiB + 5, 5 * 1024 * MiB]) {
  const { lz } = makeLazy({ size, budget: 4 * MiB, server: honest });
  assert.strictEqual(lz._length, size, 'size truncated: ' + size);
}

// 2. bounded cache + correct re-read after eviction
{
  const { lz, requests } = makeLazy({ size: 100 * MiB, budget: 4 * MiB, server: honest });
  for (let i = 0; i < 50; i++) assert.strictEqual(lz.getter(i)[0], i);
  assert(lz.chunks.filter((c) => c !== undefined).length <= 4, 'cache exceeded budget');
  assert.strictEqual(lz.getter(0)[0], 0);          // evicted chunk is re-fetched correctly
  assert.strictEqual(requests.length, 51);
}

// 3. last chunk (short) and Range validation
{
  const size = 2 * MiB + 10;
  const { lz } = makeLazy({ size, budget: 4 * MiB, server: honest });
  assert.strictEqual(lz.getter(2).length, 10);
  const bad = makeLazy({ size, budget: 4 * MiB, server: (h) => ({ status: 206, body: new Uint8Array(5) }) });
  assert.throws(() => bad.lz.getter(0), /short\/invalid range/);
  const full = new Uint8Array(size); full[MiB] = 7;
  const ok200 = makeLazy({ size, budget: 4 * MiB, server: () => ({ status: 200, body: full }) });
  assert.strictEqual(ok200.lz.getter(1)[0], 7);     // full body sliced to the requested chunk
  const ign = makeLazy({ size, budget: 4 * MiB, server: () => ({ status: 200, body: new Uint8Array(3) }) });
  assert.throws(() => ign.lz.getter(0), /ignored Range/);
}
console.log('lazy-file tests passed');
