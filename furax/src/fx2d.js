// Furax Studio - sobreposições animadas (partículas) e fundos prontos, desenhados no próprio programa
'use strict';

const FX2 = {};
window.FX2 = FX2;

FX2.OVERLAYS = [
  ['petals', 'Pétalas caindo'], ['confetti', 'Confete'], ['snow', 'Neve'], ['hearts', 'Corações subindo'], ['bubbles', 'Bolhas'],
  ['sparkles', 'Brilhos'], ['fireworks', 'Fogos de artifício'], ['butterflies', 'Borboletas'], ['stars', 'Estrelas cadentes'],
  ['rain', 'Chuva'], ['bokeh', 'Luzes desfocadas'], ['leaves', 'Folhas de outono'], ['fireflies', 'Vaga-lumes'],
  ['energy', 'Raios de energia'], ['liquid', 'Líquido brilhante'], ['torn', 'Papel rasgando (abertura)'], ['smoke', 'Fumaça'], ['smokeSpiral', 'Fumaça em espiral (chama)'], ['sparks', 'Faíscas de fogo'], ['countdown', 'Contagem regressiva']
];
FX2.BACKGROUNDS = [
  ['dots', 'Bolinhas'], ['bokehCity', 'Cidade desfocada (noite)'], ['gradient', 'Degradê'], ['aurora', 'Degradê animado'],
  ['split', 'Dividido em duas cores'], ['stripes', 'Listras'], ['grid', 'Grade neon'], ['sunburst', 'Raios de sol'], ['smokeFire', 'Fumaça e faíscas (escuro)']
];

FX2.defaults = (kind) => {
  const base = { kind, color: '#ff8fb1', color2: '#ffd166', size: 50, speed: 50, density: 50, seed: 7, from: 3, text: '' };
  const per = {
    petals: { color: '#ff8fb1', color2: '#ffc2d4' }, confetti: { color: '#ff5e62', color2: '#4cc9f0' }, snow: { color: '#ffffff' },
    hearts: { color: '#ff4d6d', color2: '#ff8fa3' }, bubbles: { color: '#a0e9ff' }, sparkles: { color: '#fff3b0', color2: '#ffffff' },
    fireworks: { color: '#ffd166', color2: '#ef476f' }, butterflies: { color: '#7b2cbf', color2: '#ffb703' }, stars: { color: '#ffffff' },
    rain: { color: '#9ec9ff' }, bokeh: { color: '#ffb347', color2: '#ff6b6b' }, leaves: { color: '#e76f51', color2: '#f4a261' },
    fireflies: { color: '#d9ff66' }, energy: { color: '#7cf9ff', color2: '#ffffff' }, liquid: { color: '#00e5ff', color2: '#b388ff' },
    countdown: { color: '#ffffff', color2: '#ff7a45', from: 3 }, smoke: { color: '#c9c9d1', color2: '#8a8aa0' }, smokeSpiral: { color: '#d8d8e0', color2: '#ff9a3c' }, torn: { color: '#f4f1ea', color2: '#ff7a1a', size: 60, speed: 50 }, sparks: { color: '#ffb347', color2: '#ff5e1a' },
    smokeFire: { color: '#ff7a1a', color2: '#2a6bff' },
    dots: { color: '#c8b6ff', color2: '#fff1a8' }, bokehCity: { color: '#0d1b2a', color2: '#ffb347' }, gradient: { color: '#7f5af0', color2: '#2cb67d' },
    aurora: { color: '#0f2027', color2: '#2c5364' }, split: { color: '#c8b6ff', color2: '#ffe066' }, stripes: { color: '#ffd6e0', color2: '#ffffff' },
    grid: { color: '#120024', color2: '#ff2bd6' }, sunburst: { color: '#ffd166', color2: '#ff9f1c' }
  };
  return Object.assign(base, per[kind] || {});
};

function rnd(seed, i, k) {
  let x = Math.sin(seed * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

const canvases = new Map();
function canvasFor(id, W, H) {
  let cv = canvases.get(id);
  if (!cv) { cv = document.createElement('canvas'); canvases.set(id, cv); }
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  return cv;
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  g.fill();
}
function star(g, x, y, r, n = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

// Desenha a sobreposição no tempo t (segundos desde o início do clipe)
FX2.render = (id, o, t, W, H, dur) => {
  const cv = canvasFor(id, W, H);
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.save();
  const sz = (o.size || 50) / 50, sp = (o.speed || 50) / 50, dn = (o.density || 50) / 50;
  const S = Math.min(W, H) / 1080;
  const seed = o.seed || 7;
  const k = o.kind;
  if (FX2.BACKGROUNDS.some((b) => b[0] === k)) { bg(g, o, t, W, H, S, sp); g.restore(); return cv; }
  const N = (base) => Math.max(1, Math.round(base * dn));
  if (k === 'petals' || k === 'leaves' || k === 'confetti' || k === 'snow') {
    const n = N(k === 'snow' ? 140 : k === 'confetti' ? 120 : 45);
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2), r3 = rnd(seed, i, 3);
      const vy = (60 + r2 * 120) * sp * S * (k === 'snow' ? 0.7 : 1);
      const yy = ((r1 * (H + 200) + t * vy) % (H + 200)) - 100;
      const sway = Math.sin(t * (0.8 + r3) * sp + i) * 60 * S;
      const xx = r3 * W + sway + t * 15 * sp * S;
      const x = ((xx % (W + 100)) + W + 100) % (W + 100) - 50;
      const s = (k === 'snow' ? 4 + r2 * 6 : k === 'confetti' ? 8 + r1 * 8 : 14 + r2 * 16) * sz * S * 1.4;
      g.save(); g.translate(x, yy); g.rotate(t * (1 + r1 * 2) * sp + i);
      g.fillStyle = r1 > 0.5 ? o.color : (o.color2 || o.color);
      if (k === 'snow') { g.globalAlpha = 0.6 + r3 * 0.4; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill(); }
      else if (k === 'confetti') { g.scale(1, Math.abs(Math.sin(t * 4 * sp + i))); g.fillRect(-s / 2, -s / 4, s, s / 2); }
      else if (k === 'petals') { g.beginPath(); g.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-s * 0.3, -s * 0.1, s * 0.4, s * 0.15, 0.3, 0, Math.PI * 2); g.fill(); }
      else { g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.9, 0, 0, s); g.quadraticCurveTo(-s * 0.9, 0, 0, -s); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5 * S; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); }
      g.restore();
    }
  } else if (k === 'hearts' || k === 'bubbles' || k === 'fireflies') {
    const n = N(k === 'fireflies' ? 50 : 35);
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2), r3 = rnd(seed, i, 3);
      const vy = (50 + r2 * 90) * sp * S * (k === 'fireflies' ? 0.3 : 1);
      const y = H + 60 - ((r1 * (H + 160) + t * vy) % (H + 160));
      const x = r3 * W + Math.sin(t * (1 + r2) + i) * 40 * S;
      const s = (k === 'fireflies' ? 4 + r2 * 5 : 18 + r2 * 30) * sz * S * 1.3;
      if (k === 'hearts') { g.globalAlpha = 0.85; g.fillStyle = r1 > 0.5 ? o.color : o.color2; heart(g, x, y, s); }
      else if (k === 'bubbles') {
        g.globalAlpha = 0.8; g.strokeStyle = o.color; g.lineWidth = 2 * S; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 0.25; g.fillStyle = o.color; g.fill(); g.globalAlpha = 0.8; g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.18, 0, Math.PI * 2); g.fill();
      } else {
        const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 * sp + i * 1.7));
        const gr = g.createRadialGradient(x, y, 0, x, y, s * 4);
        gr.addColorStop(0, o.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * 4, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (k === 'sparkles' || k === 'stars') {
    const n = N(k === 'stars' ? 10 : 60);
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2), r3 = rnd(seed, i, 3);
      if (k === 'sparkles') {
        const ph = (t * (0.8 + r2) * sp + r1 * 10) % 1;
        const a = Math.sin(ph * Math.PI);
        const s = (10 + r3 * 22) * sz * S * a;
        g.globalAlpha = a; g.fillStyle = r2 > 0.5 ? o.color : o.color2;
        star(g, r1 * W, r3 * H, s, 4, 0.22);
      } else {
        const per = 2.5 / sp, ph = ((t + r1 * per) % per) / per;
        const x0 = r2 * W * 1.2, y0 = r3 * H * 0.5;
        const len = 300 * S * sz;
        const x = x0 - ph * W * 0.6, y = y0 + ph * H * 0.6;
        const gr = g.createLinearGradient(x, y, x + len * 0.7, y - len * 0.7);
        gr.addColorStop(0, o.color); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = Math.sin(ph * Math.PI); g.strokeStyle = gr; g.lineWidth = 3 * S * sz; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.7, y - len * 0.7); g.stroke();
        g.fillStyle = o.color; g.beginPath(); g.arc(x, y, 4 * S * sz, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (k === 'fireworks') {
    const n = N(6);
    for (let i = 0; i < n; i++) {
      const per = 2.2 / sp, off = rnd(seed, i, 1) * per;
      const cyc = Math.floor((t + off) / per), ph = ((t + off) % per) / per;
      const cx = (0.15 + 0.7 * rnd(seed, i * 7 + cyc, 2)) * W, cy = (0.15 + 0.4 * rnd(seed, i * 7 + cyc, 3)) * H;
      const col = rnd(seed, i + cyc, 4) > 0.5 ? o.color : o.color2;
      if (ph < 0.25) {
        const p = ph / 0.25;
        g.globalAlpha = 1; g.fillStyle = col; g.beginPath(); g.arc(cx, H - (H - cy) * p, 4 * S, 0, Math.PI * 2); g.fill();
      } else {
        const p = (ph - 0.25) / 0.75;
        const rays = 36, R = 260 * S * sz * Math.sqrt(p);
        g.globalAlpha = 1 - p; g.fillStyle = col;
        for (let r = 0; r < rays; r++) {
          const a = r / rays * Math.PI * 2;
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R + p * p * 120 * S;
          g.beginPath(); g.arc(x, y, 3.5 * S * sz, 0, Math.PI * 2); g.fill();
        }
      }
    }
  } else if (k === 'butterflies') {
    const n = N(8);
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2), r3 = rnd(seed, i, 3);
      const x = ((r1 * W + t * 80 * sp * S * (0.5 + r2)) % (W + 200)) - 100;
      const y = r3 * H * 0.8 + Math.sin(t * 1.5 * sp + i) * 80 * S;
      const s = (30 + r2 * 25) * sz * S;
      const flap = Math.abs(Math.sin(t * 10 * sp + i * 3));
      g.save(); g.translate(x, y); g.rotate(Math.sin(t + i) * 0.3);
      for (const side of [-1, 1]) {
        g.save(); g.scale(side * (0.25 + 0.75 * flap), 1);
        g.fillStyle = o.color; g.beginPath(); g.ellipse(s * 0.55, -s * 0.3, s * 0.55, s * 0.42, -0.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = o.color2; g.beginPath(); g.ellipse(s * 0.45, s * 0.3, s * 0.35, s * 0.28, 0.5, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.fillStyle = '#222'; g.beginPath(); g.ellipse(0, 0, s * 0.08, s * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  } else if (k === 'rain') {
    const n = N(260);
    g.strokeStyle = o.color; g.lineWidth = 1.6 * S * sz; g.globalAlpha = 0.6;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2);
      const v = (900 + r2 * 600) * sp * S;
      const y = (r1 * (H + 100) + t * v) % (H + 100) - 50;
      const x = rnd(seed, i, 3) * W;
      g.moveTo(x, y); g.lineTo(x - 6 * S, y + 30 * S * sz);
    }
    g.stroke();
  } else if (k === 'bokeh') {
    const n = N(30);
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2), r3 = rnd(seed, i, 3);
      const x = r1 * W + Math.sin(t * 0.3 * sp + i) * 50 * S, y = r2 * H + Math.cos(t * 0.25 * sp + i) * 40 * S;
      const s = (30 + r3 * 80) * sz * S;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, r3 > 0.5 ? o.color : o.color2); gr.addColorStop(0.7, r3 > 0.5 ? o.color : o.color2); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(t * sp + i)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
  } else if (k === 'energy') {
    const n = N(7);
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const fr = Math.floor(t * 12 * sp);
      const cx = W / 2, cy = H / 2;
      const a0 = rnd(seed, i, fr) * Math.PI * 2;
      g.globalAlpha = 0.8; g.strokeStyle = o.color; g.shadowColor = o.color; g.shadowBlur = 25 * S; g.lineWidth = 4 * S * sz;
      g.beginPath();
      let x = cx + Math.cos(a0) * 80 * S, y = cy + Math.sin(a0) * 80 * S; g.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += Math.cos(a0) * 60 * S * sz + (rnd(seed, i * 10 + s, fr) - 0.5) * 70 * S;
        y += Math.sin(a0) * 60 * S * sz + (rnd(seed, i * 10 + s, fr + 1) - 0.5) * 70 * S;
        g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = o.color2; g.lineWidth = 1.5 * S; g.shadowBlur = 0; g.stroke();
    }
  } else if (k === 'liquid') {
    const n = N(9);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const r1 = rnd(seed, i, 1), r2 = rnd(seed, i, 2);
      const x = W / 2 + Math.sin(t * (0.7 + r1) * sp + i * 2) * W * 0.12 * sz;
      const y = H / 2 + Math.cos(t * (0.6 + r2) * sp + i) * H * 0.12 * sz + Math.sin(t * 3 + i) * 10 * S;
      const s = (60 + r2 * 70) * sz * S;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, r1 > 0.5 ? o.color : o.color2); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.7; g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
  } else if (k === 'smoke') {
    smoke(g, o, t, W, H, S, sp, sz, dn);
  } else if (k === 'torn') {
    // papel cobrindo a tela com um rasgo vertical que se abre
    const openT = U.clamp(t / Math.max(0.2, 1.6 / sp), 0, 1);
    const e = openT * openT * (3 - 2 * openT);
    const half = W * 0.5 * (o.size / 100) * e;
    const cx = W / 2;
    const jag = (side) => {
      const pts = [];
      for (let y = -20; y <= H + 20; y += 18 * S) {
        const n = (rnd(o.seed || 7, Math.round(y), side) - 0.5) * 34 * S + Math.sin(y / (90 * S) + side) * 14 * S;
        pts.push([cx + side * half + n, y]);
      }
      return pts;
    };
    for (const side of [-1, 1]) {
      const pts = jag(side);
      // sombra dentro do rasgo
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 28 * S; g.shadowOffsetX = side * 10 * S;
      g.beginPath();
      g.moveTo(side < 0 ? 0 : W, -20);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.lineTo(side < 0 ? 0 : W, H + 20);
      g.closePath();
      g.fillStyle = o.color; g.fill();
      g.restore();
      // fibras brancas na borda
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 6 * S;
      g.beginPath(); for (const p of pts) g.lineTo(p[0] + side * 3 * S, p[1]); g.stroke();
      // textura do papel
      g.fillStyle = 'rgba(0,0,0,0.035)';
      for (let i = 0; i < 400; i++) { const x = rnd(7, i, side) * W * 0.5 + (side < 0 ? 0 : W * 0.5); const y = rnd(9, i, side) * H; if (side < 0 ? x < cx - half : x > cx + half) g.fillRect(x, y, 2 * S, 2 * S); }
    }
  } else if (k === 'smokeSpiral') {
    const cx = W / 2, base = H * 0.86;
    // chama
    const fl = 1 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 7.3);
    const fg = g.createRadialGradient(cx, base, 0, cx, base - 20 * S, 60 * S * sz * fl);
    fg.addColorStop(0, '#fff6c2'); fg.addColorStop(0.35, o.color2); fg.addColorStop(1, 'rgba(255,80,0,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = fg;
    g.beginPath(); g.ellipse(cx, base - 25 * S * sz, 22 * S * sz, 55 * S * sz * fl, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    const n = Math.round(90 * dn);
    for (let i = 0; i < n; i++) {
      const life = 7 / sp, ph = ((t + i * life / n) % life) / life;
      const y = base - 60 * S - ph * H * 0.85;
      const ang = ph * 9 + t * 0.6 * sp;
      const rad = (8 + ph * 160) * S * sz;
      const x = cx + Math.sin(ang) * rad + Math.sin(ph * 3 + i) * 10 * S;
      const s = (10 + ph * 90) * S * sz;
      const rg = g.createRadialGradient(x, y, 0, x, y, s);
      rg.addColorStop(0, o.color); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.22 * Math.sin(ph * Math.PI) * (1 - ph * 0.5); g.fillStyle = rg; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  } else if (k === 'sparks') {
    sparks(g, o, t, W, H, S, sp, sz, dn);
  } else if (k === 'countdown') {
    const from = Math.max(1, Math.round(o.from || 3));
    const step = Math.max(0.2, (dur || from) / from);
    const idx = Math.floor(t / step);
    const n = Math.max(1, from - idx);
    const ph = (t % step) / step;
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.28 * sz;
    g.globalAlpha = 0.5; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.strokeStyle = o.color2; g.lineWidth = 14 * S; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + ph * Math.PI * 2); g.stroke();
    g.fillStyle = o.color; g.font = `800 ${Math.round(R * 1.1)}px "Segoe UI", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(cx, cy); const sc = 1 + 0.25 * (1 - Math.min(1, ph * 4)); g.scale(sc, sc); g.fillText(String(n), 0, R * 0.05); g.restore();
  }
  g.restore();
  return cv;
};

function smoke(g, o, t, W, H, S, sp, sz, dn) {
  const n = Math.round(26 * dn);
  for (let i = 0; i < n; i++) {
    const r1 = rnd(o.seed || 7, i, 1), r2 = rnd(o.seed || 7, i, 2), r3 = rnd(o.seed || 7, i, 3);
    const life = 6 / sp, ph = ((t + r1 * life) % life) / life;
    const x = r2 * W + Math.sin(t * 0.4 + i) * 80 * S + ph * 120 * S * (r3 - 0.5);
    const y = H * (1.05 - ph * 0.9);
    const s = (120 + r3 * 220) * sz * S * (0.5 + ph);
    const rg = g.createRadialGradient(x, y, 0, x, y, s);
    rg.addColorStop(0, i % 2 ? o.color : o.color2); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.16 * Math.sin(ph * Math.PI); g.fillStyle = rg; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}
function sparks(g, o, t, W, H, S, sp, sz, dn) {
  const n = Math.round(110 * dn);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r1 = rnd(o.seed || 7, i, 1), r2 = rnd(o.seed || 7, i, 2), r3 = rnd(o.seed || 7, i, 3);
    const life = (2 + r3 * 3) / sp, ph = ((t + r1 * life) % life) / life;
    const x = r2 * W + Math.sin(t * 3 + i) * 30 * S + ph * (r1 - 0.5) * 300 * S;
    const y = H * (1.02 - ph * (0.7 + r3 * 0.5));
    const s = (2 + r3 * 3.5) * sz * S;
    g.globalAlpha = Math.sin(ph * Math.PI) * (0.6 + 0.4 * Math.sin(t * 20 + i));
    g.fillStyle = r1 > 0.4 ? o.color : o.color2;
    g.shadowColor = o.color2; g.shadowBlur = 10 * S;
    g.beginPath(); g.ellipse(x, y, s, s * 2.4, (r1 - 0.5) * 0.8, 0, Math.PI * 2); g.fill();
  }
  g.shadowBlur = 0; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

function bg(g, o, t, W, H, S, sp) {
  const k = o.kind;
  if (k === 'smokeFire') {
    g.fillStyle = '#07070a'; g.fillRect(0, 0, W, H);
    const c1 = g.createRadialGradient(0, H, 0, 0, H, Math.max(W, H) * 0.7); c1.addColorStop(0, o.color); c1.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.55 + 0.1 * Math.sin(t * 2); g.fillStyle = c1; g.fillRect(0, 0, W, H);
    const c2 = g.createRadialGradient(W, 0, 0, W, 0, Math.max(W, H) * 0.7); c2.addColorStop(0, o.color2); c2.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.5 + 0.1 * Math.cos(t * 1.7); g.fillStyle = c2; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    smoke(g, { color: '#9a9aa8', color2: '#5a5a6a', seed: o.seed }, t, W, H, S, sp, (o.size || 50) / 50, 1);
    sparks(g, { color: '#ffb347', color2: '#ff5e1a', seed: o.seed }, t, W, H, S, sp, (o.size || 50) / 50, 1);
    return;
  }
  if (k === 'dots') {
    g.fillStyle = o.color; g.fillRect(0, 0, W, H);
    const step = 70 * S * (o.size / 50), off = (t * 20 * sp * S) % step;
    g.fillStyle = o.color2;
    for (let y = -step; y < H + step; y += step) for (let x = -step; x < W + step; x += step) {
      g.beginPath(); g.arc(x + off + ((y / step) % 2 ? step / 2 : 0), y + off, step * 0.18, 0, Math.PI * 2); g.fill();
    }
  } else if (k === 'bokehCity') {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, o.color); gr.addColorStop(1, '#1b263b'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const cols = [o.color2, '#ffd166', '#ff6b6b', '#4cc9f0', '#f7f7ff'];
    for (let i = 0; i < 70; i++) {
      const r1 = rnd(o.seed || 7, i, 1), r2 = rnd(o.seed || 7, i, 2), r3 = rnd(o.seed || 7, i, 3);
      const x = r1 * W + Math.sin(t * 0.2 * sp + i) * 20 * S, y = H * 0.25 + r2 * H * 0.7;
      const s = (20 + r3 * 70) * S * (o.size / 50);
      const c = cols[i % cols.length];
      const rg = g.createRadialGradient(x, y, 0, x, y, s);
      rg.addColorStop(0, c); rg.addColorStop(0.8, c); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.18 + 0.25 * r3 * (0.7 + 0.3 * Math.sin(t * sp + i)); g.fillStyle = rg; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  } else if (k === 'gradient' || k === 'aurora') {
    const a = k === 'aurora' ? t * 0.3 * sp : 0.6;
    const gr = g.createLinearGradient(W / 2 - Math.cos(a) * W, H / 2 - Math.sin(a) * H, W / 2 + Math.cos(a) * W, H / 2 + Math.sin(a) * H);
    gr.addColorStop(0, o.color); gr.addColorStop(1, o.color2); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (k === 'aurora') {
      for (let i = 0; i < 3; i++) {
        const x = W * (0.3 + 0.4 * Math.sin(t * 0.2 * sp + i * 2)), y = H * (0.3 + 0.4 * Math.cos(t * 0.17 * sp + i));
        const rg = g.createRadialGradient(x, y, 0, x, y, W * 0.5);
        rg.addColorStop(0, ['rgba(44,182,125,0.5)', 'rgba(127,90,240,0.45)', 'rgba(76,201,240,0.4)'][i]); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
      }
    }
  } else if (k === 'split') {
    g.fillStyle = o.color; g.fillRect(0, 0, W / 2, H); g.fillStyle = o.color2; g.fillRect(W / 2, 0, W / 2, H);
  } else if (k === 'stripes') {
    g.fillStyle = o.color; g.fillRect(0, 0, W, H);
    const st = 80 * S * (o.size / 50), off = (t * 40 * sp * S) % (st * 2);
    g.fillStyle = o.color2; g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 4);
    const D = Math.hypot(W, H);
    for (let x = -D + off; x < D; x += st * 2) g.fillRect(x, -D, st, D * 2);
    g.restore();
  } else if (k === 'grid') {
    g.fillStyle = o.color; g.fillRect(0, 0, W, H);
    g.strokeStyle = o.color2; g.lineWidth = 2 * S; g.shadowColor = o.color2; g.shadowBlur = 12 * S;
    const hz = H * 0.45;
    for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(W / 2 + i * 40 * S, hz); g.lineTo(W / 2 + i * 260 * S, H); g.stroke(); }
    const off = (t * sp * 0.5) % 1;
    for (let j = 0; j < 14; j++) { const p = Math.pow((j + off) / 14, 2); const y = hz + p * (H - hz); g.globalAlpha = p; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.globalAlpha = 1; g.shadowBlur = 0;
  } else if (k === 'sunburst') {
    g.fillStyle = o.color; g.fillRect(0, 0, W, H);
    g.fillStyle = o.color2; g.save(); g.translate(W / 2, H / 2); g.rotate(t * 0.2 * sp);
    const D = Math.hypot(W, H);
    for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(0, 0); const a = i / 16 * Math.PI * 2; g.lineTo(Math.cos(a) * D, Math.sin(a) * D); g.lineTo(Math.cos(a + Math.PI / 16) * D, Math.sin(a + Math.PI / 16) * D); g.closePath(); g.fill(); }
    g.restore();
  }
}

FX2.isBackground = (kind) => FX2.BACKGROUNDS.some((b) => b[0] === kind);
FX2.label = (kind) => (FX2.OVERLAYS.concat(FX2.BACKGROUNDS).find((x) => x[0] === kind) || [kind, kind])[1];
