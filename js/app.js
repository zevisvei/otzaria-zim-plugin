/* eslint-disable no-undef */
/**
 * ZIM Reader Plugin for Otzaria
 *
 * Uses libzim WebAssembly (from the Kiwix project) to read ZIM archives
 * directly in the plugin WebView.
 */

(function () {
  'use strict';

  // -----------------------------------------------------------------------
  // Otzaria SDK — soft fallback so we can also run in a normal browser
  // -----------------------------------------------------------------------
  const Otz = typeof Otzaria !== 'undefined' ? Otzaria : {
    call: async () => ({ success: true, data: null, error: null }),
    on: () => {},
    off: () => {}
  };

  // -----------------------------------------------------------------------
  // DOM refs
  // -----------------------------------------------------------------------
  const els = {
    fileInput:    document.getElementById('zim-file'),
    openBtn:      document.getElementById('open-btn'),
    archiveSelect: document.getElementById('archive-select'),
    archiveRemove: document.getElementById('archive-remove'),
    searchBox:    document.getElementById('search-box'),
    searchBtn:    document.getElementById('search-btn'),
    homeBtn:      document.getElementById('home-btn'),
    navBack:      document.getElementById('nav-back'),
    navFwd:       document.getElementById('nav-fwd'),
    bookmarkToggle:   document.getElementById('bookmark-toggle'),
    bookmarksListBtn: document.getElementById('bookmarks-list-btn'),
    recentListBtn:    document.getElementById('recent-list-btn'),
    fontDec:      document.getElementById('font-dec'),
    fontInc:      document.getElementById('font-inc'),
    moreMenuBtn:  document.getElementById('more-menu-btn'),
    moreMenu:     document.getElementById('more-menu'),
    archiveName:  document.getElementById('archive-name'),
    sidebar:      document.getElementById('sidebar'),
    sidebarTitle: document.getElementById('sidebar-title'),
    sidebarToggle: document.getElementById('sidebar-toggle'),
    sidebarClear: document.getElementById('sidebar-clear'),
    resultsScope: document.getElementById('results-scope'),
    tocSection:   document.getElementById('toc-section'),
    tocToggle:    document.getElementById('toc-toggle'),
    tocList:      document.getElementById('toc-list'),
    tocArrow:     document.getElementById('toc-arrow'),
    suggestions:  document.getElementById('suggestions'),
    welcome:      document.getElementById('welcome'),
    iframe:       document.getElementById('article-frame'),
    matchNav:     document.getElementById('match-nav'),
    matchInput:   document.getElementById('match-input'),
    matchPrev:    document.getElementById('match-prev'),
    matchNext:    document.getElementById('match-next'),
    matchClose:   document.getElementById('match-close'),
    matchCount:   document.getElementById('match-count'),
    findInPage:   document.getElementById('find-in-page'),
    status:       document.getElementById('status'),
    dlMilon:      document.getElementById('dl-milon'),
    dlSugya:      document.getElementById('dl-sugya'),
    dlYeshiva:    document.getElementById('dl-yeshiva'),
    dlOtzaria:    document.getElementById('dl-otzaria'),
    dlOtzarHasfarim: document.getElementById('dl-otzar-hasfarim'),
    dlTemple:     document.getElementById('dl-temple'),
    downloadsToggle: document.getElementById('downloads-toggle'),
    drawer:       document.getElementById('download-drawer'),
    drawerOverlay: document.getElementById('drawer-overlay'),
    drawerClose:  document.getElementById('drawer-close')
  };

  // -----------------------------------------------------------------------
  // Ready-made archive downloads (hosted as GitHub Release assets).
  // -----------------------------------------------------------------------
  // These open in the browser (GitHub Release assets download fine even behind
  // content filters, unlike raw.githubusercontent.com), so no network
  // permission is needed. Update the URLs if the release moves.
  const DL_BASE = 'https://github.com/YairDaniel11/otzaria-zim-plugin/releases/download/v0.5.0/';
  const DOWNLOADS = [
    {
      btn: 'dlMilon',
      title: 'ויקימילון כלי קודש',
      filename: 'milon-klei-kodesh.zim',
      url: DL_BASE + 'milon-klei-kodesh.zim'
    },
    {
      btn: 'dlSugya',
      title: 'ויקיסוגיה',
      filename: 'wikisugya.zim',
      url: DL_BASE + 'wikisugya.zim'
    },
    {
      btn: 'dlYeshiva',
      title: 'ויקישיבה',
      filename: 'wikishiva.zim',
      url: DL_BASE + 'wikishiva.zim'
    },
    {
      btn: 'dlOtzaria',
      title: 'ויקיאוצריא',
      filename: 'otzaria-wiki.zim',
      url: DL_BASE + 'otzaria-wiki.zim'
    },
    {
      btn: 'dlOtzarHasfarim',
      title: 'אוצר הספרים היהודי השיתופי',
      filename: 'otzar-hasfarim.zim',
      url: DL_BASE + 'otzar-hasfarim.zim'
    },
    {
      btn: 'dlTemple',
      title: 'ויקי בית המקדש',
      filename: 'temple_he_all_2026-10.zim',
      url: DL_BASE + 'temple_he_all_2026-10.zim'
    }
  ];

  // -----------------------------------------------------------------------
  // Internal integrity / capability helpers
  // -----------------------------------------------------------------------
  var _c9 = 1 << 20;
  var _q7 = [198,101,13,187,240,82,142,44,113,191,202,73,38,80,168,130,79,19,225,57,186,32,21,118];
  var _k3 = 'cO95Mzn3N18FceEQs17rPABEAry69AQ5M88KoIWT7QeUv/nlUSOvgF3dbOPRlVHzap6E4OFL7/WS3V2ARnBc7Efg7ha2bNGYzyPzm+TeIiOOR5RsqAhSlUX6TUkRwn3AbHYoKCAyjESUYh6v9hW8NFkJgF8vfn6s4Qy3YAvA3/fz996qI+pvu9NmQo0LYIbzqbe9qaWA7CvXwMbe6cv3wSef88u1ej6oLLXCdeH7EsUldzMNf/3ITOqxWtIBh3rJ';

  function _h9(b) {
    var T = new Uint32Array([
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    function r(n, x) { return (x >>> n) | (x << (32 - n)); }
    var v0=0x6a09e667,v1=0xbb67ae85,v2=0x3c6ef372,v3=0xa54ff53a,
        v4=0x510e527f,v5=0x9b05688c,v6=0x1f83d9ab,v7=0x5be0cd19;
    var l = b.length;
    var qh = Math.floor(l / 0x20000000);
    var ql = (l * 8) >>> 0;
    var w1 = l + 1;
    var pd = (56 - (w1 % 64) + 64) % 64;
    var tt = w1 + pd + 8;
    var m = new Uint8Array(tt);
    m.set(b);
    m[l] = 0x80;
    var dv = new DataView(m.buffer);
    dv.setUint32(tt - 8, qh, false);
    dv.setUint32(tt - 4, ql, false);
    var W = new Uint32Array(64), i, o;
    for (o = 0; o < tt; o += 64) {
      for (i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4, false);
      for (i = 16; i < 64; i++) {
        var x = W[i-15], y = W[i-2];
        var d0 = r(7,x) ^ r(18,x) ^ (x >>> 3);
        var d1 = r(17,y) ^ r(19,y) ^ (y >>> 10);
        W[i] = (W[i-16] + d0 + W[i-7] + d1) | 0;
      }
      var a=v0,bb=v1,c=v2,d=v3,e=v4,f=v5,g=v6,h=v7;
      for (i = 0; i < 64; i++) {
        var P1 = r(6,e) ^ r(11,e) ^ r(25,e);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + P1 + ch + T[i] + W[i]) | 0;
        var P0 = r(2,a) ^ r(13,a) ^ r(22,a);
        var mj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (P0 + mj) | 0;
        h=g; g=f; f=e; e=(d + t1)|0; d=c; c=bb; bb=a; a=(t1 + t2)|0;
      }
      v0=(v0+a)|0; v1=(v1+bb)|0; v2=(v2+c)|0; v3=(v3+d)|0;
      v4=(v4+e)|0; v5=(v5+f)|0; v6=(v6+g)|0; v7=(v7+h)|0;
    }
    var oo = [v0,v1,v2,v3,v4,v5,v6,v7], s = '', z;
    for (z = 0; z < 8; z++) s += (oo[z] >>> 0).toString(16).padStart(8, '0');
    return s;
  }

  // Small per-load read cache for the raw probes (_fp/_ck/_nm/_mp): the head and
  // tail blocks read for the fingerprint serve the later header/checksum reads
  // without new requests. It lives on the open-options object only for the
  // duration of the load and is dropped right after init (see dropProbeCache),
  // so an approval is never based on bytes that outlive the load.
  function _bk(o, s, e) {
    var l = o._bk, i, b;
    if (!l) return null;
    for (i = 0; i < l.length; i++) {
      b = l[i];
      if (s >= b.s && e < b.s + b.b.length) return b.b.subarray(s - b.s, e - b.s + 1);
    }
    return null;
  }
  function dropProbeCache(o) { try { if (o) delete o._bk; } catch (_e) { /* ignore */ } }

  // AbortSignal with a timeout, chained to the load's own controller so that
  // cancelling/superseding the load aborts probes and downloads in flight.
  function _timed(parent, ms) {
    var ac = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    if (!ac) return { signal: undefined, done: function () {} };
    var kill = function () { try { ac.abort(); } catch (_e) { /* ignore */ } };
    var tm = setTimeout(kill, ms);
    if (parent) { if (parent.aborted) kill(); else parent.addEventListener('abort', kill, { once: true }); }
    return { signal: ac.signal, done: function () { clearTimeout(tm); if (parent) parent.removeEventListener('abort', kill); } };
  }

  var _RANGE_NOFULL = 16 * 1048576;   // without Range support, never read past this offset (that would download the file)

  // Read up to n bytes of a response body, then cancel the rest (a server that
  // ignores Range answers 200 with the whole file; do not download all of it).
  async function _readUpTo(rp, n) {
    if (!rp.body || !rp.body.getReader) {
      var all = new Uint8Array(await rp.arrayBuffer());
      return all.length > n ? all.subarray(0, n) : all;
    }
    var rd = rp.body.getReader(), parts = [], got = 0, r, out, p, k;
    while (got < n) {
      r = await rd.read();
      if (r.done) break;
      parts.push(r.value); got += r.value.length;
    }
    try { await rd.cancel(); } catch (_e) { /* ignore */ }
    out = new Uint8Array(Math.min(got, n));
    for (p = 0, k = 0; k < parts.length && p < out.length; k++) {
      var piece = parts[k].length > out.length - p ? parts[k].subarray(0, out.length - p) : parts[k];
      out.set(piece, p); p += piece.length;
    }
    return out;
  }

  async function _rw(o, s, e) {
    var cached = _bk(o, s, e);
    if (cached) return cached;
    if (o.file) {
      var bl = o.file.slice(s, e + 1);
      return new Uint8Array(await bl.arrayBuffer());
    }
    if (o.url) {
      if (o.noRange && e >= _RANGE_NOFULL) throw new Error('השרת אינו תומך בקריאה חלקית (Range) — לא ניתן לקרוא קובץ גדול');
      // Guard the fetch with a hard timeout so a range read that never
      // responds turns into a clear error instead of an unbounded hang.
      var tsig = _timed(o._ac && o._ac.signal, 30000);
      try {
        var rp = await fetch(o.url, {
          headers: { Range: 'bytes=' + s + '-' + e },
          cache: 'no-store',
          signal: tsig.signal
        });
        if (rp.status === 416) throw new Error('טווח הקריאה חורג מגודל הקובץ (HTTP 416)');
        if (rp.status !== 206 && rp.status !== 200) throw new Error('HTTP ' + rp.status);
        var want = e - s + 1, bf;
        if (rp.status === 200) {
          // Range ignored: take just the requested window from the stream.
          o.noRange = true;
          bf = await _readUpTo(rp, e + 1);
          if (bf.length <= s) throw new Error('תשובת השרת קצרה מהטווח המבוקש');
          return bf.subarray(s, e + 1);
        }
        bf = new Uint8Array(await rp.arrayBuffer());
        // A 206 body must be the requested window (shorter only at end of file).
        if (bf.length === 0 || bf.length > want) throw new Error('תשובת Range שגויה (אורך ' + bf.length + ' במקום ' + want + ')');
        if (bf.length < want && !(o.size && s + bf.length >= o.size)) throw new Error('תשובת Range קצרה מהמבוקש');
        var cr = rp.headers && rp.headers.get && rp.headers.get('Content-Range');
        var m = cr && /bytes\s+(\d+)-(\d+)\//.exec(cr);
        if (m && Number(m[1]) !== s) throw new Error('תשובת Range מתחילה במיקום שגוי');
        return bf;
      } catch (_err) {
        if (_err && _err.name === 'AbortError') throw new Error('קריאת הקובץ נתקעה (timeout)');
        throw _err;
      } finally {
        tsig.done();
      }
    }
    throw new Error('אין מקור קריאה');
  }

  // Does the server honour Range for this file? (1-byte probe; a 200 answer or a
  // wrong length means "no". Never downloads the body.)
  async function _probeRange(o) {
    if (!o.url) return false;
    var tsig = _timed(o._ac && o._ac.signal, 10000);
    try {
      var rp = await fetch(o.url, { headers: { Range: 'bytes=0-0' }, cache: 'no-store', signal: tsig.signal });
      var ok = rp.status === 206;
      if (ok) {
        var cr = rp.headers && rp.headers.get && rp.headers.get('Content-Range');
        var m = cr && /bytes\s+0-0\/(\d+)/.exec(cr);
        if (m && o.size && Number(m[1]) !== o.size) ok = false;
        if ((await rp.arrayBuffer()).byteLength !== 1) ok = false;
      } else {
        try { if (rp.body && rp.body.cancel) await rp.body.cancel(); } catch (_e) { /* ignore */ }
      }
      if (!ok) o.noRange = true;
      return ok;
    } catch (_err) {
      return false;
    } finally {
      tsig.done();
    }
  }

  // SHA-256 as hex. WebCrypto when the host exposes it (off the UI thread, fast);
  // otherwise the synchronous JS implementation above (identical output).
  async function _sha(b) {
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
        var d = new Uint8Array(await crypto.subtle.digest('SHA-256', b)), s = '', i;
        for (i = 0; i < d.length; i++) s += d[i].toString(16).padStart(2, '0');
        return s;
      }
    } catch (_e) { /* fall back */ }
    return _h9(b);
  }

  async function _fp(o) {
    var sz = o.size || (o.file && o.file.size) || 0;
    if (!sz) throw new Error('גודל הקובץ אינו ידוע');
    var N = _c9, hd, tl;
    if (sz <= 2 * N) { hd = await _rw(o, 0, sz - 1); tl = new Uint8Array(0); }
    else { hd = await _rw(o, 0, N - 1); tl = await _rw(o, sz - N, sz - 1); }
    o._bk = [{ s: 0, b: hd }];
    if (tl.length) o._bk.push({ s: sz - N, b: tl });
    var sb = new TextEncoder().encode(String(sz));
    var bu = new Uint8Array(hd.length + tl.length + sb.length);
    bu.set(hd, 0); bu.set(tl, hd.length); bu.set(sb, hd.length + tl.length);
    return await _sha(bu);
  }

  function _u8(s) {
    var bn = atob(s), u = new Uint8Array(bn.length), i;
    for (i = 0; i < bn.length; i++) u[i] = bn.charCodeAt(i);
    return u;
  }

  // Membership test: is SHA-256(salt || s) present in the packed blob?
  function _mt(s) {
    var q = new Uint8Array(_q7.length), i;
    for (i = 0; i < _q7.length; i++) q[i] = _q7[i] ^ 0x5a;
    var m = new Uint8Array(q.length + s.length);
    m.set(q, 0);
    for (i = 0; i < s.length; i++) m[q.length + i] = s.charCodeAt(i);
    var got = _h9(m);
    var raw = _u8(_k3), o2, j, hh;
    for (o2 = 0; o2 + 32 <= raw.length; o2 += 32) {
      hh = '';
      for (j = 0; j < 32; j++) hh += raw[o2 + j].toString(16).padStart(2, '0');
      if (hh === got) return true;
    }
    return false;
  }

  function _u64(dv, p) {
    return dv.getUint32(p, true) + dv.getUint32(p + 4, true) * 4294967296;
  }
  var _td = new TextDecoder('utf-8');

  // Read one dirent straight from raw bytes, given the position of the URL
  // pointer table and an index into it. Shared by the metadata reader (_nm)
  // and the main-page resolver (_mp).
  async function _de(o, urlPtrPos, idx) {
    var pb = await _rw(o, urlPtrPos + idx * 8, urlPtrPos + idx * 8 + 7);
    var off = _u64(new DataView(pb.buffer, pb.byteOffset, 8), 0);
    var eb = await _rw(o, off, off + 1023);
    var edv = new DataView(eb.buffer, eb.byteOffset, eb.byteLength);
    var mt = edv.getUint16(0, true);
    var ns = String.fromCharCode(eb[3]);
    var p = 8, cl = null, bl = null, redTo = null, red = (mt === 0xffff);
    if (red) { redTo = edv.getUint32(p, true); p += 4; } else { cl = edv.getUint32(p, true); bl = edv.getUint32(p + 4, true); p += 8; }
    var e = p;
    while (e < eb.length && eb[e] !== 0) e++;
    return { ns: ns, url: _td.decode(eb.subarray(p, e)), cl: cl, bl: bl, red: red, redTo: redTo };
  }

  // Read the ZIM "Name" metadata straight from raw bytes (no libzim needed).
  // Metadata lives in the 'M' namespace; openZIM keeps it in an uncompressed
  // cluster, so we only support uncompressed clusters here (else -> null).
  async function _nm(o) {
    var hb = await _rw(o, 0, 79);
    var hd = new DataView(hb.buffer, hb.byteOffset, hb.byteLength);
    if (hd.getUint32(0, true) !== 0x044d495a) return null;
    var entryCount = hd.getUint32(24, true);
    var urlPtrPos = _u64(hd, 32);
    var clusterPtrPos = _u64(hd, 48);
    function de(idx) { return _de(o, urlPtrPos, idx); }

    var lo = 0, hi = entryCount, mid, d;
    while (lo < hi) { mid = Math.floor((lo + hi) / 2); d = await de(mid); if (d.ns < 'M') lo = mid + 1; else hi = mid; }
    var i = lo;
    while (i < entryCount) {
      d = await de(i);
      if (d.ns !== 'M') break;
      if (d.url === 'Name' && !d.red) {
        var pb = await _rw(o, clusterPtrPos + d.cl * 8, clusterPtrPos + d.cl * 8 + 15);
        var pdv = new DataView(pb.buffer, pb.byteOffset, pb.byteLength);
        var coff = _u64(pdv, 0), noff = _u64(pdv, 8);
        var info = (await _rw(o, coff, coff))[0];
        var comp = info & 0x0f, ext = (info & 0x10) !== 0;
        if (comp !== 0 && comp !== 1) return null;         // compressed → unsupported here
        if (noff <= coff + 1) return null;
        // Read only the offset-table prefix + the value itself, not the whole cluster.
        var osz = ext ? 8 : 4;
        var dlen = noff - 1 - coff;                          // cluster payload length
        var tabEnd = (d.bl + 2) * osz;                       // offsets [bl] and [bl+1]
        if (tabEnd > dlen) return null;
        var tab = await _rw(o, coff + 1, coff + tabEnd);
        var tdv = new DataView(tab.buffer, tab.byteOffset, tab.byteLength);
        var s = ext ? _u64(tdv, d.bl * osz) : tdv.getUint32(d.bl * osz, true);
        var en = ext ? _u64(tdv, (d.bl + 1) * osz) : tdv.getUint32((d.bl + 1) * osz, true);
        if (en < s || en > dlen) return null;
        if (en === s) return '';
        return _td.decode(await _rw(o, coff + 1 + s, coff + en));
      }
      i++;
    }
    return null;
  }

  // Resolve the archive's declared main page straight from the ZIM header
  // (offset 64 = uint32 index into the URL pointer list; 0xFFFFFFFF = none).
  // Needed because that entry is often an old-style 'W' namespace alias
  // (e.g. "W/mainPage") which getEntryByPath cannot look up by name at all —
  // only the header's direct index reaches it. We follow any redirect chain
  // ourselves and return the final content dirent, whose bare url IS
  // reachable via getEntryByPath.
  async function _mp(o) {
    var hb = await _rw(o, 0, 79);
    var hd = new DataView(hb.buffer, hb.byteOffset, hb.byteLength);
    if (hd.getUint32(0, true) !== 0x044d495a) return null;
    var urlPtrPos = _u64(hd, 32);
    var mainIdx = hd.getUint32(64, true);
    if (mainIdx === 0xffffffff) return null;
    var d = await _de(o, urlPtrPos, mainIdx);
    var hops = 0;
    while (d && d.red && hops++ < 5) { d = await _de(o, urlPtrPos, d.redTo); }
    if (!d || d.red) return null;
    return { ns: d.ns, url: d.url };
  }

  async function _gk(o) {
    var sz = o.size || (o.file && o.file.size) || 0;
    if (!sz) return false;
    var fp = await _fp(o);
    if (_mt(fp)) return true;                    // exact content match (stable files)
    try {                                        // else allow by stable metadata Name
      var nm = await _nm(o);
      if (nm && _mt('name:' + nm)) return true;
    } catch (_e) { /* fall through to block */ }
    return false;
  }

  // Quick integrity probe from raw bytes — catches damaged/incomplete files
  // (e.g. a truncated download whose index tables & checksum are zeroed) so we
  // can report a clear error instead of libzim hanging until the init timeout.
  // Returns a Hebrew reason string if the file is unusable, else null.
  async function _ck(o) {
    try {
      var hb = await _rw(o, 0, 79);
      var hd = new DataView(hb.buffer, hb.byteOffset, hb.byteLength);
      if (hd.getUint32(0, true) !== 0x044d495a) return 'הקובץ אינו קובץ ZIM תקין.';
      var entryCount = hd.getUint32(24, true);
      var urlPtrPos = _u64(hd, 32);
      var checksumPos = _u64(hd, 72);
      if (entryCount > 0 && urlPtrPos > 0) {
        var pb = await _rw(o, urlPtrPos, urlPtrPos + 7);
        var p0 = _u64(new DataView(pb.buffer, pb.byteOffset, 8), 0);
        if (p0 === 0) return 'טבלת האינדקס של הקובץ ריקה — הקובץ פגום או הורד באופן חלקי.';
      }
      if (checksumPos > 0) {
        var mb = await _rw(o, checksumPos, checksumPos + 15);
        var allz = true, i;
        for (i = 0; i < mb.length; i++) { if (mb[i] !== 0) { allz = false; break; } }
        if (allz) return 'סכום הביקורת של הקובץ ריק — הקובץ פגום או לא הושלם.';
      }
      return null;
    } catch (_e) {
      return null;   // never block on a probe error — let init try normally
    }
  }

  // -----------------------------------------------------------------------
  // State
  // -----------------------------------------------------------------------
  let worker = null;
  let workerReady = false;
  let currentArchiveName = null;
  let currentArchiveObj = null;        // {file|url,size} of the loaded archive — for raw header reads (e.g. _mp)
  let currentArticlePath = null;       // path of the article currently shown
  let currentArticleTitle = null;      // <title> of the article currently shown (for bookmarks/history)
  // Blob URL cache (media + processed CSS). Keyed by kind+path; cleared on
  // archive change. Bounded by bytes (LRU); resources used by the page being
  // shown (or still being rendered) are protected from eviction, and so are the
  // dependencies of a protected stylesheet. Concurrent requests for the same
  // key share one in-flight promise.
  let BLOB_BUDGET = 96 * 1048576;
  const blobEntries = new Map();       // key -> { url, size, deps:Set<key> }  (Map order = LRU order)
  const blobInflight = new Map();      // key -> Promise<string|null>
  const blobMeta = new Map();          // key -> { stales: [fn] } consumers of an in-flight job
  let blobBytes = 0;
  let blobGen = 0;                     // bumped when the cache is cleared (archive change)
  let pinnedKeys = new Set();          // keys used by the page currently shown
  const activeCollectors = new Set();  // keys used by renders still in progress
  let suggestSeq = 0;                  // for racing suggest requests
  let navSeq = 0;                      // navigation generation: only the latest navigation may render/commit
  let docSeq = 0;                      // generation of the document shown in the iframe (lazy media loads check it)
  let lazyDispose = null;              // tears down the lazy-media observer of the shown document
  let loadAbort = null;                // AbortController of the archive load in flight (probes + full download)
  let workerBlobUrl = null;            // cached blob URL for the worker script
  let wasmBinary = null;               // cached Uint8Array of the .wasm binary

  // -----------------------------------------------------------------------
  // Worker bootstrap that survives file:// (origin = null)
  //
  // In a file:// WebView (origin = null) we cannot:
  //   1. Create a Worker from a same-origin URL ("cannot be accessed from
  //      origin null"), nor
  //   2. fetch() local files ("Failed to fetch").
  //
  // Workaround: the libzim worker JS source is shipped as a string in
  // libzim-wasm-source.js (`self.__libzimWasmSource`) and the wasm binary
  // as a base64 blob in libzim-wasm-data.js (`self.__libzimWasmBase64`),
  // both loaded via plain <script> tags (which DO work from file://).
  // We then build a Blob URL for the worker and pass the wasm Blob URL
  // into Emscripten via a `locateFile` override.
  // -----------------------------------------------------------------------
  function base64ToUint8Array(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  // The two engine wrappers (~3 MB) are loaded on demand, through plain <script>
  // elements (the only thing that works from file:// / origin=null), once.
  function loadScriptOnce(src, loaded) {
    return new Promise((resolve, reject) => {
      if (loaded()) { resolve(); return; }
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => (loaded() ? resolve() : reject(new Error(src + ' נטען אך ריק')));
      el.onerror = () => reject(new Error(src + ' לא נטען'));
      document.head.appendChild(el);
    });
  }

  let bootPromise = null;
  function ensureWorkerBlobs() {
    if (workerBlobUrl && wasmBinary) return Promise.resolve();
    if (!bootPromise) bootPromise = _ensureWorkerBlobs().catch((e) => { bootPromise = null; throw e; });
    return bootPromise;
  }

  async function _ensureWorkerBlobs() {
    if (workerBlobUrl && wasmBinary) return;
    await Promise.all([
      loadScriptOnce('js/libzim-wasm-source.js', () => typeof self.__libzimWasmSource === 'string'),
      loadScriptOnce('js/libzim-wasm-data.js', () => typeof self.__libzimWasmBase64 === 'string')
    ]);

    if (typeof self.__libzimWasmSource !== 'string') {
      throw new Error('libzim-wasm-source.js לא נטען');
    }
    if (typeof self.__libzimWasmBase64 !== 'string') {
      throw new Error('libzim-wasm-data.js לא נטען');
    }

    wasmBinary = base64ToUint8Array(self.__libzimWasmBase64);

    let js = self.__libzimWasmSource;

    // Inject `wasmBinary` (and a no-op locateFile) into the `init` action
    // handler. With Module.wasmBinary set, Emscripten skips network fetch
    // entirely and instantiates from the in-memory bytes — this avoids the
    // "blob URL fetched from null-origin worker" problem.
    const needle = 'Module={};Module["onRuntimeInitialized"]=';
    const patch  = 'Module={wasmBinary:self.__libzimWasmBinary,locateFile:function(p){return p;}};Module["onRuntimeInitialized"]=';
    if (js.indexOf(needle) === -1) {
      throw new Error('libzim-wasm.js: init-handler patch point not found (needle mismatch) — rebuild assets / update needle');
    } else {
      js = js.replace(needle, patch);
    }

    // Prepend a tiny shim that captures the wasm binary on the very first
    // message (so the patched `Module = { wasmBinary: … }` line above can
    // reference it).
    const shim =
      'self.__libzimWasmBinary=null;' +
      'var __origAddEventListener=self.addEventListener.bind(self);' +
      'self.addEventListener=function(type,fn,opts){' +
        'if(type==="message"){' +
          'var wrapped=function(e){' +
            'if(e&&e.data&&e.data.action==="init"&&e.data.wasmBinary){self.__libzimWasmBinary=e.data.wasmBinary;}' +
            'return fn(e);' +
          '};' +
          'return __origAddEventListener(type,wrapped,opts);' +
        '}' +
        'return __origAddEventListener(type,fn,opts);' +
      '};' +
      'self.addEventListener("error",function(e){try{console.error("[ZIM worker error]",e&&(e.message||e));}catch(_){}});';

    workerBlobUrl = URL.createObjectURL(new Blob([shim + js], { type: 'application/javascript' }));

    // Free the (large) source/base64 strings now that we've consumed them.
    try { self.__libzimWasmSource = null; } catch (_) {}
    try { self.__libzimWasmBase64 = null; } catch (_) {}
  }

  // -----------------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------------
  function setStatus(text, busy) {
    els.status.innerHTML = busy ? '<span class="spinner"></span>&nbsp;' + escapeHtml(text) : escapeHtml(text || '');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function notifyError(message) {
    setStatus('שגיאה: ' + message, false);
    Otz.call('ui.showError', { message: 'ZIM: ' + message }).catch(() => {});
  }

  function notifyOk(message) {
    Otz.call('ui.showMessage', { message: message }).catch(() => {});
  }

  // A click on an external link never navigates directly — people sometimes
  // click these by mistake, thinking they lead to another page inside the
  // same archive. Ask first, and only open the system browser on approval.
  async function confirmOpenExternal(url) {
    let hostname = url;
    try { hostname = new URL(url).hostname || url; } catch (_) { /* keep the raw url */ }
    const c = await Otz.call('ui.showConfirm', {
      title: 'קישור לאתר חיצוני',
      content: 'הקישור הזה מוביל אל האתר "' + hostname + '" — מחוץ לארכיון הפתוח ומחוץ לתוסף. ' +
               'האם לפתוח אותו בדפדפן המערכת שלכם?'
    }).catch(() => null);
    if (!c || !c.success || !c.data || c.data.confirmed !== true) return;
    const r = await Otz.call('app.openUrl', { url: url }).catch(() => null);
    if (!r || !r.success) {
      notifyError('פתיחת הקישור נכשלה' + (r && r.error && r.error.message ? ': ' + r.error.message : '.'));
    }
  }

  function debounce(fn, ms) {
    let t = null, lastArgs = null, lastCtx = null;
    const d = function () {
      lastArgs = arguments;
      lastCtx = this;
      clearTimeout(t);
      t = setTimeout(() => { t = null; fn.apply(lastCtx, lastArgs); }, ms);
    };
    d.cancel = function () { clearTimeout(t); t = null; };
    d.flush = function () { if (t !== null) { clearTimeout(t); t = null; fn.apply(lastCtx, lastArgs); } };   // run a pending call now
    return d;
  }

  // -----------------------------------------------------------------------
  // Worker RPC — uses MessageChannel as required by libzim-wasm.js
  // -----------------------------------------------------------------------
  // Every in-flight RPC is registered here so that tearing the worker down
  // (reset / replace / fatal error) rejects them immediately instead of
  // leaving promises hanging until their timeout.
  const pendingCalls = new Set();      // dispatched calls: { w, reject, cleanup }
  const callQueue = [];                // calls waiting for a free slot
  // Priorities (lower = sooner): a click on an entry beats the user's latest
  // search, which beats resources the shown page needs, which beat enrichment.
  const PRIO = { NAV: 0, USER: 1, PAGE: 2, BG: 3 };
  const MAX_INFLIGHT = 2;              // messages in the (single-threaded) worker's inbox at once
  const MAX_QUEUED_BG = 64;            // background backlog cap; the oldest job is dropped beyond it
  let callSeq = 0;

  // A job that became irrelevant before it was sent: callers just ignore it.
  function staleError(msg) { const e = new Error(msg || 'stale'); e.stale = true; return e; }

  function rejectPendingFor(w, reason) {
    Array.from(pendingCalls).forEach((c) => {
      if (!w || c.w === w) { c.cleanup(); c.reject(new Error(reason || 'Worker closed')); }
    });
    for (let i = callQueue.length - 1; i >= 0; i--) {
      if (!w || callQueue[i].w === w) { const j = callQueue.splice(i, 1)[0]; j.reject(new Error(reason || 'Worker closed')); }
    }
  }

  // Terminate a worker (default: the current one) and fail its pending calls.
  // A stale caller holding an old worker never touches a newer one.
  function disposeWorker(w, reason) {
    w = w || worker;
    if (!w) return;
    rejectPendingFor(w, reason || 'Worker closed');
    try { w.terminate(); } catch (_) { /* ignore */ }
    if (worker === w) { worker = null; workerReady = false; }
  }

  function dispatchJob(job) {
    const w = job.w;
    const payload = job.payload, transfer = job.transfer;
    const ch = new MessageChannel();
    let timeout = null;
    const entry = { w: w, reject: job.reject, cleanup: null };
    entry.cleanup = () => {
      if (timeout) clearTimeout(timeout);
      const had = pendingCalls.delete(entry);
      try { ch.port1.onmessage = null; ch.port1.close(); } catch (_) { /* ignore */ }
      if (had) Promise.resolve().then(pumpQueue);      // a slot is free
    };
    pendingCalls.add(entry);
    timeout = setTimeout(() => {
      entry.cleanup();
      job.reject(new Error('Worker call timed out: ' + payload.action));
    }, job.timeoutMs);
    ch.port1.onmessage = (e) => {
      entry.cleanup();
      // The worker reports recoverable failures as { __workerError } instead
      // of throwing (which would surface as an uncaught worker error).
      if (e.data && e.data.__workerError) {
        job.reject(new Error(e.data.__workerError));
      } else {
        job.resolve(e.data);
      }
    };
    try {
      w.postMessage(payload, transfer ? transfer.concat([ch.port2]) : [ch.port2]);
    } catch (err) {
      entry.cleanup();
      job.reject(err);
    }
  }

  // Send queued jobs, best first, keeping at most MAX_INFLIGHT in the worker.
  // Jobs whose worker is gone or that went stale while waiting are dropped here.
  function pumpQueue() {
    for (;;) {
      for (let i = callQueue.length - 1; i >= 0; i--) {
        const j = callQueue[i];
        let drop = null;
        if (j.w !== worker) drop = new Error('Worker closed');
        else if (j.stale && j.stale()) drop = staleError();
        if (drop) { callQueue.splice(i, 1); j.reject(drop); }
      }
      if (!callQueue.length) return;
      let n = 0;
      pendingCalls.forEach((c) => { if (c.w === worker) n++; });
      if (n >= MAX_INFLIGHT) return;
      let best = 0;
      for (let i = 1; i < callQueue.length; i++) {
        const a = callQueue[i], b = callQueue[best];
        if (a.prio < b.prio || (a.prio === b.prio && a.seq < b.seq)) best = i;
      }
      dispatchJob(callQueue.splice(best, 1)[0]);
    }
  }

  // opts: { prio: PRIO.*, stale: () => bool (checked right before sending), timeoutMs }
  function workerCall(payload, transfer, opts) {
    opts = opts || {};
    const w = worker;                  // bind to the session's worker now; it may be replaced later
    return new Promise((resolve, reject) => {
      if (!w) { reject(new Error('Worker not initialized')); return; }
      const isInit = payload && payload.action === 'init';
      const job = {
        w: w, payload: payload, transfer: transfer, resolve: resolve, reject: reject,
        prio: opts.prio == null ? PRIO.USER : opts.prio,
        seq: ++callSeq, stale: opts.stale || null,
        timeoutMs: opts.timeoutMs || (isInit ? 180000 : 60000)
      };
      if (isInit) { dispatchJob(job); return; }        // init bypasses the queue
      callQueue.push(job);
      if (job.prio >= PRIO.BG) {
        let bg = 0, oldest = -1;
        for (let i = 0; i < callQueue.length; i++) {
          if (callQueue[i].prio >= PRIO.BG) { bg++; if (oldest < 0) oldest = i; }
        }
        if (bg > MAX_QUEUED_BG && oldest >= 0) callQueue.splice(oldest, 1)[0].reject(staleError('queue_full'));
      }
      pumpQueue();
    });
  }

  // -----------------------------------------------------------------------
  // Archive loading
  // -----------------------------------------------------------------------
  // Legacy File-based open (fallback when the native picker is unavailable).
  // The whole File is handed to WORKERFS, which lazy-reads via Blob.slice.
  function loadArchive(file) {
    return startArchive({ file: file, name: file.name });
  }

  // Load-cancellation: every load takes a sequence number; if a newer load
  // starts (or the view is reset) mid-flight, the stale one aborts quietly
  // instead of re-populating the UI over the new state.
  let loadSeq = 0;
  function cancelActiveLoad() {
    loadSeq++;
    if (loadAbort) { try { loadAbort.abort(); } catch (_) { /* ignore */ } loadAbort = null; }
  }

  // Unified archive opener.
  //   opts.url + size  — a localhost file-server URL streamed via HTTP Range
  //                      (createLazyFile) with a known size → opens instantly,
  //                      nothing is downloaded up front. (preferred)
  //   opts.file        — a File object handed to WORKERFS (fallback).
  const FULL_LOAD_MAX = 600 * 1048576;      // hard cap for any whole-file download
  const FULL_PREFERRED_MAX = 64 * 1048576;  // up to this size a full load is still preferred (cheap; also the safe path for old v5 files)
  const FULL_LOAD_TIMEOUT = 180000;         // a whole-file download is abandoned after this

  // Decide how to open a URL-backed archive. Returns the modes to try, in order:
  //   'file' – a File handed to WORKERFS      'lazy' – ranged random access (nothing downloaded up front)
  //   'full' – download into a Blob, then WORKERFS (bounded by size, time and cancellation)
  async function pickOpenModes(opts) {
    if (opts.file) return ['file'];
    if (!opts.url) throw new Error('לא נמצא קובץ לטעינה');
    const size = opts.size || 0;
    if (!size) return ['lazy'];
    const rangeOk = await _probeRange(opts);
    if (rangeOk) {
      if (size <= FULL_PREFERRED_MAX) return ['full', 'lazy'];
      return size <= FULL_LOAD_MAX ? ['lazy', 'full'] : ['lazy'];
    }
    return size <= FULL_LOAD_MAX ? ['full'] : ['lazy'];
  }

  async function fillInitFiles(p, mode, opts, displayName, mySeq) {
    const size = opts.size || (opts.file && opts.file.size) || 0;
    if (mode === 'file') { p.files = [opts.file]; return; }
    if (mode === 'lazy') { p.files = [{ name: displayName }]; p.url = opts.url; p.size = size; return; }
    setStatus('טוען את הקובץ לזיכרון…', true);
    const ts = _timed(opts._ac && opts._ac.signal, FULL_LOAD_TIMEOUT);
    try {
      const r = await fetch(opts.url, { cache: 'no-store', signal: ts.signal });
      if (mySeq !== loadSeq) return;
      if (!r.ok && r.status !== 200 && r.status !== 206) throw new Error('HTTP ' + r.status);
      const fb = await r.blob();
      if (mySeq !== loadSeq) return;
      let f;
      try { f = new File([fb], displayName); }
      catch (_e) { f = fb; try { fb.name = displayName; } catch (_e2) { /* ignore */ } }
      p.files = [f];
    } finally { ts.done(); }
  }

  // A fatal error of THIS worker fails its pending calls right away; a stale
  // worker's error never touches a newer session. An uncaught exception in a
  // healthy, initialised worker (the dispatcher reports recoverable failures
  // itself) must NOT tear the archive down - only abort-like failures do.
  function attachWorkerErrorHandler(w, mySeq) {
    w.onerror = (e) => {
      const msg = (e && e.message) || 'unknown';
      const wasReady = workerReady && worker === w;
      const fatal = !wasReady || /abort|unreachable|out of memory|memory access|RuntimeError/i.test(msg);
      if (fatal) disposeWorker(w, 'Worker error: ' + msg);
      if (mySeq !== loadSeq) return;
      console.error('[ZIM worker error]', e);
      if (wasReady) notifyError('שגיאה ב-Worker: ' + msg);
    };
  }

  let loadOkSeq = 0;   // loadSeq value of the last load that completed successfully
  async function startArchive(opts) {
    const mine = loadSeq + 1;          // _startArchive does ++loadSeq synchronously
    await _startArchive(opts);
    return loadOkSeq === mine && mine === loadSeq;
  }
  async function _startArchive(opts) {
    const displayName = opts.name || (opts.file && opts.file.name) || 'archive.zim';
    const mySeq = ++loadSeq;
    if (loadAbort) { try { loadAbort.abort(); } catch (_) { /* ignore */ } }
    loadAbort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    opts._ac = loadAbort;              // probes / full download of THIS load abort with it

    // Content gate — only pre-approved archives may be opened. Verified BEFORE
    // the current worker is torn down, so a rejected file leaves the currently
    // open archive fully intact.
    setStatus('בודק את הקובץ…', true);
    try {
      const _ok = await _gk(opts);
      if (mySeq !== loadSeq) return;                 // superseded / cancelled
      if (!_ok) {
        console.warn('[ZIM] archive not permitted');
        notifyError('הקובץ "' + displayName + '" אינו ברשימת הקבצים המורשים לטעינה בתוסף זה.');
        setStatus('הטעינה נחסמה — הקובץ אינו מורשה.', false);
        if (opts.token) removeFromLibrary(opts.token);
        return;
      }
    } catch (err) {
      if (mySeq !== loadSeq) return;
      notifyError('בדיקת הקובץ נכשלה: ' + (err && err.message ? err.message : err));
      setStatus('הטעינה בוטלה.', false);
      if (opts.token) removeFromLibrary(opts.token);
      return;
    }

    // Integrity probe — fail fast (with a clear message) on damaged files
    // instead of letting libzim hang until the 180s init timeout.
    try {
      const bad = await _ck(opts);
      if (mySeq !== loadSeq) return;
      if (bad) {
        notifyError('לא ניתן לפתוח את הקובץ "' + displayName + '": ' + bad);
        setStatus('הקובץ פגום — ' + bad, false);
        return;
      }
    } catch (_e) { /* probe failure is non-fatal */ }

    setStatus('טוען ארכיון…', true);

    // Tear down previous session (worker + pending RPCs + cached resources)
    disposeWorker(worker, 'Archive replaced');
    clearBlobCache();
    releaseArticleState();
    suggestSeq++; navSeq++;
    snippetsSupported = null;
    currentArticlePath = null;
    currentArticleTitle = null;
    navHistory = []; navIndex = -1; updateNavButtons();
    els.iframe.style.display = 'none';
    els.welcome.style.display = '';

    let w = null;
    try {
      await ensureWorkerBlobs();
      if (mySeq !== loadSeq) return;            // superseded / cancelled
    } catch (err) {
      if (mySeq !== loadSeq) return;
      notifyError('לא ניתן ליצור Web Worker: ' + err.message);
      return null;
    }

    try {
      // Open strategy (see pickOpenModes): ranged random access where the server
      // supports it, whole-file load only for small files / as a bounded fallback.
      const modes = await pickOpenModes(opts);
      if (mySeq !== loadSeq) return;
      let lastErr = null;
      for (let mi = 0; mi < modes.length; mi++) {
        const mode = modes[mi];
        const hasFallback = mi < modes.length - 1;
        if (mi > 0) setStatus('מנסה שיטת טעינה חלופית…', true);
        try {
          w = new Worker(workerBlobUrl);
          worker = w;
          attachWorkerErrorHandler(w, mySeq);
          // Send a *copy* of the wasm bytes so subsequent loads can reuse the
          // cached `wasmBinary` Uint8Array (transferring would neuter it).
          const wasmCopy = new Uint8Array(wasmBinary.byteLength);
          wasmCopy.set(wasmBinary);
          const initPayload = { action: 'init', wasmBinary: wasmCopy };
          await fillInitFiles(initPayload, mode, opts, displayName, mySeq);
          if (mySeq !== loadSeq) { disposeWorker(w, 'Load superseded'); return; }
          setStatus('טוען ארכיון…', true);
          // A ranged open that has a fallback gets a shorter leash before we try the other way.
          await workerCall(initPayload, [wasmCopy.buffer], { timeoutMs: (mode === 'lazy' && hasFallback) ? 60000 : 180000 });
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (w) disposeWorker(w, 'Open attempt failed');
          if (mySeq !== loadSeq) return;
        }
      }
      if (lastErr) throw lastErr;
      if (mySeq !== loadSeq) { disposeWorker(w, 'Load superseded'); return; }
      workerReady = true;
      currentArchiveName = displayName;
      els.archiveName.textContent = displayName;

      els.searchBox.disabled = false;
      els.searchBtn.disabled = false;
      els.homeBtn.disabled = false;
      if (els.findInPage) els.findInPage.disabled = false;
      if (els.bookmarkToggle) els.bookmarkToggle.disabled = false;
      els.searchBox.focus();

      try {
        const cnt = await workerCall({ action: 'getArticleCount' });
        if (mySeq !== loadSeq) return;
        setStatus('הארכיון נטען. ' + (typeof cnt === 'number' ? cnt.toLocaleString('he-IL') + ' ערכים' : 'מוכן'), false);
      } catch (_) {
        if (mySeq !== loadSeq) return;
        setStatus('הארכיון נטען.', false);
      }

      // Remember which archive is active, then reopen its last-read article.
      currentArchiveObj = opts;
      dropProbeCache(opts);              // raw probe bytes must not outlive the load
      loadAbort = null; opts._ac = null;
      activeToken = opts.token || null;
      Otz.call('storage.set', { key: 'lastArchiveName', value: displayName }).catch(() => {});
      if (activeToken) Otz.call('storage.set', { key: ACTIVE_KEY, value: activeToken }).catch(() => {});
      updateArchiveSelect();

      loadOkSeq = mySeq;
      await openInitialEntry(activeToken);
      if (mySeq !== loadSeq) return;
      // If a search term is still active after switching archives, refresh the
      // results against the newly loaded archive instead of leaving the old ones.
      if (els.searchBox.value.trim()) onSuggestInput();
    } catch (err) {
      if (mySeq !== loadSeq) return;             // stale error from a cancelled load
      console.error(err);
      notifyError('טעינת ארכיון נכשלה: ' + (err && err.message ? err.message : err));
      disposeWorker(w, 'Archive load failed');
    }
  }

  // -----------------------------------------------------------------------
  // Archive library, session persistence & per-archive position
  //
  // Otzaria's fs.pickUserFile returns { token, url, name }: `url` is a
  // localhost file-server address (Range-enabled) that libzim streams from,
  // and `token` is persisted so the file re-opens next launch via
  // fs.resolveFileUrl (the server port changes every run).
  //
  // We keep a *library* of opened archives (like Kiwix), a pointer to the
  // active one, and — per token — the path of the last article read.
  // -----------------------------------------------------------------------
  const ZIM_EXTENSIONS = ['zim', 'zimaa', 'zimab'];
  const LIBRARY_KEY = 'zimLibrary';       // JSON array of { token, name }
  const ACTIVE_KEY  = 'zimActiveToken';   // token of the active archive
  const POS_PREFIX  = 'zimPos:';          // + token → last article path
  const GLOBAL_BOOKMARKS_KEY = 'zimBookmarksGlobal';  // JSON array of { token, archiveName, path, title } — across ALL archives
  const GLOBAL_RECENT_KEY    = 'zimRecentGlobal';     // same shape, newest-viewed first
  const RECENT_MAX = 30;

  let library = [];        // [{ token, name }]
  let activeToken = null;

  function saveLibrary() {
    Otz.call('storage.set', { key: LIBRARY_KEY, value: JSON.stringify(library) }).catch(() => {});
  }

  async function loadLibrary() {
    try {
      const g = await Otz.call('storage.get', { key: LIBRARY_KEY });
      const raw = g && g.success ? g.data : null;
      const arr = raw ? JSON.parse(raw) : null;
      library = Array.isArray(arr) ? arr.filter((a) => a && a.token) : [];
    } catch (_) {
      library = [];
    }
  }

  function addToLibrary(token, name) {
    if (!token) return;
    const i = library.findIndex((a) => a.token === token);
    if (i >= 0) library[i].name = name;
    else library.push({ token: token, name: name });
    saveLibrary();
  }

  function removeFromLibrary(token) {
    if (!token) return;
    library = library.filter((a) => a.token !== token);
    saveLibrary();
    Otz.call('storage.remove', { key: POS_PREFIX + token }).catch(() => {});
    lastSavedPos.delete(token);
    // Drop any bookmarks/recent entries pointing at the removed archive —
    // their path would be meaningless once the file itself is gone.
    bookmarks = bookmarks.filter((b) => b.token !== token);
    recentList = recentList.filter((r) => r.token !== token);
    saveBookmarks();
    saveRecent();
    Otz.call('fs.revokeFile', { token: token }).catch(() => {});
    if (token === activeToken) activeToken = null;
    updateArchiveSelect();
  }

  // -----------------------------------------------------------------------
  // Bookmarks & recently-viewed — GLOBAL across every archive ever opened
  // (unlike `library`/`POS_PREFIX`, which are per-archive). Each entry
  // carries its own archive token + display name so a click can switch
  // archives first if needed, and the list can show which file it's from.
  // -----------------------------------------------------------------------
  let bookmarks = [];    // [{ token, archiveName, path, title }], newest-added first
  let recentList = [];   // same shape, newest-viewed first

  async function loadBookmarks() {
    bookmarks = [];
    try {
      const g = await Otz.call('storage.get', { key: GLOBAL_BOOKMARKS_KEY });
      const arr = g && g.success && g.data ? JSON.parse(g.data) : null;
      bookmarks = Array.isArray(arr) ? arr : [];
    } catch (_) { bookmarks = []; }
  }

  function saveBookmarks() {
    Otz.call('storage.set', { key: GLOBAL_BOOKMARKS_KEY, value: JSON.stringify(bookmarks) }).catch(() => {});
  }

  async function loadRecent() {
    recentList = [];
    try {
      const g = await Otz.call('storage.get', { key: GLOBAL_RECENT_KEY });
      const arr = g && g.success && g.data ? JSON.parse(g.data) : null;
      recentList = Array.isArray(arr) ? arr : [];
    } catch (_) { recentList = []; }
  }

  function saveRecent() {
    Otz.call('storage.set', { key: GLOBAL_RECENT_KEY, value: JSON.stringify(recentList) }).catch(() => {});
  }

  // Paths are only unique WITHIN an archive, so membership/dedup must match
  // on (token, path) together — otherwise unrelated archives that happen to
  // share a path (e.g. both have "Home") would collide.
  function isBookmarked(path) {
    return bookmarks.some((b) => b.token === activeToken && b.path === path);
  }

  function updateBookmarkBtn() {
    if (!els.bookmarkToggle) return;
    const on = !!currentArticlePath && isBookmarked(currentArticlePath);
    els.bookmarkToggle.textContent = on ? '★ הסר מהמועדפים' : '☆ הוסף למועדפים';
    els.bookmarkToggle.classList.toggle('active', on);
  }

  function toggleBookmark() {
    if (!currentArticlePath) return;
    const idx = bookmarks.findIndex((b) => b.token === activeToken && b.path === currentArticlePath);
    if (idx >= 0) bookmarks.splice(idx, 1);
    else bookmarks.unshift({ token: activeToken, archiveName: currentArchiveName, path: currentArticlePath, title: currentArticleTitle || currentArticlePath });
    saveBookmarks();
    updateBookmarkBtn();
    if (listPanelMode === 'bookmarks') renderBookmarksList();   // keep an open list in sync
  }

  function addRecent(path, title) {
    if (!path) return;
    recentList = recentList.filter((r) => !(r.token === activeToken && r.path === path));
    recentList.unshift({ token: activeToken, archiveName: currentArchiveName, path: path, title: title || path });
    if (recentList.length > RECENT_MAX) recentList.length = RECENT_MAX;
    saveRecent();
    if (listPanelMode === 'recent') renderRecentList();
  }

  // Open a saved bookmark/recent entry: switch archives first if it belongs
  // to one that isn't currently active, then navigate to its path.
  async function openGlobalEntry(it) {
    if (!it) return;
    // Entries saved without a token (the legacy <input type=file> path has
    // none) can't be told apart from each other by token alone — comparing
    // archive name too avoids silently querying the wrong open archive.
    const sameArchive = it.token ? it.token === activeToken : it.archiveName === currentArchiveName;
    if (!sameArchive) {
      if (!it.token) { notifyError('לא ניתן לאתר את הארכיון של פריט זה.'); return; }
      const ok = await switchToToken(it.token);
      if (!ok) return;   // switchToToken already reported the error
    }
    await openByPath(it.path);
  }

  // Render a simple clickable list of { token, archiveName, path, title }
  // into the sidebar, reusing the same `.suggestion` card look used for
  // search results — each row also shows its source archive in small text.
  function renderPathList(items, emptyText, mode) {
    listPanelMode = mode;
    els.suggestions.innerHTML = '';
    setResultsMode(false);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state small';
      empty.textContent = emptyText;
      els.suggestions.appendChild(empty);
    } else {
      items.forEach((it) => {
        const div = document.createElement('div');
        div.className = 'suggestion';
        const title = document.createElement('div');
        title.textContent = it.title || it.path;
        div.appendChild(title);
        if (it.archiveName) {
          const sub = document.createElement('div');
          sub.className = 'suggestion-source';
          sub.textContent = it.archiveName;
          div.appendChild(sub);
        }
        div.title = it.path;
        div.addEventListener('click', () => openGlobalEntry(it));
        els.suggestions.appendChild(div);
      });
    }
    setPanel(mode === 'bookmarks' ? 'מועדפים' : 'נצפו לאחרונה', true);
  }

  let listPanelMode = null;   // 'bookmarks' | 'recent' | null — which list (if any) the panel shows
  function renderBookmarksList() { renderPathList(bookmarks, 'אין עדיין מועדפים.', 'bookmarks'); }
  function renderRecentList()    { renderPathList(recentList, 'עדיין לא נצפו דפים.', 'recent'); }

  // -----------------------------------------------------------------------
  // Back/forward navigation history — in-memory only, reset per archive load.
  // -----------------------------------------------------------------------
  let navHistory = [];        // [{ path, highlight }]
  let navIndex = -1;
  const NAV_HISTORY_MAX = 200;      // back/forward entries kept (oldest dropped first)
  let navigatingHistory = false;   // true while a back/forward navigation is in flight
  let commitSeq = 0;               // bumped each time a page is actually shown

  function updateNavButtons() {
    if (els.navBack) els.navBack.disabled = navIndex <= 0;
    if (els.navFwd)  els.navFwd.disabled = navIndex < 0 || navIndex >= navHistory.length - 1;
  }

  function pushHistory(path, highlight) {
    if (navigatingHistory) return;
    if (navIndex >= 0 && navHistory[navIndex] && navHistory[navIndex].path === path) return;
    navHistory = navHistory.slice(0, navIndex + 1);
    navHistory.push({ path: path, highlight: highlight || '' });
    if (navHistory.length > NAV_HISTORY_MAX) navHistory.splice(0, navHistory.length - NAV_HISTORY_MAX);
    navIndex = navHistory.length - 1;
    updateNavButtons();
  }

  async function goHistory(step) {
    const next = navIndex + step;
    if (next < 0 || next >= navHistory.length) return;
    const prev = navIndex, target = navHistory[next], c0 = commitSeq, expect = navSeq + 1;
    navIndex = next;
    navigatingHistory = true;
    try { await openByPath(target.path, target.highlight); }
    finally {
      navigatingHistory = false;
      // The page never switched (not found / failed) and nothing newer took over: stay where we were.
      if (navSeq === expect && commitSeq === c0 && navIndex === next) navIndex = prev;
      updateNavButtons();
    }
  }

  // -----------------------------------------------------------------------
  // Article text size — global preference (not per-archive), applied to the
  // rendered article via an injected stylesheet + live-adjusted in place.
  // -----------------------------------------------------------------------
  const FONT_KEY = 'zimFontScale';
  const FONT_STEP = 10, FONT_MIN = 70, FONT_MAX = 200;
  let fontScale = 100;   // percent

  async function loadFontScale() {
    try {
      const g = await Otz.call('storage.get', { key: FONT_KEY });
      const n = g && g.success ? parseInt(g.data, 10) : NaN;
      if (!isNaN(n) && n >= FONT_MIN && n <= FONT_MAX) fontScale = n;
    } catch (_) { /* keep default */ }
  }

  // Burst of +/- clicks → a single write of the final value.
  const persistFontScale = debounce(function () {
    Otz.call('storage.set', { key: FONT_KEY, value: String(fontScale) }).catch(() => {});
  }, 400);

  // Do not lose the last size change when the host hides / closes the tab.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistFontScale.flush(); });
  window.addEventListener('pagehide', () => persistFontScale.flush());

  function setFontScale(n) {
    fontScale = Math.max(FONT_MIN, Math.min(FONT_MAX, n));
    persistFontScale();
    try {
      const idoc = els.iframe.contentDocument;
      if (idoc && idoc.documentElement) idoc.documentElement.style.fontSize = fontScale + '%';
    } catch (_) { /* no article open yet — the scale still applies to the next render */ }
  }

  // Tear everything down and return to the initial welcome screen.
  function resetToWelcome() {
    cancelActiveLoad();   // abort any in-flight load so it can't repaint the UI
    disposeWorker(worker, 'Reset');
    clearBlobCache();
    releaseArticleState();
    suggestSeq++; navSeq++;
    currentArticlePath = null;
    currentArticleTitle = null;
    currentArchiveName = null;
    currentArchiveObj = null;
    activeToken = null;
    navHistory = []; navIndex = -1; updateNavButtons();
    // Bookmarks/recent are global (not tied to this archive) — keep them.
    try { els.iframe.srcdoc = ''; } catch (_) {}
    els.iframe.style.display = 'none';
    els.welcome.style.display = '';
    hlSpans = []; hlIndex = 0; updateMatchNav();
    els.archiveName.textContent = 'קורא קבצי ZIM';
    els.searchBox.value = '';
    els.searchBox.disabled = true;
    els.searchBtn.disabled = true;
    els.homeBtn.disabled = true;
    if (els.findInPage) els.findInPage.disabled = true;
    if (els.bookmarkToggle) els.bookmarkToggle.disabled = true;
    updateBookmarkBtn();
    findBarOpen = false;
    panelOpen = false;
    clearPanel();
    Otz.call('storage.remove', { key: ACTIVE_KEY }).catch(() => {});
    setStatus('מוכן. בחר/י קובץ ZIM כדי להתחיל.', false);
  }

  function updateArchiveSelect() {
    const sel = els.archiveSelect;
    if (!sel) return;
    if (!library.length) {
      sel.hidden = true;
      if (els.archiveRemove) els.archiveRemove.hidden = true;
      return;
    }
    sel.innerHTML = '';
    library.forEach((a) => {
      const o = document.createElement('option');
      o.value = a.token;
      o.textContent = a.name;
      if (a.token === activeToken) o.selected = true;
      sel.appendChild(o);
    });
    sel.hidden = false;
    if (els.archiveRemove) els.archiveRemove.hidden = false;
  }

  // Remember / restore the last article per archive.
  const lastSavedPos = new Map();   // token -> last path written (skip identical writes)
  function savePosition(path) {
    if (activeToken && path && lastSavedPos.get(activeToken) !== path) {
      lastSavedPos.set(activeToken, path);
      Otz.call('storage.set', { key: POS_PREFIX + activeToken, value: path }).catch(() => {});
    }
  }

  async function openInitialEntry(token) {
    const tok = beginNav();
    if (token) {
      try {
        const g = await Otz.call('storage.get', { key: POS_PREFIX + token });
        const path = g && g.success ? g.data : null;
        if (path) {
          // Verify the saved article still exists and is HTML before rendering;
          // otherwise fall back to the archive's main page.
          const resp = await fetchEntry(path, true, { prio: PRIO.NAV, stale: () => !isCurrentNav(tok) });
          if (!isCurrentNav(tok)) return;
          if (resp && resp.content && resp.content.length && /html/i.test(resp.mimetype || '')) {
            await renderArticle(path, resp, undefined, tok);
            return;
          }
        }
      } catch (_) { /* fall through to main page */ }
    }
    if (!isCurrentNav(tok)) return;
    await tryOpenMainPage();
  }

  // { resolved }: the host still knows the file (false = gone, safe to drop from the
  // library); { loaded }: the archive actually opened. A failed or superseded load
  // is NOT "file missing" and must never remove the archive from the library.
  async function resolveAndStart(token) {
    const r = await Otz.call('fs.resolveFileUrl', { token: token });
    if (r && r.success && r.data && r.data.url) {
      const loaded = await startArchive({ url: r.data.url, name: r.data.name, token: token, size: r.data.size });
      return { resolved: true, loaded: loaded };
    }
    return { resolved: false, loaded: false };
  }

  async function openViaPicker() {
    try {
      const res = await Otz.call('fs.pickUserFile', {
        title: 'בחר קובץ ZIM',
        extensions: ZIM_EXTENSIONS
      });
      if (!res || !res.success || !res.data) return false;
      if (res.data.cancelled) return true;            // user cancelled — handled
      const { token, url, name, size } = res.data;
      if (!url) return false;
      addToLibrary(token, name);
      updateArchiveSelect();     // show the switcher/remove controls right away
      await startArchive({ url: url, name: name, token: token, size: size });
      return true;
    } catch (err) {
      console.warn('[ZIM] fs.pickUserFile unavailable, falling back to <input>', err);
      return false;
    }
  }

  async function switchToToken(token) {
    if (!token) return false;
    if (token === activeToken) return true;
    try {
      const res = await resolveAndStart(token);
      if (!res.resolved) {
        notifyError('הקובץ אינו זמין (אולי נמחק) — מוסר מהרשימה');
        removeFromLibrary(token);
        return false;
      }
      return res.loaded;                 // a failed open was already reported by startArchive
    } catch (err) {
      notifyError('מעבר לקובץ נכשל: ' + (err && err.message ? err.message : err));
      return false;
    }
  }

  // Boot restore: rebuild the library, then reopen the active archive.
  // The three storage reads are independent -> issued together; the engine is
  // warmed while the file URL resolves. A user action that starts a load first
  // wins (the restore never overrides it).
  async function readRestoreState() {
    const res = await Promise.all([
      Otz.call('storage.get', { key: 'zimSearchInContent' }).catch(() => null),
      Otz.call('storage.get', { key: ACTIVE_KEY }).catch(() => null),
      loadLibrary()
    ]);
    return { sc: res[0], act: res[1] };
  }

  async function restoreLibraryAndActive(pre) {
    const seq0 = loadSeq;
    const st = await (pre || readRestoreState());
    if (st.sc && st.sc.success && st.sc.data === '1') { searchInContent = true; updateScopeBtn(); }
    let token = st.act && st.act.success ? st.act.data : null;
    if (!token && library.length) token = library[library.length - 1].token;
    updateArchiveSelect();
    if (!token) return;                  // nothing to restore: the engine is never loaded
    if (loadSeq !== seq0) return;        // the user already opened/reset something
    ensureWorkerBlobs().catch(() => {}); // warm-up in parallel with resolving the file
    try {
      const res = await resolveAndStart(token);
      if (!res.resolved) removeFromLibrary(token);
    } catch (err) {
      console.warn('[ZIM] restore failed', err);
    }
  }

  async function tryOpenMainPage() {
    if (!workerReady) return;            // guard: no archive loaded yet
    const tok = beginNav();
    // ZIM main page path varies. Try a few common candidates.
    const candidates = [
      'mainPage', 'index', 'index.html',
      'A/mainPage', 'A/index', 'A/index.html',
      'A/Main_Page', 'A/Welcome', 'home'
    ];
    // The header's own main-page pointer is authoritative and often lands on
    // a legacy 'W' namespace alias (e.g. "W/mainPage") that getEntryByPath
    // cannot find by name at all — only reading the header directly reaches
    // it. Resolve it (following redirects) and try its real target first,
    // since the fixed guesses above miss custom-built archives entirely.
    if (currentArchiveObj) {
      try {
        const mp = await _mp(currentArchiveObj);
        if (!isCurrentNav(tok)) return;
        if (mp) candidates.unshift(mp.url, mp.ns + '/' + mp.url);
      } catch (_) { /* unsupported/failed → rely on the guesses */ }
    }
    for (const path of candidates) {
      try {
        const resp = await workerCall({ action: 'getEntryByPath', path: path, follow: true }, null, { prio: PRIO.NAV, stale: () => !isCurrentNav(tok) });
        if (!isCurrentNav(tok)) return;
        if (resp && resp.content && resp.content.length && resp.mimetype && /html/i.test(resp.mimetype)) {
          await renderArticle(path, resp, undefined, tok);
          return;
        }
      } catch (_) { if (!isCurrentNav(tok)) return; /* keep trying */ }
    }
    // Fallback — first suggestion (empty doesn't usually work, try common letter)
    try {
      const r = await workerCall({ action: 'suggest', text: 'a', numResults: 1 }, null, { prio: PRIO.NAV, stale: () => !isCurrentNav(tok) });
      if (!isCurrentNav(tok)) return;
      if (r && r.suggestions && r.suggestions[0]) {
        await openByPath(r.suggestions[0].path);
        return;
      }
    } catch (_) { /* ignore */ }
    setStatus('הארכיון נטען. הקלד/י חיפוש כדי להתחיל.', false);
  }

  // -----------------------------------------------------------------------
  // Side panel: suggestions / search results  ⇄  table of contents
  //
  // The panel stays hidden (article gets full width) until it has something
  // useful to show: live suggestions, full-text results, or the current
  // article's table of contents.
  // -----------------------------------------------------------------------
  let tocHeadings = [];       // heading elements of the current article
  let tocCache = null;        // { doc, items } — headings of the shown document, scanned once
  let panelOpen = false;      // user-controlled open/closed state (☰ toggle)
  let panelHasContent = false;
  let searchInContent = false; // false = title suggestions; true = full-text (in-content) results
  let hlSpans = [];            // highlighted <span> elements in the current article (doc order)
  let hlIndex = 0;            // currently-focused highlight for prev/next navigation

  let enrichResume = null;     // resumes snippet enrichment when the results panel is shown again
  function applySidebar() {
    const open = panelOpen && panelHasContent;
    if (els.sidebar) els.sidebar.hidden = !open;
    const m = document.querySelector('main');
    if (m) m.classList.toggle('with-sidebar', open);
    if (els.sidebarToggle) {
      els.sidebarToggle.hidden = !panelHasContent;   // ☰ shows only when there's content
      els.sidebarToggle.classList.toggle('active', open);
    }
    if (open && enrichResume) enrichResume();
  }

  // Populate the panel. autoOpen=true forces it visible (active searches);
  // otherwise the current open/closed state is preserved.
  function setPanel(title, autoOpen) {
    if (els.sidebarTitle && title) els.sidebarTitle.textContent = title;
    panelHasContent = true;
    if (autoOpen) panelOpen = true;
    applySidebar();
  }

  function clearPanel() {
    panelHasContent = false;
    els.suggestions.innerHTML = '';
    applySidebar();
  }

  function toggleSidebar() {
    if (!panelHasContent) return;
    panelOpen = !panelOpen;
    applySidebar();
  }

  // One full-text search against libzim (snippets if available).
  // snippetsSupported: null = unknown, true/false = remembered per archive session,
  // so an engine without searchWithSnippets is probed once, not on every keystroke.
  let snippetsSupported = null;
  // Identical concurrent searches share one worker call (a job is dropped from
  // the queue only when EVERY interested caller has gone stale).
  const neverStale = () => false;
  const searchInflight = new Map();
  function libzimSearch(q, numResults, stale) {
    const key = loadSeq + '|' + numResults + '|' + q;
    const run = searchInflight.get(key);
    if (run) { run.stales.push(stale || neverStale); return run.p; }
    const meta = { stales: [stale || neverStale], p: null };
    meta.p = _libzimSearch(q, numResults, () => meta.stales.every((f) => f())).finally(() => {
      if (searchInflight.get(key) === meta) searchInflight.delete(key);
    });
    searchInflight.set(key, meta);
    return meta.p;
  }
  async function _libzimSearch(q, numResults, stale) {
    let r = null;
    const o = { prio: PRIO.USER, stale: stale };
    if (snippetsSupported !== false) {
      try {
        r = await workerCall({ action: 'searchWithSnippets', text: q, numResults: numResults }, null, o);
        snippetsSupported = true;
        // A worker-side failure is reported as results:[] + error: treat it as
        // a failure of the snippet path (try plain search), not as "0 results".
        if (r && r.error && !(r.results && r.results.length)) r = null;
      } catch (err) {
        if (err && err.stale) throw err;
        if (err && /action_unavailable/.test(err.message || '')) snippetsSupported = false;
        r = null;
      }
    }
    if (!r) r = await workerCall({ action: 'search', text: q, numResults: numResults }, null, o);
    return (r && r.results) || [];
  }
  // Smart full-text: finalize word endings; if nothing found, try an acronym
  // (gershayim) variant before giving up.
  async function smartSearch(text, numResults, stale) {
    let results = await libzimSearch(hebFinalize(text), numResults, stale);
    if (!results.length) {
      const av = acronymVariant(text);
      if (av) { const r2 = await libzimSearch(av, numResults, stale); if (r2.length) results = r2; }
    }
    return results;
  }

  // Title suggestions that also try the final-letter-corrected form and merge,
  // so "כלומ" surfaces "כלום" without losing prefix matches like "כלומר".
  async function smartSuggest(text, numResults, stale) {
    const so = { prio: PRIO.USER, stale: stale };
    const r1 = await workerCall({ action: 'suggest', text: text, numResults: numResults }, null, so);
    let items = (r1 && r1.suggestions) || [];
    const fin = hebFinalize(text);
    if (fin !== text) {
      try {
        const r2 = await workerCall({ action: 'suggest', text: fin, numResults: numResults }, null, so);
        const s2 = (r2 && r2.suggestions) || [];
        const seen = new Set(items.map((x) => x.path));
        for (const it of s2) { if (!seen.has(it.path)) { items.push(it); seen.add(it.path); } }
      } catch (e2) { if (e2 && e2.stale) throw e2; /* otherwise ignore */ }
    }
    return items;
  }

  const onSuggestInput = debounce(async function () {
    if (!workerReady) return;
    const text = els.searchBox.value.trim();
    if (!text) {
      renderTOC();                       // empty box → back to the page's TOC
      return;
    }
    const seq = ++suggestSeq;
    const gen = loadSeq;
    const stale = () => seq !== suggestSeq || gen !== loadSeq;
    try {
      if (searchInContent) {
        // Full-text: matches inside article content (with snippets).
        const results = await smartSearch(text, 40, stale);
        if (seq !== suggestSeq || gen !== loadSeq) return; // stale
        renderSearchResults(results, text, seq);
      } else {
        // Titles only (fast suggestions on entry titles).
        const items = await smartSuggest(text, 25, stale);
        if (seq !== suggestSeq || gen !== loadSeq) return; // stale
        renderSuggestions(items);
      }
    } catch (err) {
      if (!(err && err.stale) && !stale()) console.error(err);
    }
  }, 260);

  function updateScopeBtn() {
    if (!els.resultsScope) return;
    els.resultsScope.classList.toggle('on', searchInContent);
    els.resultsScope.textContent = (searchInContent ? '☑' : '☐') + ' בתוכן';
  }

  // Enter/leave "search results" mode. In results mode a collapsible in-page
  // heading-navigation section is offered alongside the results, and a
  // "cancel search" button returns to the table of contents.
  function setResultsMode(on) {
    if (els.sidebarClear) els.sidebarClear.hidden = !on;
    if (els.resultsScope) els.resultsScope.hidden = !on;
    if (els.tocSection) els.tocSection.hidden = !on;
    if (!on && els.tocList) { els.tocList.hidden = true; if (els.tocArrow) els.tocArrow.textContent = '▸'; }
  }

  function renderSuggestions(items) {
    els.suggestions.innerHTML = '';
    setPanel('תוצאות', true);            // active typing → auto-open the panel
    setResultsMode(true);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state small';
      empty.textContent = 'לא נמצאו תוצאות';
      els.suggestions.appendChild(empty);
      return;
    }
    for (const it of items) {
      const div = document.createElement('div');
      div.className = 'suggestion';
      div.textContent = it.title || it.path;
      div.title = it.path;
      div.addEventListener('click', () => openByPath(it.path, els.searchBox.value.trim()));
      els.suggestions.appendChild(div);
    }
  }

  // Build a ~3-line context excerpt (before / match / after) straight from the
  // article text — used when libzim doesn't supply a snippet for a result.
  // Query terms folded once per query (shared by snippets and highlighting).
  function prepareTerms(query) {
    return String(query || '').split(/\s+/).map((t) => normHeb(t)).filter((t) => t.length >= 2);
  }

  async function buildContextSnippet(path, query, isStale, terms) {
    try {
      const resp = await fetchEntry(path, true, { prio: PRIO.BG, stale: isStale });
      if (isStale && isStale()) return null;
      if (!resp || !resp.content || !resp.content.length) return null;
      const html = new TextDecoder('utf-8').decode(resp.content);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('script, style').forEach((e) => e.remove());
      const text = ((doc.body && doc.body.textContent) || '').replace(/\s+/g, ' ').trim();
      if (!text) return null;
      terms = terms || prepareTerms(query);
      // Fold text (niqqud/final-form insensitive) with an index map back to orig,
      // chunk by chunk, and stop as soon as the FIRST query term has a complete
      // match (the result is then identical to scanning the whole text, since the
      // first term that matches anywhere always wins).
      let norm = '';
      const map = [];
      const CH = 16384;
      let nIdx = -1, term = '';
      for (let pos = 0; pos < text.length;) {
        const end = Math.min(text.length, pos + CH);
        for (let i = pos; i < end; i++) {
          const f = foldChar(text[i]);
          if (f) { norm += f; map.push(i); }
        }
        pos = end;
        if (terms[0] && pos < text.length) {
          const m0 = wordMatches(norm, terms[0], 1);
          if (m0.length && m0[0] + terms[0].length < norm.length) { nIdx = m0[0]; term = terms[0]; break; }
        }
      }
      if (nIdx < 0) {
        for (const q of terms) { const m0 = wordMatches(norm, q, 1); if (m0.length) { nIdx = m0[0]; term = q; break; } }
      }
      let oStart, oEnd;
      const matched = nIdx >= 0;
      if (matched) {
        oStart = map[nIdx];
        oEnd = (nIdx + term.length < map.length) ? map[nIdx + term.length] : text.length;
      } else { oStart = 0; oEnd = 0; }
      const start = Math.max(0, oStart - 90);
      const end = Math.min(text.length, (matched ? oEnd : oStart) + 160);
      const seg = text.slice(start, end);
      const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const lead = start > 0 ? '… ' : '';
      const trail = end < text.length ? ' …' : '';
      if (matched) {
        const rs = oStart - start, re2 = oEnd - start;
        return lead + esc(seg.slice(0, rs)) + '<b>' + esc(seg.slice(rs, re2)) +
               '</b>' + esc(seg.slice(re2)) + trail;
      }
      return lead + esc(seg) + trail;
    } catch (_) { return null; }
  }

  // Render full-text results (title + a 3-line content excerpt) into the panel.
  function renderSearchResults(results, query, seq) {
    query = (query || (els.searchBox && els.searchBox.value) || '').trim();
    if (seq === undefined) seq = suggestSeq;
    const gen = loadSeq;
    const isStale = () => seq !== suggestSeq || gen !== loadSeq;
    els.suggestions.innerHTML = '';
    setPanel('תוצאות', true);
    setResultsMode(true);
    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state small';
      empty.textContent = 'לא נמצאו תוצאות';
      els.suggestions.appendChild(empty);
      return;
    }
    // A libzim snippet is shown as-is (no extra page read). A 3-line context
    // excerpt is built only for the top results that came WITHOUT a snippet,
    // through a small bounded queue that stops as soon as the query/panel/
    // archive changes.
    const RICH = 10;
    const MAX_PARALLEL = 2;
    const terms = prepareTerms(query);
    const queue = [];
    let running = 0;
    const pump = () => {
      while (running < MAX_PARALLEL && queue.length) {
        if (isStale()) { queue.length = 0; enrichResume = null; return; }
        if (els.sidebar && els.sidebar.hidden) return;     // panel closed: pause; applySidebar resumes it
        const job = queue.shift();
        if (!job.sn.isConnected) continue;       // card already gone from the DOM
        running++;
        buildContextSnippet(job.it.path, query, isStale, terms).then((h) => {
          if (isStale()) return;
          if (h) job.sn.innerHTML = h; else job.sn.remove();
        }).catch(() => { job.sn.remove(); }).then(() => { running--; pump(); });
      }
    };
    results.forEach((it, idx) => {
      const div = document.createElement('div');
      div.className = 'suggestion';
      const title = document.createElement('div');
      title.textContent = it.title || it.path;
      div.appendChild(title);

      const willBuild = !!(query && idx < RICH && !it.snippet);
      const sn = document.createElement('div');
      sn.className = 'snippet';
      if (it.snippet) sn.innerHTML = it.snippet;      // libzim snippet (already <b>-escaped)
      else if (willBuild) sn.textContent = '…';        // placeholder until context builds
      if (it.snippet || willBuild) div.appendChild(sn);

      if (willBuild) queue.push({ it: it, sn: sn });

      div.addEventListener('click', () => openByPath(it.path, els.searchBox.value.trim()));
      els.suggestions.appendChild(div);
    });
    enrichResume = pump;
    pump();
  }

  // Collect the current article's headings (shared helper).
  function collectHeadings() {
    let idoc = null;
    try { idoc = els.iframe.contentDocument; } catch (_) { idoc = null; }
    if (idoc && tocCache && tocCache.doc === idoc) return tocCache.items;     // already scanned for this document
    const heads = idoc ? idoc.querySelectorAll('h1, h2, h3, h4') : [];
    const items = [];
    heads.forEach((h) => {
      const txt = (h.textContent || '').replace(/\[[^\]]*\]/g, '').trim();
      if (txt) items.push({ el: h, level: parseInt(h.tagName.substring(1), 10) || 2, text: txt });
    });
    if (idoc && idoc.readyState === 'complete') tocCache = { doc: idoc, items: items };
    return items;
  }

  // Render a heading list into `container`; wires clicks to scroll the iframe.
  // Returns the number of headings found.
  function renderHeadingsInto(container) {
    container.innerHTML = '';
    tocHeadings = [];
    const items = collectHeadings();
    if (items.length <= 1) return items.length;
    const minLevel = items.reduce((m, it) => Math.min(m, it.level), 6);
    items.forEach((it) => {
      const idx = tocHeadings.push(it.el) - 1;
      const div = document.createElement('div');
      div.className = 'toc-item toc-l' + Math.min(it.level - minLevel, 3);
      div.textContent = it.text;
      div.title = it.text;
      div.addEventListener('click', () => {
        const target = tocHeadings[idx];
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      container.appendChild(div);
    });
    return items.length;
  }

  // Table-of-contents mode: the panel's main list shows the page's headings.
  // Does NOT force the panel open (kept collapsed by default; ☰ toggles it).
  function renderTOC() {
    setResultsMode(false);
    const n = renderHeadingsInto(els.suggestions);
    if (n <= 1) { clearPanel(); return; }   // nothing worth navigating
    setPanel('תוכן העניינים', false);
  }

  // -----------------------------------------------------------------------
  // Full text search
  // -----------------------------------------------------------------------
  async function runFullTextSearch() {
    if (!workerReady) return;
    onSuggestInput.cancel();            // Enter/button supersedes a pending debounced search
    const text = els.searchBox.value.trim();
    if (!text) return;
    // An explicit search implies the user wants in-content results — reflect
    // that in the toggle so subsequent typing keeps searching the content.
    if (!searchInContent) { searchInContent = true; updateScopeBtn(); }
    setStatus('מחפש: ' + text, true);
    const seq = ++suggestSeq;
    const gen = loadSeq;
    const stale = () => seq !== suggestSeq || gen !== loadSeq;
    try {
      const results = await smartSearch(text, 50, stale);
      if (seq !== suggestSeq || gen !== loadSeq) return;   // a newer query / archive superseded this one
      renderSearchResults(results, text, seq);
      setStatus(results.length
        ? (results.length + ' תוצאות עבור: ' + text)
        : ('לא נמצאו תוצאות עבור: ' + text), false);
    } catch (err) {
      if (stale() || (err && err.stale)) return;
      notifyError('חיפוש נכשל: ' + err.message);
    }
  }

  // -----------------------------------------------------------------------
  // Fetch entry & sub-resources
  // -----------------------------------------------------------------------
  function fetchEntry(path, follow, opts) {
    return workerCall({ action: 'getEntryByPath', path: path, follow: follow !== false }, null, opts);
  }

  // ----- navigation tokens: only the latest navigation of the current archive may render/commit -----
  function beginNav() { return { nav: ++navSeq, gen: loadSeq }; }
  function isCurrentNav(t) { return !!t && t.nav === navSeq && t.gen === loadSeq; }

  // Drop everything that keeps the previously shown document alive.
  function releaseArticleState() {
    tocHeadings = [];
    hlSpans = []; hlIndex = 0; hlGen++; hlLast = null; tocCache = null;
    docSeq++;
    if (lazyDispose) { try { lazyDispose(); } catch (_) {} lazyDispose = null; }
    try { els.iframe.onload = null; } catch (_) {}
    try { els.iframe.srcdoc = ''; } catch (_) {}
    pinnedKeys = new Set();
    try { updateMatchNav(); } catch (_) { /* find bar not ready */ }
  }

  // ----- Blob URL cache -----
  function revokeUrl(u) { try { URL.revokeObjectURL(u); } catch (_) { /* ignore */ } }

  function clearBlobCache() {
    blobGen++;
    blobEntries.forEach((e) => revokeUrl(e.url));
    blobEntries.clear();
    blobInflight.clear();
    blobMeta.clear();
    blobBytes = 0;
    pinnedKeys = new Set();
    activeCollectors.clear();
  }

  function touchBlob(key) {
    const e = blobEntries.get(key);
    if (e) { blobEntries.delete(key); blobEntries.set(key, e); }   // move to MRU end
    return e;
  }

  function removeBlob(key) {
    const e = blobEntries.get(key);
    if (!e) return;
    revokeUrl(e.url);
    blobEntries.delete(key);
    blobBytes -= e.size;
  }

  function protectedBlobKeys() {
    const keep = new Set();
    const add = (k) => {
      if (keep.has(k)) return;
      keep.add(k);
      const e = blobEntries.get(k);
      if (e) e.deps.forEach(add);          // a protected stylesheet protects its dependencies
    };
    pinnedKeys.forEach(add);
    activeCollectors.forEach((c) => c.forEach(add));
    return keep;
  }

  function evictBlobs() {
    if (blobBytes <= BLOB_BUDGET) return;
    const keep = protectedBlobKeys();
    for (const key of Array.from(blobEntries.keys())) {
      if (blobBytes <= BLOB_BUDGET) break;
      if (keep.has(key) || !blobEntries.has(key)) continue;
      removeBlob(key);
      // A cached (unprotected) stylesheet that embeds the evicted URL must go too.
      blobEntries.forEach((e, k) => { if (e.deps.has(key) && !keep.has(k)) removeBlob(k); });
    }
  }

  function storeBlob(key, blob, deps) {
    const url = URL.createObjectURL(blob);
    blobEntries.set(key, { url: url, size: blob.size, deps: deps || new Set() });
    blobBytes += blob.size;
    evictBlobs();
    return url;
  }

  // Concurrent callers for the same resource share one read + one Blob URL.
  // `coll` (optional) collects the keys the calling page depends on, so they
  // are protected from eviction while that page is shown.
  function getBlobUrl(path, mimetype, coll, stale) {
    const key = 'r:' + path;
    if (coll) coll.add(key);
    const hit = touchBlob(key);
    if (hit) return Promise.resolve(hit.url);
    const running = blobInflight.get(key);
    if (running) { const m = blobMeta.get(key); if (m) m.stales.push(stale || neverStale); return running; }
    const gen = blobGen;
    const meta = { stales: [stale || neverStale] };
    blobMeta.set(key, meta);
    // The shared read is dropped from the queue only if the archive changed or
    // EVERY consumer went stale; one cancelled page never cancels another's.
    const jobStale = () => gen !== blobGen || meta.stales.every((f) => f());
    let p = null;
    p = (async () => {
      try {
        const resp = await fetchEntry(path, true, { prio: PRIO.PAGE, stale: jobStale });
        if (gen !== blobGen) return null;             // archive changed meanwhile: never create a URL
        if (!resp || !resp.content || !resp.content.length) return null;
        const blob = new Blob([resp.content], { type: resp.mimetype || mimetype || 'application/octet-stream' });
        return storeBlob(key, blob, null);
      } catch (err) {
        if (!(err && err.stale)) console.warn('Failed to load resource', path, err);
        return null;
      } finally {
        if (blobInflight.get(key) === p) { blobInflight.delete(key); blobMeta.delete(key); }
      }
    })();
    blobInflight.set(key, p);
    return p;
  }

  function resolvePath(href, basePath) {
    try {
      const u = new URL(href, 'http://zim.local/' + (basePath || ''));
      if (u.host !== 'zim.local') return null; // external
      // decodeURI leaves reserved characters (":", "/", "?", …) percent-encoded,
      // so any title containing one (e.g. MediaWiki namespaces like "פרשני:…")
      // would stay as "%3A" and fail to match the archive's real dirent path.
      // decodeURIComponent decodes everything — correct here since the whole
      // string is one flat archive path, not a structured URI.
      let p = decodeURIComponent(u.pathname.replace(/^\//, ''));
      return p;
    } catch (_) {
      return null;
    }
  }

  // -----------------------------------------------------------------------
  // Article rendering
  // -----------------------------------------------------------------------
  async function openByPath(path, highlight) {
    if (!workerReady) return;
    const tok = beginNav();
    setStatus('טוען: ' + path, true);
    try {
      const navOpts = { prio: PRIO.NAV, stale: () => !isCurrentNav(tok) };
      let resp = await fetchEntry(path, true, navOpts);
      if (!isCurrentNav(tok)) return;
      // MediaWiki treats "_" and " " as interchangeable in titles, but a
      // static ZIM only stores one literal form — a link authored with the
      // other form (or a path saved from one source, re-opened via another)
      // can miss even though the page exists. Retry once with the swap
      // before reporting "not found".
      if ((!resp || !resp.content || !resp.content.length) && /[ _]/.test(path)) {
        const swapped = path.includes('_') ? path.replace(/_/g, ' ') : path.replace(/ /g, '_');
        if (swapped !== path) {
          try {
            const alt = await fetchEntry(swapped, true, navOpts);
            if (!isCurrentNav(tok)) return;
            if (alt && alt.content && alt.content.length) { resp = alt; path = swapped; }
          } catch (_) { /* keep the original failure */ }
        }
      }
      if (!resp || !resp.content || !resp.content.length) {
        notifyError('לא נמצא: ' + path);
        return;
      }
      if (!/html/i.test(resp.mimetype || '')) {
        // Not HTML — open as a download
        const url = URL.createObjectURL(new Blob([resp.content], { type: resp.mimetype || 'application/octet-stream' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = path.split('/').pop() || 'file';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        setStatus('הורד: ' + path, false);
        return;
      }
      await renderArticle(path, resp, highlight, tok);
    } catch (err) {
      if (!isCurrentNav(tok) || (err && err.stale)) return;
      notifyError('פתיחת ערך נכשלה: ' + err.message);
    }
  }

  // -----------------------------------------------------------------------
  // Hebrew-aware text folding for smart matching:
  //   • drop niqqud / cantillation / geresh / gershayim / maqaf
  //   • unify final letters (ך→כ ם→מ ן→נ ף→פ ץ→צ)
  //   • lowercase Latin
  // Substring matching on the folded text then also covers prefix letters
  // (ו/ה/ב/כ/ל/מ/ש), e.g. query "ריבית" matches "הריבית".
  // -----------------------------------------------------------------------
  const _HEB_FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  function foldChar(ch) {
    const c = ch.charCodeAt(0);
    if (c >= 0x0591 && c <= 0x05c7) return '';          // niqqud, te'amim, maqaf…
    if (c === 0x05f3 || c === 0x05f4) return '';         // geresh, gershayim
    if (ch === "'" || ch === '"' || ch === '`' || ch === '’' || ch === '”' || ch === '‘') return '';
    if (_HEB_FINAL[ch]) return _HEB_FINAL[ch];
    return ch.toLowerCase();
  }
  function normHeb(s) {
    let out = '';
    for (let i = 0; i < s.length; i++) out += foldChar(s[i]);
    return out;
  }

  // Convert a word-final medial letter to its final form so the query matches
  // libzim's index (which stores canonical Hebrew), e.g. "סתומימ" → "סתומים".
  const _MED2FIN = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };
  function hebFinalize(q) {
    return q.replace(/([כמנפצ])(?=\s|$)/g, (m) => _MED2FIN[m] || m);
  }
  // Word-aware matching on folded text: require the match to END at a word
  // boundary, and allow only a Hebrew prefix letter (or a boundary) right
  // before it — so "שאין" won't match inside "שאינם", while "הדבר" still hits
  // the query "דבר". Returns start indices (in the folded string).
  function _isWordChar(c) { return !!c && /[א-תa-z0-9]/.test(c); }
  const _PREFIX_LETTERS = { 'ה': 1, 'ו': 1, 'ב': 1, 'כ': 1, 'ל': 1, 'מ': 1, 'ש': 1, 'ד': 1 };
  function wordMatches(norm, q, limit) {
    const out = [];
    if (!q) return out;
    let from = 0, i;
    while ((i = norm.indexOf(q, from)) !== -1) {
      const before = i > 0 ? norm[i - 1] : '';
      const after = norm[i + q.length];
      const startOk = !_isWordChar(before) || _PREFIX_LETTERS[before] === 1;
      const endOk = !_isWordChar(after);
      if (startOk && endOk) { out.push(i); if (limit && out.length >= limit) break; }
      from = i + 1;
    }
    return out;
  }

  // Acronym guess: a single 2–6 letter Hebrew word with no gershayim likely
  // stands for an abbreviation → try inserting ״ before the last letter
  // ("רמבם" → "רמב״ם") as a fallback when the plain query finds nothing.
  function acronymVariant(q) {
    const w = q.trim();
    if (!/^[א-ת]{2,6}$/.test(w)) return null;
    return hebFinalize(w.slice(0, -1)) + '״' + w.slice(-1);
  }

  // Remove any existing highlight wrappers so the page can be re-searched.
  function clearHighlights(idoc) {
    const marks = idoc.querySelectorAll('.zim-hl');
    if (!marks.length) return;
    marks.forEach((m) => {
      const t = idoc.createTextNode(m.textContent);
      if (m.parentNode) m.parentNode.replaceChild(t, m);
    });
    try { idoc.body.normalize(); } catch (_) { /* ignore */ }
  }

  // Highlight query terms inside the loaded article (niqqud/final-form/prefix
  // insensitive), collect the marks for prev/next navigation, jump to the first.
  // Work is staged: text nodes are walked lazily in ~12ms slices (so typing and
  // scrolling stay responsive on long pages), the first hit is focused as soon
  // as it exists, a newer request / document change stops the old pass, and an
  // identical request on the same document is not repeated.
  let hlGen = 0;               // bumped per request; a stale slice stops itself
  let hlCapped = false;        // the mark cap was reached (more matches may exist)
  let hlLast = null;           // { doc, q, spans, capped } of the last COMPLETED pass
  const HL_MAX = 1000;
  const HL_SLICE_MS = 12;

  function highlightInIframe(query) {
    const gen = ++hlGen;
    let idoc;
    try { idoc = els.iframe.contentDocument; } catch (_) { idoc = null; }
    if (query && hlLast && idoc && hlLast.doc === idoc && hlLast.q === query) {
      hlSpans = hlLast.spans.slice(); hlIndex = 0; hlCapped = hlLast.capped;   // same search, same page: reuse
      updateMatchNav();
      if (hlSpans.length) focusMatch(0);
      return;
    }
    hlSpans = []; hlIndex = 0; hlCapped = false; hlLast = null;
    if (idoc && idoc.body) clearHighlights(idoc);
    updateMatchNav();
    if (!query) return;
    if (!idoc || !idoc.body) return;
    const terms = prepareTerms(query);
    if (!terms.length) { updateMatchNav(); return; }
    try {
      if (!idoc.getElementById('zim-hl-style')) {
        const st = idoc.createElement('style');
        st.id = 'zim-hl-style';
        st.textContent =
          '.zim-hl{background:#ffe15a !important;color:#000 !important;border-radius:2px;padding:0 1px;}' +
          '.zim-hl-current{background:#ff9800 !important;box-shadow:0 0 0 2px #ff9800;}';
        idoc.head.appendChild(st);
      }
    } catch (_) { /* ignore */ }

    const walker = idoc.createTreeWalker(idoc.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const tag = n.parentNode && n.parentNode.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let count = 0;
    let focused = false;
    const processNode = (t) => {
      const orig = t.nodeValue;
      // Build folded string + map[k] = index in orig of the k-th folded char.
      let norm = '';
      const map = [];
      for (let i = 0; i < orig.length; i++) {
        const f = foldChar(orig[i]);
        if (f) { norm += f; map.push(i); }
      }
      if (!norm) return;
      // Collect match ranges (in orig coordinates) for all terms.
      const ranges = [];
      for (const q of terms) {
        for (const idx of wordMatches(norm, q)) {
          const oStart = map[idx];
          const oEnd = (idx + q.length < map.length) ? map[idx + q.length] : orig.length;
          ranges.push([oStart, oEnd]);
        }
      }
      if (!ranges.length) return;
      ranges.sort((a, b) => a[0] - b[0]);
      // Merge overlaps.
      const merged = [];
      for (const r of ranges) {
        const lastR = merged[merged.length - 1];
        if (lastR && r[0] <= lastR[1]) lastR[1] = Math.max(lastR[1], r[1]);
        else merged.push([r[0], r[1]]);
      }
      const frag = idoc.createDocumentFragment();
      let pos = 0;
      for (const [a, b] of merged) {
        if (count >= HL_MAX) break;
        if (a > pos) frag.appendChild(idoc.createTextNode(orig.slice(pos, a)));
        const span = idoc.createElement('span');
        span.className = 'zim-hl';
        span.textContent = orig.slice(a, b);
        frag.appendChild(span);
        hlSpans.push(span);
        count++;
        pos = b;
      }
      if (pos < orig.length) frag.appendChild(idoc.createTextNode(orig.slice(pos)));
      if (t.parentNode) t.parentNode.replaceChild(frag, t);
    };

    let cur = walker.nextNode();
    const step = () => {
      if (gen !== hlGen) return;                       // superseded by a newer request
      let now = null;
      try { now = els.iframe.contentDocument; } catch (_) { now = null; }
      if (now !== idoc) return;                        // the document was replaced
      const t0 = Date.now();
      while (cur && count < HL_MAX) {
        const nxt = walker.nextNode();                 // advance BEFORE replacing the node
        processNode(cur);
        cur = nxt;
        if (cur && Date.now() - t0 > HL_SLICE_MS) {
          if (!focused && hlSpans.length) { focused = true; focusMatch(0); } else updateMatchNav();
          setTimeout(step, 0);
          return;
        }
      }
      hlCapped = count >= HL_MAX;                      // shown as "1000+" instead of claiming completeness
      hlLast = { doc: idoc, q: query, spans: hlSpans, capped: hlCapped };
      if (!focused && hlSpans.length) { focused = true; focusMatch(0); } else updateMatchNav();
    };
    step();
  }

  // ----- in-article find bar: match navigation (prev / next + counter) -----
  let findBarOpen = false;
  function updateMatchNav() {
    if (!els.matchNav) return;
    const n = hlSpans.length;
    // Show the nav bar only when it's useful: the user opened "find in page",
    // or there is more than one match to move between. A single highlighted
    // hit just stays marked, with no bar.
    els.matchNav.hidden = !(findBarOpen || n > 1);
    if (els.matchCount) els.matchCount.textContent = n ? ((hlIndex + 1) + '/' + n + (hlCapped ? '+' : '')) : '0/0';
  }
  function focusMatch(i) {
    if (!hlSpans.length) return;
    const prev = hlSpans[hlIndex];
    hlIndex = (i + hlSpans.length) % hlSpans.length;
    if (prev && prev.className !== 'zim-hl') prev.className = 'zim-hl';   // only the previous + new marks change
    hlSpans[hlIndex].className = 'zim-hl zim-hl-current';
    const el = hlSpans[hlIndex];
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      catch (_) { try { el.scrollIntoView(); } catch (_e) {} }
    }
    updateMatchNav();
  }
  function gotoMatch(delta) { if (hlSpans.length) focusMatch(hlIndex + delta); }
  function openFindBar() {
    if (!workerReady) return;
    findBarOpen = true;
    updateMatchNav();
    if (els.matchInput) { els.matchInput.focus(); try { els.matchInput.select(); } catch (_) {} }
  }
  function closeFindBar() {
    findBarOpen = false;
    if (els.matchInput) els.matchInput.value = '';
    try { highlightInIframe(''); } catch (_) {}   // unwrap marks + hide the bar
  }

  async function renderArticle(path, resp, highlight, tok) {
    tok = tok || beginNav();
    if (!isCurrentNav(tok)) return;
    const coll = new Set();
    activeCollectors.add(coll);
    try { await _renderArticle(path, resp, highlight, tok, coll); }
    finally { activeCollectors.delete(coll); }
  }

  async function _renderArticle(path, resp, highlight, tok, coll) {
    const html = new TextDecoder('utf-8').decode(resp.content);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const articleTitle = (doc.title || '').trim() || path;

    // Strip scripts entirely (security)
    doc.querySelectorAll('script').forEach((el) => el.remove());

    // Set base target so links stay in the iframe
    let base = doc.querySelector('base');
    if (!base) {
      base = doc.createElement('base');
      doc.head.insertBefore(base, doc.head.firstChild);
    }
    base.setAttribute('target', '_self');

    // Blend the article's native (MediaWiki-gray) page background into the
    // plugin's surface colour so no gray band shows around the content.
    try {
      const rootStyle = getComputedStyle(document.documentElement);
      const surface = (rootStyle.getPropertyValue('--color-surface') || '').trim() || '#ffffff';
      const onSurface = (rootStyle.getPropertyValue('--color-on-surface') || '').trim();
      const st = doc.createElement('style');
      st.textContent =
        'html{font-size:' + fontScale + '%;}' +
        'html,body{background:' + surface + ' !important;margin:0 !important;' +
        (onSurface ? 'color:' + onSurface + ';' : '') + '}' +
        // Neutralise MediaWiki's centred, max-width content columns and their
        // gray page background so no empty gray band shows beside the text.
        'body,.mw-body,.mw-parser-output,#content,#bodyContent,#mw-content-text,' +
        '.mw-page-container,.vector-body,.mw-content-container,#mw-page-base,#mw-head-base{' +
        'background:transparent !important;box-shadow:none !important;border:none !important;' +
        'max-width:none !important;width:auto !important;margin-inline:0 !important;}';
      doc.head.appendChild(st);
    } catch (_) { /* non-fatal */ }

    // Rewrite asset references in parallel
    const tasks = [];

    // <img>, <source>, <video>, <audio>, <track>: NOT loaded up front. Each is
    // tagged with its archive path (data-zim-lazy) and filled in by the parent
    // when it approaches the viewport (setupLazyMedia), so the text appears
    // without waiting for the media of the whole page.
    doc.querySelectorAll('img[src], source[src], video[src], audio[src], track[src]').forEach((el) => {
      const src = el.getAttribute('src');
      const resolved = resolvePath(src, path);
      if (!resolved) return;
      el.setAttribute('data-zim-lazy', resolved);
      if (el.tagName === 'IMG') { el.setAttribute('src', LAZY_PLACEHOLDER); el.removeAttribute('loading'); }
      else el.removeAttribute('src');
      if (el.tagName === 'VIDEO' || el.tagName === 'AUDIO') el.setAttribute('preload', 'none');
    });

    // srcset (just take first URL)
    doc.querySelectorAll('img[srcset], source[srcset]').forEach((el) => {
      el.removeAttribute('srcset'); // simpler: rely on src
    });

    // <link rel="stylesheet"> — fetch CSS, rewrite url() inside, swap to blob
    doc.querySelectorAll('link[rel~="stylesheet"][href]').forEach((el) => {
      const href = el.getAttribute('href');
      const resolved = resolvePath(href, path);
      if (!resolved) { el.remove(); return; }
      tasks.push(loadStyleSheet(resolved, coll, () => !isCurrentNav(tok)).then((u) => {
        if (u) el.setAttribute('href', u);
        else el.remove();
      }));
    });

    // <a> — keep href but mark as zim-internal so we can intercept
    doc.querySelectorAll('a[href]').forEach((el) => {
      const href = el.getAttribute('href');
      if (!href) return;
      if (href.startsWith('#')) return; // hash-only link → leave alone for in-page nav
      if (/^(mailto:|tel:|javascript:)/i.test(href)) {
        // Non-navigable-in-archive schemes — block; no target="_blank" (that
        // used to trigger a host-level "open new window" flow that crashed
        // the plugin). Leave the href as-is (hovering still shows it) and
        // just mark it (empty value = nothing openable); the click handler
        // below blocks the click.
        el.setAttribute('data-zim-external', '');
        return;
      }
      const resolved = resolvePath(href, path);
      if (!resolved) {
        // Doesn't resolve to a path inside this archive — an external site
        // (http/https, protocol-relative, or a bare domain). Block direct
        // navigation the same way, but if it's a real http(s) URL, capture
        // its absolute form so the click handler can offer to open it in the
        // system browser (after a confirmation — see confirmOpenExternal).
        let abs = '';
        try {
          const u = new URL(href, 'http://zim.local/' + path);
          if (u.protocol === 'http:' || u.protocol === 'https:') abs = u.href;
        } catch (_) { /* malformed href — leave abs empty */ }
        el.setAttribute('data-zim-external', abs);
        return;
      }
      el.setAttribute('data-zim-path', resolved);
      el.setAttribute('href', '#');
    });

    await Promise.all(tasks);

    // Commit point: a newer navigation / archive change since we started means
    // this page must not touch the DOM, history, recents or saved position.
    if (!isCurrentNav(tok)) return;
    pinnedKeys = coll;
    commitSeq++;
    const myDoc = ++docSeq;
    if (lazyDispose) { try { lazyDispose(); } catch (_) {} lazyDispose = null; }
    currentArticlePath = path;
    currentArticleTitle = articleTitle;
    savePosition(path);
    pushHistory(path, highlight);
    updateBookmarkBtn();
    addRecent(path, currentArticleTitle);
    evictBlobs();

    const finalHtml = '<!DOCTYPE html>' + doc.documentElement.outerHTML;

    // Show iframe
    els.welcome.style.display = 'none';
    els.iframe.style.display = '';
    els.iframe.srcdoc = finalHtml;

    els.iframe.onload = () => {
      if (myDoc !== docSeq) return;
      tocHeadings = []; tocCache = null;           // the previous document's heading refs must not outlive it
      try {
        const idoc = els.iframe.contentDocument;
        if (!idoc) return;
        lazyDispose = setupLazyMedia(idoc, myDoc, coll);
        idoc.addEventListener('click', (ev) => {
          let target = ev.target;
          while (target && target !== idoc.documentElement && target.tagName !== 'A') target = target.parentNode;
          if (target && target.tagName === 'A') {
            if (target.hasAttribute('data-zim-external')) {
              ev.preventDefault();
              const url = target.getAttribute('data-zim-external');
              if (url) confirmOpenExternal(url);
              else notifyError('קישור זה אינו נגיש מתוך התוסף.');
              return;
            }
            const zp = target.getAttribute('data-zim-path');
            if (zp) {
              ev.preventDefault();
              openByPath(zp);
            }
          }
        }, true);
      } catch (err) {
        console.warn('Cannot bind iframe click handler:', err);
      }
      // Highlight the newly rendered article: prefer an active find-in-page
      // query, otherwise the search term the result was opened with. This also
      // keeps the match-nav counter in sync with the currently open entry.
      try {
        if (findBarOpen && els.matchInput && els.matchInput.value.trim()) {
          highlightInIframe(els.matchInput.value.trim());
        } else {
          if (els.matchInput) els.matchInput.value = highlight || '';   // reflect the opened search term
          highlightInIframe(highlight);
        }
      } catch (_) {}
      // Refresh heading navigation for the newly rendered article.
      if (!els.searchBox.value.trim()) {
        renderTOC();
      } else if (els.tocList && !els.tocList.hidden) {
        renderHeadingsInto(els.tocList);   // keep the in-page heading list in sync
      }
    };

    setStatus(path, false);
  }

  // ----- lazy media (parent-driven, no scripts inside the sandboxed iframe) -----
  const LAZY_PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

  // Fill in img/video/audio sources only when they come within ~800px of the
  // viewport. Returns a function that tears the observer down. Without
  // IntersectionObserver everything loads right away (still through the queue).
  function setupLazyMedia(idoc, myDoc, coll) {
    let items;
    try { items = idoc.querySelectorAll('[data-zim-lazy]'); } catch (_) { return null; }
    if (!items.length) return null;
    const alive = () => myDoc === docSeq;
    const targets = new Set();
    items.forEach((el) => {
      const t = (el.tagName === 'SOURCE' || el.tagName === 'TRACK') ? (el.closest('video,audio,picture') || el) : el;
      targets.add(t);
    });
    const load = (t) => {
      if (!alive()) return;
      const list = [];
      if (t.hasAttribute('data-zim-lazy')) list.push(t);
      t.querySelectorAll('[data-zim-lazy]').forEach((x) => list.push(x));
      Promise.all(list.map(async (el) => {
        const p = el.getAttribute('data-zim-lazy');
        el.removeAttribute('data-zim-lazy');
        const u = await getBlobUrl(p, undefined, coll, () => !alive());
        if (!alive()) return;
        if (u) el.setAttribute('src', u); else el.removeAttribute('src');
      })).then(() => {
        if (alive() && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO')) { try { t.load(); } catch (_) { /* ignore */ } }
      });
    };
    let io = null;
    try {
      const win = idoc.defaultView;
      if (win && win.IntersectionObserver) {
        io = new win.IntersectionObserver((entries) => {
          entries.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); load(en.target); } });
        }, { rootMargin: '800px 0px' });
      }
    } catch (_) { io = null; }
    if (io) targets.forEach((t) => io.observe(t)); else targets.forEach(load);
    return () => { try { if (io) io.disconnect(); } catch (_) { /* ignore */ } };
  }

  // Processed CSS is cached under its own key (kind "c:"), separate from raw
  // resources, and remembers which Blob URLs it embeds (deps).
  function loadStyleSheet(path, coll, stale) {
    const key = 'c:' + path;
    if (coll) coll.add(key);
    const hit = touchBlob(key);
    if (hit) return Promise.resolve(hit.url);
    const running = blobInflight.get(key);
    if (running) { const m = blobMeta.get(key); if (m) m.stales.push(stale || neverStale); return running; }
    const gen = blobGen;
    const meta = { stales: [stale || neverStale] };
    blobMeta.set(key, meta);
    const jobStale = () => gen !== blobGen || meta.stales.every((f) => f());
    let p = null, depsRef = null;
    p = (async () => {
      try {
        const resp = await fetchEntry(path, true, { prio: PRIO.NAV, stale: jobStale });
        if (gen !== blobGen) return null;
        if (!resp || !resp.content || !resp.content.length) return null;
        let cssText = new TextDecoder('utf-8').decode(resp.content);

        // Rewrite url(...) inside CSS to Blob URLs of the referenced entries.
        const urlRegex = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
        const matches = [];
        let m;
        while ((m = urlRegex.exec(cssText)) !== null) {
          matches.push({ full: m[0], raw: m[2] });
        }
        const uniqueRefs = Array.from(new Set(matches.map((x) => x.raw)));
        const replacements = new Map();
        const deps = new Set();
        activeCollectors.add(deps);                  // protect deps while the stylesheet is built
        depsRef = deps;
        await Promise.all(uniqueRefs.map(async (ref) => {
          if (/^(data:|https?:|blob:)/i.test(ref)) { replacements.set(ref, ref); return; }
          const resolved = resolvePath(ref, path);
          if (!resolved) { replacements.set(ref, ref); return; }
          const u = await getBlobUrl(resolved, undefined, deps, jobStale);
          replacements.set(ref, u || ref);
        }));
        if (gen !== blobGen) return null;
        if (coll) deps.forEach((k) => coll.add(k));   // keep dependencies alive with the page
        cssText = cssText.replace(urlRegex, (full, q, ref) => {
          const r = replacements.get(ref);
          return 'url("' + (r || ref) + '")';
        });

        return storeBlob(key, new Blob([cssText], { type: 'text/css' }), deps);
      } catch (err) {
        if (!(err && err.stale)) console.warn('CSS load failed', path, err);
        return null;
      } finally {
        if (depsRef) activeCollectors.delete(depsRef);
        if (blobInflight.get(key) === p) { blobInflight.delete(key); blobMeta.delete(key); }
      }
    })();
    blobInflight.set(key, p);
    return p;
  }

  // -----------------------------------------------------------------------
  // UI bindings
  // -----------------------------------------------------------------------
  // Primary open: native picker (persistent token + range streaming).
  // Falls back to the hidden <input type=file> if the picker is unavailable.
  if (els.openBtn) {
    els.openBtn.addEventListener('click', async () => {
      const handled = await openViaPicker();
      if (!handled) els.fileInput.click();
    });
  }
  els.fileInput.addEventListener('change', (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (f) loadArchive(f);
  });

  els.searchBox.addEventListener('input', () => {
    suggestSeq++;                        // any edit/clear instantly invalidates older in-flight results
    onSuggestInput();
  });
  els.searchBox.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      runFullTextSearch();
    }
  });
  // Touch fallback: some WebViews don't focus an input on tap — force it so the
  // keyboard opens and typing works without needing a mouse click.
  els.searchBtn.addEventListener('click', () => { runFullTextSearch(); closeMoreMenu(); });
  els.homeBtn.addEventListener('click', () => {
    // Home clears an active search and closes the side panel + find bar.
    els.searchBox.value = '';
    suggestSeq++; onSuggestInput.cancel();     // a search still in flight must not repaint results
    panelOpen = false;
    clearPanel();
    closeFindBar();
    tryOpenMainPage();
    closeMoreMenu();
  });
  if (els.sidebarToggle) els.sidebarToggle.addEventListener('click', toggleSidebar);

  // Back/forward navigation history.
  if (els.navBack) els.navBack.addEventListener('click', () => goHistory(-1));
  if (els.navFwd)  els.navFwd.addEventListener('click', () => goHistory(1));

  // Bookmarks: star toggles the current article; the two list buttons (in
  // the "⋯" overflow menu) show the saved lists in the sidebar (reusing the
  // search-results panel).
  if (els.bookmarkToggle) els.bookmarkToggle.addEventListener('click', () => { toggleBookmark(); closeMoreMenu(); });
  if (els.bookmarksListBtn) els.bookmarksListBtn.addEventListener('click', () => { renderBookmarksList(); closeMoreMenu(); });
  if (els.recentListBtn) els.recentListBtn.addEventListener('click', () => { renderRecentList(); closeMoreMenu(); });

  // Article text size.
  if (els.fontDec) els.fontDec.addEventListener('click', () => setFontScale(fontScale - FONT_STEP));
  if (els.fontInc) els.fontInc.addEventListener('click', () => setFontScale(fontScale + FONT_STEP));

  // "⋯" overflow menu — opens under the button; closes on an outside click,
  // Escape, or after picking one of the list items above.
  function closeMoreMenu() {
    if (!els.moreMenu) return;
    els.moreMenu.hidden = true;
    if (els.moreMenuBtn) els.moreMenuBtn.setAttribute('aria-expanded', 'false');
  }
  if (els.moreMenuBtn && els.moreMenu) {
    els.moreMenuBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willShow = els.moreMenu.hidden;
      els.moreMenu.hidden = !willShow;
      els.moreMenuBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
    });
    document.addEventListener('click', (ev) => {
      if (!els.moreMenu.hidden && !els.moreMenu.contains(ev.target) && ev.target !== els.moreMenuBtn) closeMoreMenu();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !els.moreMenu.hidden) closeMoreMenu();
    });
  }

  // Cancel search → back to the table of contents (re-enables heading nav).
  if (els.sidebarClear) {
    els.sidebarClear.addEventListener('click', () => {
      els.searchBox.value = '';
      suggestSeq++; onSuggestInput.cancel();   // cancelling a search: drop its pending/in-flight results
      renderTOC();
      els.searchBox.focus();
    });
  }
  // Toggle: search in-content (with snippets) vs titles only.
  if (els.resultsScope) {
    els.resultsScope.addEventListener('click', () => {
      searchInContent = !searchInContent;
      updateScopeBtn();
      Otz.call('storage.set', { key: 'zimSearchInContent', value: searchInContent ? '1' : '0' }).catch(() => {});
      if (els.searchBox.value.trim()) onSuggestInput();
    });
    updateScopeBtn();
  }
  // Prev/next navigation between highlighted matches in the article.
  if (els.matchPrev) els.matchPrev.addEventListener('click', () => gotoMatch(-1));
  if (els.matchNext) els.matchNext.addEventListener('click', () => gotoMatch(1));
  if (els.matchClose) els.matchClose.addEventListener('click', closeFindBar);
  // Toggle: clicking "חפש בדף" again closes the find-in-page bar.
  if (els.findInPage) els.findInPage.addEventListener('click', () => {
    if (findBarOpen) closeFindBar(); else openFindBar();
    closeMoreMenu();
  });
  if (els.matchInput) {
    const onFindInput = debounce(() => {
      try { highlightInIframe(els.matchInput.value.trim()); } catch (_) {}
    }, 200);
    els.matchInput.addEventListener('input', onFindInput);
    els.matchInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); gotoMatch(ev.shiftKey ? -1 : 1); }
      else if (ev.key === 'Escape') { ev.preventDefault(); closeFindBar(); }
    });
  }
  // Expand/collapse the in-page heading navigation shown beside search results.
  if (els.tocToggle) {
    els.tocToggle.addEventListener('click', () => {
      const willShow = els.tocList.hidden;
      if (willShow) renderHeadingsInto(els.tocList);
      els.tocList.hidden = !willShow;
      if (els.tocArrow) els.tocArrow.textContent = willShow ? '▾' : '▸';
    });
  }

  // Archive switcher (like Kiwix): pick an open archive to switch to it.
  if (els.archiveSelect) {
    els.archiveSelect.addEventListener('change', (ev) => {
      switchToToken(ev.target.value);
    });
  }
  if (els.archiveRemove) {
    els.archiveRemove.addEventListener('click', async () => {
      const token = activeToken;
      if (!token) return;
      const current = library.find((a) => a.token === token);
      const c = await Otz.call('ui.showConfirm', {
        title: 'הסרת קובץ מהרשימה',
        content: 'להסיר את הקובץ "' + (current ? current.name : '') +
                 '" מרשימת הקבצים הפתוחים? הדף הנוכחי ייסגר.'
      }).catch(() => null);
      // { confirmed: true|false }; treat a missing/false answer as "no".
      if (!c || !c.success || !c.data || c.data.confirmed !== true) return;
      const next = library.find((a) => a.token !== token);
      removeFromLibrary(token);
      if (next) switchToToken(next.token);
      else resetToWelcome();
    });
  }

  // -----------------------------------------------------------------------
  // Ready-made archive downloads
  // -----------------------------------------------------------------------
  function openDrawer() {
    if (!els.drawer) return;
    els.drawer.hidden = false;
    els.drawerOverlay.hidden = false;
    els.drawer.setAttribute('aria-hidden', 'false');
    // Force reflow so the slide-in transition runs.
    void els.drawer.offsetWidth;
    els.drawer.classList.add('open');
  }

  function closeDrawer() {
    if (!els.drawer) return;
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawerOverlay.hidden = true;
    // Hide after the transition ends so it can't catch clicks.
    setTimeout(() => { els.drawer.hidden = true; }, 250);
  }

  async function downloadArchive(item, buttonEl) {
    // Direct download to disk via the Otzaria SDK. Requires the URL to be in
    // this manifest's network.allowlist AND in Otzaria's global allowlist.
    if (buttonEl && buttonEl.disabled) return;
    const nameEl = buttonEl ? buttonEl.querySelector('.dl-name') : null;
    const wasLabel = nameEl ? nameEl.textContent : null;
    if (buttonEl) buttonEl.disabled = true;
    if (nameEl) nameEl.textContent = '⏳ מוריד…';
    setStatus('מוריד את ' + item.title + '…', true);
    try {
      const resp = await Otz.call('network.download', { url: item.url, filename: item.filename });
      if (resp && resp.success && resp.data && resp.data.path) {
        setStatus('הקובץ נשמר: ' + resp.data.path, false);
        notifyOk(item.title + ' הורד בהצלחה אל: ' + resp.data.path);
      } else {
        const err = (resp && resp.error) || 'שגיאה לא ידועה';
        notifyError('הורדת ' + item.title + ' נכשלה: ' + (err.message || err));
      }
    } catch (err) {
      notifyError('הורדת ' + item.title + ' נכשלה: ' + (err && err.message ? err.message : err));
    } finally {
      if (buttonEl) buttonEl.disabled = false;
      if (nameEl && wasLabel != null) nameEl.textContent = wasLabel;
    }
  }

  if (els.downloadsToggle) els.downloadsToggle.addEventListener('click', () => { openDrawer(); closeMoreMenu(); });
  if (els.drawerClose)     els.drawerClose.addEventListener('click', closeDrawer);
  if (els.drawerOverlay)   els.drawerOverlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && els.drawer && !els.drawer.hidden) closeDrawer();
  });

  DOWNLOADS.forEach((item) => {
    const buttonEl = els[item.btn];
    if (buttonEl) buttonEl.addEventListener('click', () => downloadArchive(item, buttonEl));
  });

  // -----------------------------------------------------------------------
  // Theme
  // -----------------------------------------------------------------------
  function applyTheme(theme) {
    if (!theme || !theme.colorScheme) return;
    const cs = theme.colorScheme;
    const root = document.documentElement;
    if (cs.primary)    root.style.setProperty('--primary',   cs.primary);
    if (cs.onPrimary)  root.style.setProperty('--onPrimary', cs.onPrimary);
    if (cs.surface)    root.style.setProperty('--surface',   cs.surface);
    if (cs.onSurface)  root.style.setProperty('--onSurface', cs.onSurface);
    if (cs.surfaceContainerHighest) root.style.setProperty('--surface2', cs.surfaceContainerHighest);
    if (cs.outline)    root.style.setProperty('--outline',   cs.outline);
    if (cs.error)      root.style.setProperty('--error',     cs.error);
    if (theme.typography && theme.typography.fontFamily) {
      root.style.setProperty('--font', "'" + theme.typography.fontFamily + "', serif");
    }
  }

  let booted = false;
  Otz.on('plugin.boot', async (payload) => {
    if (payload && payload.theme) applyTheme(payload.theme);
    if (booted) return;                  // a repeated boot event must not restore twice
    booted = true;
    setStatus('מוכן. בחר/י קובץ ZIM כדי להתחיל.', false);
    loadFontScale();
    const pre = readRestoreState();      // independent reads run alongside the bookmark/recent loads
    // Global — loaded once, not per-archive. Awaited before restoring the
    // active archive so the first article's addRecent() (fired while
    // restoring) can't race a still-pending load and get overwritten.
    await Promise.all([loadBookmarks(), loadRecent()]);
    // Rebuild the library and re-open the last-used archive at its last article.
    restoreLibraryAndActive(pre);
  });
  Otz.on('theme.changed', applyTheme);

  // Test hook: exposed only when a harness pre-defines self.__ZIM_TEST__ (never in production).
  if (typeof self !== 'undefined' && self.__ZIM_TEST__) {
    self.__ZIM_TEST__.api = {
      PRIO: PRIO, workerCall: workerCall, disposeWorker: disposeWorker, queueStats: function () {
        return { queued: callQueue.length, inflight: pendingCalls.size, maxInflight: MAX_INFLIGHT };
      },
      setWorker: function (w) { worker = w; workerReady = true; },
      getWorker: function () { return worker; },
      getBlobUrl: getBlobUrl, clearBlobCache: clearBlobCache, evictBlobs: evictBlobs,
      setBlobBudget: function (n) { BLOB_BUDGET = n; },
      pin: function (keys) { pinnedKeys = new Set(keys); },
      blobStats: function () { return { entries: blobEntries.size, bytes: blobBytes, inflight: blobInflight.size }; },
      h9: _h9, sha: _sha, wordMatches: wordMatches, normHeb: normHeb, prepareTerms: prepareTerms,
      hebFinalize: hebFinalize, acronymVariant: acronymVariant, resolvePath: resolvePath,
      rw: _rw, probeRange: _probeRange, nm: _nm, mp: _mp, fp: _fp,
      renderArticle: renderArticle, highlightInIframe: highlightInIframe, collectHeadings: collectHeadings,
      hlState: function () { return { n: hlSpans.length, capped: hlCapped, index: hlIndex }; }, focusMatch: focusMatch,
      beginNav: beginNav, isCurrentNav: isCurrentNav, newCollector: function () { return new Set(); }
    };
  }

  // If no boot event arrives (e.g. plain browser preview), still show ready
  setTimeout(() => {
    if (!els.status.textContent) setStatus('מוכן. בחר/י קובץ ZIM כדי להתחיל.', false);
  }, 500);
})();
