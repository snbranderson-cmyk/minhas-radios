// Furax Studio - modelos de gráficos (terço inferior, títulos) e rastrear máscara
'use strict';

const TPL = {};
window.TPL = TPL;
TPL.dir = U.path.join(U.USER_DATA, 'modelos');
const T = (text, o) => ({ type: 'text', textProps: Object.assign(S.defaultText(), { text }, o.tp || {}), transform: Object.assign(S.defaultTransform(), o.tr || {}), keys: o.keys || {}, start: o.start || 0, dur: o.dur, name: o.name || text, transIn: o.tin || S.defaultTrans(), transOut: o.tout || S.defaultTrans() });
const SH = (kind, o) => ({ type: 'shape', shapeProps: Object.assign(S.defaultShape(kind), o.sp || {}), transform: Object.assign(S.defaultTransform(), o.tr || {}), keys: o.keys || {}, start: o.start || 0, dur: o.dur, name: o.name || 'Forma', transIn: o.tin || S.defaultTrans(), transOut: o.tout || S.defaultTrans() });
const slideIn = (x0, x1, d) => ({ 'transform.x': [[0, x0, 'easeOut'], [0.5, x1, 'ease'], [d - 0.45, x1, 'easeIn'], [d, x0, 'ease']] });
const fade = { type: 'dissolve', dur: 0.4 };
TPL.BUILTIN = [
  { id: 'lt1', name: 'Terço inferior laranja', make: (W, H, d) => [
    SH('rect', { name: 'Barra', dur: d, sp: { width: 760, height: 120, color: '#ff8a3d', radius: 10 }, tr: { y: H * 0.32 }, keys: slideIn(-W / 2 - 400, -W / 2 + 470, d) }),
    T('Seu Nome', { dur: d, start: 0.12, name: 'Nome', tp: { size: 64, font: 'Montserrat', bold: true, shadow: false, align: 'left' }, tr: { y: H * 0.32 - 18 }, keys: slideIn(-W / 2 - 400, -W / 2 + 470, d - 0.12) }),
    T('Cargo ou função', { dur: d, start: 0.2, name: 'Cargo', tp: { size: 34, font: 'Inter', bold: false, shadow: false, color: '#1a1a1a' }, tr: { y: H * 0.32 + 34 }, keys: slideIn(-W / 2 - 400, -W / 2 + 470, d - 0.2) })] },
  { id: 'lt2', name: 'Terço inferior vidro', make: (W, H, d) => [
    SH('glassCard', { name: 'Cartão', dur: d, sp: Object.assign(G.shapeDefaults('glassCard'), { width: 640, height: 200, name: 'Seu Nome', subtitle: '@seuperfil', lines: '', photo: '' }), tr: { x: -W / 2 + 400, y: H * 0.3 }, tin: fade, tout: fade })] },
  { id: 'lt3', name: 'Terço inferior linha fina', make: (W, H, d) => [
    SH('rect', { name: 'Linha', dur: d, sp: { width: 6, height: 110, color: '#ffffff', radius: 3 }, tr: { x: -W / 2 + 120, y: H * 0.33 }, tin: fade, tout: fade }),
    T('SEU NOME', { dur: d, name: 'Nome', tp: { size: 58, font: 'Bebas Neue', bold: false, spacing: 4 }, tr: { x: -W / 2 + 310, y: H * 0.33 - 22 }, tin: { type: 'slideR', dur: 0.5 }, tout: fade }),
    T('Barreiras · Bahia', { dur: d, start: 0.15, name: 'Detalhe', tp: { size: 30, font: 'Inter', bold: false }, tr: { x: -W / 2 + 300, y: H * 0.33 + 30 }, tin: fade, tout: fade })] },
  { id: 't1', name: 'Título central animado', make: (W, H, d) => [
    T('TÍTULO DO VÍDEO', { dur: d, name: 'Título', tp: { size: 140, font: 'Anton', bold: false, spacing: 6 }, keys: { 'transform.scale': [[0, 70, 'easeOut'], [0.7, 100, 'ease'], [d, 108, 'linear']], 'transform.opacity': [[0, 0, 'ease'], [0.5, 100, 'ease'], [d - 0.5, 100, 'ease'], [d, 0, 'ease']] } }),
    T('subtítulo aqui', { dur: d, start: 0.4, name: 'Subtítulo', tp: { size: 46, font: 'Montserrat', bold: false, spacing: 8 }, tr: { y: 120 }, tin: fade, tout: fade })] },
  { id: 't2', name: 'Chamada: inscreva-se', make: (W, H, d) => [
    SH('rect', { name: 'Botão', dur: d, sp: { width: 420, height: 110, color: '#e5484d', radius: 55 }, tr: { x: W * 0.3, y: H * 0.33 }, keys: { 'transform.scale': [[0, 0, 'easeOut'], [0.35, 112, 'ease'], [0.55, 100, 'ease'], [d - 0.3, 100, 'ease'], [d, 0, 'ease']] } }),
    T('INSCREVA-SE', { dur: d, name: 'Texto', tp: { size: 52, font: 'Montserrat', bold: true, shadow: false }, tr: { x: W * 0.3, y: H * 0.33 }, keys: { 'transform.scale': [[0, 0, 'easeOut'], [0.35, 112, 'ease'], [0.55, 100, 'ease'], [d - 0.3, 100, 'ease'], [d, 0, 'ease']] } })] },
  { id: 't3', name: 'Faixa de notícia', make: (W, H, d) => [
    SH('rect', { name: 'Faixa', dur: d, sp: { width: W, height: 96, color: '#101114', radius: 0 }, tr: { y: H / 2 - 60 }, tin: { type: 'slideU', dur: 0.4 }, tout: fade }),
    SH('rect', { name: 'Etiqueta', dur: d, sp: { width: 260, height: 96, color: '#ff8a3d', radius: 0 }, tr: { x: -W / 2 + 130, y: H / 2 - 60 }, tin: { type: 'slideU', dur: 0.4 }, tout: fade }),
    T('AO VIVO', { dur: d, name: 'Etiqueta', tp: { size: 44, font: 'Montserrat', bold: true, shadow: false }, tr: { x: -W / 2 + 130, y: H / 2 - 60 }, tin: { type: 'slideU', dur: 0.4 }, tout: fade }),
    T('Escreva a manchete aqui', { dur: d, name: 'Manchete', tp: { size: 42, font: 'Inter', bold: true, shadow: false }, tr: { x: 120, y: H / 2 - 60 }, tin: fade, tout: fade })] }
];
TPL.user = () => { try { return U.fs.readdirSync(TPL.dir).filter((f) => f.endsWith('.json')).map((f) => { const o = JSON.parse(U.fs.readFileSync(U.path.join(TPL.dir, f), 'utf8')); o.file = f; return o; }); } catch (e) { return []; } };
TPL.insert = (id, t) => {
  const W = S.p.settings.width, H = S.p.settings.height;
  let parts, d = 5;
  const b = TPL.BUILTIN.find((x) => x.id === id);
  if (b) parts = b.make(W, H, d);
  else { const u = TPL.user().find((x) => x.file === id); if (!u) return; parts = U.clone(u.clips); const sx = W / (u.w || W), sy = H / (u.h || H); for (const p of parts) { p.transform.x *= sx; p.transform.y *= sy; } }
  S.commit();
  S.selected.clear();
  let lane = null;
  const above = (st, du) => {
    const vt = S.videoTracks();
    const from = lane ? vt.findIndex((x) => x.id === lane) + 1 : 1;
    for (let i = Math.max(0, from); i < vt.length; i++) { const tr = vt[i]; if (!tr.locked && !S.clipsOn(tr.id).some((c) => c.start < st + du - 1e-6 && c.start + c.dur > st + 1e-6)) return tr.id; }
    return S.addTrack('video').id;
  };
  for (const p of parts) {
    const ex = Object.assign({}, p); delete ex.start; delete ex.dur; delete ex.id; delete ex.trackId;
    const st = t + (p.start || 0), du = p.dur || d;
    const c = S.addGenerated(p.type, ex, st, du, above(st, du));
    lane = c.trackId;
    S.selected.add(c.id);
  }
  S.emit('clips'); INS.render();
  U.toast('Modelo inserido. Edite os textos nos Controles de efeito.');
};
TPL.save = () => {
  const sel = S.selClips().filter((c) => ['text', 'shape', 'solid', 'overlay', 'image'].includes(c.type));
  if (!sel.length) { U.toast('Selecione os títulos e formas que vão virar modelo.'); return; }
  APP.prompt('Nome do modelo', 'Meu modelo', (name) => {
    if (!name) return;
    const t0 = Math.min(...sel.map((c) => c.start));
    const clips = U.clone(sel).map((c) => Object.assign(c, { start: c.start - t0, id: undefined, trackId: undefined, linkId: null }));
    try { U.fs.mkdirSync(TPL.dir, { recursive: true }); } catch (e) {}
    U.fs.writeFileSync(U.path.join(TPL.dir, name.replace(/[^\wÀ-ú -]/g, '') + '.json'), JSON.stringify({ name, w: S.p.settings.width, h: S.p.settings.height, clips }));
    U.toast('Modelo salvo em Gráficos > Modelos.'); if (LIB.tab === 'graphics') LIB.render();
  });
};
// biblioteca: seção de modelos
const origGraphics = LIB.graphics;
LIB.graphics = () => {
  const items = TPL.BUILTIN.map((b) => ({ label: b.name, color: '#ff8a3d', data: { kind: 'tpl', id: b.id } })).concat(TPL.user().map((u) => ({ label: '★ ' + u.name, color: '#9b6bff', data: { kind: 'tpl', id: u.file } })));
  const host = U.$('#leftBody');
  const s = U.el('div', { class: 'lib-sec open' }, U.el('h4', { html: U.icons.chevron + ' Modelos de gráficos (terço inferior, títulos)' }));
  s.firstChild.onclick = () => s.classList.toggle('open');
  const box = U.el('div', { class: 'lib-items' });
  for (const it of items) { const el = U.el('div', { class: 'li', draggable: 'true' }, U.el('span', { class: 'sw', style: { background: it.color } }), it.label); el.onclick = () => TPL.insert(it.data.id, S.time); el.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/lib', JSON.stringify(it.data))); box.appendChild(el); }
  s.appendChild(box);
  host.appendChild(s);
  origGraphics();
};
const origDrop = LIB.dropOn;
LIB.dropOn = async (d, clip, t, track) => { if (d.kind === 'tpl') return TPL.insert(d.id, Math.max(0, t)); return origDrop(d, clip, t, track); };

// ---------- rastrear máscara ----------
APP.trackMask = async (c, mode) => {
  if (!c || c.type !== 'video' || !c.mask || c.mask.type === 'none' || c.mask.type === 'paint') { U.toast('Desenhe uma máscara (retângulo, elipse ou caneta) num clipe de vídeo primeiro.'); return; }
  const m = S.media(c.mediaId); if (!m) return;
  const el = document.createElement('video'); el.muted = true; el.crossOrigin = 'anonymous';
  el.src = U.fileUrl(m.eproxy && U.exists(m.eproxy) ? m.eproxy : (m.proxy && m.canPlay !== true ? m.proxy : m.path));
  await waitEvt(el, 'loadeddata', 10000);
  const SW = 320, SHh = Math.round(SW * el.videoHeight / el.videoWidth);
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SHh; const g = cv.getContext('2d', { willReadFrequently: true });
  const W = S.p.settings.width, H = S.p.settings.height;
  const fit = Math.min(W / el.videoWidth, H / el.videoHeight) * (c.transform.scale / 100);
  const k = SW / el.videoWidth; // fonte -> pequeno
  const projToSmall = (px, py) => [((px - c.transform.x) / fit) * k + SW / 2, ((py - c.transform.y) / fit) * k + SHh / 2];
  const fps = S.p.settings.fps;
  const tl0 = U.clamp(S.time - c.start, 0, c.dur);
  const box = c.mask.type === 'pen' && c.mask.points.length ? (() => { const xs = c.mask.points.map((p) => p[0]), ys = c.mask.points.map((p) => p[1]); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; })() : { x: S.val(c, 'mask.x', tl0), y: S.val(c, 'mask.y', tl0), w: S.val(c, 'mask.w', tl0), h: S.val(c, 'mask.h', tl0) };
  const gray = () => { const d = g.getImageData(0, 0, SW, SHh).data; const o = new Float32Array(SW * SHh); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return o; };
  const seek = async (tl) => { el.currentTime = c.in + tl * (c.speed || 1); await waitEvt(el, 'seeked', 3000); g.drawImage(el, 0, 0, SW, SHh); };
  await seek(tl0);
  let img = gray();
  let [cx, cy] = projToSmall(box.x, box.y);
  const pw = U.clamp(Math.round(box.w * k / fit * 0.6), 12, 90), ph = U.clamp(Math.round(box.h * k / fit * 0.6), 12, 90);
  const patch = (im, x, y) => { const p = new Float32Array(pw * ph); for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) { const xx = U.clamp(Math.round(x - pw / 2 + i), 0, SW - 1), yy = U.clamp(Math.round(y - ph / 2 + j), 0, SHh - 1); p[j * pw + i] = im[yy * SW + xx]; } return p; };
  let tpl = patch(img, cx, cy);
  const keysX = [[tl0, 0, 'linear']], keysY = [[tl0, 0, 'linear']];
  const x0 = cx, y0 = cy;
  const end = Math.min(c.dur, tl0 + 20);
  const st = U.$('#statusMsg');
  for (let tl = tl0 + 1 / fps; tl < end; tl += 1 / fps) {
    await seek(tl);
    img = gray();
    let best = Infinity, bx = cx, by = cy;
    const R = 14;
    for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
      let sad = 0; const ox = cx + dx - pw / 2, oy = cy + dy - ph / 2;
      for (let j = 0; j < ph; j += 2) { const yy = U.clamp(Math.round(oy + j), 0, SHh - 1); for (let i = 0; i < pw; i += 2) { const xx = U.clamp(Math.round(ox + i), 0, SW - 1); sad += Math.abs(img[yy * SW + xx] - tpl[j * pw + i]); } if (sad > best) break; }
      if (sad < best) { best = sad; bx = cx + dx; by = cy + dy; }
    }
    // refina em 1 px
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { let sad = 0; const ox = bx + dx - pw / 2, oy = by + dy - ph / 2; for (let j = 0; j < ph; j += 2) for (let i = 0; i < pw; i += 2) sad += Math.abs(img[U.clamp(Math.round(oy + j), 0, SHh - 1) * SW + U.clamp(Math.round(ox + i), 0, SW - 1)] - tpl[j * pw + i]); if (sad < best) { best = sad; bx += dx; by += dy; } }
    cx = bx; cy = by;
    // atualiza o modelo aos poucos (luz muda)
    const np = patch(img, cx, cy); for (let i = 0; i < tpl.length; i++) tpl[i] = tpl[i] * 0.85 + np[i] * 0.15;
    keysX.push([+tl.toFixed(4), (cx - x0) / k * fit, 'linear']); keysY.push([+tl.toFixed(4), (cy - y0) / k * fit, 'linear']);
    st.textContent = `Rastreando máscara ${Math.round(100 * (tl - tl0) / (end - tl0))}%`;
  }
  el.removeAttribute('src');
  S.commit();
  c.mask.tx = 0; c.mask.ty = 0;
  c.keys['mask.tx'] = keysX; c.keys['mask.ty'] = keysY;
  st.textContent = 'Máscara rastreada';
  UI.changed('clip'); APP.dirtyFrame = true;
  U.toast('Máscara rastreada: ela acompanha o objeto até ' + U.short(c.start + end) + '.');
};
INS.hooks.push((c) => {
  if (c.type !== 'video' || !c.mask || c.mask.type === 'none' || c.mask.type === 'paint') return null;
  return UI.section('Rastrear máscara', [U.el('div', { class: 'hint' }, 'Põe o cursor no começo, ajusta a máscara em cima do objeto e clica. A máscara segue o objeto quadro a quadro.'),
    U.el('div', { class: 'btnrow' }, UI.button('Rastrear para frente', () => APP.trackMask(c), 'primary small'),
      S.hasKeys(c, 'mask.tx') ? UI.button('Tirar rastreamento', () => { S.commit(); delete c.keys['mask.tx']; delete c.keys['mask.ty']; UI.changed('clip'); INS.render(); }, 'small') : null)]);
});

Object.assign(APP.ext, {
  lowerThird: () => TPL.insert('lt1', S.time),
  saveTemplate: () => TPL.save()
});
