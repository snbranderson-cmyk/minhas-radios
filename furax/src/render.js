// Furax Studio - monta cada quadro: busca as mídias, calcula camadas e manda para o motor
'use strict';

const DEFAULT_COLOR_STR = JSON.stringify(S.defaultColor());


// Leitor de quadros pelo ffmpeg (exportação): decodifica em sequência, com a placa de vídeo,
// em vez de pular quadro a quadro no <video> (isso era o que deixava o render lento).
class FFReader {
  constructor(path, start, rate, w, h, nw, nh) {
    this.start = start; this.rate = rate; this.w = w; this.h = h; this.nw = nw; this.nh = nh;
    this.fsz = w * h * 4; this.frames = []; this.chunks = []; this.len = 0; this.next = 0; this.last = null;
    this.eof = false; this.waiter = null; this.failed = false;
    const hw = CFG.get('hwDecode') === 'off' ? [] : ['-hwaccel', 'auto'];
    const args = ['-hide_banner', '-loglevel', 'error', ...hw, '-ss', Math.max(0, start).toFixed(4), '-i', path, '-an', '-sn',
      '-vf', `fps=${rate.toFixed(6)},scale=${w}:${h}:flags=bicubic,format=rgba`, '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'];
    this.p = U.cp.spawn(U.FFMPEG, args, { windowsHide: true });
    this.p.stderr.on('data', () => {});
    this.p.on('error', () => { this.failed = true; this.eof = true; this.wake(); });
    this.p.stdout.on('data', (d) => {
      this.chunks.push(d); this.len += d.length;
      while (this.len >= this.fsz) {
        const all = this.chunks.length === 1 ? this.chunks[0] : Buffer.concat(this.chunks, this.len);
        this.frames.push(all.subarray(0, this.fsz));
        const rest = all.subarray(this.fsz);
        this.chunks = rest.length ? [Buffer.from(rest)] : []; this.len = rest.length;
      }
      if (this.frames.length > 3) this.p.stdout.pause();
      this.wake();
    });
    this.p.stdout.on('end', () => { this.eof = true; this.wake(); });
  }
  wake() { if (this.waiter) { const w = this.waiter; this.waiter = null; w(); } }
  async read() {
    while (!this.frames.length) {
      if (this.eof) return null;
      await new Promise((r) => { this.waiter = r; setTimeout(r, 15000); });
    }
    const f = this.frames.shift();
    if (this.frames.length <= 1) this.p.stdout.resume();
    return f;
  }
  // devolve o quadro do tempo st da mídia, ou null se precisar recomeçar dali
  async frameAt(st) {
    const idx = Math.round((st - this.start) * this.rate);
    if (idx < this.next - 1 || idx > this.next + this.rate * 3) return null;
    while (this.next <= idx) {
      const f = await this.read();
      if (!f) break;
      this.last = f; this.next++;
    }
    if (!this.last) return null;
    if (this.lastIdx !== this.next) {
      const img = new ImageData(new Uint8ClampedArray(this.last.buffer, this.last.byteOffset, this.fsz), this.w, this.h);
      img.videoWidth = this.nw; img.videoHeight = this.nh; img.__key = Math.random();
      this.img = img; this.lastIdx = this.next;
    }
    return this.img;
  }
  close() { try { this.p.kill(); } catch (e) {} }
}

class Renderer {
  constructor(engine, mode) {
    this.eng = engine;
    this.mode = mode; // 'preview' | 'export'
    this.els = new Map();
    this.imgs = new Map();
    this.aiLast = new Map();
    this.attachLast = new Map();
    this.playing = false;
    this.readers = new Map();
    this.ffFrames = new Map();
  }

  // ---- leitores ffmpeg (só na exportação) ----
  readerFor(c) {
    const m = S.media(c.mediaId);
    if (!m || !m.width || !m.height || !U.exists(m.path)) return null;
    if (c.freeze !== null && c.freeze !== undefined) return null;
    if (c.keys && c.keys.remap && c.keys.remap.length) return null;
    return m;
  }
  async readerFrame(c, st, fps) {
    const m = this.readerFor(c);
    if (!m) return null;
    if (!m.rotChecked) {
      const info = await U.probe(m.path);
      m.rotChecked = true; m.hdr = !!info.hdr; m.rotation = info.rotation || 0;
      m.width = info.width; m.height = info.height;
    }
    if (m.hdr) return null;
    const key = 'v' + c.id;
    const rate = fps / Math.max(0.05, c.speed || 1);
    let r = this.readers.get(key);
    let f = r && !r.failed ? await r.frameAt(st) : null;
    if (!f) {
      if (r) r.close();
      const W = S.p.settings.width, H = S.p.settings.height;
      const k = Math.min(1, (2 * W) / m.width, (2 * H) / m.height);
      const w = Math.max(2, Math.round(m.width * k / 2) * 2), h = Math.max(2, Math.round(m.height * k / 2) * 2);
      r = new FFReader(m.path, st, rate, w, h, m.width, m.height);
      if (process.env.FURAX_DEBUG) console.warn('READER', m.path, w, h, m.width, m.height, st);
      this.readers.set(key, r);
      f = await r.frameAt(st);
      if (!f) { r.close(); this.readers.delete(key); return null; }
    }
    r.used = performance.now();
    return f;
  }
  closeReaders() { for (const r of this.readers.values()) r.close(); this.readers.clear(); this.ffFrames.clear(); }

  srcPath(m) {
    if (this.mode !== 'export' && S.p.useProxies !== false && m.eproxy && U.exists(m.eproxy)) return m.eproxy;
    if (m.proxy && U.exists(m.proxy) && m.canPlay !== true) return m.proxy;
    return m.path;
  }

  videoEl(c, mediaId) {
    const m = S.media(mediaId || c.mediaId);
    if (!m) return null;
    const key = (mediaId ? 'f' : 'v') + c.id;
    let e = this.els.get(key);
    const src = U.fileUrl(this.srcPath(m));
    if (!e || e.__src !== src) {
      if (e) { e.pause(); e.removeAttribute('src'); e.load(); }
      e = document.createElement('video');
      e.muted = true; e.playsInline = true; e.preload = 'auto'; e.crossOrigin = 'anonymous';
      e.__src = src; e.src = src;
      e.addEventListener('seeked', () => { if (this.onSeeked) this.onSeeked(); });
      e.addEventListener('loadeddata', () => { if (this.onSeeked) this.onSeeked(); });
      this.els.set(key, e);
    }
    e.__used = performance.now();
    return e;
  }

  imageEl(mediaId) {
    const m = S.media(mediaId);
    if (!m) return null;
    let e = this.imgs.get(mediaId);
    const src = U.fileUrl(this.srcPath(m));
    if (!e || e.__src !== src) {
      e = new Image();
      e.crossOrigin = 'anonymous';
      e.__src = src; e.src = src;
      e.onload = () => { if (this.onSeeked) this.onSeeked(); };
      this.imgs.set(mediaId, e);
    }
    return e;
  }

  // Libera vídeos que não estão em uso
  gc() {
    const now = performance.now();
    for (const [k, r] of this.readers) if (now - (r.used || 0) > 4000) { r.close(); this.readers.delete(k); }
    for (const [k, e] of this.els) {
      if (now - (e.__used || 0) > 15000) { e.pause(); e.removeAttribute('src'); e.load(); this.els.delete(k); this.eng.dropTex(k); }
    }
    this.eng.gcTextures();
  }

  srcTime(c, t) {
    const m = S.media(c.mediaId);
    let st = c.freeze !== null && c.freeze !== undefined ? c.freeze : c.in + S.remapLen(c, t - c.start);
    if (m && m.duration) st = U.clamp(st, 0, Math.max(0, m.duration - 0.04));
    return st;
  }

  visibleAt(t) {
    if (this.mode === 'preview' && window.RC && RC.useRenders) { const r = RC.clipAt(t); if (r) return [r]; }
    return this.visibleRaw(t);
  }
  visibleRaw(t) {
    const out = [];
    const tracks = S.videoTracks();
    for (const tr of tracks) {
      if (tr.hidden) continue;
      for (const c of S.clipsOn(tr.id)) if (t >= c.start - 1e-6 && t < c.start + c.dur - 1e-6) out.push(c);
    }
    return out;
  }

  // Exportação: posiciona cada vídeo exatamente no quadro certo
  async prepare(t, fps) {
    const waits = [];
    const seekTo = (el, st) => {
      if (!el) return;
      const tol = 0.45 / fps;
      const go = async () => {
        if (el.readyState < 2) await waitEvt(el, 'loadeddata', 8000);
        if (Math.abs(el.currentTime - st) > tol || el.__needFirst !== false) {
          el.__needFirst = false;
          el.currentTime = st;
          await waitEvt(el, 'seeked', 8000);
        }
      };
      waits.push(go());
    };
    this.ffFrames.clear();
    for (const c of this.visibleAt(t)) {
      if (c.type === 'video' && this.mode === 'export' && CFG.get('ffRead') !== false && this.readerFor(c)) {
        waits.push(this.readerFrame(c, this.srcTime(c, t), fps).then((f) => { if (f) this.ffFrames.set(c.id, f); else seekTo(this.videoEl(c), this.srcTime(c, t)); }));
        continue;
      }
      if (c.type === 'video') seekTo(this.videoEl(c), this.srcTime(c, t));
      if (c.type === 'image') { const im = this.imageEl(c.mediaId); if (!im.complete) waits.push(waitEvt(im, 'load', 8000)); }
      if (c.seg && c.seg.on && c.seg.fillMediaId) {
        const fm = S.media(c.seg.fillMediaId);
        if (fm && fm.kind === 'video') { const fe = this.videoEl(c, fm.id); seekTo(fe, (t - c.start) % Math.max(0.1, fm.duration)); }
      }
    }
    await Promise.all(waits);
    await this.prepareNested(t, fps);
  }

  // Preview: mantém vídeos tocando juntos com a linha do tempo
  syncPlayback(t, playing) {
    const active = new Set();
    for (const c of this.visibleAt(t)) {
      if (c.type !== 'video') continue;
      const el = this.videoEl(c);
      active.add('v' + c.id);
      const st = this.srcTime(c, t);
      const frozen = c.freeze !== null && c.freeze !== undefined;
      if (playing && !frozen) {
        const rate = (c.keys && c.keys.remap && c.keys.remap.length) ? Math.max(0.07, S.val(c, 'remap', t - c.start) / 100) : (c.speed || 1);
        if (Math.abs(el.playbackRate - rate) > 0.01) el.playbackRate = U.clamp(rate, 0.0625, 16);
        if (Math.abs(el.currentTime - st) > 0.25) el.currentTime = st;
        if (el.paused) el.play().catch(() => {});
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - st) > 0.02) el.currentTime = st;
      }
    }
    // pré-carrega o que vem logo depois
    for (const c of this.visibleAt(t + 0.8)) {
      if (c.type === 'video' && !active.has('v' + c.id)) {
        const el = this.videoEl(c);
        if (!el.paused) el.pause();
        const st = this.srcTime(c, c.start);
        if (Math.abs(el.currentTime - st) > 0.05) el.currentTime = st;
        active.add('v' + c.id);
      }
    }
    for (const [k, e] of this.els) if (!active.has(k) && k[0] === 'v' && !e.paused) e.pause();
  }

  pauseAll() { for (const e of this.els.values()) if (!e.paused) e.pause(); }

  // Ponto rastreado (mão ou rosto) do clipe-alvo, em px do projeto
  trackedPoint(c, t, q) {
    const a = c.attach;
    const tc = S.clip(a.clipId);
    if (!tc || !(t >= tc.start && t < tc.start + tc.dur) || !AI.ready) return this.attachLast.get(c.id) || null;
    const el = tc.type === 'video' ? this.videoEl(tc) : this.imageEl(tc.mediaId);
    if (!el) return null;
    const st = this.srcTime(tc, t);
    const key = tc.mediaId + ':' + st.toFixed(3);
    const pt = a.target === 'face' ? AI.facePoint(el, key) : AI.hand(el, key, a.target === 'index' ? 'index' : a.target === 'thumb' ? 'thumb' : 'palm');
    if (!pt) return this.attachLast.get(c.id) || null;
    const geo = this.geometry(tc, t, el, q);
    if (!geo) return null;
    // origem (0..1) -> projeto
    const lx = (pt.x - 0.5) * geo.fw, ly = (pt.y - 0.5) * geo.fh;
    const cs = Math.cos(geo.rot), sn = Math.sin(geo.rot);
    let px = geo.cx + cs * lx - sn * ly, py = geo.cy + sn * lx + cs * ly;
    const last = this.attachLast.get(c.id);
    if (last && this.mode === 'export') { px = last.x * 0.4 + px * 0.6; py = last.y * 0.4 + py * 0.6; }
    const r = { x: px, y: py };
    this.attachLast.set(c.id, r);
    return r;
  }

  // Tamanho e posição de um clipe visual no projeto
  geometry(c, t, el, q) {
    const W = S.p.settings.width, H = S.p.settings.height;
    const tl = t - c.start;
    const sw = el.videoWidth || el.naturalWidth || el.width, sh = el.videoHeight || el.naturalHeight || el.height;
    if (!sw || !sh) return null;
    let fit = 1;
    if (c.type === 'video' || c.type === 'image' || c.type === 'nest' || c.type === 'multicam') fit = Math.min(W / sw, H / sh);
    else if (['overlay', 'model3d'].includes(c.type)) fit = W / sw;
    const sc = S.val(c, 'transform.scale', tl) / 100;
    return {
      sw, sh, fit,
      fw: sw * fit * sc, fh: sh * fit * sc,
      cx: W / 2 + S.val(c, 'transform.x', tl), cy: H / 2 + S.val(c, 'transform.y', tl),
      rot: S.val(c, 'transform.rotation', tl) * Math.PI / 180
    };
  }

  layerFor(c, t, q) {
    const W = S.p.settings.width, H = S.p.settings.height;
    const tl = t - c.start;
    const eng = this.eng;
    let el = null, tex = null, sw = 0, sh = 0, aiEl = null;
    const st = (c.type === 'video') ? this.srcTime(c, t) : 0;
    const qW = Math.max(2, Math.round(W * q)), qH = Math.max(2, Math.round(H * q));
    switch (c.type) {
      case 'video': {
        const ff = this.mode === 'export' ? this.ffFrames.get(c.id) : null;
        if (ff) { const e = eng.upload('v' + c.id, ff, false); if (!e) return null; el = ff; tex = e.tex; aiEl = ff; break; }
        el = this.videoEl(c);
        if (!el || el.readyState < 2 || !el.videoWidth) return null;
        const e = eng.upload('v' + c.id, el, true); if (!e) return null;
        tex = e.tex; aiEl = el; break;
      }
      case 'image': {
        el = this.imageEl(c.mediaId);
        if (!el || !el.complete || !el.naturalWidth) return null;
        const e = eng.upload('i' + c.mediaId, el, false); if (!e) return null;
        tex = e.tex; aiEl = el; break;
      }
      case 'text': case 'shape': case 'solid': {
        el = G.canvasFor(c);
        const e = eng.upload('g' + c.id, el, false); if (!e) return null;
        tex = e.tex; break;
      }
      case 'overlay': {
        el = FX2.render(c.id, c.ov, tl * (c.speed || 1), qW, qH, c.dur);
        const e = eng.upload('o' + c.id, el, true); if (!e) return null;
        tex = e.tex; break;
      }
      case 'model3d': {
        if (!window.T3 || !T3.ready) return null;
        const d = Object.assign({}, c.d3);
        for (const k of ['rotX', 'rotY', 'rotZ', 'posX', 'posY', 'posZ', 'scale']) d[k] = S.val(c, 'd3.' + k, tl);
        el = T3.render(c.id, d, tl, qW, qH);
        const e = eng.upload('m' + c.id, el, true); if (!e) return null;
        tex = e.tex; break;
      }
      case 'nest': case 'multicam': {
        el = this.nestCanvas(c, t, q);
        if (!el) return null;
        const e = eng.upload('n' + c.id, el, true); if (!e) return null;
        tex = e.tex; break;
      }
      case 'adjust': el = { width: W, height: H }; break;
      default: return null;
    }
    const geo = this.geometry(c, t, el, q);
    if (!geo) return null;
    sw = geo.sw; sh = geo.sh;
    let { fw, fh, cx, cy, rot } = geo;
    let opacity = S.val(c, 'transform.opacity', tl) / 100;
    let dip = null, mask = 0, maskP = 0, extraBlur = 0;
    // preso à mão/rosto
    if (c.attach && c.attach.on && c.attach.clipId) {
      const pt = this.trackedPoint(c, t, q);
      if (pt) { cx = pt.x + (c.attach.offX || 0); cy = pt.y + (c.attach.offY || 0); }
    }
    // transições de entrada e saída
    const applyTrans = (tr, p, isIn) => {
      if (!tr || tr.type === 'none' || p >= 1) return;
      const e = p * p * (3 - 2 * p);
      const dir = isIn ? 1 : -1;
      switch (tr.type) {
        case 'dissolve': opacity *= e; break;
        case 'black': dip = [0, 0, 0, 1 - e]; break;
        case 'white': dip = [1, 1, 1, 1 - e]; break;
        case 'wipeL': mask = isIn ? 1 : 2; maskP = e; break;
        case 'wipeR': mask = isIn ? 2 : 1; maskP = e; break;
        case 'wipeU': mask = isIn ? 3 : 4; maskP = e; break;
        case 'wipeD': mask = isIn ? 4 : 3; maskP = e; break;
        case 'slideL': cx += (1 - e) * W * dir; break;
        case 'slideR': cx -= (1 - e) * W * dir; break;
        case 'slideU': cy += (1 - e) * H * dir; break;
        case 'slideD': cy -= (1 - e) * H * dir; break;
        case 'zoom': { const z = 0.3 + 0.7 * e; fw *= isIn ? z : (2 - z); fh *= isIn ? z : (2 - z); opacity *= e; break; }
        case 'blur': extraBlur += (1 - e) * 40; opacity *= Math.min(1, e * 1.5); break;
        case 'spin': rot += (1 - e) * Math.PI * dir; fw *= Math.max(0.01, e); fh *= Math.max(0.01, e); break;
        case 'iris': mask = 5; maskP = e; break;
      }
    };
    if (c.transIn && c.transIn.type !== 'none') applyTrans(c.transIn, U.clamp(tl / Math.max(0.01, c.transIn.dur), 0, 1), true);
    if (c.transOut && c.transOut.type !== 'none') applyTrans(c.transOut, U.clamp((c.dur - tl) / Math.max(0.01, c.transOut.dur), 0, 1), false);
    // matriz: px do projeto -> uv da origem
    const tr = c.transform;
    let map;
    const tiltX = S.val(c, 'transform.tiltX', tl) || 0, tiltY = S.val(c, 'transform.tiltY', tl) || 0;
    if ((tr.pin && tr.pin.on) || Math.abs(tiltX) > 0.01 || Math.abs(tiltY) > 0.01) {
      let quad;
      if (tr.pin && tr.pin.on) quad = tr.pin.pts.map(([x, y]) => [x + W / 2, y + H / 2]);
      else {
        const ax = tiltX * Math.PI / 180, ay = tiltY * Math.PI / 180, dist = Math.max(W, H) * 1.6;
        const cs = Math.cos(rot), sn = Math.sin(rot);
        quad = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => {
          let x = u * fw, y = v * fh, z = 0;
          let y2 = y * Math.cos(ax) - z * Math.sin(ax); let z2 = y * Math.sin(ax) + z * Math.cos(ax); y = y2; z = z2;
          let x2 = x * Math.cos(ay) + z * Math.sin(ay); z2 = -x * Math.sin(ay) + z * Math.cos(ay); x = x2; z = z2;
          const k = dist / (dist + z); x *= k; y *= k;
          return [cx + cs * x - sn * y, cy + sn * x + cs * y];
        });
      }
      map = homographyInv(quad, tr.flipH, tr.flipV);
    } else {
      const cs = Math.cos(rot), sn = Math.sin(rot);
      let au = cs / fw, bu = sn / fw, cu = -(cs * cx + sn * cy) / fw + 0.5;
      let av = -sn / fh, bv = cs / fh, cvv = (sn * cx - cs * cy) / fh + 0.5;
      if (tr.flipH) { au = -au; bu = -bu; cu = 1 - cu; }
      if (tr.flipV) { av = -av; bv = -bv; cvv = 1 - cvv; }
      map = new Float32Array([au, av, 0, bu, bv, 0, cu, cvv, 1]);
    }

    const L = {
      tex, srcW: sw, srcH: sh, map, crop: c.crop, fitW: fw, fitH: fh,
      lut: c.lut, fx: c.fx, color: c.color, colorOn: JSON.stringify(c.color) !== DEFAULT_COLOR_STR,
      opacity: U.clamp(opacity, 0, 1), blend: tr.blend || 'normal', dip, mask, maskP, extraBlur,
      time: t, adjust: c.type === 'adjust', face: c.face, faceData: null, seg: null,
      maskShape: c.mask && c.mask.type !== 'none' && c.mask.type !== 'paint' ? this.maskAt(c, tl) : null,
      paint: c.mask && c.mask.type === 'paint' ? PAINT.canvasFor(c) : null
    };
    // IA: rosto e recorte de pessoa
    if (aiEl && AI.ready && ((c.face && c.face.on) || (c.seg && c.seg.on))) {
      const key = (c.mediaId || c.id) + ':' + st.toFixed(3);
      const last = this.aiLast.get(c.id) || {};
      const now = performance.now();
      const throttle = this.mode === 'preview' && this.playing && last.at && now - last.at < 90;
      if (c.face && c.face.on) {
        L.faceData = throttle ? last.face : AI.faceData(aiEl, key, c.face, sw, sh);
        if (!throttle) last.face = L.faceData;
      }
      if (c.seg && c.seg.on) {
        const sg = throttle ? last.seg : AI.segment(aiEl, key);
        if (!throttle) last.seg = sg;
        if (sg) {
          L.seg = Object.assign({}, c.seg, sg, { dis: S.val(c, 'seg.dis', tl) });
          if (c.seg.fillMediaId) {
            const fm = S.media(c.seg.fillMediaId);
            if (fm) {
              const fe = fm.kind === 'video' ? this.videoEl(c, fm.id) : this.imageEl(fm.id);
              if (fe && (fe.readyState >= 2 || fe.complete)) {
                if (fm.kind === 'video' && this.mode === 'preview') { if (this.playing && fe.paused) fe.play().catch(() => {}); if (!this.playing && !fe.paused) fe.pause(); }
                const e = eng.upload('fill' + c.id, fe, fm.kind === 'video');
                if (e) L.seg.fillTex = e.tex;
              }
            }
          }
        }
      }
      if (!throttle) last.at = now;
      this.aiLast.set(c.id, last);
    }
    return L;
  }

  // Desenha o quadro do tempo t
  compose(t, q, transparent) {
    this.eng.begin(q, transparent);
    const vis = this.visibleAt(t);
    // trilhas usadas como máscara não aparecem sozinhas
    const matteTracks = new Set(vis.filter((c) => c.matte && c.matte.on && c.matte.trackId).map((c) => c.matte.trackId));
    for (const c of vis) {
      if (matteTracks.has(c.trackId)) continue;
      let L = null;
      try {
        L = this.layerFor(c, t, q);
        if (L && c.matte && c.matte.on && c.matte.trackId) {
          const mc = vis.find((x) => x.trackId === c.matte.trackId);
          if (mc) { const ML = this.layerFor(mc, t, q); if (ML) { L.matte = ML; L.matteInvert = c.matte.invert; L.matteLuma = c.matte.luma; } }
          else if (!c.matte.invert) L = null;
        }
      } catch (e) { console.error(e); }
      // "efeito só dentro da máscara": desenha o clipe limpo embaixo e o com efeito, recortado, por cima
      if (L && c.mask && c.mask.type !== 'none' && c.mask.fxOnly) {
        try {
          const keys = {}; for (const k of Object.keys(c.keys || {})) if (!/^(fx|color)\./.test(k)) keys[k] = c.keys[k];
          const base = Object.assign({}, c, { fx: S.defaultFx(), color: S.defaultColor(), mask: Object.assign({}, c.mask, { type: 'none' }), keys });
          const BL = this.layerFor(base, t, q); if (BL) this.eng.layer(BL);
        } catch (e) { console.error(e); }
      }
      if (L) this.eng.layer(L);
    }
    for (const c of this.extraClips(t)) { try { const L = this.layerFor(c, t, q); if (L) this.eng.layer(L); } catch (e) { console.error(e); } }
  }

  // máscara no tempo (quadros-chave e rastreamento)
  maskAt(c, tl) {
    const m = c.mask;
    const hasK = ['mask.x', 'mask.y', 'mask.w', 'mask.h', 'mask.tx', 'mask.ty'].some((p) => S.hasKeys(c, p));
    if (!hasK) return m;
    const tx = S.hasKeys(c, 'mask.tx') ? S.val(c, 'mask.tx', tl) : 0, ty = S.hasKeys(c, 'mask.ty') ? S.val(c, 'mask.ty', tl) : 0;
    const o = Object.assign({}, m, { x: S.val(c, 'mask.x', tl) + tx, y: S.val(c, 'mask.y', tl) + ty, w: S.val(c, 'mask.w', tl), h: S.val(c, 'mask.h', tl) });
    if (m.points && m.points.length && (tx || ty)) o.points = m.points.map((p) => [p[0] + tx, p[1] + ty]);
    return o;
  }

  // sequência aninhada / multicâmera: desenha a sequência de dentro numa tela própria
  subFor(c) {
    this.subs = this.subs || new Map();
    let sub = this.subs.get(c.seqId);
    if (!sub) {
      const cv = document.createElement('canvas');
      const eng = new Engine(cv, { alpha: true });
      sub = { eng, r: new Renderer(eng, this.mode), cv };
      this.subs.set(c.seqId, sub);
    }
    return sub;
  }
  nestTime(c, t) { return c.freeze != null ? c.freeze : c.in + S.remapLen(c, t - c.start); }
  nestCanvas(c, t, q) {
    const seq = S.seqById(c.seqId);
    if (!seq || seq.id === S.p.seqId) return null;
    const sub = this.subFor(c);
    const st = this.nestTime(c, t);
    S.withSeq(seq, c.type === 'multicam' ? (c.angle || 0) : null, () => {
      sub.eng.resize(seq.settings.width * q, seq.settings.height * q);
      if (this.mode === 'preview') sub.r.syncPlayback(st, this.playing && !(c.freeze != null));
      sub.r.compose(st, q, true);
      sub.eng.present(false, true);
    });
    return sub.cv;
  }
  async prepareNested(t, fps) {
    for (const c of this.visibleAt(t)) {
      if (c.type !== 'nest' && c.type !== 'multicam') continue;
      const seq = S.seqById(c.seqId); if (!seq) continue;
      const sub = this.subFor(c);
      const saved = S.p; S.p = S.viewOf(seq, c.type === 'multicam' ? (c.angle || 0) : null);
      try { await sub.r.prepare(this.nestTime(c, t), fps); } finally { S.p = saved; }
    }
  }

  // camadas extras: legendas e sobreposições de saída (código de tempo, nome, marca d'água)
  synth(id, type, props, tr) {
    this.synthCache = this.synthCache || new Map();
    let c = this.synthCache.get(id);
    if (!c) { c = S.baseClip({ id: '__' + id, type, start: -1, dur: 1e9, trackId: '__x' }); this.synthCache.set(id, c); }
    Object.assign(c, props);
    c.transform = Object.assign(S.defaultTransform(), tr);
    return c;
  }
  extraClips(t) {
    const out = [], P = S.p, W = P.settings.width, H = P.settings.height;
    const st = Object.assign({ size: 64, pos: 'bottom', color: '#ffffff', bg: true, font: 'Inter', upper: false }, P.captionStyle || {});
    if ((P.captionsOn || this.burnCaptions) && P.captions && P.captions.length) {
      const cap = P.captions.find((x) => t >= x.start && t < x.end);
      if (cap && !(this.mode === 'preview' && window.RC && RC.useRenders && RC.clipAt(t) && RC.clipAt(t).__caps)) {
        const txt = st.upper ? cap.text.toUpperCase() : cap.text;
        const tp = Object.assign(S.defaultText(), { text: txt, font: st.font, size: Math.round(st.size * H / 1080), color: st.color, bg: !!st.bg, bgOpacity: 55, shadow: !st.bg, strokeWidth: st.bg ? 0 : 3 });
        const y = st.pos === 'top' ? -H * 0.38 : st.pos === 'middle' ? 0 : H * 0.36;
        out.push(this.synth('cap', 'text', { textProps: tp }, { y }));
      }
    }
    const o = this.outOverlay;
    if (o) {
      const corner = (pos, mw, mh) => ({ x: (pos.includes('l') ? -1 : pos.includes('r') ? 1 : 0) * (W / 2 - mw / 2 - W * 0.03), y: (pos.includes('t') ? -1 : pos.includes('b') ? 1 : 0) * (H / 2 - mh / 2 - H * 0.04) });
      if (o.tc) {
        const tp = Object.assign(S.defaultText(), { text: U.tc(t - (o.tcStart || 0) + (o.tcStart || 0), P.settings.fps), font: 'Roboto', size: Math.round(40 * H / 1080), bg: true, bgOpacity: 70, shadow: false, bold: true });
        out.push(this.synth('tc', 'text', { textProps: tp }, corner(o.tcPos || 'tl', 360 * H / 1080, 60 * H / 1080)));
      }
      if (o.name) {
        const tp = Object.assign(S.defaultText(), { text: o.name, size: Math.round(34 * H / 1080), bg: true, bgOpacity: 60, shadow: false });
        out.push(this.synth('nm', 'text', { textProps: tp }, corner(o.tcPos === 'bl' ? 'tl' : 'bl', o.name.length * 20 * H / 1080, 56 * H / 1080)));
      }
      if (o.wm) {
        const im = this.imageEl('__wm');
        if (im && im.naturalWidth) {
          const fit = Math.min(W / im.naturalWidth, H / im.naturalHeight);
          const ww = W * (o.wmScale || 15) / 100, hh = ww * im.naturalHeight / im.naturalWidth;
          const scale = ww / (im.naturalWidth * fit) * 100;
          out.push(this.synth('wm', 'image', { mediaId: '__wm' }, Object.assign(corner(o.wmPos || 'br', ww, hh), { scale, opacity: o.wmOpacity ?? 80 })));
        }
      }
    }
    return out;
  }
}

// Homografia: quadrado unitário -> quadrilátero; devolve a inversa (px -> uv) em coluna
function homographyInv(q, flipH, flipV) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { g = (sx * dy2 - dx2 * sy) / den; h = (dx1 * sy - sx * dy1) / den; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  // M = [[a,b,c],[d,e,f],[g,h,1]] leva (u,v) -> (x,y). Inversa:
  const A = e - f * h, B = c * h - b, C = b * f - c * e;
  const D = f * g - d, E = a - c * g, F = c * d - a * f;
  const Gq = d * h - e * g, Hq = b * g - a * h, I = a * e - b * d;
  const det = a * A + b * D + c * Gq;
  const sg = det < 0 ? -1 : 1;
  let r0 = [A * sg, B * sg, C * sg], r1 = [D * sg, E * sg, F * sg];
  const r2 = [Gq * sg, Hq * sg, I * sg];
  if (flipH) r0 = [r2[0] - r0[0], r2[1] - r0[1], r2[2] - r0[2]];
  if (flipV) r1 = [r2[0] - r1[0], r2[1] - r1[1], r2[2] - r1[2]];
  return new Float32Array([r0[0], r1[0], r2[0], r0[1], r1[1], r2[1], r0[2], r1[2], r2[2]]);
}

// Máscaras pintadas com pincel (guardadas no projeto como imagem)
const PAINT = { cache: new Map() };
window.PAINT = PAINT;
PAINT.canvasFor = (c) => {
  let cv = PAINT.cache.get(c.id);
  const W = Math.round(S.p.settings.width / 2), H = Math.round(S.p.settings.height / 2);
  if (!cv || cv.width !== W || cv.height !== H) {
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.__ver = 1;
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (c.mask.paint) { const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, W, H); cv.__ver++; S.emit('param'); }; im.src = c.mask.paint; }
    PAINT.cache.set(c.id, cv);
  }
  return cv;
};
PAINT.save = (c) => { const cv = PAINT.cache.get(c.id); if (cv) c.mask.paint = cv.toDataURL('image/png'); };

function waitEvt(el, ev, ms) {
  return new Promise((res) => {
    let done = false;
    const f = () => { if (done) return; done = true; el.removeEventListener(ev, f); res(true); };
    el.addEventListener(ev, f);
    setTimeout(() => { if (!done) { done = true; el.removeEventListener(ev, f); res(false); } }, ms);
  });
}

window.Renderer = Renderer;
window.waitEvt = waitEvt;
