// Furax Studio - áudio da prévia (mixagem ao vivo, medidores)
'use strict';

const AUD = {};
window.AUD = AUD;

let ctx = null, master = null, splitter = null, anL = null, anR = null;
const nodes = new Map(); // clipId -> {el, src, gain, pan}

function ensure() {
  if (ctx) return;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  master = ctx.createGain();
  splitter = ctx.createChannelSplitter(2);
  anL = ctx.createAnalyser(); anR = ctx.createAnalyser();
  anL.fftSize = anR.fftSize = 1024;
  master.connect(ctx.destination);
  master.connect(splitter);
  splitter.connect(anL, 0); splitter.connect(anR, 1);
}

function nodeFor(c) {
  ensure();
  let n = nodes.get(c.id);
  const m = S.media(c.mediaId);
  if (!m) return null;
  const path = m.proxy && U.exists(m.proxy) ? m.proxy : m.path;
  const src = U.fileUrl(path);
  if (n && n.srcUrl !== src) { AUD.drop(c.id); n = null; }
  if (!n) {
    const el = document.createElement('audio');
    el.preload = 'auto'; el.crossOrigin = 'anonymous';
    el.src = src;
    el.preservesPitch = true;
    const s = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();
    // efeitos: passa-alta, graves, médios, agudos, compressor, eco
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 10;
    const lo = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 120;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 2500; mid.Q.value = 0.9;
    const hi = ctx.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 6000;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = 0; comp.ratio.value = 1;
    const wet = ctx.createGain(); wet.gain.value = 0;
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.06;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    s.connect(hp); hp.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(comp); comp.connect(gain);
    comp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(gain);
    gain.connect(pan); pan.connect(master);
    n = { el, src: s, gain, pan, srcUrl: src, fx: { hp, lo, mid, hi, comp, wet } };
    nodes.set(c.id, n);
  }
  n.used = performance.now();
  return n;
}

AUD.defaultAfx = () => ({ hp: 0, low: 0, mid: 0, high: 0, comp: 0, denoise: 0, reverb: 0, gate: 0 });
AUD.applyFx = (n, c) => {
  const a = Object.assign(AUD.defaultAfx(), c.afx || {}), f = n.fx;
  f.hp.frequency.value = Math.max(10, a.hp || (a.denoise ? 60 + a.denoise : 10));
  f.lo.gain.value = a.low; f.mid.gain.value = a.mid; f.hi.gain.value = a.high - (a.denoise ? a.denoise / 25 : 0);
  f.comp.threshold.value = a.comp ? -10 - a.comp * 0.3 : 0; f.comp.ratio.value = a.comp ? 1 + a.comp / 12 : 1;
  f.wet.gain.value = a.reverb / 160;
};
AUD.drop = (id) => {
  const n = nodes.get(id);
  if (!n) return;
  try { n.el.pause(); n.src.disconnect(); n.gain.disconnect(); n.pan.disconnect(); n.el.removeAttribute('src'); n.el.load(); } catch (e) {}
  nodes.delete(id);
};

// Ganho do clipe no tempo t (volume, fades, trilha, solo/mudo)
AUD.clipGain = (c, t) => {
  const tr = S.track(c.trackId);
  if (!tr || tr.muted || c.muted) return 0;
  const anySolo = S.audioTracks().some((x) => x.solo);
  if (anySolo && !tr.solo) return 0;
  const tl = t - c.start;
  let g = (S.val(c, 'volume', tl) / 100) * S.db(tr.volume) * S.db(S.p.master.volume);
  if (c.fadeIn > 0 && tl < c.fadeIn) g *= tl / c.fadeIn;
  if (c.fadeOut > 0 && tl > c.dur - c.fadeOut) g *= Math.max(0, (c.dur - tl) / c.fadeOut);
  return Math.max(0, g);
};

AUD.sync = (t, playing) => {
  const active = new Set();
  if (playing) {
    for (const c of S.p.clips) {
      if (c.type !== 'audio') continue;
      if (t < c.start - 0.5 || t >= c.start + c.dur) continue;
      const n = nodeFor(c);
      if (!n) continue;
      active.add(c.id);
      if (t < c.start) { // pré-carrega
        const st = c.in;
        if (Math.abs(n.el.currentTime - st) > 0.1) n.el.currentTime = st;
        if (!n.el.paused) n.el.pause();
        continue;
      }
      const st = c.freeze != null ? null : c.in + (t - c.start) * (c.speed || 1);
      const tr = S.track(c.trackId);
      n.gain.gain.setTargetAtTime(AUD.clipGain(c, t), ctx.currentTime, 0.015);
      n.pan.pan.value = U.clamp(tr && tr.pan ? tr.pan.x : 0, -1, 1);
      AUD.applyFx(n, c);
      if (st === null) { if (!n.el.paused) n.el.pause(); continue; }
      const rate = U.clamp(c.speed || 1, 0.0625, 16);
      if (n.el.playbackRate !== rate) n.el.playbackRate = rate;
      if (Math.abs(n.el.currentTime - st) > 0.2) n.el.currentTime = st;
      if (n.el.paused) n.el.play().catch(() => {});
    }
  }
  for (const [id, n] of nodes) {
    if (!active.has(id) && !n.el.paused) n.el.pause();
    if (!active.has(id) && performance.now() - (n.used || 0) > 30000) AUD.drop(id);
  }
};

AUD.resume = () => { ensure(); if (ctx.state !== 'running') ctx.resume(); };
AUD.stop = () => { for (const n of nodes.values()) if (!n.el.paused) n.el.pause(); };

// Níveis para o medidor (0..1)
const buf = new Float32Array(1024);
AUD.levels = () => {
  if (!ctx) return [0, 0];
  const lv = (an) => { an.getFloatTimeDomainData(buf); let m = 0; for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > m) m = v; } return m; };
  return [lv(anL), lv(anR)];
};

// Toca um trecho curto de áudio ao arrastar (scrub)
AUD.scrub = (t) => {
  for (const c of S.p.clips) {
    if (c.type !== 'audio' || t < c.start || t >= c.start + c.dur) continue;
    const n = nodeFor(c);
    if (!n) continue;
    AUD.resume();
    n.gain.gain.value = AUD.clipGain(c, t);
    n.el.currentTime = c.in + (t - c.start) * (c.speed || 1);
    n.el.play().catch(() => {});
    clearTimeout(n.scrubT);
    n.scrubT = setTimeout(() => n.el.pause(), 90);
  }
};
