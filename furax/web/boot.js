// Furax Studio para iPad (navegador) - partida: imita o que o Windows dá ao programa
// (arquivos, pastas, janelas de abrir/salvar) e depois carrega o mesmo código do Windows.
(function () {
  'use strict';
  const me = document.currentScript;
  const SITE = new URL('..', me.src).href;          // pasta do site (furax/)
  const PAGE = me.getAttribute('data-page') || 'editor';
  const SCRIPTS = (me.getAttribute('data-scripts') || '').split(/\s+/).filter(Boolean);
  window.__FURAX_WEB = true;
  window.__FURAX_SITE = SITE;
  window.__dirname = '/app/src';

  // ---------- erros na tela (para ele mandar print) ----------
  const showErr = (msg) => {
    let b = document.getElementById('webErr');
    if (!b) {
      b = document.createElement('div'); b.id = 'webErr';
      b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#7a1010;color:#fff;font:13px system-ui;padding:8px 36px 8px 10px;border-radius:8px;max-height:30vh;overflow:auto;white-space:pre-wrap';
      const x = document.createElement('button'); x.textContent = '×'; x.style.cssText = 'position:absolute;right:6px;top:4px;background:none;border:0;color:#fff;font-size:20px';
      x.onclick = () => b.remove(); b.appendChild(x);
      (document.body || document.documentElement).appendChild(b);
    }
    const p = document.createElement('div'); p.textContent = 'Erro: ' + msg; b.appendChild(p);
  };
  window.__showErr = showErr;
  window.addEventListener('error', (e) => { if (e && e.message && !/ResizeObserver/.test(e.message)) showErr(e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; const m = String((r && r.message) || r || ''); if (m && !/AbortError|NotAllowedError|The play\(\) request/.test(m)) showErr(m); });

  // ---------- Buffer (parecido com o do Windows) ----------
  const te = new TextEncoder(), td = new TextDecoder();
  const b64enc = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const b64dec = (s) => { const bin = atob(String(s).replace(/[^A-Za-z0-9+/=]/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  class Buffer extends Uint8Array {
    static from(x, enc) {
      if (typeof x === 'string') {
        if (enc === 'base64') return Buffer.wrap(b64dec(x));
        if (enc === 'latin1' || enc === 'binary' || enc === 'ascii') { const u = new Buffer(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i) & 255; return u; }
        return Buffer.wrap(te.encode(x));
      }
      if (x instanceof ArrayBuffer) return new Buffer(x);
      if (ArrayBuffer.isView(x)) { const b = new Buffer(x.byteLength); b.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); return b; }
      if (Array.isArray(x)) return Buffer.wrap(Uint8Array.from(x));
      return new Buffer(0);
    }
    static wrap(u8) { return new Buffer(u8.buffer, u8.byteOffset, u8.byteLength); }
    static alloc(n) { return new Buffer(n); }
    static isBuffer(x) { return x instanceof Uint8Array; }
    static concat(list, total) {
      if (total == null) total = list.reduce((s, b) => s + b.length, 0);
      const out = new Buffer(total); let o = 0;
      for (const b of list) { if (o >= total) break; out.set(b.subarray(0, total - o), o); o += b.length; }
      return out;
    }
    toString(enc, start, end) {
      const u = this.subarray(start || 0, end == null ? this.length : end);
      if (enc === 'base64') return b64enc(u);
      if (enc === 'ascii' || enc === 'latin1' || enc === 'binary') { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return s; }
      if (enc === 'hex') return Array.from(u, (v) => v.toString(16).padStart(2, '0')).join('');
      return td.decode(u);
    }
    get dv() { return new DataView(this.buffer, this.byteOffset, this.byteLength); }
    readInt16LE(o) { return this.dv.getInt16(o, true); }
    readUInt16LE(o) { return this.dv.getUint16(o, true); }
    readUInt32LE(o) { return this.dv.getUint32(o, true); }
    readInt32LE(o) { return this.dv.getInt32(o, true); }
    readUInt32BE(o) { return this.dv.getUint32(o, false); }
    readFloatLE(o) { return this.dv.getFloat32(o, true); }
    equals(b) { if (b.length !== this.length) return false; for (let i = 0; i < b.length; i++) if (b[i] !== this[i]) return false; return true; }
  }
  window.Buffer = Buffer;
  window.process = { env: {}, platform: 'ipados', versions: {}, cwd: () => '/' };

  // ---------- caminhos (estilo Linux) ----------
  const norm = (p) => {
    p = String(p || '').replace(/\\/g, '/').replace(/^[a-zA-Z]:\//, '/');
    const abs = p.startsWith('/');
    const out = [];
    for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); }
    return (abs ? '/' : '') + out.join('/') || (abs ? '/' : '.');
  };
  const path = {
    sep: '/', delimiter: ':',
    normalize: norm,
    join: (...a) => norm(a.filter((x) => x !== undefined && x !== null && x !== '').join('/')),
    resolve: (...a) => { let r = ''; for (const x of a) { const s = String(x).replace(/\\/g, '/'); r = s.startsWith('/') || /^[a-zA-Z]:/.test(s) ? s : r + '/' + s; } return norm(r.startsWith('/') ? r : '/' + r); },
    dirname: (p) => { p = norm(p); const i = p.lastIndexOf('/'); return i <= 0 ? (p.startsWith('/') ? '/' : '.') : p.slice(0, i); },
    basename: (p, ext) => { let b = String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').split('/').pop(); if (ext && b.toLowerCase().endsWith(ext.toLowerCase())) b = b.slice(0, -ext.length); return b; },
    extname: (p) => { const b = path.basename(p); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i) : ''; },
    isAbsolute: (p) => /^([a-zA-Z]:)?[\\/]/.test(String(p)),
    relative: (a, b) => { a = norm(a).split('/'); b = norm(b).split('/'); while (a.length && b.length && a[0] === b[0]) { a.shift(); b.shift(); } return a.map(() => '..').concat(b).join('/'); },
    parse: (p) => ({ dir: path.dirname(p), base: path.basename(p), ext: path.extname(p), name: path.basename(p, path.extname(p)), root: '/' })
  };
  path.posix = path; path.win32 = path;

  // ---------- arquivos do app (no site) ----------
  const ASSET_MAP = [['/app/node_modules/@mediapipe/tasks-vision/', 'lib/mediapipe/'], ['/app/node_modules/three/build/', 'lib/three/'], ['/app/', '']];
  const assetUrl = (p) => {
    p = norm(p);
    if (/\/windows\/fonts\//i.test(p)) return SITE + 'fonts/Inter.ttf';
    for (const [a, b] of ASSET_MAP) if (p.startsWith(a)) return SITE + b + p.slice(a.length).split('/').map(encodeURIComponent).join('/');
    return null;
  };
  const ASSETS = new Set(window.__FURAX_ASSETS || []);
  const isAsset = (p) => { p = norm(p); if (/\/windows\/fonts\//i.test(p)) return true; if (!p.startsWith('/app/')) return false; return !ASSETS.size || ASSETS.has(p.slice(5).replace(/^node_modules\/@mediapipe\/tasks-vision\//, 'lib/mediapipe/').replace(/^node_modules\/three\/build\//, 'lib/three/')); };
  const assetCache = new Map();
  const syncFetch = (url) => {
    const x = new XMLHttpRequest();
    x.open('GET', url, false);
    x.overrideMimeType('text/plain; charset=x-user-defined');
    x.send(null);
    if (x.status && x.status !== 200) throw new Error('não abriu ' + url);
    const s = x.responseText; const u = new Buffer(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
    return u;
  };
  const prefetch = async (p) => {
    p = norm(p);
    if (assetCache.has(p)) return assetCache.get(p);
    const r = await fetch(assetUrl(p)); if (!r.ok) throw new Error('não abriu ' + p);
    const u = Buffer.wrap(new Uint8Array(await r.arrayBuffer()));
    assetCache.set(p, u); return u;
  };

  // ---------- "disco" do iPad: arquivos guardados no navegador (IndexedDB) ----------
  // cada arquivo: { dir:false, data: Uint8Array | Blob, mtime } ; pastas: { dir:true, mtime }
  const files = new Map();
  const blobUrls = new Map();
  let db = null;
  const idb = (mode, fn) => new Promise((res, rej) => {
    if (!db) { res(null); return; }
    const tx = db.transaction('f', mode); const st = tx.objectStore('f');
    let out; try { out = fn(st); } catch (e) { rej(e); return; }
    tx.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
    tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  });
  const persist = (p) => {
    const e = files.get(p);
    if (!db) return;
    const t = db.transaction('f', 'readwrite'); const st = t.objectStore('f');
    if (!e) st.delete(p); else st.put({ dir: !!e.dir, data: e.data || null, mtime: e.mtime }, p);
    t.onerror = () => { if (String(t.error).match(/Quota/i)) showErr('O iPad está sem espaço para guardar os arquivos do Furax. Apague vídeos antigos em Ajustes > Geral > Armazenamento.'); };
  };
  const ensureDir = (d) => {
    d = norm(d);
    if (d === '/' || d === '.' || files.has(d)) return;
    ensureDir(path.dirname(d));
    files.set(d, { dir: true, mtime: Date.now() }); persist(d);
  };
  const sizeOf = (e) => (e.dir ? 0 : e.data instanceof Blob ? e.data.size : e.data ? e.data.byteLength || e.data.length || 0 : 0);
  const enoent = (p) => { const err = new Error(`ENOENT: no such file or directory, '${p}'`); err.code = 'ENOENT'; return err; };
  const toBytes = (d) => (typeof d === 'string' ? Buffer.from(d) : d instanceof ArrayBuffer ? Buffer.from(d) : ArrayBuffer.isView(d) ? Buffer.from(d) : d);

  const fs = {
    existsSync: (p) => { p = norm(p); return files.has(p) || isAsset(p); },
    statSync: (p) => {
      p = norm(p);
      const e = files.get(p);
      if (!e) { if (isAsset(p)) return { size: 0, mtimeMs: 0, isDirectory: () => false, isFile: () => true }; throw enoent(p); }
      return { size: sizeOf(e), mtimeMs: e.mtime, mtime: new Date(e.mtime), isDirectory: () => !!e.dir, isFile: () => !e.dir };
    },
    mkdirSync: (p) => { ensureDir(p); },
    readdirSync: (p, opt) => {
      p = norm(p);
      if (!files.has(p) && p !== '/') throw enoent(p);
      const pre = p === '/' ? '/' : p + '/';
      const names = [];
      for (const [k, e] of files) if (k.startsWith(pre) && k.length > pre.length && !k.slice(pre.length).includes('/')) names.push([k.slice(pre.length), e]);
      if (opt && opt.withFileTypes) return names.map(([n, e]) => ({ name: n, isFile: () => !e.dir, isDirectory: () => !!e.dir }));
      return names.map(([n]) => n);
    },
    readFileSync: (p, enc) => {
      p = norm(p);
      const e = files.get(p);
      let u;
      if (!e) {
        if (!isAsset(p)) throw enoent(p);
        u = assetCache.get(p) || syncFetch(assetUrl(p));
        assetCache.set(p, u);
      } else if (e.dir) { const err = new Error('EISDIR ' + p); err.code = 'EISDIR'; throw err; } else if (e.data instanceof Blob) {
        if (e.bytes) u = e.bytes;
        else { u = syncFetch(fs.blobUrl(p)); if (u.length < 64 * 1048576) e.bytes = u; }
      } else u = toBytes(e.data);
      if (!(u instanceof Buffer)) u = Buffer.wrap(u);
      const en = typeof enc === 'string' ? enc : enc && enc.encoding;
      return en ? u.toString(en) : u;
    },
    writeFileSync: (p, data) => {
      p = norm(p); ensureDir(path.dirname(p));
      const old = files.get(p); if (old && old.dir) throw new Error('EISDIR ' + p);
      const d = data instanceof Blob ? data : toBytes(data);
      files.set(p, { dir: false, data: d, mtime: Date.now() });
      if (blobUrls.has(p)) { URL.revokeObjectURL(blobUrls.get(p)); blobUrls.delete(p); }
      persist(p);
    },
    appendFileSync: (p, data) => { let cur = new Uint8Array(0); try { cur = fs.readFileSync(p); } catch (e) {} const add = toBytes(data); const out = new Buffer(cur.length + add.length); out.set(cur); out.set(add, cur.length); fs.writeFileSync(p, out); },
    unlinkSync: (p) => { p = norm(p); if (!files.has(p)) throw enoent(p); files.delete(p); if (blobUrls.has(p)) { URL.revokeObjectURL(blobUrls.get(p)); blobUrls.delete(p); } persist(p); },
    rmSync: (p) => { p = norm(p); for (const k of Array.from(files.keys())) if (k === p || k.startsWith(p + '/')) { files.delete(k); persist(k); } },
    renameSync: (a, b) => {
      a = norm(a); b = norm(b);
      const e = files.get(a); if (!e) throw enoent(a);
      ensureDir(path.dirname(b));
      files.set(b, Object.assign({}, e, { mtime: Date.now() })); files.delete(a);
      persist(b); persist(a);
    },
    copyFileSync: (a, b) => { a = norm(a); const e = files.get(a); if (!e) { if (isAsset(a)) { fs.writeFileSync(b, fs.readFileSync(a)); return; } throw enoent(a); } ensureDir(path.dirname(norm(b))); files.set(norm(b), { dir: false, data: e.data, mtime: Date.now() }); persist(norm(b)); },
    // extras do navegador
    blobUrl: (p) => {
      p = norm(p);
      const e = files.get(p);
      if (!e) return assetUrl(p) || '';
      if (blobUrls.has(p)) return blobUrls.get(p);
      const b = e.data instanceof Blob ? e.data : new Blob([toBytes(e.data)], { type: mimeOf(p) });
      const u = URL.createObjectURL(b.type ? b : new Blob([b], { type: mimeOf(p) }));
      blobUrls.set(p, u); return u;
    },
    blobOf: (p) => { p = norm(p); const e = files.get(p); if (!e || e.dir) return null; return e.data instanceof Blob ? e.data : new Blob([toBytes(e.data)], { type: mimeOf(p) }); },
    putBlob: (p, blob) => { p = norm(p); ensureDir(path.dirname(p)); files.set(p, { dir: false, data: blob, mtime: Date.now() }); if (blobUrls.has(p)) { URL.revokeObjectURL(blobUrls.get(p)); blobUrls.delete(p); } persist(p); },
    list: () => Array.from(files.keys()),
    prefetch,
    assetUrl
  };
  fs.promises = { readFile: async (p, e) => fs.readFileSync(p, e), writeFile: async (p, d) => fs.writeFileSync(p, d) };
  const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', svg: 'image/svg+xml', json: 'application/json', furax: 'application/json', srt: 'text/plain', zip: 'application/zip', ttf: 'font/ttf' };
  const mimeOf = (p) => MIME[path.extname(p).slice(1).toLowerCase()] || 'application/octet-stream';
  fs.mimeOf = mimeOf;
  window.__VFS = fs;

  // ---------- janela do Windows (IPC) ----------
  const handlers = {}, syncHandlers = {}, listeners = {};
  const ipc = {
    sendSync: (ch, ...a) => (syncHandlers[ch] ? syncHandlers[ch](...a) : (console.warn('ipc sync', ch), null)),
    send: (ch, ...a) => { if (syncHandlers[ch]) syncHandlers[ch](...a); else if (handlers[ch]) handlers[ch](...a); },
    invoke: async (ch, ...a) => (handlers[ch] ? handlers[ch](...a) : (console.warn('ipc', ch), null)),
    on: (ch, fn) => { (listeners[ch] = listeners[ch] || []).push(fn); },
    once: (ch, fn) => { const w = (...a) => { listeners[ch] = listeners[ch].filter((x) => x !== w); fn(...a); }; ipc.on(ch, w); },
    removeAllListeners: (ch) => { delete listeners[ch]; },
    emit: (ch, ...a) => { for (const f of (listeners[ch] || []).slice()) f({}, ...a); },
    handle: (ch, fn) => { handlers[ch] = fn; },
    handleSync: (ch, fn) => { syncHandlers[ch] = fn; }
  };
  window.__IPC = ipc;
  ipc.handleSync('ffmpeg-path', () => '');
  ipc.handleSync('user-data', () => '/Dados');
  ipc.handleSync('videos-dir', () => '/Exportados');
  ipc.handleSync('app-version', () => window.__FURAX_VERSION || '1.0.3');
  ipc.handleSync('startup-file', () => null);
  ipc.handleSync('gpu-summary', () => 'chip do iPad');
  ipc.handleSync('set-title', (t) => { document.title = String(t || 'Furax Studio').replace(/ - Furax Studio [\d.]+$/, ' - Furax Studio'); });
  ipc.handleSync('app-ready', () => {});
  ipc.handleSync('enc-progress', () => {});

  // ---------- require() ----------
  const hash = (s) => {
    let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
    s = String(s);
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822507) ^ (h2 >>> 13); }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(2);
  };
  const noProc = () => { const err = new Error('no iPad não existe ffmpeg'); err.code = 'ENOENT'; throw err; };
  const mods = {
    electron: { ipcRenderer: ipc, shell: { openExternal: (u) => window.open(u, '_blank') } },
    fs, path,
    os: { homedir: () => '/Documentos', tmpdir: () => '/tmp', platform: () => 'ipados', cpus: () => new Array(navigator.hardwareConcurrency || 4).fill({}), totalmem: () => 4e9, EOL: '\n' },
    crypto: { createHash: () => { let s = ''; const o = { update: (x) => { s += typeof x === 'string' ? x : new TextDecoder().decode(x); return o; }, digest: () => hash(s) }; return o; }, randomUUID: () => (crypto.randomUUID ? crypto.randomUUID() : hash(Math.random())) },
    child_process: { spawn: noProc, execFile: (a, b, c, cb) => { const f = [b, c, cb].find((x) => typeof x === 'function'); if (f) f(new Error('sem ffmpeg')); }, execSync: noProc, exec: (c, cb) => cb && cb(new Error('sem ffmpeg')) },
    zlib: { gunzipSync: (b) => Buffer.wrap(window.fflate.gunzipSync(b)), inflateSync: (b) => Buffer.wrap(window.fflate.inflateSync(b)) }
  };
  window.require = (name) => {
    if (mods[name]) return mods[name];
    if (/vision_bundle\.cjs$/.test(name)) { if (window.__MP_VISION) return window.__MP_VISION; throw new Error('IA ainda carregando'); }
    throw new Error('módulo não existe no iPad: ' + name);
  };

  // ---------- carregar ----------
  let readyRes; window.__furaxReady = new Promise((r) => { readyRes = r; });
  window.__furaxReadyResolve = () => readyRes();
  const loadScript = (src, isModule) => new Promise((res) => {
    const s = document.createElement('script');
    if (isModule) s.type = 'module';
    s.async = false; s.src = src;
    s.onload = res; s.onerror = () => { showErr('não carregou ' + src); res(); };
    document.head.appendChild(s);
  });
  const openDb = () => new Promise((res) => {
    let rq;
    try { rq = indexedDB.open('furax-studio', 1); } catch (e) { res(null); return; }
    rq.onupgradeneeded = () => rq.result.createObjectStore('f');
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => res(null);
    setTimeout(() => res(null), 8000);
  });
  const loadAll = () => new Promise((res) => {
    if (!db) { res(); return; }
    const tx = db.transaction('f', 'readonly'); const st = tx.objectStore('f');
    const rq = st.openCursor();
    rq.onsuccess = () => { const c = rq.result; if (c) { const v = c.value; files.set(c.key, { dir: !!v.dir, data: v.data, mtime: v.mtime || Date.now() }); c.continue(); } };
    tx.oncomplete = () => res(); tx.onerror = () => res();
  });

  (async () => {
    // a mesma memória do editor quando roda dentro dele (exportação)
    let shared = null;
    try { if (window.parent !== window && window.parent.__VFS) shared = window.parent.__VFS; } catch (e) {}
    if (shared) {
      window.__VFS = shared;
      Object.assign(mods.fs, shared);
      mods.fs = shared; window.require = ((orig) => (n) => (n === 'fs' ? shared : orig(n)))(window.require);
    } else {
      db = await openDb();
      await loadAll();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      for (const d of ['/Dados', '/Dados/cache', '/Documentos', '/Documentos/Furax Studio', '/Exportados', '/Midias', '/tmp']) ensureDir(d);
      // limpa temporários
      for (const k of Array.from(files.keys())) if (k.startsWith('/tmp/')) { files.delete(k); persist(k); }
    }
    if (PAGE === 'editor') {
      let gl2 = null; try { gl2 = document.createElement('canvas').getContext('webgl2'); } catch (e) {}
      if (!gl2) showErr('Este navegador não liga a parte gráfica (WebGL2). No iPad: abra no Safari e atualize o iPadOS em Ajustes > Geral > Atualização de Software.');
    }
    for (const s of SCRIPTS) await loadScript(s.startsWith('~') ? SITE + s.slice(1) : s, /\.mjs$|three3d\.js$|^module:/.test(s) || s.endsWith('#module'));
    readyRes();
  })();
})();
