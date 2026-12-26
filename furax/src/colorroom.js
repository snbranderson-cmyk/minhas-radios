// Furax Studio - Sala de cor: tela própria de correção de cor com gráfico, antes/depois e três rodas grandes
'use strict';

const CR = { open: false, split: 0.5, scope: 'waveform', compare: 'split' };
window.CR = CR;

CR.show = () => {
  const c = S.firstSel();
  if (!c || !S.isVisual(c)) { U.toast('Selecione um clipe de vídeo ou foto para abrir a Sala de cor.'); return; }
  CR.clip = c;
  if (CR.root) CR.root.remove();
  const root = U.el('div', { id: 'colorRoom' });
  CR.root = root;
  const scope = U.el('canvas', { width: 520, height: 300, class: 'cr-scope' });
  const viewer = U.el('canvas', { class: 'cr-view' });
  CR.scopeCv = scope; CR.viewCv = viewer;
  const scopeSel = U.el('select', {}, U.el('option', { value: 'waveform' }, 'Forma de onda (brilho)'), U.el('option', { value: 'parade' }, 'Parada RGB'), U.el('option', { value: 'vector' }, 'Vetorscópio'), U.el('option', { value: 'hist' }, 'Histograma'));
  scopeSel.value = CR.scope;
  scopeSel.onchange = () => { CR.scope = scopeSel.value; CR.update(); };
  const cmpSel = U.el('select', {}, U.el('option', { value: 'split' }, 'Antes | Depois (dividido)'), U.el('option', { value: 'stack' }, 'Antes em cima, depois embaixo'), U.el('option', { value: 'after' }, 'Só o resultado'));
  cmpSel.value = CR.compare;
  cmpSel.onchange = () => { CR.compare = cmpSel.value; CR.update(); };
  const k = 'color.';
  const right = U.el('div', { class: 'cr-side' },
    U.el('div', { class: 'cr-h' }, 'Correção básica'),
    UI.slider(c, k + 'exposure', { label: 'Exposição', min: -3, max: 3, step: 0.05 }),
    UI.slider(c, k + 'contrast', { label: 'Contraste', min: -100, max: 100 }),
    UI.slider(c, k + 'temp', { label: 'Temperatura', min: -100, max: 100 }),
    UI.slider(c, k + 'tint', { label: 'Tonalidade', min: -100, max: 100 }),
    UI.slider(c, k + 'highlights', { label: 'Realces', min: -100, max: 100 }),
    UI.slider(c, k + 'shadows', { label: 'Sombras', min: -100, max: 100 }),
    UI.slider(c, k + 'saturation', { label: 'Saturação', min: 0, max: 200, def: 100 }),
    UI.slider(c, k + 'vibrance', { label: 'Vibração', min: -100, max: 100 }),
    U.el('div', { class: 'cr-h' }, 'Look'),
    UI.select(c, k + 'look', 'Estilo', G.LOOKS),
    UI.slider(c, k + 'lookAmount', { label: 'Intensidade', min: 0, max: 100, def: 100 }),
    U.el('div', { class: 'btnrow' }, UI.button('Automático', () => { APP.autoColor(c); CR.show(); }, 'primary small'), UI.button('Zerar', () => { S.commit(); c.color = S.defaultColor(); S.emit('clips'); CR.show(); }, 'small')));
  const wheels = U.el('div', { class: 'cr-wheels' });
  for (const [key, label] of [['shadows', 'Sombras (lift)'], ['mids', 'Meios-tons (gamma)'], ['highs', 'Realces (gain)']]) wheels.appendChild(CR.wheel(c, key, label));
  root.append(
    U.el('div', { class: 'cr-top' },
      U.el('span', { html: U.icons.color }), U.el('b', {}, 'Sala de cor'), U.el('span', { class: 'dim' }, c.name || ''),
      U.el('div', { class: 'cr-tools' }, cmpSel, scopeSel,
        U.el('button', { class: 'tbtn', title: 'Quadro anterior', html: U.icons.stepB, onclick: () => { APP.seek(S.time - 1 / S.p.settings.fps); setTimeout(CR.update, 120); } }),
        U.el('button', { class: 'tbtn', title: 'Próximo quadro', html: U.icons.stepF, onclick: () => { APP.seek(S.time + 1 / S.p.settings.fps); setTimeout(CR.update, 120); } }),
        U.el('button', { class: 'btn primary', onclick: CR.close }, 'Voltar para a edição'))),
    U.el('div', { class: 'cr-mid' }, U.el('div', { class: 'cr-scopebox' }, scope), U.el('div', { class: 'cr-viewbox' }, viewer), right),
    wheels);
  document.body.appendChild(root);
  CR.open = true;
  // arrastar a divisão antes/depois
  let drag = false;
  viewer.addEventListener('mousedown', () => { drag = true; });
  window.addEventListener('mouseup', () => { drag = false; });
  viewer.addEventListener('mousemove', (e) => { if (!drag || CR.compare !== 'split') return; const r = viewer.getBoundingClientRect(); CR.split = U.clamp((e.clientX - r.left) / r.width, 0.02, 0.98); CR.drawView(); });
  setTimeout(CR.update, 60);
};

CR.close = () => { if (CR.root) CR.root.remove(); CR.root = null; CR.open = false; U.$$('.ws').forEach((x) => x.classList.toggle('active', x.dataset.ws === 'edit')); };

CR.wheel = (c, key, label) => {
  const w = c.color.wheels[key];
  const SZ = 170;
  const cv = U.el('canvas', { width: SZ, height: SZ });
  const draw = () => {
    const g = cv.getContext('2d');
    g.clearRect(0, 0, SZ, SZ);
    const R = SZ / 2 - 6;
    for (let a = 0; a < 360; a += 1.5) {
      g.beginPath(); g.moveTo(SZ / 2, SZ / 2); g.arc(SZ / 2, SZ / 2, R, (a - 1) * Math.PI / 180, (a + 1.5) * Math.PI / 180);
      g.fillStyle = `hsl(${(360 - a) % 360},75%,48%)`; g.fill();
    }
    const rg = g.createRadialGradient(SZ / 2, SZ / 2, 0, SZ / 2, SZ / 2, R);
    rg.addColorStop(0, 'rgba(40,41,48,1)'); rg.addColorStop(0.85, 'rgba(40,41,48,0.35)'); rg.addColorStop(1, 'rgba(40,41,48,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(SZ / 2, SZ / 2, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(SZ / 2 - 10, SZ / 2); g.lineTo(SZ / 2 + 10, SZ / 2); g.moveTo(SZ / 2, SZ / 2 - 10); g.lineTo(SZ / 2, SZ / 2 + 10); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(SZ / 2 + w.x * R, SZ / 2 - w.y * R, 7, 0, Math.PI * 2); g.stroke();
  };
  draw();
  let down = false;
  const set = (e) => {
    const r = cv.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 6), y = -(e.clientY - r.top - r.height / 2) / (r.height / 2 - 6);
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    w.x = x; w.y = y; draw(); S.dirty = true; APP.dirtyFrame = true; CR.later();
  };
  cv.addEventListener('mousedown', (e) => { down = true; S.commit(); set(e); });
  cv.addEventListener('dblclick', () => { S.commit(); w.x = 0; w.y = 0; draw(); CR.later(); APP.dirtyFrame = true; });
  window.addEventListener('mousemove', (e) => { if (down && cv.isConnected) set(e); });
  window.addEventListener('mouseup', () => { down = false; });
  const lum = U.el('input', { type: 'range', min: -100, max: 100, value: w.l });
  lum.oninput = () => { S.commitCoalesce('crl' + key); w.l = +lum.value; APP.dirtyFrame = true; CR.later(); };
  return U.el('div', { class: 'cr-wheel' }, U.el('div', { class: 'cr-wl' }, label), cv, U.el('div', { class: 'cr-lum' }, U.el('span', {}, 'Brilho'), lum),
    U.el('button', { class: 'btn small', onclick: () => { S.commit(); w.x = 0; w.y = 0; w.l = 0; lum.value = 0; draw(); APP.dirtyFrame = true; CR.later(); } }, 'Zerar'));
};

let laterT = null;
CR.later = () => { clearTimeout(laterT); laterT = setTimeout(CR.update, 60); };
S.on(() => { if (CR.open) CR.later(); });

// captura o quadro atual (depois) e sem correção (antes)
CR.update = () => {
  if (!CR.open || !CR.clip || CR.busy) return;
  CR.busy = true;
  try { CR.doUpdate(); } finally { CR.busy = false; }
};
CR.doUpdate = () => {
  const R = APP.renderer, E = APP.engine;
  const grab = () => { const cv = document.createElement('canvas'); cv.width = E.w; cv.height = E.h; cv.getContext('2d').drawImage(U.$('#view'), 0, 0); return cv; };
  R.compose(S.time, APP.q, false); E.present(false);
  CR.after = grab();
  const saved = CR.clip.color;
  CR.clip.color = S.defaultColor();
  R.compose(S.time, APP.q, false); E.present(false);
  CR.before = grab();
  CR.clip.color = saved;
  R.compose(S.time, APP.q, false); E.present(false);
  CR.drawView();
  CR.drawScope();
};

CR.drawView = () => {
  const v = CR.viewCv, a = CR.after, b = CR.before;
  if (!a) return;
  const box = v.parentElement.getBoundingClientRect();
  const stack = CR.compare === 'stack';
  const ar = a.width / a.height;
  let w = box.width - 10, h = w / ar * (stack ? 2 : 1);
  if (h > box.height - 10) { h = box.height - 10; w = h * ar / (stack ? 2 : 1); }
  if (process.env.FURAX_DEBUG) console.warn('CRDBG', box.width, box.height, a.width, a.height, w, h);
  v.width = Math.round(w); v.height = Math.round(h);
  const g = v.getContext('2d');
  if (stack) {
    g.drawImage(b, 0, 0, w, h / 2); g.drawImage(a, 0, h / 2, w, h / 2);
    label(g, 'Antes', 8, 20); label(g, 'Depois', 8, h / 2 + 20);
  } else if (CR.compare === 'after') { g.drawImage(a, 0, 0, w, h); }
  else {
    const sx = CR.split;
    g.drawImage(a, 0, 0, w, h);
    g.drawImage(b, 0, 0, b.width * sx, b.height, 0, 0, w * sx, h);
    g.fillStyle = '#ffb347'; g.fillRect(w * sx - 1, 0, 2, h);
    label(g, 'Antes', 8, 20); label(g, 'Depois', w - 62, 20);
  }
  function label(g2, t, x, y) { g2.font = '600 12px Inter'; g2.fillStyle = 'rgba(0,0,0,0.55)'; g2.fillRect(x - 4, y - 14, g2.measureText(t).width + 8, 19); g2.fillStyle = '#fff'; g2.fillText(t, x, y); }
};

CR.drawScope = () => {
  const s = CR.scopeCv, a = CR.after;
  if (!a) return;
  const W = 320, H = Math.round(W * a.height / a.width);
  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const sg = small.getContext('2d'); sg.drawImage(a, 0, 0, W, H);
  const px = sg.getImageData(0, 0, W, H).data;
  const g = s.getContext('2d');
  const SW = s.width, SH = s.height;
  g.fillStyle = '#08090b'; g.fillRect(0, 0, SW, SH);
  g.strokeStyle = '#22252d'; g.lineWidth = 1; g.fillStyle = '#5a5f6c'; g.font = '10px Inter';
  for (let i = 0; i <= 4; i++) { const y = 8 + (SH - 16) * i / 4; g.beginPath(); g.moveTo(0, y); g.lineTo(SW, y); g.stroke(); if (CR.scope !== 'vector') g.fillText(String(100 - i * 25), 3, y - 2); }
  const img = g.getImageData(0, 0, SW, SH), d = img.data;
  const plot = (x, y, r, gg, b) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = (y * SW + x) * 4; d[i] = Math.min(255, d[i] + r); d[i + 1] = Math.min(255, d[i + 1] + gg); d[i + 2] = Math.min(255, d[i + 2] + b); };
  const yOf = (v) => 8 + (SH - 16) * (1 - v / 255);
  if (CR.scope === 'waveform') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; plot(x / W * SW, yOf(l), 18, 40, 22); }
  } else if (CR.scope === 'parade') {
    const third = SW / 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, fx = x / W * (third - 4);
      plot(fx, yOf(px[i]), 50, 8, 8); plot(third + fx, yOf(px[i + 1]), 8, 50, 8); plot(2 * third + fx, yOf(px[i + 2]), 8, 14, 60);
    }
  } else if (CR.scope === 'vector') {
    const cx = SW / 2, cy = SH / 2, rr = SH / 2 - 10;
    for (let k = 0; k < px.length; k += 8) {
      const r = px[k] / 255, gg = px[k + 1] / 255, b = px[k + 2] / 255;
      const cb = -0.1687 * r - 0.3313 * gg + 0.5 * b, cr = 0.5 * r - 0.4187 * gg - 0.0813 * b;
      plot(cx + cb * 2 * rr, cy - cr * 2 * rr, 30, 45, 30);
    }
  } else {
    const hist = [new Array(256).fill(0), new Array(256).fill(0), new Array(256).fill(0)];
    for (let k = 0; k < px.length; k += 4) { hist[0][px[k]]++; hist[1][px[k + 1]]++; hist[2][px[k + 2]]++; }
    const mx = Math.max(...hist.flat()) || 1;
    g.putImageData(img, 0, 0);
    const cols = ['rgba(255,80,80,0.55)', 'rgba(80,255,120,0.5)', 'rgba(90,140,255,0.55)'];
    hist.forEach((h, ci) => { g.fillStyle = cols[ci]; for (let i = 0; i < 256; i++) { const hh = Math.sqrt(h[i] / mx) * (SH - 16); g.fillRect(i / 256 * SW, SH - 8 - hh, SW / 256 + 0.5, hh); } });
    return;
  }
  g.putImageData(img, 0, 0);
  if (CR.scope === 'vector') {
    g.strokeStyle = '#3a3e4a'; g.beginPath(); g.arc(SW / 2, SH / 2, SH / 2 - 10, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7d8290';
    for (const [t, ang] of [['R', 103], ['Am', 167], ['G', 241], ['Ci', 283], ['Az', 347], ['Mg', 61]]) { const a2 = ang * Math.PI / 180; g.fillText(t, SW / 2 + Math.cos(a2) * (SH / 2 - 6) - 4, SH / 2 - Math.sin(a2) * (SH / 2 - 6) + 3); }
  }
};
window.addEventListener('resize', () => { if (CR.open) CR.drawView(); });
