// Furax Studio - linha do tempo com várias trilhas (camadas)
'use strict';

const TL = { pps: 40, tool: 'select', snap: true };
window.TL = TL;

const VH = 48, AH = 42;
const scroller = U.$('#tlScroll');
const tracksEl = U.$('#tlTracks');
const headersEl = U.$('#tlHeaders');
const ruler = U.$('#ruler');
const playhead = U.$('#playhead');

TL.trackOrder = () => {
  const v = S.videoTracks().slice().reverse();
  const a = S.audioTracks();
  return { v, a, all: [...v, ...a] };
};
TL.trackH = (t) => (t.kind === 'video' ? VH : AH);
TL.contentW = () => Math.max(scroller.clientWidth, (S.duration() + 30) * TL.pps);

TL.trackTop = (id) => {
  const { v, a } = TL.trackOrder();
  let y = 0;
  for (const t of v) { if (t.id === id) return y; y += VH; }
  y += 4;
  for (const t of a) { if (t.id === id) return y; y += AH; }
  return -1;
};

TL.trackAtY = (y) => {
  const { v, a } = TL.trackOrder();
  let top = 0;
  for (const t of v) { if (y >= top && y < top + VH) return t; top += VH; }
  top += 4;
  for (const t of a) { if (y >= top && y < top + AH) return t; top += AH; }
  return null;
};

TL.timeAtX = (clientX) => {
  const r = tracksEl.getBoundingClientRect();
  return Math.max(0, (clientX - r.left) / TL.pps);
};

// ---------- desenho ----------
TL.render = () => {
  const { v, a } = TL.trackOrder();
  // cabeçalhos
  headersEl.innerHTML = '';
  const hdr = (t) => {
    const isV = t.kind === 'video';
    const row = U.el('div', { class: 'th ' + (isV ? 'v' : 'a'), style: { '--h': TL.trackH(t) + 'px' } }, U.el('span', { class: 'nm' }, t.name));
    const btn = (icon, on, title, fn, cls = '') => {
      const b = U.el('button', { class: cls + (on ? ' on' : ''), title, html: U.icons[icon] });
      b.onclick = () => { S.commit(); fn(); S.emit('tracks'); };
      row.appendChild(b);
    };
    if (isV) btn(t.hidden ? 'eyeOff' : 'eye', t.hidden, 'Mostrar/ocultar trilha', () => { t.hidden = !t.hidden; });
    else {
      btn(t.muted ? 'mute' : 'speaker', t.muted, 'Silenciar trilha (M)', () => { t.muted = !t.muted; }, 'mute');
      const s = U.el('button', { class: 'solo' + (t.solo ? ' on' : ''), title: 'Solo (S)' }, 'S');
      s.style.fontWeight = '700'; s.style.fontSize = '11px';
      s.onclick = () => { S.commit(); t.solo = !t.solo; S.emit('tracks'); };
      row.appendChild(s);
    }
    btn(t.locked ? 'lock' : 'unlock', t.locked, 'Travar trilha', () => { t.locked = !t.locked; });
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      UI.ctx(e.clientX, e.clientY, [
        { label: 'Adicionar trilha de ' + (isV ? 'vídeo' : 'áudio'), fn: () => { S.commit(); S.addTrack(t.kind); S.emit('tracks'); } },
        { label: 'Renomear trilha', fn: () => APP.prompt('Nome da trilha', t.name, (n) => { S.commit(); t.name = n; S.emit('tracks'); }) },
        { label: 'Apagar trilha (se vazia)', fn: () => { if (S.clipsOn(t.id).length) return U.toast('A trilha tem clipes.'); S.commit(); S.p.tracks = S.p.tracks.filter((x) => x !== t); S.emit('tracks'); } }
      ]);
    });
    return row;
  };
  for (const t of v) headersEl.appendChild(hdr(t));
  headersEl.appendChild(U.el('div', { class: 'th divider' }));
  for (const t of a) headersEl.appendChild(hdr(t));

  // trilhas e clipes
  const W = TL.contentW();
  tracksEl.style.width = W + 'px';
  tracksEl.innerHTML = '';
  const mkRow = (t) => {
    const row = U.el('div', { class: 'tr ' + (t.kind === 'video' ? 'v' : 'a') + (t.locked ? ' locked' : ''), style: { '--h': TL.trackH(t) + 'px' } });
    row.dataset.track = t.id;
    for (const c of S.clipsOn(t.id)) row.appendChild(TL.clipEl(c));
    return row;
  };
  for (const t of v) tracksEl.appendChild(mkRow(t));
  tracksEl.appendChild(U.el('div', { class: 'tr divider' }));
  for (const t of a) tracksEl.appendChild(mkRow(t));
  TL.drawRuler();
  TL.placePlayhead();
  TL.drawInOut();
  const td = U.$('#tcDur'); if (td) td.textContent = U.tc(S.duration(), S.p.settings.fps);
};

const LABELS = { video: 'Vídeo', image: 'Imagem', audio: 'Áudio', text: 'Texto', shape: 'Forma', solid: 'Cor sólida', overlay: 'Animação', model3d: '3D', adjust: 'Camada de ajuste' };

const WAVES = new Map();
TL.clipEl = (c) => {
  const m = S.media(c.mediaId);
  const el = U.el('div', { class: 'clip ' + c.type + (S.selected.has(c.id) ? ' sel' : '') });
  el.dataset.id = c.id;
  el.style.left = (c.start * TL.pps) + 'px';
  el.style.width = Math.max(2, c.dur * TL.pps) + 'px';
  let name = c.name || (m ? m.name : LABELS[c.type]);
  if (c.type === 'text') name = 'T  ' + (c.textProps.text || '').split('\n')[0];
  if (c.type === 'overlay') name = FX2.label(c.ov.kind);
  if (c.type === 'model3d') name = '3D  ' + (c.d3.kind === 'text' ? c.d3.text : (T3K[c.d3.kind] || c.d3.kind));
  el.appendChild(U.el('div', { class: 'lbl' }, (c.linkId ? '' : '') + name));
  if ((c.type === 'video' || c.type === 'image') && m && m.strip) {
    const th = U.el('div', { class: 'thumbs' });
    th.style.backgroundImage = `url(${m.strip})`;
    if (c.type === 'video' && m.duration) {
      const full = m.duration / (c.speed || 1) * TL.pps;
      th.style.backgroundSize = `${full}px 100%`;
      th.style.backgroundPosition = `${-(c.in / (c.speed || 1)) * TL.pps}px 0`;
      th.style.backgroundRepeat = 'no-repeat';
    } else { th.style.backgroundSize = 'auto 100%'; }
    el.appendChild(th);
  }
  if (c.type === 'audio' && m && m.peaks) {
    const w = Math.min(4000, Math.max(2, Math.round(c.dur * TL.pps)));
    // forma de onda guardada: só redesenha quando o clipe ou o zoom mudam (evita travar ao arrastar)
    const sig = [w, c.in.toFixed(4), c.dur.toFixed(4), c.speed || 1, c.volume, m.peaks.length].join('|');
    const hit = WAVES.get(c.id);
    if (hit && hit.sig === sig) { el.appendChild(hit.cv); }
    else {
    const cv = U.el('canvas', { class: 'wave', width: w, height: 40 });
    WAVES.set(c.id, { sig, cv });
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(210,255,225,0.75)';
    const rate = m.peakRate || 50;
    for (let x = 0; x < w; x++) {
      const t0 = c.in + (x / w) * c.dur * (c.speed || 1);
      const t1 = c.in + ((x + 1) / w) * c.dur * (c.speed || 1);
      let mx = 0;
      for (let i = Math.floor(t0 * rate); i <= Math.floor(t1 * rate); i++) mx = Math.max(mx, m.peaks[i] || 0);
      const h = (mx / 100) * 38 * (c.volume / 100);
      g.fillRect(x, 20 - h / 2, 1, Math.max(1, h));
    }
    el.appendChild(cv);
    }
  }
  const badges = [];
  if (c.speed && c.speed !== 1) badges.push(c.speed + 'x');
  if (c.freeze != null) badges.push('congelado');
  if (c.face && c.face.on) badges.push('rosto');
  if (c.seg && c.seg.on) badges.push('recorte');
  if (c.attach && c.attach.on) badges.push('preso');
  if (c.mask && c.mask.type !== 'none') badges.push('máscara');
  if (c.matte && c.matte.on) badges.push('matte');
  if (Object.keys(c.keys || {}).length) badges.push('anim');
  if (badges.length) el.appendChild(U.el('div', { class: 'badges' }, badges.map((b) => U.el('b', {}, b))));
  const ti = c.type === 'audio' ? c.fadeIn : (c.transIn.type !== 'none' ? c.transIn.dur : 0);
  const to = c.type === 'audio' ? c.fadeOut : (c.transOut.type !== 'none' ? c.transOut.dur : 0);
  if (ti > 0) el.appendChild(U.el('div', { class: 'tri', style: { left: 0, width: ti * TL.pps + 'px' } }));
  if (to > 0) el.appendChild(U.el('div', { class: 'tri out', style: { right: 0, width: to * TL.pps + 'px' } }));
  if (S.selected.has(c.id) && c.keys) {
    const times = new Set();
    for (const k of Object.values(c.keys)) for (const [t] of k) times.add(t);
    for (const t of times) if (t >= 0 && t <= c.dur) el.appendChild(U.el('div', { class: 'kf', style: { left: t * TL.pps + 'px' } }));
  }
  el.appendChild(U.el('div', { class: 'h l' }));
  el.appendChild(U.el('div', { class: 'h r' }));
  return el;
};
const T3K = { text: 'Texto 3D', box: 'Cubo', rbox: 'Cubo', sphere: 'Esfera', cylinder: 'Cilindro', cone: 'Cone', torus: 'Rosca', pyramid: 'Pirâmide', star: 'Estrela', heart: 'Coração', chest: 'Baú', figure: 'Boneco', trophy: 'Troféu', gift: 'Presente', file: 'Modelo' };

TL.drawRuler = () => {
  const w = scroller.clientWidth, h = 26;
  const dpr = devicePixelRatio || 1;
  ruler.width = w * dpr; ruler.height = h * dpr;
  ruler.style.width = w + 'px'; ruler.style.left = '0px';
  ruler.style.position = 'sticky';
  const g = ruler.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = window.THEME ? THEME.css('--bg2', '#1e2027') : '#1e2027'; g.fillRect(0, 0, w, h);
  const sl = scroller.scrollLeft;
  const pps = TL.pps;
  const steps = [1 / 30, 0.1, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  let major = steps.find((s) => s * pps >= 80) || 600;
  const minor = major / 5;
  g.strokeStyle = window.THEME ? THEME.css('--line2', '#4a4e5a') : '#4a4e5a'; g.fillStyle = window.THEME ? THEME.css('--tx2', '#a9adb9') : '#a9adb9'; g.font = '10px Segoe UI'; g.lineWidth = 1;
  const t0 = Math.floor(sl / pps / minor) * minor;
  for (let t = t0; t * pps - sl < w; t += minor) {
    const x = Math.round(t * pps - sl) + 0.5;
    const isMajor = Math.abs(t / major - Math.round(t / major)) < 1e-6;
    g.beginPath(); g.moveTo(x, isMajor ? 10 : 18); g.lineTo(x, h); g.stroke();
    if (isMajor) g.fillText(major < 1 ? U.tc(t, S.p.settings.fps).slice(3) : U.short(t), x + 3, 10);
  }
  // barra de render (vermelho = precisa renderizar, amarelo = pode travar, verde = renderizado)
  if (window.RC) for (const sg of RC.segs) {
    if (!sg.status) continue;
    const x0 = sg.start * pps - sl, x1 = sg.end * pps - sl;
    if (x1 < 0 || x0 > w) continue;
    g.fillStyle = sg.status === 'done' ? '#3ecf8e' : sg.status === 'heavy' ? '#e5484d' : '#e5c13b';
    g.fillRect(x0, h - 4, Math.max(1, x1 - x0), 4);
  }
  // marcadores
  for (const mk of S.p.markers) {
    const x = mk.t * pps - sl;
    g.fillStyle = mk.color || '#4cc9f0';
    g.beginPath(); g.moveTo(x - 5, 14); g.lineTo(x + 5, 14); g.lineTo(x, 22); g.fill();
  }
};

TL.placePlayhead = () => {
  playhead.style.left = (S.time * TL.pps) + 'px';
  playhead.style.height = Math.max(scroller.clientHeight, tracksEl.offsetHeight + 26) + 'px';
};
TL.drawInOut = () => {
  const io = U.$('#inout');
  if (S.p.inPoint == null && S.p.outPoint == null) { io.style.display = 'none'; return; }
  const a = S.p.inPoint ?? 0, b = S.p.outPoint ?? S.duration();
  io.style.display = 'block';
  io.style.left = a * TL.pps + 'px';
  io.style.width = Math.max(1, (b - a) * TL.pps) + 'px';
};

TL.follow = () => {
  const x = S.time * TL.pps;
  if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 40) scroller.scrollLeft = Math.max(0, x - 60);
};

scroller.addEventListener('scroll', () => { TL.drawRuler(); headersEl.scrollTop = scroller.scrollTop; });

// ---------- encaixe ----------
TL.snapPoints = (exclude) => {
  const pts = [S.time, 0];
  for (const c of S.p.clips) { if (exclude.has(c.id)) continue; pts.push(c.start, c.start + c.dur); }
  for (const m of S.p.markers) pts.push(m.t);
  if (S.p.inPoint != null) pts.push(S.p.inPoint);
  if (S.p.outPoint != null) pts.push(S.p.outPoint);
  return pts;
};
TL.snap = (t, pts) => {
  if (!TL.snap) return t;
  const tol = 8 / TL.pps;
  let best = t, bd = tol;
  for (const p of pts) { const d = Math.abs(p - t); if (d < bd) { bd = d; best = p; } }
  return best;
};
let snapLine = null;
function showSnap(t) {
  if (!snapLine) { snapLine = U.el('div', { class: 'snapline' }); tracksEl.appendChild(snapLine); }
  snapLine.style.left = t * TL.pps + 'px';
  snapLine.style.height = tracksEl.offsetHeight + 'px';
  snapLine.style.display = 'block';
}
function hideSnap() { if (snapLine) snapLine.style.display = 'none'; }

// Sobrescreve o que estiver embaixo do clipe na mesma trilha (como num editor profissional)
S.overwrite = (c) => {
  const a = c.start, b = c.start + c.dur;
  for (const o of S.clipsOn(c.trackId)) {
    if (o === c || o.id === c.linkId) continue;
    const oa = o.start, ob = o.start + o.dur;
    if (ob <= a + 1e-6 || oa >= b - 1e-6) continue;
    if (oa >= a - 1e-6 && ob <= b + 1e-6) { S.p.clips = S.p.clips.filter((x) => x !== o); S.selected.delete(o.id); continue; }
    if (oa < a && ob > b) {
      const right = S.splitAt(o, b);
      o.dur = a - oa;
      if (right) right.linkId = null;
      continue;
    }
    if (oa < a) { o.dur = a - oa; continue; }
    const cut = b - oa;
    o.start = b; o.dur -= cut; o.in += cut * (o.speed || 1);
  }
};

// ---------- mouse ----------
let drag = null;
tracksEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const clipEl = e.target.closest('.clip');
  const t = TL.timeAtX(e.clientX);
  const tr = TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top);
  if (TL.tool === 'hand') { drag = { kind: 'pan', x: e.clientX, sl: scroller.scrollLeft }; return; }
  if (TL.tool === 'razor') {
    if (clipEl) {
      const c = S.clip(clipEl.dataset.id);
      let ts = TL.snap(t, TL.snapPoints(new Set()));
      S.commit();
      const ids = e.shiftKey ? S.activeAt(ts).map((x) => x.id) : [c.id];
      S.splitClips(ids, ts);
      S.emit('clips');
    }
    return;
  }
  if (TL.tool === 'text') {
    if (tr && tr.kind === 'video') { S.commit(); const c = APP.addText(t, tr.id); S.selected.clear(); S.selected.add(c.id); S.emit('clips'); APP.selectTool('select'); }
    return;
  }
  if (!clipEl) {
    if (!e.shiftKey && !e.ctrlKey) S.selected.clear();
    drag = { kind: 'marquee', x0: e.clientX, y0: e.clientY, el: null };
    APP.seek(t);
    S.emit('selection');
    return;
  }
  const c = S.clip(clipEl.dataset.id);
  if (!c) return;
  const track = S.track(c.trackId);
  // Ctrl+clique ou Alt+clique: pega só esta parte (só o vídeo ou só o áudio)
  const onlyPart = (e.ctrlKey || e.altKey) && !e.shiftKey;
  if (onlyPart) { S.selected.clear(); S.selected.add(c.id); }
  else if (e.shiftKey) { if (S.selected.has(c.id)) S.selected.delete(c.id); else S.selected.add(c.id); }
  else if (!S.selected.has(c.id)) { S.selected.clear(); S.selected.add(c.id); }
  if (!onlyPart && !(e.ctrlKey && e.shiftKey)) { const l = S.linked(c); if (l && S.selected.has(c.id)) S.selected.add(l.id); }
  S.emit('selection');
  if (track.locked) return;
  const handle = e.target.classList.contains('h') ? (e.target.classList.contains('l') ? 'l' : 'r') : null;
  const ids = Array.from(S.selected).filter((id) => { const x = S.clip(id); return x && !S.track(x.trackId).locked; });
  drag = {
    kind: handle ? 'trim' : 'move', side: handle, c, x0: e.clientX, t0: t, moved: false,
    ids, orig: ids.map((id) => { const x = S.clip(id); return { id, start: x.start, dur: x.dur, in: x.in, trackId: x.trackId }; }),
    snapPts: TL.snapPoints(new Set(ids)), alt: e.altKey || onlyPart
  };
});

window.addEventListener('mousemove', (e) => {
  if (!drag) return;
  if (drag.kind === 'pan') { scroller.scrollLeft = drag.sl - (e.clientX - drag.x); return; }
  if (drag.kind === 'marquee') {
    const r = tracksEl.getBoundingClientRect();
    const x0 = Math.min(drag.x0, e.clientX) - r.left, x1 = Math.max(drag.x0, e.clientX) - r.left;
    const y0 = Math.min(drag.y0, e.clientY) - r.top, y1 = Math.max(drag.y0, e.clientY) - r.top;
    if (Math.abs(e.clientX - drag.x0) < 4 && Math.abs(e.clientY - drag.y0) < 4) return;
    if (!drag.el) { drag.el = U.el('div', { class: 'marquee' }); tracksEl.appendChild(drag.el); }
    Object.assign(drag.el.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
    for (const ce of U.$$('.clip', tracksEl)) {
      const cr = ce.getBoundingClientRect();
      const hit = cr.right - r.left > x0 && cr.left - r.left < x1 && cr.bottom - r.top > y0 && cr.top - r.top < y1;
      if (hit) S.selected.add(ce.dataset.id);
      ce.classList.toggle('sel', S.selected.has(ce.dataset.id));
    }
    return;
  }
  const dx = (e.clientX - drag.x0) / TL.pps;
  if (!drag.moved && Math.abs(e.clientX - drag.x0) < 3 && drag.kind === 'move') {
    const tr = TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top);
    if (!tr || tr.id === drag.c.trackId) return;
  }
  if (!drag.moved) { S.commit(); drag.moved = true; }
  const fps = S.p.settings.fps;
  if (drag.kind === 'move') {
    // encaixa pela borda mais próxima do clipe arrastado
    const o = drag.orig.find((x) => x.id === drag.c.id);
    let ns = Math.max(0, o.start + dx);
    const s1 = TL.snap(ns, drag.snapPts), s2 = TL.snap(ns + o.dur, drag.snapPts) - o.dur;
    let snapped = null;
    if (Math.abs(s1 - ns) <= Math.abs(s2 - ns) && s1 !== ns) { snapped = s1; ns = s1; }
    else if (s2 !== ns) { snapped = s2 + o.dur; ns = s2; }
    if (snapped != null && TL.snap) showSnap(snapped); else hideSnap();
    let delta = Math.round((ns - o.start) * fps) / fps;
    const minStart = Math.min(...drag.orig.map((x) => x.start));
    if (minStart + delta < 0) delta = -minStart;
    // trilha nova
    const tr = TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top);
    const origTrack = S.track(o.trackId);
    let trackShift = 0;
    if (tr && tr.kind === origTrack.kind && !tr.locked) {
      const list = tr.kind === 'video' ? S.videoTracks() : S.audioTracks();
      trackShift = list.indexOf(tr) - list.indexOf(origTrack);
    }
    for (const x of drag.orig) {
      const c = S.clip(x.id);
      c.start = x.start + delta;
      const xt = S.track(x.trackId);
      if (xt.kind === origTrack.kind && trackShift) {
        const list = xt.kind === 'video' ? S.videoTracks() : S.audioTracks();
        const ni = U.clamp(list.indexOf(xt) + trackShift, 0, list.length - 1);
        if (!list[ni].locked) c.trackId = list[ni].id;
      } else c.trackId = x.trackId;
    }
    S.emit('clipsLive');
  } else if (drag.kind === 'trim') {
    for (const x of drag.orig) {
      const c = S.clip(x.id);
      const isMain = x.id === drag.c.id || (S.linked(drag.c) && S.linked(drag.c).id === x.id);
      if (!isMain) continue;
      const sp = c.speed || 1;
      if (drag.side === 'r') {
        let end = TL.snap(x.start + x.dur + dx, drag.snapPts);
        let nd = Math.max(1 / fps, end - x.start);
        nd = Math.min(nd, S.maxDur(Object.assign({}, c, { in: x.in })));
        c.dur = Math.round(nd * fps) / fps;
        if (end !== x.start + x.dur + dx) showSnap(x.start + c.dur); else hideSnap();
      } else {
        let ns = TL.snap(x.start + dx, drag.snapPts);
        let d = ns - x.start;
        const m = S.media(c.mediaId);
        if (m && m.kind !== 'image' && c.type !== 'text') d = Math.max(d, -x.in / sp);
        d = Math.min(d, x.dur - 1 / fps);
        d = Math.max(d, -x.start);
        d = Math.round(d * fps) / fps;
        c.start = x.start + d; c.dur = x.dur - d; c.in = x.in + d * sp;
        if (ns !== x.start + dx) showSnap(c.start); else hideSnap();
      }
    }
    S.emit('clipsLive');
  }
});

window.addEventListener('mouseup', () => {
  if (!drag) return;
  const d = drag; drag = null;
  hideSnap();
  if (d.kind === 'marquee') { if (d.el) d.el.remove(); S.emit('selection'); return; }
  if (d.moved && d.kind === 'move') {
    for (const id of d.ids) { const c = S.clip(id); if (c) S.overwrite(c); }
  }
  if (!d.moved && d.kind === 'move' && d.t0 != null) APP.seek(d.t0, true);
  if (d.moved) S.emit('clips');
});

tracksEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const clipEl = e.target.closest('.clip');
  const t = TL.timeAtX(e.clientX);
  if (!clipEl) {
    UI.ctx(e.clientX, e.clientY, [
      { label: 'Colar aqui', fn: () => { APP.seek(t); APP.cmd('paste'); } },
      { label: 'Adicionar marcador', fn: () => { S.commit(); S.p.markers.push({ t, color: '#4cc9f0' }); S.emit('clips'); } }
    ]);
    return;
  }
  const c = S.clip(clipEl.dataset.id);
  if (!S.selected.has(c.id)) { S.selected.clear(); S.selected.add(c.id); S.emit('selection'); }
  const vis = S.isVisual(c);
  UI.ctx(e.clientX, e.clientY, [
    { label: 'Cortar aqui', fn: () => { S.commit(); S.splitClips([c.id], t); S.emit('clips'); } },
    { label: 'Duplicar', fn: () => APP.cmd('duplicate') },
    { label: 'Copiar', fn: () => APP.cmd('copy') },
    { label: 'Copiar atributos (cor, efeitos, rosto)', fn: () => APP.copyAttrs(c) },
    { label: 'Colar atributos', fn: () => APP.pasteAttrs() },
    '-',
    vis && c.type === 'video' ? { label: 'Congelar quadro no cursor (3 s)', fn: () => APP.freezeFrame(c, S.time, 3) } : null,
    vis && (c.type === 'video' || c.type === 'image') ? { label: 'Montar painéis com poses (3 faixas)…', fn: () => APP.posePanels(c) } : null,
    vis && (c.type === 'video' || c.type === 'image') ? { label: 'Criar camada da pessoa por cima (texto atrás)', fn: () => APP.personLayer(c) } : null,
    { label: 'Velocidade / duração…', fn: () => APP.speedDialog(c) },
    ...TL.ctxHooks.flatMap((h) => h(c) || []),
    c.linkId ? { label: 'Separar áudio do vídeo', fn: () => { S.commit(); S.unlink([c.id]); S.emit('clips'); } } : null,
    '-',
    { label: 'Apagar', fn: () => APP.cmd('delete') },
    { label: 'Apagar e fechar o espaço', fn: () => APP.cmd('rippleDelete') }
  ]);
});

TL.ctxHooks = [];

// régua: clique/arraste move o cursor
let rulerDrag = false;
ruler.addEventListener('mousedown', (e) => { rulerDrag = true; APP.seek(TL.timeAtX(e.clientX), true); });
// a agulha: arraste pela cabeça laranja
const phHead = playhead.querySelector('.ph-head');
if (phHead) phHead.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); rulerDrag = true; });
// clique no espaço vazio abaixo das trilhas também move a agulha
scroller.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || (e.target !== scroller && e.target !== tracksEl)) return;
  if (e.target === tracksEl && TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top)) return;
  rulerDrag = true; APP.seek(TL.timeAtX(e.clientX), true);
});
window.addEventListener('mousemove', (e) => { if (rulerDrag) APP.seek(TL.snap(TL.timeAtX(e.clientX), TL.snapPoints(new Set())), true); });
window.addEventListener('mouseup', () => { rulerDrag = false; });

// zoom
TL.setZoom = (pps, anchorT) => {
  const at = anchorT ?? S.time;
  const ax = at * TL.pps - scroller.scrollLeft;
  TL.pps = U.clamp(pps, 2, 400);
  U.$('#zoom').value = TL.pps;
  TL.render();
  scroller.scrollLeft = Math.max(0, at * TL.pps - ax);
  TL.drawRuler();
};
U.$('#zoom').addEventListener('input', (e) => TL.setZoom(+e.target.value));
scroller.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.altKey) { e.preventDefault(); TL.setZoom(TL.pps * (e.deltaY < 0 ? 1.2 : 1 / 1.2), TL.timeAtX(e.clientX)); }
  else if (e.shiftKey) { e.preventDefault(); scroller.scrollLeft += e.deltaY; }
}, { passive: false });

// soltar mídia/efeitos na linha do tempo
tracksEl.addEventListener('dragover', (e) => { e.preventDefault(); });
tracksEl.addEventListener('drop', (e) => {
  e.preventDefault();
  const t = TL.timeAtX(e.clientX);
  const tr = TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top);
  const mid = e.dataTransfer.getData('text/media-id');
  const lib = e.dataTransfer.getData('text/lib');
  const clipEl = e.target.closest('.clip');
  if (mid) {
    const m = S.media(mid);
    if (!m) return;
    S.commit();
    const ts = TL.snap(t, TL.snapPoints(new Set()));
    const made = S.addMediaClip(m, ts, tr ? tr.id : null);
    for (const c of made) S.overwrite(c);
    S.selected.clear(); made.forEach((c) => S.selected.add(c.id));
    S.emit('clips');
  } else if (lib) {
    LIB.dropOn(JSON.parse(lib), clipEl ? S.clip(clipEl.dataset.id) : null, t, tr);
  } else if (e.dataTransfer.files.length) {
    APP.importAndPlace(Array.from(e.dataTransfer.files).map((f) => f.path), t, tr);
  }
});
