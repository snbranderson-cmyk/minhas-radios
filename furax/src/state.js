// Furax Studio - modelo do projeto, desfazer/refazer e operações de edição
'use strict';

const S = {};
window.S = S;

S.defaultColor = () => ({
  temp: 0, tint: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
  saturation: 100, vibrance: 0,
  look: 'none', lookAmount: 100, fade: 0, sharpen: 0,
  curves: { master: [[0, 0], [1, 1]], r: [[0, 0], [1, 1]], g: [[0, 0], [1, 1]], b: [[0, 0], [1, 1]] },
  wheels: { shadows: { x: 0, y: 0, l: 0 }, mids: { x: 0, y: 0, l: 0 }, highs: { x: 0, y: 0, l: 0 } },
  hsl: { red: { h: 0, s: 0, l: 0 }, orange: { h: 0, s: 0, l: 0 }, yellow: { h: 0, s: 0, l: 0 }, green: { h: 0, s: 0, l: 0 },
    aqua: { h: 0, s: 0, l: 0 }, blue: { h: 0, s: 0, l: 0 }, purple: { h: 0, s: 0, l: 0 }, magenta: { h: 0, s: 0, l: 0 } },
  vignette: { amount: 0, mid: 50, round: 0, feather: 50 }
});

S.defaultFx = () => ({
  blur: 0, pixelate: 0, grain: 0, posterize: 0, invert: false, mirror: 'none', glow: 0,
  chroma: { on: false, color: '#00d040', tol: 30, soft: 15, spill: 50 },
  border: { width: 0, color: '#ffffff', radius: 0 },
  shadow: { on: false, dist: 12, blur: 12, opacity: 60 },
  halftone: { size: 0, color: '#111111', bg: '#ffffff', transparent: false },
  sketch: { mode: '', ink: '#222222', paper: '#f4f1ea', amount: 60 }
});

S.defaultFace = () => ({
  on: false, smooth: 0, texture: 40, tone: 0, darkCircles: 0, brighten: 0,
  eyeSize: 0, eyeHeight: 0, noseWidth: 0, noseHeight: 0, mouthWidth: 0, smile: 0,
  faceWidth: 0, chin: 0, jaw: 0, forehead: 0
});

S.defaultSeg = () => ({
  on: false, thr: 0.5, feather: 0.08, invert: false, bgBlur: 0,
  outline: false, outlineColor: '#00e5ff', outlineWidth: 6, outlineGlow: 50, outlineOpacity: 1,
  aura: false, auraColor: '#7cf9ff', auraAmount: 60,
  dis: 0, disAngle: -20, disDist: 400, disSize: 8,
  fillMediaId: null, fillMix: 85
});
S.defaultAttach = () => ({ on: false, clipId: null, target: 'hand', offX: 0, offY: -60 });

S.defaultTransform = () => ({ x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, flipH: false, flipV: false, blend: 'normal', tiltX: 0, tiltY: 0, pin: null });
S.defaultCrop = () => ({ l: 0, r: 0, t: 0, b: 0 });
S.defaultTrans = () => ({ type: 'none', dur: 0.5 });

S.defaultText = () => ({
  text: 'Seu título aqui', font: 'Inter', size: 96, color: '#ffffff', bold: true, italic: false, align: 'center',
  strokeWidth: 0, strokeColor: '#000000', shadow: true, bg: false, bgColor: '#000000', bgOpacity: 60, lineHeight: 1.2, spacing: 0
});

S.defaultShape = (kind = 'rect') => ({ kind, color: '#ff7a45', color2: '#ffffff', width: 600, height: 300, radius: 24, stroke: 0, strokeColor: '#ffffff', text: '' });

S.defaultPan = () => ({ x: 0, y: 1, width: 1, center: 0, lfe: 0 });

S.newProject = () => ({
  version: 2,
  name: 'Sem título',
  settings: { width: 1920, height: 1080, fps: 30, bg: '#000000' },
  media: [],
  tracks: [
    { id: 'V1', kind: 'video', name: 'V1', hidden: false, locked: false },
    { id: 'V2', kind: 'video', name: 'V2', hidden: false, locked: false },
    { id: 'V3', kind: 'video', name: 'V3', hidden: false, locked: false },
    { id: 'A1', kind: 'audio', name: 'A1', muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() },
    { id: 'A2', kind: 'audio', name: 'A2', muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() },
    { id: 'A3', kind: 'audio', name: 'A3', muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() }
  ],
  clips: [],
  markers: [],
  inPoint: null,
  outPoint: null,
  master: { volume: 0 },
  seqId: 'sq1', seqName: 'Sequência 1', seqs: [], captions: [], useProxies: true
});

S.p = S.newProject();
S.file = null;
S.dirty = false;
S.selected = new Set();
S.time = 0;
S.listeners = [];
S.undoStack = [];
S.redoStack = [];

S.on = (fn) => S.listeners.push(fn);
S.emit = (what = 'all') => { for (const f of S.listeners) { try { f(what); } catch (e) { console.error(e); } } };

S.snapshot = () => JSON.stringify({ captions: S.p.captions, settings: S.p.settings, tracks: S.p.tracks, clips: S.p.clips, markers: S.p.markers, inPoint: S.p.inPoint, outPoint: S.p.outPoint, master: S.p.master });

// Chame antes de mudar o projeto
S.commit = () => {
  S.undoStack.push(S.snapshot());
  if (S.undoStack.length > 200) S.undoStack.shift();
  S.redoStack = [];
  S.dirty = true;
  S.updateTitle();
};

// Para sliders: agrupa várias mudanças seguidas num único "desfazer"
let lastCoalesce = 0, lastKey = '';
S.commitCoalesce = (key) => {
  const now = Date.now();
  if (key !== lastKey || now - lastCoalesce > 900) S.commit();
  lastKey = key; lastCoalesce = now;
  S.dirty = true;
};

S.restore = (snap) => {
  const o = JSON.parse(snap);
  Object.assign(S.p, o);
  for (const id of Array.from(S.selected)) if (!S.clip(id)) S.selected.delete(id);
};
S.undo = () => {
  if (!S.undoStack.length) return;
  S.redoStack.push(S.snapshot());
  S.restore(S.undoStack.pop());
  S.dirty = true; S.updateTitle();
  S.emit('all');
};
S.redo = () => {
  if (!S.redoStack.length) return;
  S.undoStack.push(S.snapshot());
  S.restore(S.redoStack.pop());
  S.dirty = true; S.updateTitle();
  S.emit('all');
};

S.updateTitle = () => {
  const n = S.file ? U.path.basename(S.file) : S.p.name;
  U.ipc.send('set-title', `${S.dirty ? '• ' : ''}${n} - Furax Studio ${U.ipc.sendSync('app-version')}`);
};

S.media = (id) => S.p.media.find((m) => m.id === id) || (window.RC && RC.media.get(id)) || null;
S.clip = (id) => S.p.clips.find((c) => c.id === id);
S.track = (id) => S.p.tracks.find((t) => t.id === id);
S.videoTracks = () => S.p.tracks.filter((t) => t.kind === 'video');
S.audioTracks = () => S.p.tracks.filter((t) => t.kind === 'audio');
S.clipsOn = (tid) => S.p.clips.filter((c) => c.trackId === tid).sort((a, b) => a.start - b.start);
S.selClips = () => Array.from(S.selected).map(S.clip).filter(Boolean);
S.firstSel = () => S.selClips()[0] || null;
S.duration = () => S.p.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0);
S.isVisual = (c) => ['video', 'image', 'text', 'shape', 'adjust', 'solid', 'overlay', 'model3d', 'background', 'nest', 'multicam'].includes(c.type);
S.isAudio = (c) => c.type === 'audio';

// Quanto do arquivo de origem o clipe usa
S.srcLen = (c) => c.dur * (c.speed || 1);
S.maxDur = (c) => {
  const m = S.media(c.mediaId);
  if (!m || m.kind === 'image' || !m.duration) return Infinity;
  return (m.duration - c.in) / (c.speed || 1);
};

S.baseClip = (o) => Object.assign({
  id: U.uid('c'), trackId: 'V1', type: 'video', start: 0, dur: 5, in: 0, speed: 1, name: '',
  volume: 100, fadeIn: 0, fadeOut: 0, muted: false, linkId: null,
  transform: S.defaultTransform(), crop: S.defaultCrop(), color: S.defaultColor(), fx: S.defaultFx(), face: S.defaultFace(),
  transIn: S.defaultTrans(), transOut: S.defaultTrans(),
  seg: S.defaultSeg(), attach: S.defaultAttach(), freeze: null, keys: {},
  mask: { type: 'none', x: 0, y: 0, w: 800, h: 500, rot: 0, feather: 20, expand: 0, opacity: 100, invert: false, points: [] },
  matte: { on: false, trackId: null, invert: false, luma: false }
}, o);

// Encontra a próxima trilha livre do tipo pedido no intervalo
S.freeTrack = (kind, start, dur, prefer) => {
  const tracks = kind === 'video' ? S.videoTracks() : S.audioTracks();
  const order = prefer ? [S.track(prefer), ...tracks.filter((t) => t.id !== prefer)] : tracks;
  for (const t of order) {
    if (!t || t.locked) continue;
    const busy = S.clipsOn(t.id).some((c) => c.start < start + dur - 1e-6 && c.start + c.dur > start + 1e-6);
    if (!busy) return t.id;
  }
  // cria trilha nova
  return S.addTrack(kind).id;
};

S.addTrack = (kind) => {
  const list = kind === 'video' ? S.videoTracks() : S.audioTracks();
  const n = list.length + 1;
  const t = kind === 'video'
    ? { id: U.uid('V'), kind, name: 'V' + n, hidden: false, locked: false }
    : { id: U.uid('A'), kind, name: 'A' + n, muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() };
  S.p.tracks.push(t);
  return t;
};

// Põe uma mídia na linha do tempo
S.addMediaClip = (m, start, trackId) => {
  const clips = [];
  const fps = S.p.settings.fps;
  if (m.kind === 'video' || m.kind === 'image') {
    const dur = m.kind === 'image' ? 5 : m.duration;
    const vt = trackId && S.track(trackId) && S.track(trackId).kind === 'video' ? S.freeTrack('video', start, dur, trackId) : S.freeTrack('video', start, dur, 'V1');
    const v = S.baseClip({ trackId: vt, type: m.kind, mediaId: m.id, start, dur, name: m.name });
    clips.push(v);
    if (m.kind === 'video' && m.hasAudio) {
      const at = S.freeTrack('audio', start, dur, 'A1');
      const a = S.baseClip({ trackId: at, type: 'audio', mediaId: m.id, start, dur, name: m.name });
      v.linkId = a.id; a.linkId = v.id;
      clips.push(a);
    }
  } else if (m.kind === 'audio') {
    const at = trackId && S.track(trackId) && S.track(trackId).kind === 'audio' ? S.freeTrack('audio', start, m.duration, trackId) : S.freeTrack('audio', start, m.duration, 'A1');
    clips.push(S.baseClip({ trackId: at, type: 'audio', mediaId: m.id, start, dur: m.duration, name: m.name }));
  }
  for (const c of clips) c.start = Math.round(c.start * fps) / fps;
  S.p.clips.push(...clips);
  return clips;
};

S.addGenerated = (type, extra, start, dur = 5, trackId) => {
  const vt = S.freeTrack('video', start, dur, trackId || 'V2');
  const c = S.baseClip(Object.assign({ trackId: vt, type, start, dur }, extra));
  S.p.clips.push(c);
  return c;
};

S.linked = (c) => (c && c.linkId ? S.clip(c.linkId) : null);
S.withLinked = (ids) => {
  const set = new Set(ids);
  for (const id of ids) {
    const c = S.clip(id);
    const l = S.linked(c);
    if (l) set.add(l.id);
  }
  return Array.from(set);
};

S.splitAt = (c, t) => {
  if (t <= c.start + 0.01 || t >= c.start + c.dur - 0.01) return null;
  const left = c.dur;
  const offset = t - c.start;
  const b = U.clone(c);
  b.id = U.uid('c');
  b.start = t;
  b.dur = left - offset;
  b.in = c.in + offset * (c.speed || 1);
  b.transIn = S.defaultTrans();
  b.fadeIn = 0;
  c.dur = offset;
  c.transOut = S.defaultTrans();
  c.fadeOut = 0;
  b.linkId = null;
  S.p.clips.push(b);
  return b;
};

// Corta todos os clipes (e o vinculado) no tempo t
S.splitClips = (ids, t) => {
  const done = new Map();
  for (const id of S.withLinked(ids)) {
    const c = S.clip(id);
    if (!c || S.track(c.trackId).locked) continue;
    const b = S.splitAt(c, t);
    if (b) done.set(c.id, b);
  }
  // refaz vínculo entre as metades da direita
  for (const [id, b] of done) {
    const c = S.clip(id);
    if (c.linkId && done.has(c.linkId)) b.linkId = done.get(c.linkId).id;
  }
  return done.size;
};

S.deleteClips = (ids, ripple = false, exact = false) => {
  const all = exact ? ids.slice() : S.withLinked(ids);
  const removed = all.map(S.clip).filter(Boolean).filter((c) => !S.track(c.trackId).locked);
  S.p.clips = S.p.clips.filter((c) => !removed.includes(c));
  for (const c of S.p.clips) if (c.linkId && removed.some((r) => r.id === c.linkId)) c.linkId = null;
  if (ripple && removed.length) {
    const start = Math.min(...removed.map((c) => c.start));
    const end = Math.max(...removed.map((c) => c.start + c.dur));
    const gap = end - start;
    for (const c of S.p.clips) if (c.start >= end - 1e-6 && !S.track(c.trackId).locked) c.start -= gap;
  }
  for (const c of removed) S.selected.delete(c.id);
};

S.unlink = (ids) => {
  for (const id of ids) {
    const c = S.clip(id);
    const l = S.linked(c);
    if (c) c.linkId = null;
    if (l) l.linkId = null;
  }
};

S.save = (file) => {
  const data = JSON.stringify(S.p, null, 1);
  U.fs.writeFileSync(file, data);
  S.file = file;
  S.dirty = false;
  S.updateTitle();
};

S.normalize = (o) => {
  const base = S.newProject();
  const P = Object.assign(base, o);
  if (!P.seqId) { P.seqId = 'sq1'; P.seqName = 'Sequência 1'; }
  if (!P.seqs) P.seqs = [];
  for (const q of P.seqs) S.normClips(q.clips, q.tracks);
  S.normClips(P.clips, P.tracks);
  return P;
};
S.normClips = (clips, tracks) => {
  for (const c of clips) {
    const d = S.baseClip({});
    for (const k of Object.keys(d)) if (c[k] === undefined) c[k] = d[k];
    c.transform = Object.assign(S.defaultTransform(), c.transform);
    c.color = Object.assign(S.defaultColor(), c.color);
    c.fx = Object.assign(S.defaultFx(), c.fx);
    c.face = Object.assign(S.defaultFace(), c.face);
    c.seg = Object.assign(S.defaultSeg(), c.seg);
    c.attach = Object.assign(S.defaultAttach(), c.attach);
    c.transIn = Object.assign(S.defaultTrans(), c.transIn);
    c.transOut = Object.assign(S.defaultTrans(), c.transOut);
    if (!c.keys) c.keys = {};
    c.mask = Object.assign({}, d.mask, c.mask || {}); if (!c.matte) c.matte = d.matte;
    if (c.type === 'text') c.textProps = Object.assign(S.defaultText(), c.textProps);
  }
  for (const t of tracks) if (t.kind === 'audio') { t.pan = Object.assign(S.defaultPan(), t.pan || {}); if (t.volume === undefined) t.volume = 0; }
};

// ---------- várias sequências, aninhamento e multicâmera ----------
S.SEQ_FIELDS = ['settings', 'tracks', 'clips', 'markers', 'inPoint', 'outPoint', 'captions'];
S.curSeq = () => { const q = { id: S.p.seqId, name: S.p.seqName }; for (const k of S.SEQ_FIELDS) q[k] = S.p[k]; return q; };
S.seqById = (id) => (id === S.p.seqId ? S.curSeq() : (S.p.seqs || []).find((q) => q.id === id) || null);
S.allSeqs = () => [S.curSeq(), ...(S.p.seqs || [])];
S.seqDuration = (q) => q.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0);
S.switchSeq = (id) => {
  if (id === S.p.seqId) return;
  const target = (S.p.seqs || []).find((q) => q.id === id);
  if (!target) return;
  S.p.seqs = S.p.seqs.filter((q) => q.id !== id);
  S.p.seqs.unshift(S.curSeq());
  for (const k of S.SEQ_FIELDS) S.p[k] = target[k] ?? (k === 'markers' ? [] : k === 'captions' ? [] : null);
  S.p.seqId = target.id; S.p.seqName = target.name;
  S.selected.clear(); S.undoStack = []; S.redoStack = []; S.time = 0;
  S.emit('all');
};
S.makeSeq = (name, settings, tracks, clips) => ({ id: U.uid('sq'), name, settings: Object.assign({}, settings), tracks, clips, markers: [], inPoint: null, outPoint: null, captions: [] });
S.newSequence = (name) => {
  const q = S.makeSeq(name || 'Sequência ' + (S.allSeqs().length + 1), S.p.settings, S.newProject().tracks, []);
  S.p.seqs.push(q);
  S.switchSeq(q.id);
  return q;
};
// visão do projeto com outra sequência ativa (para desenhar sequências aninhadas)
S.viewOf = (q, angle) => {
  const v = Object.assign({}, S.p);
  for (const k of S.SEQ_FIELDS) v[k] = q[k];
  if (angle != null) {
    const vt = q.tracks.filter((t) => t.kind === 'video');
    const keep = vt[Math.min(angle, vt.length - 1)];
    v.tracks = q.tracks.map((t) => (t.kind === 'video' ? Object.assign({}, t, { hidden: t !== keep }) : t));
  }
  return v;
};
S.withSeq = (q, angle, fn) => { const saved = S.p; S.p = S.viewOf(q, angle); try { return fn(); } finally { S.p = saved; } };
// junta os clipes visuais escolhidos numa sequência nova e põe um clipe aninhado no lugar
S.nest = (ids) => {
  const clips = ids.map(S.clip).filter((c) => c && S.isVisual(c));
  if (!clips.length) return null;
  const t0 = Math.min(...clips.map((c) => c.start)), t1 = Math.max(...clips.map((c) => c.start + c.dur));
  const vt = S.videoTracks();
  const usedTracks = vt.filter((t) => clips.some((c) => c.trackId === t.id));
  const tracks = usedTracks.map((t, i) => ({ id: 'V' + (i + 1), kind: 'video', name: 'V' + (i + 1), hidden: false, locked: false }));
  tracks.push({ id: 'A1', kind: 'audio', name: 'A1', muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() });
  const inner = clips.map((c) => Object.assign(U.clone(c), { id: U.uid('c'), start: c.start - t0, trackId: 'V' + (usedTracks.indexOf(S.track(c.trackId)) + 1), linkId: null }));
  const q = S.makeSeq('Aninhada ' + ((S.p.seqs || []).length + 1), S.p.settings, tracks, inner);
  S.p.seqs.push(q);
  const lowest = usedTracks[0].id;
  for (const c of clips) { const l = S.linked(c); if (l) l.linkId = null; }
  S.p.clips = S.p.clips.filter((c) => !clips.includes(c));
  const n = S.baseClip({ type: 'nest', seqId: q.id, name: q.name, start: t0, dur: t1 - t0, in: 0, trackId: lowest });
  S.p.clips.push(n);
  return n;
};
// multicâmera: cada vídeo escolhido vira um ângulo (trilha) de uma sequência
S.makeMulticam = (ids, sync) => {
  const vids = ids.map(S.clip).filter((c) => c && (c.type === 'video' || c.type === 'image'));
  if (vids.length < 2) return null;
  const t0 = sync === 'start' ? 0 : Math.min(...vids.map((c) => c.start));
  const tracks = vids.map((c, i) => ({ id: 'V' + (i + 1), kind: 'video', name: 'Câmera ' + (i + 1), hidden: false, locked: false }));
  tracks.push({ id: 'A1', kind: 'audio', name: 'A1', muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() });
  const inner = vids.map((c, i) => Object.assign(U.clone(c), { id: U.uid('c'), start: sync === 'start' ? 0 : c.start - t0, trackId: 'V' + (i + 1), linkId: null }));
  const q = S.makeSeq('Multicâmera ' + ((S.p.seqs || []).length + 1), S.p.settings, tracks, inner);
  q.multicam = true; q.angles = vids.map((c) => c.name || (S.media(c.mediaId) || {}).name || 'Câmera');
  S.p.seqs.push(q);
  const start = Math.min(...vids.map((c) => c.start));
  const dur = Math.max(...inner.map((c) => c.start + c.dur));
  // o áudio da câmera 1 fica na linha do tempo
  const aud = S.linked(vids[0]);
  const drop = new Set(vids);
  for (const v of vids.slice(1)) { const l = S.linked(v); if (l) drop.add(l); }
  S.p.clips = S.p.clips.filter((c) => !drop.has(c));
  const mc = S.baseClip({ type: 'multicam', seqId: q.id, angle: 0, name: q.name, start, dur, in: 0, trackId: vids[0].trackId });
  if (aud) { aud.linkId = mc.id; mc.linkId = aud.id; aud.start = start; aud.in = vids[0].in; }
  S.p.clips.push(mc);
  return mc;
};

S.load = (file) => {
  S.p = S.normalize(JSON.parse(U.fs.readFileSync(file, 'utf8')));
  S.file = file;
  S.dirty = false;
  S.selected.clear();
  S.undoStack = []; S.redoStack = [];
  S.time = 0;
  S.updateTitle();
};

// Tempo de origem do clipe num tempo da linha do tempo
S.srcTime = (c, t) => c.in + S.remapLen(c, t - c.start);

// Clipes ativos num tempo
S.activeAt = (t) => S.p.clips.filter((c) => t >= c.start - 1e-6 && t < c.start + c.dur - 1e-6);

// Ganho de áudio (dB -> linear)
S.db = (d) => Math.pow(10, (d || 0) / 20);

// Pontos de edição (para navegação)
S.editPoints = () => {
  const s = new Set([0]);
  for (const c of S.p.clips) { s.add(+c.start.toFixed(4)); s.add(+(c.start + c.dur).toFixed(4)); }
  return Array.from(s).sort((a, b) => a - b);
};

// ---------- quadros-chave (animação) ----------
S.get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
S.set = (o, path, v) => {
  const ks = path.split('.');
  let a = o;
  for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]];
  a[ks[ks.length - 1]] = v;
};
S.hasKeys = (c, path) => !!(c.keys && c.keys[path] && c.keys[path].length);
// valor de um parâmetro no tempo local tl (com quadros-chave, se houver)
S.val = (c, path, tl) => {
  const k = c.keys && c.keys[path];
  if (!k || !k.length) return S.get(c, path);
  if (tl <= k[0][0]) return k[0][1];
  if (tl >= k[k.length - 1][0]) return k[k.length - 1][1];
  for (let i = 0; i < k.length - 1; i++) {
    const a = k[i], b = k[i + 1];
    if (tl >= a[0] && tl <= b[0]) {
      if (typeof a[1] !== 'number') return a[1];
      const x = S.ease(a[2], (tl - a[0]) / Math.max(1e-6, b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * x;
    }
  }
  return S.get(c, path);
};
// grava um valor; se o parâmetro tem quadros-chave, cria/atualiza o quadro no cursor
// curvas de interpolação entre quadros-chave
S.EASES = [['linear', 'Linear'], ['ease', 'Suave (entrada e saída)'], ['easeIn', 'Entrada suave'], ['easeOut', 'Saída suave'], ['hold', 'Segurar (sem animar)'], ['bezier', 'Curva Bézier (personalizada)']];
const bez = (x1, y1, x2, y2, x) => {
  let t = x;
  for (let i = 0; i < 8; i++) { const cx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t; const dx = 3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2); if (Math.abs(dx) < 1e-6) break; t = U.clamp(t - (cx - x) / dx, 0, 1); }
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
};
S.ease = (m, x) => {
  x = U.clamp(x, 0, 1);
  if (!m || m === 'ease') return x * x * (3 - 2 * x);
  if (m === 'linear') return x;
  if (m === 'hold') return 0;
  if (m === 'easeIn') return x * x;
  if (m === 'easeOut') return 1 - (1 - x) * (1 - x);
  if (Array.isArray(m)) return bez(m[0], m[1], m[2], m[3], x);
  return x;
};
// remapear tempo: tempo de origem percorrido até tl, com a velocidade em quadros-chave
S.remapLen = (c, tl) => {
  const k = c.keys && c.keys.remap;
  if (!k || !k.length) return tl * (c.speed || 1);
  const dt = 1 / 120;
  let acc = 0, x = 0;
  while (x + dt < tl) { acc += S.val(c, 'remap', x + dt / 2) / 100 * dt; x += dt; }
  acc += S.val(c, 'remap', (x + tl) / 2) / 100 * (tl - x);
  return acc;
};
S.setVal = (c, path, v, tl) => {
  if (S.hasKeys(c, path)) {
    const k = c.keys[path];
    const fps = S.p.settings.fps;
    const tt = Math.round(tl * fps) / fps;
    const e = k.find((q) => Math.abs(q[0] - tt) < 0.5 / fps);
    if (e) e[1] = v; else { k.push([tt, v]); k.sort((a, b) => a[0] - b[0]); }
  } else S.set(c, path, v);
};
S.toggleKeys = (c, path, tl) => {
  if (S.hasKeys(c, path)) { const v = S.val(c, path, tl); delete c.keys[path]; S.set(c, path, v); }
  else { const fps = S.p.settings.fps; c.keys[path] = [[Math.round(tl * fps) / fps, S.get(c, path)]]; }
};
