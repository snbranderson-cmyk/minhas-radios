// Furax Studio - textos e objetos 3D (three.js, desenhado na placa de vídeo)
import * as THREE from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const fs = require('fs');
const path = require('path');

const T3 = {};
window.T3 = T3;

T3.KINDS = [
  ['text', 'Texto 3D'], ['box', 'Cubo'], ['rbox', 'Cubo arredondado'], ['sphere', 'Esfera'], ['cylinder', 'Cilindro'], ['cone', 'Cone'],
  ['torus', 'Rosca (toro)'], ['pyramid', 'Pirâmide'], ['star', 'Estrela 3D'], ['heart', 'Coração 3D'], ['chest', 'Baú'],
  ['figure', 'Boneco'], ['trophy', 'Troféu'], ['gift', 'Presente'], ['file', 'Modelo importado (.glb, .gltf, .obj)']
];
T3.MATERIALS = [
  ['gold', 'Ouro'], ['chrome', 'Cromado'], ['metal', 'Metal escovado'], ['wood', 'Madeira'], ['brick', 'Tijolo'], ['checker', 'Xadrez'],
  ['marble', 'Mármore'], ['stone', 'Pedra'], ['plastic', 'Plástico'], ['glass', 'Vidro'], ['neon', 'Neon (brilha)'], ['rubber', 'Borracha fosca']
];
T3.FONTS = [
  ['Inter.ttf', 'Inter'], ['Montserrat.ttf', 'Montserrat'], ['Poppins-Black.ttf', 'Poppins Black'], ['Anton.ttf', 'Anton'], ['BebasNeue.ttf', 'Bebas Neue'],
  ['Bangers.ttf', 'Bangers'], ['ArchivoBlack.ttf', 'Archivo Black'], ['Lobster.ttf', 'Lobster'], ['PlayfairDisplay.ttf', 'Playfair Display'],
  ['arialbd', 'Arial Negrito'], ['ariblk', 'Arial Black'], ['impact', 'Impact'], ['segoeuib', 'Segoe UI Negrito'], ['georgiab', 'Georgia Negrito'],
  ['timesbd', 'Times Negrito'], ['verdanab', 'Verdana Negrito'], ['comicbd', 'Comic Negrito'], ['trebucbd', 'Trebuchet Negrito'], ['bahnschrift', 'Bahnschrift']
];

T3.defaults = (kind = 'text') => ({
  kind, text: 'FURAX', font: 'Anton.ttf', file: '', material: kind === 'text' ? 'gold' : 'wood', color: '#ffffff', color2: '#333333',
  depth: 30, bevel: 4, size: 100,
  rotX: -10, rotY: 20, rotZ: 0, posX: 0, posY: 0, posZ: 0, scale: 100,
  spin: 0, float: false, intro: 'none', introDur: 1,
  lightAngle: 45, lightHeight: 60, light: 100, lightColor: '#ffffff', ambient: 40, shadow: true, envLight: true
});

let renderer, scene, camera, pmrem, envTex, ground, sun, amb;
const objCache = new Map();
const texCache = new Map();
const fontCache = new Map();

function init() {
  if (renderer) return;
  const cv = document.createElement('canvas');
  const pref = (window.CFG && CFG.get('gpuPower')) || 'high-performance';
  renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: pref });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 16 / 9, 1, 20000);
  pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  amb = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(amb);
  sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -1200; sun.shadow.camera.right = 1200; sun.shadow.camera.top = 1200; sun.shadow.camera.bottom = -1200;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 6000;
  sun.shadow.bias = -0.0005;
  scene.add(sun); scene.add(sun.target);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

// ----- texturas desenhadas no programa -----
function canvasTex(key, draw, repeat = 1) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  draw(c.getContext('2d'), 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}
function rnd(i) { const x = Math.sin(i * 91.7 + 13.3) * 43758.5; return x - Math.floor(x); }

const TEX = {
  wood: (col) => canvasTex('wood' + col, (g, n) => {
    g.fillStyle = col || '#a0662d'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${60 + rnd(i) * 40},${30 + rnd(i + 1) * 20},10,${0.15 + rnd(i + 2) * 0.25})`;
      g.lineWidth = 1 + rnd(i + 3) * 4;
      g.beginPath();
      const y = rnd(i + 4) * n;
      for (let x = 0; x <= n; x += 8) g.lineTo(x, y + Math.sin(x / 60 + i) * 8 + Math.sin(x / 13 + i * 2) * 2);
      g.stroke();
    }
  }, 2),
  brick: (col) => canvasTex('brick' + col, (g, n) => {
    g.fillStyle = '#cfc6b8'; g.fillRect(0, 0, n, n);
    const bh = n / 8, bw = n / 4;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0) + 3, y = r * bh + 3;
      const v = rnd(r * 10 + c) * 30 - 15;
      g.fillStyle = col && col !== '#ffffff' ? col : `rgb(${150 + v},${62 + v / 2},${45 + v / 3})`;
      g.fillRect(x, y, bw - 6, bh - 6);
    }
  }, 2),
  checker: (col, col2) => canvasTex('chk' + col + col2, (g, n) => {
    const s = n / 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? (col2 || '#222') : (col || '#eee'); g.fillRect(x * s, y * s, s, s); }
  }, 1),
  marble: () => canvasTex('marble', (g, n) => {
    g.fillStyle = '#f1efe9'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 25; i++) {
      g.strokeStyle = `rgba(120,120,130,${0.1 + rnd(i) * 0.3})`; g.lineWidth = 0.5 + rnd(i + 9) * 2.5;
      g.beginPath(); let x = rnd(i + 1) * n, y = 0; g.moveTo(x, y);
      while (y < n) { x += (rnd(x + y) - 0.5) * 30; y += 10 + rnd(y + i) * 20; g.lineTo(x, y); }
      g.stroke();
    }
  }, 1),
  stone: () => canvasTex('stone', (g, n) => {
    g.fillStyle = '#8a8a86'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 4000; i++) { const v = 100 + rnd(i) * 80; g.fillStyle = `rgba(${v},${v},${v - 5},0.35)`; g.fillRect(rnd(i + 1) * n, rnd(i + 2) * n, 3, 3); }
  }, 2),
  brushed: () => canvasTex('brushed', (g, n) => {
    g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y++) { const v = 130 + rnd(y) * 60; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(0, y, n, 1); }
  }, 1)
};

function material(d) {
  const col = new THREE.Color(d.color);
  const m = d.material;
  const P = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ envMap: d.envLight ? envTex : null }, o));
  switch (m) {
    case 'gold': return P({ color: d.color === '#ffffff' ? 0xffc54d : col, metalness: 1, roughness: 0.22 });
    case 'chrome': return P({ color: d.color === '#ffffff' ? 0xe8eef2 : col, metalness: 1, roughness: 0.05 });
    case 'metal': return P({ color: col, metalness: 0.9, roughness: 0.35, map: TEX.brushed() });
    case 'wood': return P({ map: TEX.wood(d.color === '#ffffff' ? '#a0662d' : d.color), roughness: 0.6, metalness: 0 });
    case 'brick': return P({ map: TEX.brick(d.color), roughness: 0.9 });
    case 'checker': return P({ map: TEX.checker(d.color, d.color2), roughness: 0.4 });
    case 'marble': return P({ map: TEX.marble(), roughness: 0.15, clearcoat: 0.6 });
    case 'stone': return P({ map: TEX.stone(), roughness: 1 });
    case 'glass': return P({ color: col, metalness: 0, roughness: 0.05, transmission: 0.95, thickness: 40, ior: 1.45, transparent: true });
    case 'neon': return P({ color: col, emissive: col, emissiveIntensity: 2.2, roughness: 0.4 });
    case 'rubber': return P({ color: col, roughness: 1, metalness: 0 });
    default: return P({ color: col, roughness: 0.3, clearcoat: 0.8 });
  }
}

function fontFile(name) {
  if (name.endsWith('.ttf')) { const b = path.join(__dirname, '..', 'fonts', name); if (fs.existsSync(b)) return b; }
  const win = path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', name + '.ttf');
  if (fs.existsSync(win)) return win;
  const alts = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'];
  for (const a of alts) if (fs.existsSync(a)) return a;
  const winArial = path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts', 'arialbd.ttf');
  return winArial;
}
function getFont(name) {
  if (fontCache.has(name)) return fontCache.get(name);
  let font = null;
  try {
    const buf = fs.readFileSync(fontFile(name));
    const json = new TTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    font = new Font(json);
  } catch (e) { console.warn('fonte 3D', e); }
  fontCache.set(name, font);
  return font;
}

function shapeStar() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1; const x = Math.cos(a) * r, y = -Math.sin(a) * r; if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
  return s;
}
function shapeHeart() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(-0.2, -0.6, -1, -0.3, -1, 0.25);
  s.bezierCurveTo(-1, 0.8, -0.3, 1.0, 0, 0.55);
  s.bezierCurveTo(0.3, 1.0, 1, 0.8, 1, 0.25);
  s.bezierCurveTo(1, -0.3, 0.2, -0.6, 0, -0.9);
  return s;
}

function buildObject(d) {
  const mat = material(d);
  const grp = new THREE.Group();
  const add = (geo, m = mat, pos, rot) => { const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; if (pos) me.position.set(...pos); if (rot) me.rotation.set(...rot); grp.add(me); return me; };
  const S = 200;
  const ext = { depth: d.depth / 100 * S * 0.5, bevelEnabled: d.bevel > 0, bevelThickness: d.bevel * 1.5, bevelSize: d.bevel, bevelSegments: 4, curveSegments: 10 };
  switch (d.kind) {
    case 'text': {
      const font = getFont(d.font);
      if (font) {
        const geo = new TextGeometry(d.text || ' ', Object.assign({ font, size: S * 0.8, depth: ext.depth, bevelEnabled: ext.bevelEnabled, bevelThickness: ext.bevelThickness, bevelSize: ext.bevelSize, bevelSegments: 4, curveSegments: 10 }));
        geo.computeBoundingBox(); geo.center();
        add(geo);
      }
      break;
    }
    case 'box': add(new THREE.BoxGeometry(S, S, S)); break;
    case 'rbox': add(new RoundedBoxGeometry(S, S, S, 6, S * 0.12)); break;
    case 'sphere': add(new THREE.SphereGeometry(S * 0.6, 64, 48)); break;
    case 'cylinder': add(new THREE.CylinderGeometry(S * 0.5, S * 0.5, S, 64)); break;
    case 'cone': add(new THREE.ConeGeometry(S * 0.55, S, 64)); break;
    case 'torus': add(new THREE.TorusGeometry(S * 0.45, S * 0.17, 32, 96)); break;
    case 'pyramid': add(new THREE.ConeGeometry(S * 0.7, S, 4)); break;
    case 'star': { const g = new THREE.ExtrudeGeometry(shapeStar(), { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }); g.center(); g.scale(S * 0.6, S * 0.6, S * 0.6); add(g); break; }
    case 'heart': { const g = new THREE.ExtrudeGeometry(shapeHeart(), { depth: 0.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 6 }); g.center(); g.scale(S * 0.55, S * 0.55, S * 0.55); add(g); break; }
    case 'chest': {
      const dark = new THREE.MeshPhysicalMaterial({ color: 0x3b2a1a, metalness: 0.6, roughness: 0.4, envMap: envTex });
      add(new THREE.BoxGeometry(S * 1.4, S * 0.7, S * 0.8), mat, [0, -S * 0.15, 0]);
      add(new THREE.CylinderGeometry(S * 0.4, S * 0.4, S * 1.4, 32, 1, false, 0, Math.PI), mat, [0, S * 0.2, 0], [0, 0, Math.PI / 2]);
      for (const x of [-0.55, 0.55]) add(new THREE.BoxGeometry(S * 0.08, S * 1.12, S * 0.84), dark, [x * S, 0, 0]);
      add(new THREE.BoxGeometry(S * 0.2, S * 0.22, S * 0.05), new THREE.MeshPhysicalMaterial({ color: 0xffc54d, metalness: 1, roughness: 0.25, envMap: envTex }), [0, S * 0.12, S * 0.42]);
      break;
    }
    case 'figure': {
      add(new THREE.CapsuleGeometry(S * 0.22, S * 0.5, 8, 24), mat, [0, 0, 0]);
      add(new THREE.SphereGeometry(S * 0.2, 32, 24), mat, [0, S * 0.58, 0]);
      for (const x of [-1, 1]) {
        add(new THREE.CapsuleGeometry(S * 0.07, S * 0.4, 6, 12), mat, [x * S * 0.32, S * 0.05, 0], [0, 0, x * 0.35]);
        add(new THREE.CapsuleGeometry(S * 0.08, S * 0.45, 6, 12), mat, [x * S * 0.11, -S * 0.6, 0]);
      }
      break;
    }
    case 'trophy': {
      const pts = []; for (let i = 0; i <= 20; i++) { const y = i / 20; pts.push(new THREE.Vector2(S * (0.12 + 0.45 * Math.pow(y, 1.6)), S * y)); }
      add(new THREE.LatheGeometry(pts, 64), mat, [0, -S * 0.05, 0]);
      add(new THREE.CylinderGeometry(S * 0.06, S * 0.08, S * 0.35, 24), mat, [0, -S * 0.22, 0]);
      add(new THREE.BoxGeometry(S * 0.55, S * 0.16, S * 0.55), mat, [0, -S * 0.45, 0]);
      for (const x of [-1, 1]) add(new THREE.TorusGeometry(S * 0.14, S * 0.035, 12, 32, Math.PI), mat, [x * S * 0.55, S * 0.6, 0], [0, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2]);
      break;
    }
    case 'gift': {
      add(new THREE.BoxGeometry(S, S * 0.85, S), mat);
      const rib = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(d.color2 || '#e63946'), roughness: 0.3, clearcoat: 1, envMap: envTex });
      add(new THREE.BoxGeometry(S * 1.02, S * 0.87, S * 0.16), rib);
      add(new THREE.BoxGeometry(S * 0.16, S * 0.87, S * 1.02), rib);
      for (const r of [0.6, -0.6]) add(new THREE.TorusGeometry(S * 0.16, S * 0.05, 12, 32), rib, [0, S * 0.52, 0], [0, r, Math.PI / 2]);
      break;
    }
    case 'file': {
      if (d.file && fs.existsSync(d.file)) loadFile(d.file, grp, mat);
      break;
    }
  }
  return grp;
}

function loadFile(file, grp, mat) {
  const ext = path.extname(file).toLowerCase();
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const fit = (obj) => {
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const s = 260 / Math.max(size.x, size.y, size.z, 1e-6);
    obj.position.sub(c.multiplyScalar(s)); obj.scale.setScalar(s);
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    grp.add(obj);
    T3.changed = true;
  };
  try {
    if (ext === '.obj') {
      const obj = new OBJLoader().parse(new TextDecoder().decode(buf));
      obj.traverse((o) => { if (o.isMesh) o.material = mat; });
      fit(obj);
    } else {
      new GLTFLoader().parse(ab, path.dirname(file) + path.sep, (g) => fit(g.scene), (e) => console.warn(e));
    }
  } catch (e) { console.warn('modelo 3D', e); }
}

function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }

// Desenha o objeto 3D e devolve o canvas (fundo transparente)
T3.render = (id, d, t, W, H) => {
  init();
  if (renderer.domElement.width !== W || renderer.domElement.height !== H) renderer.setSize(W, H, false);
  const geoKey = JSON.stringify([d.kind, d.text, d.font, d.depth, d.bevel, d.file, d.material, d.color, d.color2, d.envLight]);
  let e = objCache.get(id);
  if (!e || e.key !== geoKey) {
    if (e) { scene.remove(e.obj); e.obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    e = { key: geoKey, obj: buildObject(d) };
    objCache.set(id, e);
  }
  for (const [k, v] of objCache) v.obj.visible = (k === id);
  if (!e.obj.parent) scene.add(e.obj);
  const obj = e.obj;
  const D = Math.PI / 180;
  let intro = 1;
  if (d.intro !== 'none') intro = ease(t / Math.max(0.1, d.introDur || 1));
  obj.rotation.set((d.rotX) * D, (d.rotY + (d.spin || 0) * t) * D + (d.intro === 'spin' ? (1 - intro) * Math.PI * 2 : 0), d.rotZ * D);
  const sc = (d.scale / 100) * (d.size / 100) * (d.intro === 'zoom' ? Math.max(0.001, intro) : 1);
  obj.scale.setScalar(sc);
  obj.position.set(d.posX, -d.posY + (d.float ? Math.sin(t * 2) * 25 : 0) + (d.intro === 'drop' ? (1 - intro) * 900 : 0), d.posZ);
  // chão fica logo abaixo do objeto
  const box = new THREE.Box3().setFromObject(obj);
  ground.position.y = isFinite(box.min.y) ? box.min.y - 2 : -200;
  ground.visible = !!d.shadow;
  // luz
  const la = d.lightAngle * D, lh = d.lightHeight * D;
  sun.position.set(Math.cos(la) * Math.cos(lh) * 2500, Math.sin(lh) * 2500, Math.sin(la) * Math.cos(lh) * 2500 + 800);
  sun.target.position.set(obj.position.x, obj.position.y, obj.position.z);
  sun.intensity = 2.5 * d.light / 100;
  sun.color.set(d.lightColor || '#ffffff');
  sun.castShadow = !!d.shadow;
  amb.intensity = d.ambient / 100;
  scene.environment = d.envLight ? envTex : null;
  camera.aspect = W / H;
  camera.fov = 35;
  camera.position.set(0, 0, 1080 / 2 / Math.tan(17.5 * D) * (W / H < 1 ? 1.6 : 1));
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return renderer.domElement;
};

T3.ready = true;
window.dispatchEvent(new Event('t3ready'));
try { if (window.INS) INS.render(); } catch (e) {}
