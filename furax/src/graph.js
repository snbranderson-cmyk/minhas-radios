// Furax Studio - editor de curvas dos quadros-chave e remapeamento de tempo
'use strict';

const PNAMES = { 'transform.x': 'Posição X', 'transform.y': 'Posição Y', 'transform.scale': 'Escala', 'transform.rotation': 'Rotação', 'transform.opacity': 'Opacidade', 'transform.tiltX': 'Inclinação X', 'transform.tiltY': 'Inclinação Y', volume: 'Volume', remap: 'Velocidade (remapear tempo)' };
const pname = (p) => PNAMES[p] || p.split('.').pop();

APP.graphEditor = (c) => {
  c = c || S.firstSel();
  if (!c) { U.toast('Selecione um clipe com quadros-chave.'); return; }
  const paths = Object.keys(c.keys || {}).filter((p) => c.keys[p].length && typeof c.keys[p][0][1] === 'number');
  if (!paths.length) { U.toast('Este clipe ainda não tem quadros-chave. Clique no losango ao lado de um ajuste para animar.'); return; }
  let path = paths[0];
  const W = 820, H = 340, pad = 34;
  const cv = U.el('canvas', { width: W, height: H, class: 'graph-cv' });
  const g = cv.getContext('2d');
  const sel = U.el('select', {}, paths.map((p) => U.el('option', { value: p }, pname(p))));
  sel.onchange = () => { path = sel.value; picked = null; draw(); };
  let picked = null, drag = null;
  const keys = () => c.keys[path];
  const range = () => {
    const k = keys();
    let lo = Infinity, hi = -Infinity;
    for (let x = 0; x <= 200; x++) { const v = S.val(c, path, c.dur * x / 200); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (const q of k) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
    if (hi - lo < 1e-3) { hi += 1; lo -= 1; }
    const m = (hi - lo) * 0.15; return [lo - m, hi + m];
  };
  let R = range();
  const X = (t) => pad + (W - 2 * pad) * t / c.dur, T = (x) => U.clamp((x - pad) / (W - 2 * pad) * c.dur, 0, c.dur);
  const Y = (v) => H - pad - (H - 2 * pad) * (v - R[0]) / (R[1] - R[0]), V = (y) => R[0] + (H - pad - y) / (H - 2 * pad) * (R[1] - R[0]);
  function handles(i) {
    const k = keys(), a = k[i], b = k[i + 1];
    if (!b || !Array.isArray(a[2])) return null;
    const [x1, y1, x2, y2] = a[2];
    return [[X(a[0] + (b[0] - a[0]) * x1), Y(a[1] + (b[1] - a[1]) * y1)], [X(a[0] + (b[0] - a[0]) * x2), Y(a[1] + (b[1] - a[1]) * y2)]];
  }
  function draw() {
    g.fillStyle = '#121317'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#262931'; g.lineWidth = 1; g.font = '11px Inter'; g.fillStyle = '#7d8290';
    for (let i = 0; i <= 4; i++) { const y = pad + (H - 2 * pad) * i / 4; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke(); g.fillText(V(y).toFixed(1), 4, y + 4); }
    for (let i = 0; i <= 8; i++) { const x = pad + (W - 2 * pad) * i / 8; g.beginPath(); g.moveTo(x, pad); g.lineTo(x, H - pad); g.stroke(); g.fillText(U.short(c.dur * i / 8), x - 10, H - 12); }
    // cursor
    const tl = S.time - c.start;
    if (tl >= 0 && tl <= c.dur) { g.strokeStyle = '#ff8a3d'; g.beginPath(); g.moveTo(X(tl), pad); g.lineTo(X(tl), H - pad); g.stroke(); }
    // curva
    g.strokeStyle = '#4cc9f0'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= 400; x++) { const t = c.dur * x / 400; const px = X(t), py = Y(S.val(c, path, t)); x ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    const k = keys();
    k.forEach((q, i) => {
      const h = handles(i);
      if (h) { g.strokeStyle = '#9aa0ad'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(q[0]), Y(q[1])); g.lineTo(h[0][0], h[0][1]); g.moveTo(X(k[i + 1][0]), Y(k[i + 1][1])); g.lineTo(h[1][0], h[1][1]); g.stroke(); for (const p of h) { g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); } }
      g.fillStyle = picked === i ? '#ffb347' : '#ff8a3d';
      g.save(); g.translate(X(q[0]), Y(q[1])); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
    });
    info.textContent = picked != null ? `Quadro-chave em ${U.short(k[picked][0])} · valor ${k[picked][1].toFixed(2)} · curva até o próximo: ${(S.EASES.find((e) => e[0] === (Array.isArray(k[picked][2]) ? 'bezier' : (k[picked][2] || 'ease'))) || [])[1]}` : 'Arraste os losangos para mudar tempo e valor. Clique com o botão direito para escolher a curva.';
  }
  const info = U.el('div', { class: 'hint' });
  const hit = (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    const k = keys();
    for (let i = 0; i < k.length; i++) { const h = handles(i); if (h) for (let j = 0; j < 2; j++) if (Math.hypot(h[j][0] - x, h[j][1] - y) < 8) return { kind: 'h', i, j, x, y }; }
    for (let i = 0; i < k.length; i++) if (Math.hypot(X(k[i][0]) - x, Y(k[i][1]) - y) < 9) return { kind: 'k', i, x, y };
    return { kind: 'none', x, y };
  };
  cv.addEventListener('mousedown', (e) => {
    const h = hit(e);
    if (e.button === 2) return;
    if (h.kind === 'none' && e.detail === 2) { S.commit(); keys().push([T(h.x), V(h.y)]); keys().sort((a, b) => a[0] - b[0]); draw(); UI.changed('clip'); return; }
    if (h.kind !== 'none') { S.commit(); drag = h; picked = h.kind === 'k' ? h.i : h.i; draw(); }
  });
  window.addEventListener('mousemove', (e) => {
    if (!drag || !cv.isConnected) return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    const k = keys();
    if (drag.kind === 'k') {
      const prev = k[drag.i - 1], next = k[drag.i + 1];
      let t = T(x); if (prev) t = Math.max(prev[0] + 0.01, t); if (next) t = Math.min(next[0] - 0.01, t);
      k[drag.i][0] = Math.round(t * S.p.settings.fps) / S.p.settings.fps; k[drag.i][1] = V(y);
    } else {
      const a = k[drag.i], b = k[drag.i + 1];
      const fx = U.clamp((T(x) - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1), fy = (V(y) - a[1]) / ((b[1] - a[1]) || 1);
      if (drag.j === 0) { a[2][0] = fx; a[2][1] = fy; } else { a[2][2] = fx; a[2][3] = fy; }
    }
    draw(); UI.changed('param');
  });
  window.addEventListener('mouseup', () => { if (drag) { drag = null; R = range(); draw(); } });
  cv.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const h = hit(e);
    if (h.kind !== 'k') return;
    const k = keys();
    UI.ctx(e.clientX, e.clientY, [...S.EASES.map(([id, label]) => ({ label, fn: () => { S.commit(); k[h.i][2] = id === 'bezier' ? [0.42, 0, 0.58, 1] : id; picked = h.i; draw(); UI.changed('clip'); } })), '-',
      { label: 'Apagar este quadro-chave', fn: () => { S.commit(); k.splice(h.i, 1); if (!k.length) { delete c.keys[path]; } picked = null; R = range(); if (c.keys[path]) draw(); UI.changed('clip'); } }]);
  });
  const allBtn = (id, label) => UI.button(label, () => { S.commit(); for (const q of keys()) q[2] = id === 'bezier' ? [0.42, 0, 0.58, 1] : id; draw(); UI.changed('clip'); }, 'small');
  draw();
  UI.modal('Curvas dos quadros-chave', U.el('div', {}, U.el('div', { class: 'btnrow' }, U.el('span', {}, 'Ajuste: '), sel), cv, info,
    U.el('div', { class: 'btnrow' }, U.el('span', { class: 'hint' }, 'Aplicar em todos: '), allBtn('linear', 'Linear'), allBtn('ease', 'Suave'), allBtn('easeIn', 'Entrada suave'), allBtn('easeOut', 'Saída suave'), allBtn('bezier', 'Bézier'), allBtn('hold', 'Segurar'))),
  [{ label: 'Fechar', primary: true }], { width: '880px' });
};

// remapear tempo (velocidade variável com quadros-chave)
INS.hooks.push((c) => {
  if (!['video', 'nest', 'multicam'].includes(c.type)) return null;
  const on = !!(c.keys && c.keys.remap && c.keys.remap.length);
  const kids = [U.el('div', { class: 'hint' }, 'Mude a velocidade ao longo do clipe: rampa lenta/rápida. Ligue e crie quadros-chave de velocidade.')];
  if (!on) kids.push(UI.button('Ligar remapeamento de tempo', () => APP.cmd('timeRemap'), 'small'));
  else kids.push(UI.slider(c, 'remap', { label: 'Velocidade %', min: 5, max: 1000, kf: true, def: 100 }),
    U.el('div', { class: 'btnrow' }, UI.button('Rampa: rápido → lento → rápido', () => { S.commit(); const d = c.dur; c.keys.remap = [[0, 250, 'ease'], [d * 0.35, 25, 'ease'], [d * 0.65, 25, 'ease'], [d, 250, 'ease']]; UI.changed('clip'); }, 'small'),
      UI.button('Curvas…', () => APP.graphEditor(c), 'small'), UI.button('Desligar', () => { S.commit(); delete c.keys.remap; UI.changed('clip'); }, 'small')));
  return UI.section('Remapear tempo', kids);
});
INS.hooks.push((c) => {
  const any = Object.keys(c.keys || {}).some((p) => c.keys[p].length > 1);
  return any ? UI.section('Quadros-chave', [UI.button('Abrir editor de curvas…', () => APP.graphEditor(c), 'small')]) : null;
});
Object.assign(APP.ext, {
  graphEditor: (sel) => APP.graphEditor(sel[0]),
  timeRemap: (sel) => {
    const c = sel.find((x) => ['video', 'nest', 'multicam'].includes(x.type));
    if (!c) { U.toast('Selecione um clipe de vídeo.'); return; }
    S.commit(); c.remap = 100; c.keys.remap = [[0, 100, 'ease'], [Math.max(0.1, c.dur / 2), 100, 'ease']];
    const l = S.linked(c); if (l && l.type === 'audio') { l.muted = true; U.toast('Remapeamento ligado. O som deste clipe foi silenciado (ele não acompanha a velocidade variável).'); }
    UI.changed('clip'); INS.render();
  },
  addKeyframe: (sel) => { const c = sel[0]; if (!c) return; S.commit(); for (const p of Object.keys(c.keys)) S.setVal(c, p, S.val(c, p, S.time - c.start), S.time - c.start); if (!Object.keys(c.keys).length) S.toggleKeys(c, 'transform.scale', S.time - c.start); UI.changed('clip'); INS.render(); }
});
