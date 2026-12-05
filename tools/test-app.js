// Deterministic regression tests for js/app.js, run in a Node vm with a stubbed DOM / Otzaria SDK and a
// fake libzim Worker (no browser, no archive needed):
//   - worker RPC priority queue: order, staleness drop, background cap, dispose/reject-all
//   - resource cache: one read + one Blob URL for N concurrent requests, byte budget, URL ownership,
//     pinned protection, shared in-flight job survives one cancelled consumer, archive-change reset
//   - Range reader: 206 validation, servers ignoring Range (no full download), 416, short answers
//   - SHA-256 (JS vs WebCrypto) and Hebrew matching helpers
//   - raw ZIM probes (_nm/_mp/_fp) on a real tiny ZIM when a path is given
// Run:  node tools/test-app.js [path/to/t.zim]
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const nodeCrypto = require('crypto');

const MiB = 1048576;
const tick = () => new Promise((r) => setImmediate(r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- sandbox ----------
function stub() {
  const p = new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'then') return undefined;
      if (k === 'length') return 0;
      if (k === Symbol.iterator) return function* () {};
      return p;
    },
    apply() { return p; },
    construct() { return p; },
    set() { return true; }
  });
  return p;
}

function boot(opts) {
  opts = opts || {};
  const created = [], revoked = [];
  class U extends URL {}
  U.createObjectURL = (b) => { const u = 'blob:test/' + (created.length + 1); created.push({ u, size: b.size }); return u; };
  U.revokeObjectURL = (u) => { revoked.push(u); };
  const sb = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    document: stub(), window: null, self: null,
    Otzaria: { call: async () => ({ success: true, data: null }), on() {}, off() {} },
    URL: U, Blob, TextDecoder, TextEncoder, MessageChannel, AbortController,
    setTimeout, clearTimeout, setInterval, clearInterval, Promise, Date, Math, JSON, Map, Set,
    Uint8Array, DataView, ArrayBuffer, Array, Object, Error, String, Number, RegExp, Symbol,
    atob, btoa, Worker: function () {}, NodeFilter: {}, getComputedStyle: () => stub(),
    fetch: opts.fetch, crypto: opts.crypto,
    __ZIM_TEST__: {}
  };
  sb.window = sb; sb.self = sb;
  sb.addEventListener = () => {};
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8'), sb, { filename: 'app.js' });
  return { api: sb.__ZIM_TEST__.api, created, revoked, sb };
}

function makeWorker() {
  const w = {
    log: [], held: [], hold: false, terminated: false,
    reply: (payload) => ({ content: new Uint8Array(100), mimetype: 'image/png', isRedirect: false }),
    postMessage(payload, transfer) {
      const port = transfer[transfer.length - 1];
      const job = { payload, respond: (m) => { try { port.postMessage(m); } catch (_) { /* closed */ } } };
      w.log.push(payload);
      if (w.hold) w.held.push(job); else job.respond(w.reply(payload));
    },
    releaseOne() { const j = w.held.shift(); if (j) j.respond(w.reply(j.payload)); },
    terminate() { w.terminated = true; }
  };
  return w;
}

const failures = [];
async function test(name, fn) {
  try { await fn(); console.log('  ok   ' + name); }
  catch (e) { failures.push(name); console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}

(async () => {
  // ---------------- RPC priority queue ----------------
  await test('queue: user-visible work jumps ahead of page/background work', async () => {
    const { api } = boot();
    const w = makeWorker(); w.hold = true; api.setWorker(w);
    const P = api.PRIO;
    const mk = (action, prio) => api.workerCall({ action }, null, { prio }).catch(() => {});
    const ps = [mk('bg1', P.BG), mk('page1', P.PAGE), mk('bg2', P.BG), mk('user1', P.USER), mk('nav1', P.NAV), mk('page2', P.PAGE)];
    await tick();
    assert.deepStrictEqual(w.log.map((x) => x.action), ['bg1', 'page1'], 'only MAX_INFLIGHT dispatched');
    assert.strictEqual(api.queueStats().queued, 4);
    w.releaseOne(); await tick(); await tick();
    assert.strictEqual(w.log[2].action, 'nav1');
    w.releaseOne(); await tick(); await tick();
    assert.strictEqual(w.log[3].action, 'user1');
    w.releaseOne(); await tick(); await tick();
    assert.strictEqual(w.log[4].action, 'page2');   // then the remaining page job, FIFO inside a priority
    while (w.held.length) { w.releaseOne(); await tick(); await tick(); }
    await Promise.all(ps);
    assert.strictEqual(api.queueStats().queued, 0);
    assert.strictEqual(api.queueStats().inflight, 0);
    api.disposeWorker(w);
  });

  await test('queue: stale jobs are dropped before they are sent', async () => {
    const { api } = boot();
    const w = makeWorker(); w.hold = true; api.setWorker(w);
    api.workerCall({ action: 'a' }).catch(() => {}); api.workerCall({ action: 'b' }).catch(() => {});
    let stale = false, err = null;
    const p = api.workerCall({ action: 'search' }, null, { prio: api.PRIO.USER, stale: () => stale }).catch((e) => { err = e; });
    await tick();
    stale = true;
    w.releaseOne(); await tick(); await tick();
    await p;
    assert(err && err.stale, 'rejected as stale');
    assert(!w.log.some((x) => x.action === 'search'), 'stale job never reached the worker');
    api.disposeWorker(w);
  });

  await test('queue: background backlog is capped (oldest dropped)', async () => {
    const { api } = boot();
    const w = makeWorker(); w.hold = true; api.setWorker(w);
    api.workerCall({ action: 'a' }).catch(() => {}); api.workerCall({ action: 'b' }).catch(() => {});
    const results = [];
    for (let i = 0; i < 100; i++) api.workerCall({ action: 'bg' + i }, null, { prio: api.PRIO.BG }).then(() => results.push('ok'), (e) => results.push(e.stale ? 'dropped' : 'err'));
    await tick();
    assert(api.queueStats().queued <= 64, 'queued=' + api.queueStats().queued);
    assert.strictEqual(results.filter((r) => r === 'dropped').length, 100 - 64);
    api.disposeWorker(w);
  });

  await test('dispose: terminates the worker and rejects every pending + queued call at once', async () => {
    const { api } = boot();
    const w = makeWorker(); w.hold = true; api.setWorker(w);
    const errs = [];
    for (let i = 0; i < 6; i++) api.workerCall({ action: 'x' + i }).catch((e) => errs.push(e.message));
    await tick();
    api.disposeWorker(w, 'Reset');
    await tick();
    assert.strictEqual(errs.length, 6);
    assert(errs.every((m) => m === 'Reset'));
    assert(w.terminated);
    assert.strictEqual(api.getWorker(), null);
    assert.strictEqual(JSON.stringify(api.queueStats()), JSON.stringify({ queued: 0, inflight: 0, maxInflight: 2 }));
  });

  await test('dispose: a stale worker never disposes a newer one', async () => {
    const { api } = boot();
    const oldW = makeWorker(), newW = makeWorker();
    api.setWorker(oldW); api.setWorker(newW);
    api.disposeWorker(oldW, 'late error of the old session');
    assert.strictEqual(api.getWorker(), newW);
    assert(!newW.terminated);
  });

  // ---------------- resource cache ----------------
  await test('cache: 100 concurrent requests -> one read, one Blob URL', async () => {
    const { api, created } = boot();
    const w = makeWorker(); api.setWorker(w);
    const urls = await Promise.all(Array.from({ length: 100 }, () => api.getBlobUrl('img/a.png')));
    assert.strictEqual(w.log.length, 1);
    assert.strictEqual(created.length, 1);
    assert(urls.every((u) => u === urls[0]));
    assert.strictEqual(api.blobStats().inflight, 0);
    const again = await api.getBlobUrl('img/a.png');                 // cache hit
    assert.strictEqual(again, urls[0]); assert.strictEqual(w.log.length, 1);
  });

  await test('cache: byte budget, URL ownership (created - revoked == live), pinned entries survive', async () => {
    const { api, created, revoked } = boot();
    const w = makeWorker(); api.setWorker(w);
    api.setBlobBudget(450);                                          // each resource is 100 bytes
    const coll = api.newCollector();
    await api.getBlobUrl('r0', undefined, coll);
    api.pin(coll);                                                   // r0 belongs to the shown page
    for (let i = 1; i < 40; i++) await api.getBlobUrl('r' + i);
    const st = api.blobStats();
    assert(st.bytes <= 450 + 100, 'bytes=' + st.bytes);
    assert.strictEqual(created.length - revoked.length, st.entries, 'every URL is either live or revoked');
    assert(!revoked.includes('blob:test/1'), 'pinned resource must not be revoked');
    const n = created.length;
    await api.getBlobUrl('r39');                                     // still cached
    assert.strictEqual(created.length, n);
    await api.getBlobUrl('r1');                                      // evicted earlier -> loaded again, correct
    assert.strictEqual(created.length, n + 1);
  });

  await test('cache: archive change revokes everything and a late reply creates no URL', async () => {
    const { api, created, revoked } = boot();
    const w = makeWorker(); api.setWorker(w);
    await api.getBlobUrl('a'); await api.getBlobUrl('b');
    w.hold = true;
    const late = api.getBlobUrl('c');
    await tick();
    api.clearBlobCache();                                            // archive switched while 'c' was in flight
    w.hold = false; w.releaseOne();
    assert.strictEqual(await late, null);
    assert.strictEqual(created.length, 2);
    assert.strictEqual(revoked.length, 2);
    assert.strictEqual(JSON.stringify(api.blobStats()), JSON.stringify({ entries: 0, bytes: 0, inflight: 0 }));
  });

  await test('cache: one cancelled consumer does not cancel a shared read; all-cancelled reads are dropped', async () => {
    const { api } = boot();
    const w = makeWorker(); w.hold = true; api.setWorker(w);
    api.workerCall({ action: 'a' }).catch(() => {}); api.workerCall({ action: 'b' }).catch(() => {});   // occupy both slots
    let sA = false, sB = false;
    const pa = api.getBlobUrl('shared', undefined, undefined, () => sA);
    const pb = api.getBlobUrl('shared', undefined, undefined, () => sB);
    const pc = api.getBlobUrl('solo', undefined, undefined, () => true);
    await tick();
    sA = true;                                                       // page A navigated away, page B still wants it
    w.hold = false; w.releaseOne(); w.releaseOne(); await tick(); await tick(); await tick();
    const [ua, ub, uc] = await Promise.all([pa, pb, pc]);
    assert(ua && ua === ub, 'shared read completed for the remaining consumer');
    assert.strictEqual(uc, null, 'read nobody wants anymore was dropped');
    assert(!w.log.some((x) => x.path === 'solo'));
    assert.strictEqual(w.log.filter((x) => x.path === 'shared').length, 1);
  });

  // ---------------- Range reader ----------------
  const FILE = 100 * MiB;
  function rangeFetch(mode, stats) {
    return async (url, init) => {
      const h = (init && init.headers && init.headers.Range) || '';
      const m = /bytes=(\d+)-(\d+)/.exec(h);
      const s = Number(m[1]), e = Number(m[2]);
      stats.calls = (stats.calls || 0) + 1;
      const mk = (from, to) => { const b = new Uint8Array(to - from + 1); b.fill(from & 255); return b; };
      if (mode === 'honest') {
        const end = Math.min(e, FILE - 1);
        return new Response(mk(s, end), { status: 206, headers: { 'Content-Range': 'bytes ' + s + '-' + end + '/' + FILE } });
      }
      if (mode === 'ignore') {                                      // 200 + the whole file, as a lazily produced stream
        let sent = 0;
        const stream = new ReadableStream({
          pull(c) { if (sent >= FILE) { c.close(); return; } const n = Math.min(MiB, FILE - sent); stats.pulled = (stats.pulled || 0) + n; c.enqueue(new Uint8Array(n)); sent += n; }
        });
        return new Response(stream, { status: 200 });
      }
      if (mode === 'short') return new Response(new Uint8Array(5), { status: 206 });
      if (mode === 'long') return new Response(new Uint8Array(e - s + 10), { status: 206 });
      if (mode === '416') return new Response('', { status: 416 });
      throw new Error('mode');
    };
  }

  await test('range: honest 206 is returned as-is, wrong/short/long/416 answers are errors', async () => {
    let st = {}; let { api } = boot({ fetch: rangeFetch('honest', st) });
    const o = { url: 'http://x/y.zim', size: FILE };
    const r = await api.rw(o, 3 * MiB, 3 * MiB + 15);
    assert.strictEqual(r.length, 16);
    const tail = await api.rw(o, FILE - 10, FILE - 1);              // exactly to EOF
    assert.strictEqual(tail.length, 10);
    for (const [mode, re] of [['short', /Range/], ['long', /Range/], ['416', /416/]]) {
      st = {}; ({ api } = boot({ fetch: rangeFetch(mode, st) }));
      await assert.rejects(() => api.rw({ url: 'http://x/y.zim', size: FILE }, 0, 99), re, mode);
    }
  });

  await test('range: a server that ignores Range is not downloaded in full', async () => {
    const st = {}; const { api } = boot({ fetch: rangeFetch('ignore', st) });
    const o = { url: 'http://x/y.zim', size: FILE };
    const r = await api.rw(o, 0, 1023);                             // header-sized read: served from the stream start
    assert.strictEqual(r.length, 1024);
    assert(st.pulled <= 2 * MiB, 'pulled ' + st.pulled + ' bytes for a 1 KiB read');
    assert.strictEqual(o.noRange, true);
    await assert.rejects(() => api.rw(o, FILE - MiB, FILE - 1), /Range/);   // would require the whole file -> clear error
    assert.strictEqual(await api.probeRange({ url: 'http://x/y.zim', size: FILE }), false);
  });

  await test('range: probe accepts an honest server', async () => {
    const { api } = boot({ fetch: rangeFetch('honest', {}) });
    assert.strictEqual(await api.probeRange({ url: 'http://x/y.zim', size: FILE }), true);
  });

  // ---------------- hashing + Hebrew helpers ----------------
  await test('sha: JS implementation and WebCrypto give the same hex as node', async () => {
    const data = nodeCrypto.randomBytes(300000);
    const want = nodeCrypto.createHash('sha256').update(data).digest('hex');
    const a = boot().api;                                           // no crypto -> JS fallback
    assert.strictEqual(a.h9(new Uint8Array(data)), want);
    assert.strictEqual(await a.sha(new Uint8Array(data)), want);
    const b = boot({ crypto: nodeCrypto.webcrypto }).api;           // WebCrypto path
    assert.strictEqual(await b.sha(new Uint8Array(data)), want);
  });

  await test('hebrew: folding, prefix letters, word ends, limit, acronym, final letters', async () => {
    const { api } = boot();
    const n = (s) => api.normHeb(s);
    assert.strictEqual(n('שָׁלוֹם'), 'שלומ');                       // niqqud dropped, final mem folded
    const j = (x) => JSON.stringify(x);
    assert.strictEqual(j(api.wordMatches(n('הדבר הזה'), n('דבר'))), j([1]));      // prefix letter ה allowed
    assert.strictEqual(j(api.wordMatches(n('שאינם'), n('שאין'))), j([]));          // must end at a word boundary
    assert.strictEqual(api.wordMatches('דבר דבר דבר', 'דבר').length, 3);
    assert.strictEqual(j(api.wordMatches('דבר דבר דבר', 'דבר', 1)), j([0]));
    assert.strictEqual(api.hebFinalize('סתומימ'), 'סתומים');
    assert.strictEqual(api.acronymVariant('רמבם'), 'רמב״ם');
    assert.strictEqual(api.acronymVariant('שלום עולם'), null);
    assert.deepStrictEqual(Array.from(api.prepareTerms('שָׁלוֹם א  דבר')), ['שלומ', 'דבר']);   // 1-letter terms dropped
    assert.strictEqual(api.resolvePath('../x/%D7%90.png', 'A/b/c'), 'A/x/א.png');
  });

  // ---------------- raw ZIM probes (real tiny ZIM) ----------------
  const zim = process.argv[2];
  if (zim && fs.existsSync(zim)) {
    await test('zim probes: _nm reads Name with minimal reads, _mp resolves the main page, fingerprint is stable', async () => {
      const { api } = boot();
      const buf = fs.readFileSync(zim);
      let reads = 0, bytes = 0;
      const file = { size: buf.length, slice(s, e) { reads++; bytes += e - s; return new Blob([buf.subarray(s, e)]); } };
      const o = { file };
      assert.strictEqual(await api.nm(o), 'testzim');
      assert((await api.mp(o)).url === 'Home');
      const f1 = await api.fp(o), f2 = await api.fp({ file });
      assert.strictEqual(f1, f2);
      const want = nodeCrypto.createHash('sha256').update(Buffer.concat([buf, Buffer.from(String(buf.length))])).digest('hex');
      assert.strictEqual(f1, want, 'fingerprint = sha256(file + size) for files <= 2 MiB');
      // after _fp the header comes from the in-memory block, not from new reads
      const before = reads;
      await api.mp(o);
      assert(reads - before <= 6, 'mp after fp re-read the header? reads=' + (reads - before));
    });
  } else {
    console.log('  skip zim probes (no ZIM path given)');
  }

  console.log(failures.length ? ('\n' + failures.length + ' test(s) FAILED: ' + failures.join('; ')) : '\napp tests passed');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
