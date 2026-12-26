// Furax Studio - IA local: detecção de rosto (retoque) e recorte de pessoa
// Usa MediaPipe (roda no próprio PC, usando a placa de vídeo quando possível)
'use strict';

const AI = { ready: false, failed: false, faceLm: null, seg: null, delegate: 'GPU', lastErr: '' };
window.AI = AI;

const MP_DIR = U.path.join(__dirname, '..', 'node_modules', '@mediapipe', 'tasks-vision');
const MODELS_DIR = U.path.join(__dirname, '..', 'models');

function blobUrl(file, type) {
  const buf = U.fs.readFileSync(file);
  return URL.createObjectURL(new Blob([buf], { type }));
}

AI.init = async () => {
  if (AI.ready || AI.loading) return AI.loading;
  AI.loading = (async () => {
    try {
      const vision = require(U.path.join(MP_DIR, 'vision_bundle.cjs'));
      AI.vision = vision;
      const fileset = {
        wasmLoaderPath: blobUrl(U.path.join(MP_DIR, 'wasm', 'vision_wasm_internal.js'), 'text/javascript'),
        wasmBinaryPath: blobUrl(U.path.join(MP_DIR, 'wasm', 'vision_wasm_internal.wasm'), 'application/wasm')
      };
      const faceModel = new Uint8Array(U.fs.readFileSync(U.path.join(MODELS_DIR, 'face_landmarker.task')));
      const segModel = new Uint8Array(U.fs.readFileSync(U.path.join(MODELS_DIR, 'selfie_segmenter.tflite')));
      const handModel = new Uint8Array(U.fs.readFileSync(U.path.join(MODELS_DIR, 'hand_landmarker.task')));
      const pref = (window.CFG && CFG.get('aiDevice')) || 'GPU';
      const tryMake = async (delegate) => {
        AI.faceLm = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: faceModel, delegate },
          runningMode: 'IMAGE', numFaces: 3, outputFaceBlendshapes: false
        });
        AI.seg = await vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: segModel, delegate },
          runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
        });
        try {
          AI.hands = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetBuffer: handModel, delegate }, runningMode: 'IMAGE', numHands: 2
          });
        } catch (e) { console.warn('rastreio de mão indisponível', e); }
        AI.delegate = delegate;
      };
      try { await tryMake(pref === 'CPU' ? 'CPU' : 'GPU'); }
      catch (e) { console.warn('IA na placa falhou, usando processador', e); AI.lastErr = String(e); await tryMake('CPU'); }
      AI.ready = true;
    } catch (e) {
      console.error('IA indisponível', e);
      AI.failed = true;
      AI.lastErr = String(e && e.message || e);
    }
  })();
  return AI.loading;
};

// Pontos do contorno do rosto, olhos, sobrancelhas e boca (malha de 468 pontos)
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const R_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const L_EYE = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];
const R_BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const L_BROW = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const NOSTRIL = [98, 97, 2, 326, 327, 294, 278, 344, 440, 275, 4, 45, 220, 115, 48, 64];

// Cache por fonte + tempo
const faceCache = new Map();
const segCache = new Map();
function cacheGet(map, key) { return map.get(key); }
function cacheSet(map, key, val) {
  map.set(key, val);
  if (map.size > 6) map.delete(map.keys().next().value);
}

function frameOf(el) {
  // MediaPipe aceita vídeo, imagem ou canvas
  return el;
}

AI.detectFaces = (el, key) => {
  if (!AI.ready || !AI.faceLm) return null;
  const hit = cacheGet(faceCache, key);
  if (hit !== undefined) return hit;
  let res = null;
  try {
    const r = AI.faceLm.detect(frameOf(el));
    res = (r && r.faceLandmarks && r.faceLandmarks.length) ? r.faceLandmarks : [];
  } catch (e) { console.warn(e); res = []; }
  cacheSet(faceCache, key, res);
  return res;
};

AI.segment = (el, key) => {
  if (!AI.ready || !AI.seg) return null;
  const hit = cacheGet(segCache, key);
  if (hit !== undefined) return hit;
  let out = null;
  try {
    const r = AI.seg.segment(frameOf(el));
    const m = r.confidenceMasks && r.confidenceMasks[0];
    if (m) {
      const f = m.getAsFloat32Array();
      const data = new Uint8Array(f.length);
      for (let i = 0; i < f.length; i++) data[i] = f[i] * 255;
      out = { data, w: m.width, h: m.height };
      for (const mm of r.confidenceMasks) mm.close();
    }
    if (r.close) r.close();
  } catch (e) { console.warn(e); out = null; }
  cacheSet(segCache, key, out);
  return out;
};

const maskCanvas = document.createElement('canvas');
const maskCanvas2 = document.createElement('canvas');

// Monta máscara do rosto (R = pele, G = olheiras) e as deformações
AI.faceData = (el, key, face, sw, sh) => {
  const faces = AI.detectFaces(el, key);
  if (!faces || !faces.length) return null;
  const MW = 384, MH = Math.max(16, Math.round(384 * sh / sw));
  maskCanvas.width = MW; maskCanvas.height = MH;
  const g = maskCanvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, MW, MH);
  const poly = (lm, idx, fill) => {
    g.beginPath();
    idx.forEach((i, k) => { const p = lm[i]; if (k === 0) g.moveTo(p.x * MW, p.y * MH); else g.lineTo(p.x * MW, p.y * MH); });
    g.closePath();
    g.fillStyle = fill; g.fill();
  };
  const warps = [];
  let scale = 100;
  faces.forEach((lm, fi) => {
    const P = (i) => [lm[i].x * sw, lm[i].y * sh];
    const faceW = Math.hypot(P(234)[0] - P(454)[0], P(234)[1] - P(454)[1]);
    if (fi === 0) scale = faceW;
    const lw = Math.max(2, faceW / sw * MW * 0.035);
    poly(lm, OVAL, '#f00');
    g.lineWidth = lw; g.strokeStyle = '#000';
    for (const part of [R_EYE, L_EYE, R_BROW, L_BROW, LIPS]) { poly(lm, part, '#000'); g.stroke(); }
    poly(lm, NOSTRIL, '#000');
    // olheiras
    g.globalCompositeOperation = 'lighter';
    for (const [a, b] of [[33, 133], [362, 263]]) {
      const pa = lm[a], pb = lm[b];
      const cx = (pa.x + pb.x) / 2 * MW, cy = (pa.y + pb.y) / 2 * MH;
      const ew = Math.hypot((pa.x - pb.x) * MW, (pa.y - pb.y) * MH);
      g.beginPath(); g.ellipse(cx, cy + ew * 0.42, ew * 0.62, ew * 0.28, 0, 0, Math.PI * 2);
      g.fillStyle = '#0f0'; g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    if (fi > 0) return;
    // ----- deformações (só no primeiro rosto) -----
    const f = face;
    const mid = (a, b) => [(P(a)[0] + P(b)[0]) / 2, (P(a)[1] + P(b)[1]) / 2];
    const dist = (a, b) => Math.hypot(P(a)[0] - P(b)[0], P(a)[1] - P(b)[1]);
    const push = (c, r, type, k, dx = 0, dy = 0) => { if (Math.abs(k) > 1e-4) warps.push({ a: [c[0], c[1], r, type], b: [k, dx, dy, 0] }); };
    const eyeR = dist(33, 133) * 1.15;
    const eyeL = dist(362, 263) * 1.15;
    const eR = mid(33, 133), eL = mid(362, 263);
    push(eR, eyeR, 0, (f.eyeSize / 100) * 0.35);
    push(eL, eyeL, 0, (f.eyeSize / 100) * 0.35);
    push(eR, eyeR * 1.3, 1, (f.eyeHeight / 100) * 0.25, 0, 1);
    push(eL, eyeL * 1.3, 1, (f.eyeHeight / 100) * 0.25, 0, 1);
    const nose = P(4); const noseW = dist(98, 327);
    push([nose[0], nose[1] - noseW * 0.2], noseW * 1.1, 2, -(f.noseWidth / 100) * 0.4);
    push(P(2), noseW * 1.2, 1, (f.noseHeight / 100) * 0.25, 0, 1);
    const mouth = mid(61, 291); const mouthW = dist(61, 291);
    push(mouth, mouthW * 0.9, 2, -(f.mouthWidth / 100) * 0.35);
    push(P(61), mouthW * 0.35, 1, (f.smile / 100) * 0.35, 0, 1);
    push(P(291), mouthW * 0.35, 1, (f.smile / 100) * 0.35, 0, 1);
    const center = mid(234, 454);
    for (const [idx, side] of [[234, -1], [454, 1], [93, -1], [323, 1]]) {
      push(P(idx), faceW * 0.32, 1, (f.faceWidth / 100) * 0.18, -side, 0);
    }
    for (const [idx, side] of [[172, -1], [397, 1], [136, -1], [365, 1]]) {
      push(P(idx), faceW * 0.28, 1, (f.jaw / 100) * 0.2, -side, 0);
    }
    push(P(152), faceW * 0.3, 1, (f.chin / 100) * 0.2, 0, -1);
    push(P(10), faceW * 0.45, 1, (f.forehead / 100) * 0.15, 0, 1);
    void center;
  });
  // suaviza bordas da máscara
  maskCanvas2.width = MW; maskCanvas2.height = MH;
  const g2 = maskCanvas2.getContext('2d');
  g2.filter = `blur(${Math.max(2, MW / 90)}px)`;
  g2.drawImage(maskCanvas, 0, 0);
  g2.filter = 'none';
  return { mask: maskCanvas2, warps, scale };
};

// Ajuste automático do rosto: valores bons para começar
AI.autoFace = (face) => Object.assign(face, { on: true, smooth: 55, texture: 35, tone: 40, darkCircles: 45, brighten: 10, eyeSize: 8 });

const handCache = new Map();
// Posição da mão (0..1 na imagem de origem). which: 'palm' | 'index' | 'thumb'
AI.hand = (el, key, which = 'palm', handIdx = 0) => {
  if (!AI.ready || !AI.hands) return null;
  let r = handCache.get(key);
  if (r === undefined) {
    try { const o = AI.hands.detect(el); r = (o && o.landmarks) ? o.landmarks : []; } catch (e) { r = []; }
    handCache.set(key, r);
    if (handCache.size > 8) handCache.delete(handCache.keys().next().value);
  }
  const lm = r[Math.min(handIdx, r.length - 1)];
  if (!lm) return null;
  if (which === 'index') return { x: lm[8].x, y: lm[8].y };
  if (which === 'thumb') return { x: lm[4].x, y: lm[4].y };
  // centro da palma
  const ids = [0, 5, 9, 13, 17];
  let x = 0, y = 0; for (const i of ids) { x += lm[i].x; y += lm[i].y; }
  return { x: x / 5, y: y / 5 };
};
AI.facePoint = (el, key) => {
  const f = AI.detectFaces(el, key);
  if (!f || !f.length) return null;
  return { x: f[0][10].x, y: f[0][10].y };
};

AI.clearCache = () => { faceCache.clear(); segCache.clear(); handCache.clear(); };
