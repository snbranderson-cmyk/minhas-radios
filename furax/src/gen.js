// Furax Studio - gráficos gerados (títulos, formas, molduras) e listas de efeitos
'use strict';

const G = {};
window.G = G;

G.LOOKS = [
  ['none', 'Nenhum'], ['bw', 'Preto e branco'], ['sepia', 'Sépia'], ['vintage', 'Vintage'], ['cinema', 'Cinema (azul e laranja)'],
  ['warm', 'Quente'], ['cool', 'Frio'], ['faded', 'Desbotado'], ['noir', 'Noir'], ['vivid', 'Vivo'], ['summer', 'Verão'],
  ['dusk', 'Entardecer'], ['dream', 'Sonho'], ['matrix', 'Verde digital'], ['kodak', 'Filme clássico'], ['bleach', 'Sem branqueamento']
];
G.LOOK_INDEX = Object.fromEntries(G.LOOKS.map((l, i) => [l[0], i]));

G.TRANSITIONS = [
  ['none', 'Nenhuma'], ['dissolve', 'Dissolver'], ['black', 'Mergulhar no preto'], ['white', 'Mergulhar no branco'],
  ['wipeL', 'Limpar para a esquerda'], ['wipeR', 'Limpar para a direita'], ['wipeU', 'Limpar para cima'], ['wipeD', 'Limpar para baixo'],
  ['slideL', 'Deslizar da direita'], ['slideR', 'Deslizar da esquerda'], ['slideU', 'Deslizar de baixo'], ['slideD', 'Deslizar de cima'],
  ['zoom', 'Zoom'], ['blur', 'Desfoque'], ['spin', 'Girar'], ['iris', 'Íris (círculo)']
];
G.TRANS_INDEX = Object.fromEntries(G.TRANSITIONS.map((l, i) => [l[0], i]));

G.BLENDS = [['normal', 'Normal'], ['multiply', 'Multiplicar'], ['screen', 'Tela'], ['overlay', 'Sobrepor'], ['add', 'Adicionar'], ['darken', 'Escurecer'], ['lighten', 'Clarear'], ['difference', 'Diferença']];
G.BLEND_INDEX = Object.fromEntries(G.BLENDS.map((l, i) => [l[0], i]));

G.SHAPES = [
  ['rect', 'Retângulo'], ['rounded', 'Retângulo arredondado'], ['circle', 'Círculo'], ['triangle', 'Triângulo'], ['star', 'Estrela'],
  ['arrow', 'Seta'], ['line', 'Linha'], ['lowerthird', 'Barra de nome (terço inferior)'], ['bubble', 'Balão de fala'], ['brush', 'Pincelada de tinta'], ['splash', 'Mancha de tinta']
];
G.FRAMES = [
  ['frame', 'Moldura simples'], ['polaroid', 'Moldura polaroide'], ['letterbox', 'Faixas de cinema'], ['filmstrip', 'Moldura de filme'],
  ['vignetteFrame', 'Moldura escura suave'], ['roundedFrame', 'Cantos arredondados'], ['neon', 'Moldura neon']
];

G.BUNDLED_FONTS = [
  ['Inter', 'Inter.ttf', '100 900'], ['Montserrat', 'Montserrat.ttf', '100 900'], ['Poppins', 'Poppins-Regular.ttf', '400'], ['Poppins', 'Poppins-Bold.ttf', '700'], ['Poppins', 'Poppins-Black.ttf', '900'],
  ['Bebas Neue', 'BebasNeue.ttf', '400'], ['Anton', 'Anton.ttf', '400'], ['Oswald', 'Oswald.ttf', '200 700'], ['Playfair Display', 'PlayfairDisplay.ttf', '400 900'],
  ['Roboto', 'Roboto.ttf', '100 900'], ['Lobster', 'Lobster.ttf', '400'], ['Pacifico', 'Pacifico.ttf', '400'], ['Dancing Script', 'DancingScript.ttf', '400 700'],
  ['Archivo Black', 'ArchivoBlack.ttf', '400'], ['Bangers', 'Bangers.ttf', '400'], ['Permanent Marker', 'PermanentMarker.ttf', '400']
];
G.FONTS_DIR = U.path.join(__dirname, '..', 'fonts');
G.loadFonts = async () => {
  for (const [fam, file, weight] of G.BUNDLED_FONTS) {
    try {
      const buf = U.fs.readFileSync(U.path.join(G.FONTS_DIR, file));
      const ff = new FontFace(fam, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), { weight });
      await ff.load(); document.fonts.add(ff);
    } catch (e) { console.warn('fonte', file, e); }
  }
};
G.DEVICES = [['phone', 'Celular'], ['tablet', 'Tablet'], ['laptop', 'Notebook'], ['tv', 'TV / monitor']];
G.SCREEN = { phone: { l: 0.05, r: 0.05, t: 0.03, b: 0.03 }, tablet: { l: 0.05, r: 0.05, t: 0.065, b: 0.065 }, laptop: { l: 0.115, r: 0.115, t: 0.05, b: 0.2 }, tv: { l: 0.025, r: 0.025, t: 0.035, b: 0.11 } };
G.shapeDefaults = (k) => ({
  phone: { width: 520, height: 1060, color: '#15161a', radius: 70 }, tablet: { width: 1100, height: 800, color: '#15161a', radius: 50 },
  laptop: { width: 1400, height: 900, color: '#2b2d33', radius: 24 }, tv: { width: 1500, height: 950, color: '#101114', radius: 10 },
  glassCard: { width: 760, height: 440, color: '#7f5af0', color2: '#ff7a45', radius: 40, name: 'Seu Nome', subtitle: '@seuperfil', lines: '(77) 0000-0000\nseuemail@email.com', glass: 55, photo: '' },
  brush: { width: 900, height: 260, color: '#ff7a1a' }, splash: { width: 600, height: 600, color: '#ff7a1a' },
  lowerthird: { width: 900, height: 140, color: '#ff7a45', color2: '#ffffff' }, frame: { stroke: 40, color: '#ffffff' }, letterbox: { height: 120, color: '#000000' },
  neon: { stroke: 10, color: '#ff2bd6', radius: 30 }, polaroid: { color: '#ffffff' }, roundedFrame: { color: '#000000', radius: 60 }
}[k] || {});
const imgCache = new Map();
G.photo = (mediaId) => {
  const m = S.media(mediaId);
  if (!m) return null;
  let im = imgCache.get(mediaId);
  if (!im) { im = new Image(); im.src = U.fileUrl(m.proxy || m.path); im.onload = () => { cache.clear(); S.emit('param'); }; imgCache.set(mediaId, im); }
  return im.complete && im.naturalWidth ? im : null;
};
G.FONTS = ['Inter', 'Montserrat', 'Poppins', 'Bebas Neue', 'Anton', 'Oswald', 'Playfair Display', 'Roboto', 'Lobster', 'Pacifico', 'Dancing Script', 'Archivo Black', 'Bangers', 'Permanent Marker', 'Segoe UI', 'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Georgia', 'Impact', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Tahoma', 'Courier New', 'Comic Sans MS', 'Consolas', 'Franklin Gothic Medium', 'Bahnschrift'];

// Predefinições de efeitos de imagem ("plugins")
G.FX_PRESETS = [
  { name: 'Desfoque suave', apply: (c) => { c.fx.blur = 8; } },
  { name: 'Desfoque forte', apply: (c) => { c.fx.blur = 30; } },
  { name: 'Nitidez', apply: (c) => { c.color.sharpen = 50; } },
  { name: 'Brilho (glow)', apply: (c) => { c.fx.glow = 50; } },
  { name: 'Pixelizar (mosaico)', apply: (c) => { c.fx.pixelate = 20; } },
  { name: 'Granulado de filme', apply: (c) => { c.fx.grain = 35; } },
  { name: 'Pôster (posterizar)', apply: (c) => { c.fx.posterize = 6; } },
  { name: 'Inverter cores', apply: (c) => { c.fx.invert = true; } },
  { name: 'Espelhar horizontal', apply: (c) => { c.fx.mirror = 'h'; } },
  { name: 'Espelhar vertical', apply: (c) => { c.fx.mirror = 'v'; } },
  { name: 'Chroma key (fundo verde)', apply: (c) => { c.fx.chroma = { on: true, color: '#00d040', tol: 30, soft: 15, spill: 50 }; } },
  { name: 'Chroma key (fundo azul)', apply: (c) => { c.fx.chroma = { on: true, color: '#1040e0', tol: 30, soft: 15, spill: 50 }; } },
  { name: 'Borda branca', apply: (c) => { c.fx.border = { width: 12, color: '#ffffff', radius: 0 }; } },
  { name: 'Cantos arredondados', apply: (c) => { c.fx.border = Object.assign({}, c.fx.border, { radius: 40 }); } },
  { name: 'Sombra projetada', apply: (c) => { c.fx.shadow = { on: true, dist: 14, blur: 14, opacity: 60 }; } },
  { name: 'Meio-tom (pontinhos)', apply: (c) => { c.fx.halftone = { size: 14, color: '#111111', bg: '#ffffff', transparent: false }; } },
  { name: 'Meio-tom transparente', apply: (c) => { c.fx.halftone = { size: 14, color: '#ffffff', bg: '#000000', transparent: true }; } },
  { name: 'Vinheta', apply: (c) => { c.color.vignette = { amount: 60, mid: 45, round: 0, feather: 60 }; } },
  { name: 'Imagem na imagem (canto)', apply: (c) => { Object.assign(c.transform, { scale: 35, x: S.p.settings.width * 0.3, y: -S.p.settings.height * 0.28 }); c.fx.border = { width: 6, color: '#ffffff', radius: 16 }; c.fx.shadow = { on: true, dist: 10, blur: 16, opacity: 60 }; } }
];

// ---------- Desenho de títulos e formas num canvas ----------
const cache = new Map();

function fontStr(t, size) {
  return `${t.italic ? 'italic ' : ''}${t.bold ? '700 ' : '400 '}${size}px "${t.font}", "Segoe UI", Arial, sans-serif`;
}

function drawText(t) {
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = fontStr(t, t.size);
  const lines = String(t.text || ' ').split('\n');
  const lh = t.size * (t.lineHeight || 1.2);
  let w = 1;
  for (const ln of lines) w = Math.max(w, meas.measureText(ln).width + Math.max(0, ln.length - 1) * (t.spacing || 0));
  const pad = Math.ceil(t.size * 0.35 + (t.strokeWidth || 0) + (t.shadow ? t.size * 0.15 : 0));
  const W = Math.ceil(w + pad * 2), H = Math.ceil(lh * lines.length + pad * 2);
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, W); cv.height = Math.max(2, H);
  const g = cv.getContext('2d');
  if (t.bg) {
    g.globalAlpha = (t.bgOpacity ?? 60) / 100;
    g.fillStyle = t.bgColor;
    roundRect(g, 0, 0, W, H, t.size * 0.18);
    g.fill();
    g.globalAlpha = 1;
  }
  g.font = fontStr(t, t.size);
  g.textBaseline = 'middle';
  g.letterSpacing = (t.spacing || 0) + 'px';
  lines.forEach((ln, i) => {
    const lw = g.measureText(ln).width;
    let x = pad;
    if (t.align === 'center') x = (W - lw) / 2;
    else if (t.align === 'right') x = W - pad - lw;
    const y = pad + lh * i + lh / 2;
    if (t.shadow) {
      g.shadowColor = 'rgba(0,0,0,0.65)';
      g.shadowBlur = t.size * 0.12;
      g.shadowOffsetX = t.size * 0.03; g.shadowOffsetY = t.size * 0.05;
    }
    if (t.strokeWidth > 0) {
      g.lineJoin = 'round';
      g.lineWidth = t.strokeWidth * 2;
      g.strokeStyle = t.strokeColor;
      g.strokeText(ln, x, y);
      g.shadowColor = 'transparent';
    }
    g.fillStyle = t.color;
    g.fillText(ln, x, y);
    g.shadowColor = 'transparent';
  });
  return cv;
}

function roundRect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawShape(s, PW, PH) {
  const full = ['letterbox', 'frame', 'polaroid', 'filmstrip', 'vignetteFrame', 'roundedFrame', 'neon'].includes(s.kind);
  const W = full ? PW : Math.max(4, Math.round(s.width) + 8);
  const H = full ? PH : Math.max(4, Math.round(s.height) + 8);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const o = 4;
  const w = W - 8, h = H - 8;
  g.fillStyle = s.color;
  g.strokeStyle = s.strokeColor;
  g.lineWidth = s.stroke || 0;
  const fillStroke = () => { g.fill(); if (s.stroke > 0) g.stroke(); };
  switch (s.kind) {
    case 'rect': g.beginPath(); g.rect(o, o, w, h); fillStroke(); break;
    case 'rounded': roundRect(g, o, o, w, h, s.radius); fillStroke(); break;
    case 'circle': g.beginPath(); g.ellipse(W / 2, H / 2, w / 2, h / 2, 0, 0, Math.PI * 2); fillStroke(); break;
    case 'triangle': g.beginPath(); g.moveTo(W / 2, o); g.lineTo(o + w, o + h); g.lineTo(o, o + h); g.closePath(); fillStroke(); break;
    case 'star': {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? 0.42 : 1;
        g.lineTo(W / 2 + Math.cos(a) * w / 2 * r, H / 2 + Math.sin(a) * h / 2 * r);
      }
      g.closePath(); fillStroke(); break;
    }
    case 'arrow': {
      g.beginPath();
      g.moveTo(o, o + h * 0.35); g.lineTo(o + w * 0.65, o + h * 0.35); g.lineTo(o + w * 0.65, o);
      g.lineTo(o + w, o + h / 2); g.lineTo(o + w * 0.65, o + h); g.lineTo(o + w * 0.65, o + h * 0.65); g.lineTo(o, o + h * 0.65);
      g.closePath(); fillStroke(); break;
    }
    case 'line': g.fillRect(o, H / 2 - Math.max(2, s.height / 20), w, Math.max(4, s.height / 10)); break;
    case 'bubble': {
      roundRect(g, o, o, w, h * 0.78, s.radius); fillStroke();
      g.beginPath(); g.moveTo(o + w * 0.2, o + h * 0.74); g.lineTo(o + w * 0.15, o + h); g.lineTo(o + w * 0.38, o + h * 0.74); g.closePath(); g.fill();
      if (s.text) { g.fillStyle = s.color2; g.font = `600 ${Math.round(h * 0.22)}px "Segoe UI", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, W / 2, o + h * 0.39); }
      break;
    }
    case 'brush': {
      g.lineCap = 'round';
      for (let k = 0; k < 26; k++) {
        const rr = (i) => { const x = Math.sin((k + 1) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
        g.globalAlpha = 0.25 + rr(1) * 0.5;
        g.strokeStyle = s.color; g.lineWidth = h * (0.18 + rr(2) * 0.35);
        g.beginPath();
        const y0 = o + h * (0.25 + rr(3) * 0.5);
        g.moveTo(o + w * rr(4) * 0.1, y0);
        g.bezierCurveTo(o + w * 0.3, y0 + (rr(5) - 0.5) * h * 0.4, o + w * 0.6, y0 + (rr(6) - 0.5) * h * 0.4, o + w * (0.85 + rr(7) * 0.15), y0 + (rr(8) - 0.5) * h * 0.3);
        g.stroke();
      }
      g.globalAlpha = 1; break;
    }
    case 'splash': {
      g.beginPath();
      const n = 22;
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; const rr = 0.6 + 0.4 * Math.abs(Math.sin(i * 7.31)) ; g.lineTo(W / 2 + Math.cos(a) * w / 2 * rr, H / 2 + Math.sin(a) * h / 2 * rr); }
      g.closePath(); g.fill();
      for (let i = 0; i < 14; i++) { const a = i * 2.4, d = 0.55 + (i % 3) * 0.12; g.beginPath(); g.arc(W / 2 + Math.cos(a) * w / 2 * d, H / 2 + Math.sin(a) * h / 2 * d, Math.min(w, h) * (0.02 + (i % 4) * 0.012), 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'phone': case 'tablet': case 'laptop': case 'tv': {
      const sc = G.SCREEN[s.kind];
      if (s.kind === 'laptop') {
        roundRect(g, o + w * 0.06, o, w * 0.88, h * 0.86, s.radius); g.fill();
        g.fillStyle = '#c9ccd3'; roundRect(g, o, o + h * 0.86, w, h * 0.1, 12); g.fill();
        g.fillStyle = '#9a9ea8'; g.fillRect(o + w * 0.42, o + h * 0.86, w * 0.16, h * 0.02);
      } else if (s.kind === 'tv') {
        roundRect(g, o, o, w, h * 0.93, s.radius); g.fill();
        g.fillStyle = '#2a2c33'; g.fillRect(o + w * 0.45, o + h * 0.93, w * 0.1, h * 0.05); g.fillRect(o + w * 0.33, o + h * 0.97, w * 0.34, h * 0.03);
      } else { roundRect(g, o, o, w, h, s.radius); g.fill(); g.strokeStyle = '#3a3d45'; g.lineWidth = 3; g.stroke(); }
      // tela transparente
      g.globalCompositeOperation = 'destination-out';
      roundRect(g, o + w * sc.l, o + h * sc.t, w * (1 - sc.l - sc.r), h * (1 - sc.t - sc.b), s.kind === 'phone' ? s.radius * 0.7 : 6); g.fill();
      g.globalCompositeOperation = 'source-over';
      if (s.kind === 'phone') { g.fillStyle = '#000'; roundRect(g, o + w * 0.38, o + h * 0.035, w * 0.24, h * 0.025, 20); g.fill(); }
      break;
    }
    case 'glassCard': {
      const gr = g.createLinearGradient(o, o, o + w, o + h);
      gr.addColorStop(0, s.color); gr.addColorStop(1, s.color2);
      g.globalAlpha = 1 - (s.glass ?? 55) / 140;
      roundRect(g, o, o, w, h, s.radius); g.fillStyle = gr; g.fill();
      g.globalAlpha = 0.18; g.fillStyle = '#ffffff'; g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 3; g.stroke();
      // reflexo
      g.save(); roundRect(g, o, o, w, h, s.radius); g.clip();
      const rf = g.createLinearGradient(o, o, o + w * 0.6, o + h * 0.6); rf.addColorStop(0, 'rgba(255,255,255,0.45)'); rf.addColorStop(0.5, 'rgba(255,255,255,0.05)'); rf.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rf; g.beginPath(); g.moveTo(o, o); g.lineTo(o + w * 0.55, o); g.lineTo(o, o + h * 0.8); g.closePath(); g.fill();
      g.restore();
      const av = h * 0.34, ax = o + h * 0.12 + av / 2, ay = o + h * 0.12 + av / 2;
      const ph = s.photo ? G.photo(s.photo) : null;
      g.save(); g.beginPath(); g.arc(ax, ay, av / 2, 0, Math.PI * 2); g.closePath();
      if (ph) { g.clip(); const r = Math.max(av / ph.naturalWidth, av / ph.naturalHeight); g.drawImage(ph, ax - ph.naturalWidth * r / 2, ay - ph.naturalHeight * r / 2, ph.naturalWidth * r, ph.naturalHeight * r); }
      else { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill(); }
      g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(ax, ay, av / 2, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
      g.font = `800 ${Math.round(h * 0.11)}px Inter, "Segoe UI", Arial`; g.fillText(s.name || '', ax + av / 2 + h * 0.08, ay - h * 0.05);
      g.globalAlpha = 0.85; g.font = `500 ${Math.round(h * 0.065)}px Inter, "Segoe UI", Arial`; g.fillText(s.subtitle || '', ax + av / 2 + h * 0.08, ay + h * 0.07);
      g.globalAlpha = 1; g.font = `500 ${Math.round(h * 0.06)}px Inter, "Segoe UI", Arial`;
      String(s.lines || '').split('\n').forEach((ln, i) => g.fillText(ln, o + h * 0.12, o + h * 0.62 + i * h * 0.11));
      break;
    }
    case 'lowerthird': {
      g.fillStyle = s.color; roundRect(g, o, o + h * 0.15, w * 0.04, h * 0.7, 4); g.fill();
      g.globalAlpha = 0.85; g.fillStyle = '#111318'; roundRect(g, o + w * 0.05, o + h * 0.15, w * 0.95, h * 0.7, 8); g.fill(); g.globalAlpha = 1;
      g.fillStyle = s.color2; g.font = `700 ${Math.round(h * 0.3)}px "Segoe UI", Arial`; g.textBaseline = 'middle';
      g.fillText(s.text || 'Nome da pessoa', o + w * 0.09, o + h * 0.5);
      break;
    }
    case 'letterbox': {
      const bar = Math.round(H * (s.height / 1000 || 0.12));
      g.fillStyle = s.color; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
      break;
    }
    case 'frame': {
      const b = Math.max(2, s.stroke || 30);
      g.fillStyle = s.color; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b); g.fillRect(0, 0, b, H); g.fillRect(W - b, 0, b, H);
      break;
    }
    case 'polaroid': {
      const b = Math.round(Math.min(W, H) * 0.05);
      g.fillStyle = s.color; g.fillRect(0, 0, W, b); g.fillRect(0, H - b * 3.2, W, b * 3.2); g.fillRect(0, 0, b, H); g.fillRect(W - b, 0, b, H);
      if (s.text) { g.fillStyle = '#333'; g.font = `italic ${Math.round(b * 1.3)}px "Segoe Print", "Comic Sans MS", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, W / 2, H - b * 1.6); }
      break;
    }
    case 'filmstrip': {
      const b = Math.round(H * 0.09);
      g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b);
      g.fillStyle = '#f2f2f2';
      const hw = b * 0.5, hh = b * 0.42, step = b * 0.95;
      for (let x = step * 0.3; x < W; x += step) { roundRect(g, x, (b - hh) / 2, hw, hh, 3); g.fill(); roundRect(g, x, H - b + (b - hh) / 2, hw, hh, 3); g.fill(); }
      break;
    }
    case 'vignetteFrame': {
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      break;
    }
    case 'roundedFrame': {
      g.fillStyle = s.color; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-out';
      roundRect(g, 0, 0, W, H, Math.max(10, s.radius * 2)); g.fill();
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'neon': {
      const b = Math.max(4, s.stroke || 10);
      g.shadowColor = s.color; g.shadowBlur = b * 3; g.strokeStyle = s.color; g.lineWidth = b;
      roundRect(g, b * 3, b * 3, W - b * 6, H - b * 6, s.radius); g.stroke(); g.stroke();
      break;
    }
    default: g.fillRect(o, o, w, h);
  }
  return cv;
}

// Devolve um canvas (com cache) para clipes de texto, forma ou cor sólida
G.canvasFor = (c) => {
  const PW = S.p.settings.width, PH = S.p.settings.height;
  let key;
  if (c.type === 'text') key = 't' + JSON.stringify(c.textProps);
  else if (c.type === 'shape') key = 's' + PW + 'x' + PH + JSON.stringify(c.shapeProps) + (c.shapeProps.photo && G.photo(c.shapeProps.photo) ? 'p' : '');
  else if (c.type === 'solid') key = 'c' + PW + 'x' + PH + c.solidColor;
  else return null;
  let cv = cache.get(key);
  if (cv) return cv;
  if (c.type === 'text') cv = drawText(c.textProps);
  else if (c.type === 'shape') cv = drawShape(c.shapeProps, PW, PH);
  else {
    cv = document.createElement('canvas');
    cv.width = PW; cv.height = PH;
    const g = cv.getContext('2d'); g.fillStyle = c.solidColor || '#000'; g.fillRect(0, 0, PW, PH);
  }
  cv.__key = key;
  if (cache.size > 80) cache.delete(cache.keys().next().value);
  cache.set(key, cv);
  return cv;
};

// Curvas: transforma pontos em tabela de 256 valores (spline monotônica)
G.curveLut = (pts) => {
  const p = pts.slice().sort((a, b) => a[0] - b[0]);
  const n = p.length;
  const out = new Float32Array(256);
  if (n < 2) { for (let i = 0; i < 256; i++) out[i] = i / 255; return out; }
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-9) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  for (let k = 0; k < 256; k++) {
    const x = k / 255;
    let i = 0;
    if (x <= xs[0]) { out[k] = ys[0]; continue; }
    if (x >= xs[n - 1]) { out[k] = ys[n - 1]; continue; }
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h;
    const t2 = t * t, t3 = t2 * t;
    out[k] = U.clamp((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1], 0, 1);
  }
  return out;
};

G.isIdentityCurve = (pts) => pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 1 && pts[1][1] === 1;

// LUT 3D no formato .cube
G.parseCube = (txt) => {
  let size = 0; const data = [];
  for (const line of txt.split(/\r?\n/)) {
    const l = line.trim(); if (!l || l[0] === '#') continue;
    if (/^LUT_3D_SIZE/i.test(l)) { size = +l.split(/\s+/)[1]; continue; }
    if (/^[A-Z_]/i.test(l)) continue;
    const v = l.split(/\s+/).map(Number); if (v.length >= 3 && v.every(isFinite)) data.push(v[0], v[1], v[2]);
  }
  if (!size || data.length < size * size * size * 3) return null;
  return { size, data: new Float32Array(data.slice(0, size * size * size * 3)) };
};
