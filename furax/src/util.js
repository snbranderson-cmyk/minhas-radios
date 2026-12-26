// Furax Studio - utilidades gerais (ffmpeg, arquivos, tempo)
'use strict';
const { ipcRenderer } = require('electron');
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const U = {};
window.U = U;

U.FFMPEG = ipcRenderer.sendSync('ffmpeg-path');
U.USER_DATA = ipcRenderer.sendSync('user-data');
U.VIDEOS_DIR = ipcRenderer.sendSync('videos-dir');
U.VERSION = ipcRenderer.sendSync('app-version');
U.CACHE_DIR = path.join(U.USER_DATA, 'cache');
try { fs.mkdirSync(U.CACHE_DIR, { recursive: true }); } catch (e) {}

U.uid = (p = 'c') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
U.lerp = (a, b, t) => a + (b - a) * t;
U.clone = (o) => JSON.parse(JSON.stringify(o));
U.$ = (s, r = document) => r.querySelector(s);
U.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
U.el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) e.style.setProperty(sk, v[sk]); else e.style[sk] = v[sk]; } }
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) {
    if (k === null || k === undefined || k === false) continue;
    e.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
  }
  return e;
};

U.fileUrl = (p) => {
  let s = p.replace(/\\/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  return 'file://' + encodeURI(s).replace(/#/g, '%23').replace(/\?/g, '%3F');
};

U.hash = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 16);

// Tempo -> 00:00:00:00 (horas:minutos:segundos:quadros)
U.tc = (t, fps = 30) => {
  t = Math.max(0, t || 0);
  const f = Math.floor((t - Math.floor(t)) * fps + 1e-6);
  const s = Math.floor(t) % 60, m = Math.floor(t / 60) % 60, h = Math.floor(t / 3600);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(s)}:${p(Math.min(f, Math.ceil(fps) - 1))}`;
};
U.short = (t) => {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

U.hexToRgb = (h) => {
  h = (h || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Roda o ffmpeg e devolve {code, stdout(Buffer), stderr(string)}
U.ffmpeg = (args, opts = {}) => new Promise((resolve) => {
  let proc;
  try {
    proc = cp.spawn(U.FFMPEG, args, { windowsHide: true, cwd: opts.cwd || undefined });
  } catch (e) {
    resolve({ code: -1, stdout: Buffer.alloc(0), stderr: String(e) });
    return;
  }
  const out = [];
  let err = '';
  proc.stdout.on('data', (d) => out.push(d));
  proc.stderr.on('data', (d) => {
    const s = d.toString();
    err += s;
    if (err.length > 200000) err = err.slice(-100000);
    if (opts.onProgress) {
      const m = /time=(\d+):(\d+):(\d+\.?\d*)/.exec(s);
      if (m) opts.onProgress(+m[1] * 3600 + +m[2] * 60 + +m[3]);
    }
  });
  proc.on('error', (e) => resolve({ code: -1, stdout: Buffer.alloc(0), stderr: String(e) }));
  proc.on('close', (code) => resolve({ code, stdout: Buffer.concat(out), stderr: err }));
  if (opts.onSpawn) opts.onSpawn(proc);
});

// Lê informações do arquivo com o ffmpeg
U.probe = async (file) => {
  const r = await U.ffmpeg(['-hide_banner', '-i', file]);
  const s = r.stderr;
  const info = { duration: 0, width: 0, height: 0, fps: 30, hasVideo: false, hasAudio: false, vcodec: '', acodec: '', rotation: 0, isImageCodec: false };
  const d = /Duration:\s*(\d+):(\d+):(\d+\.?\d*)/.exec(s);
  if (d) info.duration = +d[1] * 3600 + +d[2] * 60 + +d[3];
  const lines = s.split(/\r?\n/);
  for (const ln of lines) {
    if (/Stream #.*Video:/.test(ln) && !info.hasVideo && !/attached pic/.test(ln)) {
      info.hasVideo = true;
      const c = /Video:\s*([\w-]+)/.exec(ln);
      info.vcodec = c ? c[1] : '';
      const wh = /,\s*(\d{2,5})x(\d{2,5})/.exec(ln);
      if (wh) { info.width = +wh[1]; info.height = +wh[2]; }
      const f = /([\d.]+)\s*fps/.exec(ln) || /([\d.]+)\s*tbr/.exec(ln);
      if (f) info.fps = +f[1];
      if (/arib-std-b67|smpte2084/.test(ln)) info.hdr = true;
      if (/^(png|mjpeg|bmp|webp|gif|tiff|jpegls|heif|hevc_image)$/.test(info.vcodec)) info.isImageCodec = true;
    }
    if (/Stream #.*Audio:/.test(ln) && !info.hasAudio) {
      info.hasAudio = true;
      const c = /Audio:\s*([\w-]+)/.exec(ln);
      info.acodec = c ? c[1] : '';
    }
    const rot = /rotation of (-?[\d.]+) degrees/.exec(ln) || /rotate\s*:\s*(-?\d+)/.exec(ln);
    if (rot) info.rotation = Math.round(+rot[1]);
  }
  if (Math.abs(info.rotation) === 90 || Math.abs(info.rotation) === 270) {
    const w = info.width; info.width = info.height; info.height = w;
  }
  return info;
};

// Pasta onde dá para gravar vídeos: a escolhida em Ajustes, senão Vídeos;
// se o Windows não deixar gravar lá, usa "Furax Studio - Videos exportados" na pasta do usuário.
U.SAFE_OUT = require('path').join(require('os').homedir(), 'Furax Studio - Videos exportados');
U.canWrite = (dir) => {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const t = require('path').join(dir, '.furax_teste_' + Date.now());
    fs.writeFileSync(t, 'ok'); fs.unlinkSync(t); return true;
  } catch (e) { return false; }
};
U.outDir = () => {
  const want = (window.CFG && CFG.get('outDir')) || U.VIDEOS_DIR;
  if (U.canWrite(want)) return want;
  U.canWrite(U.SAFE_OUT);
  return U.SAFE_OUT;
};
U.exists = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };

U.toast = (msg, kind = '') => {
  const box = U.$('#toasts');
  if (!box) return;
  const t = U.el('div', { class: 'toast ' + kind }, msg);
  box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3800);
};

U.debounce = (fn, ms) => {
  let t = null;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};

U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

U.ipc = ipcRenderer;
U.fs = fs;
U.path = path;
U.os = os;
U.cp = cp;

// Ícones (desenhos próprios em SVG)
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
U.icons = {
  select: I('<path d="M5 3l14 8-6 1.5L10 19z"/>'),
  razor: I('<path d="M4 20L20 4"/><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 8l3 3M13 13l3 3"/>'),
  text: I('<path d="M5 5h14M12 5v14M9 19h6"/>'),
  hand: I('<path d="M8 12V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7a7 7 0 01-7 7h-.5A6.5 6.5 0 014 15l-1-3a1.5 1.5 0 012.6-1.4L8 13"/>'),
  ripple: I('<path d="M4 4v16M20 4v16M8 12h8M8 12l3-3M8 12l3 3"/>'),
  play: I('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
  pause: I('<path d="M7 4v16M17 4v16" stroke-width="3"/>'),
  stepB: I('<path d="M18 5l-9 7 9 7zM6 5v14"/>'),
  stepF: I('<path d="M6 5l9 7-9 7zM18 5v14"/>'),
  toStart: I('<path d="M19 5l-9 7 9 7zM5 5v14"/>'),
  toEnd: I('<path d="M5 5l9 7-9 7zM19 5v14"/>'),
  markIn: I('<path d="M9 4v16M9 4h6M9 20h6"/>'),
  markOut: I('<path d="M15 4v16M15 4H9M15 20H9"/>'),
  camera: I('<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>'),
  eye: I('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: I('<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6A17 17 0 002 12s3.5 7 10 7a9.6 9.6 0 005.4-1.6"/>'),
  lock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
  unlock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 017.5-2"/>'),
  speaker: I('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11"/>'),
  mute: I('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  import: I('<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>'),
  export: I('<path d="M12 15V3M7 8l5-5 5 5M4 19h16"/>'),
  folder: I('<path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'),
  save: I('<path d="M5 3h11l3 3v13a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>'),
  undo: I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>'),
  redo: I('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>'),
  magnet: I('<path d="M6 3v8a6 6 0 0012 0V3h-4v8a2 2 0 01-4 0V3z"/><path d="M6 7h4M14 7h4"/>'),
  film: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'),
  music: I('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  image: I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5L5 20"/>'),
  fx: I('<path d="M4 20c3 0 3-16 7-16M5 11h6M13 9l7 9M20 9l-7 9"/>'),
  trash: I('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  chevron: I('<path d="M9 6l6 6-6 6"/>'),
  reset: I('<path d="M4 12a8 8 0 108-8 8.3 8.3 0 00-6 2.6L4 8"/><path d="M4 3v5h5"/>'),
  dropper: I('<path d="M14 4l6 6-2 2-6-6zM12 6l-8 8v4h4l8-8"/>'),
  shape: I('<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="17" cy="17" r="4"/><path d="M17 3l4 7h-8z"/>'),
  color: I('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 000 18"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'),
  sliders: I('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  trackFwd: I('<path d="M5 4v16"/><path d="M9 12h11M16 8l4 4-4 4"/><path d="M9 7h5M9 17h5"/>'),
  rippleT: I('<path d="M6 4v16"/><path d="M6 12h4"/><path d="M14 7l-4 5 4 5"/><path d="M18 7l-4 5 4 5"/>'),
  rolling: I('<path d="M12 3v18"/><path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>'),
  rate: I('<path d="M4 6v12M20 6v12"/><path d="M8 12h8M8 12l2.5-2.5M8 12l2.5 2.5M16 12l-2.5-2.5M16 12l-2.5 2.5"/>'),
  slip: I('<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M8 12h8M8 12l2-2M8 12l2 2M16 12l-2-2M16 12l-2 2"/>'),
  slide: I('<path d="M3 7v10M21 7v10"/><rect x="8" y="8" width="8" height="8" rx="1"/><path d="M5 12h2M17 12h2"/>'),
  pen: I('<path d="M12 3l7 7-7 11-7-11z"/><circle cx="12" cy="11" r="1.6"/><path d="M12 3v6.4"/>'),
  zoom: I('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6M8 10.5h5M10.5 8v5"/>'),
  rect: I('<rect x="4" y="6" width="16" height="12" rx="1.5"/>'),
  ellipse: I('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
  cc: I('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.5 10a2 2 0 100 4M16.5 10a2 2 0 100 4"/>'),
  split: I('<path d="M12 3v18M8 7l-4 5 4 5M16 7l4 5-4 5"/>'),
  logo: '<img src="img/mark.png" alt="" style="height:22px;display:block">'
};
