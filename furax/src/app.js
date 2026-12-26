// Furax Studio - aplicativo principal: prévia, comandos, atalhos e efeitos prontos
'use strict';

const APP = { playing: false, q: +(CFG.get('previewQuality') || 0.5), mode: null };
window.APP = APP;

U.$('#logo').innerHTML = U.icons.logo;
UI.setIcons();

const view = U.$('#view');
let engine;
try { engine = new Engine(view); } catch (e) { UI.alert('Placa de vídeo', 'Não consegui ligar o WebGL2: ' + e.message); throw e; }
const R = new Renderer(engine, 'preview');
APP.renderer = R; APP.engine = engine;
R.onSeeked = () => { APP.dirtyFrame = true; };
U.$('#quality').value = String(APP.q);
U.$('#quality').addEventListener('change', (e) => { APP.q = +e.target.value; CFG.set('previewQuality', APP.q); APP.fitView(); APP.dirtyFrame = true; });
// prévia que se ajusta sozinha: se travar tocando, baixa a qualidade da prévia (o vídeo final não muda)
let slowFrames = 0, autoLowered = false;

// ---------- prévia ----------
APP.fitView = () => {
  const W = S.p.settings.width, H = S.p.settings.height;
  engine.resize(W * APP.q, H * APP.q);
  const box = U.$('#monitor').getBoundingClientRect();
  const s = Math.min((box.width - 16) / W, (box.height - 16) / H);
  view.style.width = Math.max(10, W * s) + 'px';
  view.style.height = Math.max(10, H * s) + 'px';
  U.$('#seqInfo').textContent = `${W}x${H} · ${S.p.settings.fps} qps`;
  APP.dirtyFrame = true;
};
new ResizeObserver(() => APP.fitView()).observe(U.$('#monitor'));

let playStart = 0, playT0 = 0;
APP.play = (on = !APP.playing) => {
  if (on && S.time >= S.duration() - 0.05) S.time = 0;
  APP.playing = on;
  R.playing = on;
  const b = U.$('#playBtn');
  b.innerHTML = U.icons[on ? 'pause' : 'play'];
  if (on) { AUD.resume(); playStart = performance.now(); playT0 = S.time; }
  else { R.pauseAll(); AUD.stop(); APP.dirtyFrame = true; }
};

APP.seek = (t, scrub) => {
  S.time = U.clamp(t, 0, Math.max(S.duration(), 0) + 60);
  if (APP.playing) { playStart = performance.now(); playT0 = S.time; }
  APP.dirtyFrame = true;
  if (scrub && !APP.playing) AUD.scrub(S.time);
  UI.refreshLive();
};

function frame() {
  requestAnimationFrame(frame);
  if (APP.playing) {
    S.time = playT0 + (performance.now() - playStart) / 1000;
    const end = S.p.outPoint != null && playT0 < S.p.outPoint ? S.p.outPoint : S.duration();
    if (S.time >= end) { S.time = end; APP.play(false); }
    TL.follow();
  }
  if (APP.playing || APP.dirtyFrame) {
    APP.dirtyFrame = false;
    R.syncPlayback(S.time, APP.playing);
    AUD.sync(S.time, APP.playing);
    const tc0 = performance.now();
    try { R.compose(S.time, APP.q, false); engine.present(false); } catch (e) { console.error(e); }
    const took = performance.now() - tc0;
    if (APP.playing && CFG.get('autoPreview') !== false) {
      slowFrames = took > 55 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 12 && APP.q > 0.25) {
        slowFrames = 0;
        APP.q = APP.q >= 1 ? 0.5 : 0.25;
        U.$('#quality').value = String(APP.q); APP.fitView();
        if (!autoLowered) { autoLowered = true; U.toast('A prévia estava pesada, baixei a qualidade dela para não travar. O vídeo exportado sai na qualidade completa. Para efeitos pesados, use Renderizar (Enter).'); }
      }
    }
    U.$('#tcNow').textContent = U.tc(S.time, S.p.settings.fps);
    U.$('#tlTc').textContent = U.tc(S.time, S.p.settings.fps);
    TL.placePlayhead();
    if (window.CR && CR.open && !APP.playing) CR.later();
    U.$('#miniHead').style.left = (S.time / Math.max(1, S.duration()) * 100) + '%';
    APP.drawOverlay();
    if (!APP.playing) UI.refreshLive();
  }
  drawMeters();
}

// medidor de áudio
const mc = U.$('#meterCanvas');
const peak = [0, 0];
function drawMeters() {
  const g = mc.getContext('2d');
  const H = mc.clientHeight || 200;
  if (mc.height !== H) mc.height = H;
  const lv = APP.playing ? AUD.levels() : [0, 0];
  g.fillStyle = '#16171b'; g.fillRect(0, 0, 46, H);
  for (let i = 0; i < 2; i++) {
    const db = 20 * Math.log10(Math.max(1e-5, lv[i]));
    const v = U.clamp((db + 60) / 60, 0, 1);
    peak[i] = Math.max(v, peak[i] - 0.01);
    const x = 8 + i * 16;
    const gr = g.createLinearGradient(0, H, 0, 0);
    gr.addColorStop(0, '#2cb67d'); gr.addColorStop(0.75, '#e6d34a'); gr.addColorStop(1, '#ff4d4d');
    g.fillStyle = '#0c0d10'; g.fillRect(x, 0, 12, H);
    g.fillStyle = gr; g.fillRect(x, H * (1 - v), 12, H * v);
    g.fillStyle = '#fff'; g.fillRect(x, H * (1 - peak[i]), 12, 2);
  }
  g.fillStyle = '#6f7484'; g.font = '9px Inter';
  for (const d of [0, -6, -12, -24, -48]) { const y = H * (1 - (d + 60) / 60); g.fillText(String(d), 37, Math.max(8, y + 3)); }
}

// ---------- espaços de trabalho ----------
U.$$('.ws').forEach((b) => b.addEventListener('click', () => {
  U.$$('.ws').forEach((x) => x.classList.toggle('active', x === b));
  const w = b.dataset.ws;
  if (w === 'edit') { INS.dock = 'color'; LIB.show('project'); INS.show('controls'); }
  if (w === 'color') { INS.dock = 'color'; LIB.show('effects'); INS.show('controls'); if (!APP.booting) CR.show(); }
  if (w === 'effects') { INS.dock = 'face'; LIB.show('effects'); INS.show('controls'); }
  if (w === 'audio') { INS.dock = 'mixer'; LIB.show('project'); INS.show('controls'); }
  if (w === 'graphics') { INS.dock = 'color'; LIB.show('graphics'); INS.show('controls'); }
}));
const mini = U.$('#miniBar');
mini.addEventListener('mousedown', (e) => { const r = mini.getBoundingClientRect(); APP.seek((e.clientX - r.left) / r.width * Math.max(1, S.duration())); });

// ---------- reação a mudanças ----------
let tlT = null, liveRaf = 0;
S.on((what) => {
  APP.dirtyFrame = true;
  if (what === 'param') { clearTimeout(tlT); tlT = setTimeout(() => TL.render(), 150); return; }
  if (what === 'clipsLive') { if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; TL.render(); }); return; }
  if (what === 'media' || what === 'mediaStatus') { if (LIB.tab === 'project' && LIB.redrawBin) LIB.redrawBin(); if (what === 'media') TL.render(); return; }
  if (what === 'selection') { TL.render(); INS.render(); return; }
  TL.render();
  INS.render();
  if (what === 'all' || what === 'settings') { APP.fitView(); LIB.render(); }
});

// ---------- comandos ----------
let clipboard = null, attrClipboard = null;
APP.cmd = async (c) => {
  const sel = S.selClips();
  switch (c) {
    case 'new': if (await APP.confirmLose()) { S.p = S.newProject(); S.file = null; S.dirty = false; S.selected.clear(); S.undoStack = []; S.time = 0; S.updateTitle(); APP.settingsDialog(true); S.emit('all'); } break;
    case 'open': {
      if (!(await APP.confirmLose())) break;
      const r = await U.ipc.invoke('open-dialog', { title: 'Abrir projeto', properties: ['openFile'], filters: [{ name: 'Projetos (Furax, Premiere, XML, EDL)', extensions: ['furax', 'prproj', 'xml', 'edl'] }, { name: 'Projeto do Furax Studio', extensions: ['furax'] }] });
      if (!r.canceled && r.filePaths[0]) { if (window.WEL) WEL.hide(); APP.openAny(r.filePaths[0]); }
      break;
    }
    case 'save': if (S.file) { APP.flushPaint(); S.save(S.file); U.toast('Projeto salvo'); } else APP.cmd('saveas'); break;
    case 'saveas': {
      const r = await U.ipc.invoke('save-dialog', { title: 'Salvar projeto', defaultPath: (S.p.name || 'Projeto') + '.furax', filters: [{ name: 'Projeto Furax', extensions: ['furax'] }] });
      if (!r.canceled && r.filePath) { APP.flushPaint(); S.p.name = U.path.basename(r.filePath, '.furax'); S.save(r.filePath); U.toast('Projeto salvo'); }
      break;
    }
    case 'import': { const added = await MEDIA.pickAndImport(); APP.handleModels(added); LIB.show('project'); break; }
    case 'export': APP.exportDialog(); break;
    case 'encoder': U.ipc.send('open-encoder'); break;
    case 'gpu': APP.prefs('gpu'); break;
    case 'undo': S.undo(); break;
    case 'redo': S.redo(); break;
    case 'copy': if (sel.length) { clipboard = U.clone(S.withLinked(sel.map((x) => x.id)).map(S.clip)); U.toast('Copiado'); } break;
    case 'paste': {
      if (!clipboard) break;
      S.commit();
      const minS = Math.min(...clipboard.map((x) => x.start));
      const idMap = {};
      const made = clipboard.map((x) => { const n = U.clone(x); idMap[x.id] = n.id = U.uid('c'); n.start = S.time + (x.start - minS); return n; });
      for (const n of made) { n.linkId = n.linkId ? idMap[n.linkId] || null : null; if (!S.track(n.trackId)) n.trackId = S.freeTrack(S.isAudio(n) ? 'audio' : 'video', n.start, n.dur); S.p.clips.push(n); S.overwrite(n); }
      S.selected.clear(); made.forEach((n) => S.selected.add(n.id));
      S.emit('clips');
      break;
    }
    case 'duplicate': {
      if (!sel.length) break;
      S.commit();
      const made = [];
      for (const x of sel) { const n = U.clone(x); n.id = U.uid('c'); n.linkId = null; n.start = x.start + x.dur; S.p.clips.push(n); S.overwrite(n); made.push(n); }
      S.selected.clear(); made.forEach((n) => S.selected.add(n.id));
      S.emit('clips');
      break;
    }
    case 'delete': if (sel.length) { S.commit(); S.deleteClips(sel.map((x) => x.id), false, true); S.emit('clips'); } break;
    case 'rippleDelete': if (sel.length) { S.commit(); S.deleteClips(sel.map((x) => x.id), true, true); S.emit('clips'); } break;
    case 'split': {
      S.commit();
      const ids = sel.length ? sel.map((x) => x.id) : S.activeAt(S.time).map((x) => x.id);
      if (!S.splitClips(ids, S.time)) S.undoStack.pop();
      S.emit('clips');
      break;
    }
    case 'unlinkAudio': if (sel.length) { S.commit(); S.unlink(sel.map((x) => x.id)); S.emit('clips'); } break;
    case 'resetColor': if (sel.length) { S.commit(); sel.forEach((x) => { x.color = S.defaultColor(); }); S.emit('clips'); } break;
    case 'settings': APP.settingsDialog(); break;
    case 'addVideoTrack': S.commit(); S.addTrack('video'); S.emit('tracks'); break;
    case 'addAudioTrack': S.commit(); S.addTrack('audio'); S.emit('tracks'); break;
    case 'zoomIn': TL.setZoom(TL.pps * 1.3); break;
    case 'zoomOut': TL.setZoom(TL.pps / 1.3); break;
    case 'shortcuts': APP.prefs('keys'); break;
    case 'about': UI.alert('Sobre o Furax Studio', `<b>Furax Studio</b> versão ${U.VERSION}<br>Editor de vídeo, versão para iPad (abre no Safari).<br>A mesma versão do Windows, sem a escolha de placa de vídeo.<br>Usa MediaPipe (Apache 2.0), three.js (MIT) e fontes livres (OFL).`); break;
    case 'requestClose': if (await APP.confirmLose()) U.ipc.send('close-now'); break;
    case 'markIn': S.commit(); S.p.inPoint = S.time; TL.drawInOut(); break;
    case 'markOut': S.commit(); S.p.outPoint = S.time; TL.drawInOut(); break;
    case 'clearInOut': S.commit(); S.p.inPoint = S.p.outPoint = null; TL.drawInOut(); break;
    case 'toStart': APP.seek(0); TL.follow(); break;
    case 'toEnd': APP.seek(S.duration()); TL.follow(); break;
    case 'frameBack': APP.seek(S.time - 1 / S.p.settings.fps); break;
    case 'frameFwd': APP.seek(S.time + 1 / S.p.settings.fps); break;
    case 'play': APP.play(); break;
    case 'exportFrame': APP.exportFrame(); break;
    default: {
      const h = APP.ext[c] || (c.includes(':') && APP.ext[c.split(':')[0] + ':']);
      if (h) return h(sel, c.split(':')[1]);
      U.toast('Comando não encontrado: ' + c);
    }
  }
};
APP.ext = {};
U.ipc.on('menu', (e, c) => APP.cmd(c));
U.$$('[data-cmd]').forEach((b) => b.addEventListener('click', () => APP.cmd(b.dataset.cmd)));

APP.selectTool = (t) => { TL.tool = t; U.$$('.tool[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === t)); tracksElCursor(); };
function tracksElCursor() { U.$('#tlTracks').style.cursor = TL.tool === 'razor' ? 'crosshair' : TL.tool === 'hand' ? 'grab' : TL.tool === 'text' ? 'text' : ''; }
U.$$('.tool[data-tool]').forEach((b) => b.addEventListener('click', () => APP.selectTool(b.dataset.tool)));
U.$('#snapBtn').addEventListener('click', () => { TL.snap = !TL.snap; U.$('#snapBtn').classList.toggle('active', TL.snap); });

// atalhos de teclado: ver keys.js (configuráveis)

// ---------- arquivos ----------
APP.confirmLose = async () => {
  if (!S.dirty) return true;
  const r = await U.ipc.invoke('message-box', { type: 'question', buttons: ['Salvar', 'Não salvar', 'Cancelar'], defaultId: 0, cancelId: 2, title: 'Furax Studio', message: 'Salvar as mudanças do projeto?' });
  if (r.response === 2) return false;
  if (r.response === 0) { await APP.cmd('save'); return !S.dirty; }
  return true;
};
APP.openFile = (f) => {
  try {
    S.load(f);
    PAINT.cache.clear();
    for (const m of S.p.media) {
      if (!U.exists(m.path)) { U.toast('Arquivo não encontrado: ' + m.name, 'err'); continue; }
      (async () => {
        if ((m.kind === 'video' || m.kind === 'image') && !m.strip) await MEDIA.thumbs(m);
        if ((m.hasAudio || m.kind === 'audio') && !m.peaks) await MEDIA.waveform(m);
        S.emit('media');
      })();
    }
    S.emit('all');
    U.toast('Projeto aberto');
  } catch (e) { UI.alert('Erro', 'Não consegui abrir: ' + e.message); }
};
APP.flushPaint = () => { for (const c of S.p.clips) if (c.mask && c.mask.type === 'paint') PAINT.save(c); };

APP.handleModels = (added) => {
  for (const a of added || []) if (a.model && window.T3) {
    S.commit();
    const c = S.addGenerated('model3d', { d3: Object.assign(T3.defaults('file'), { file: a.model, material: 'plastic' }), name: U.path.basename(a.model) }, S.time, 5);
    S.overwrite(c); S.emit('clips');
  }
};
APP.insertMedia = (m) => {
  S.commit();
  const made = S.addMediaClip(m, S.time, null);
  made.forEach((c) => S.overwrite(c));
  S.selected.clear(); made.forEach((c) => S.selected.add(c.id));
  S.emit('clips');
};
APP.importAndPlace = async (files, t, tr) => {
  const added = await MEDIA.importFiles(files);
  APP.handleModels(added);
  const ms = added.filter((a) => a && a.id);
  // espera a leitura terminar para saber a duração
  for (let i = 0; i < 100 && ms.some((m) => m.status === 'Lendo…'); i++) await U.sleep(100);
  S.commit();
  let at = t;
  for (const m of ms) { const made = S.addMediaClip(m, at, tr ? tr.id : null); made.forEach((c) => S.overwrite(c)); at += made[0] ? made[0].dur : 0; }
  S.emit('clips');
};
document.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) document.body.classList.add('dragging'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
document.addEventListener('drop', async (e) => {
  document.body.classList.remove('dragging');
  if (e.target.closest('#tlTracks')) return;
  e.preventDefault();
  const files = Array.from(e.dataTransfer.files).map((f) => f.path).filter(Boolean);
  if (files.length) { const a = await MEDIA.importFiles(files); APP.handleModels(a); LIB.show('project'); }
});

// ---------- prompt simples ----------
APP.prompt = (title, value, fn) => {
  const inp = U.el('input', { value, style: { width: '100%' } });
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { m.__close(); fn(inp.value); } });
  const m = UI.modal(title, inp, [{ label: 'Cancelar' }, { label: 'OK', primary: true, fn: () => fn(inp.value) }], { width: '420px' });
  setTimeout(() => inp.focus(), 50);
};

// ---------- texto ----------
APP.addText = (t, trackId, preset = 'simple') => {
  const tp = S.defaultText();
  const W = S.p.settings.width, H = S.p.settings.height;
  const tr = S.defaultTransform();
  if (preset === 'box') Object.assign(tp, { bg: true, bgColor: '#000000', bgOpacity: 60, shadow: false, size: 72 });
  if (preset === 'stroke') Object.assign(tp, { strokeWidth: 6, strokeColor: '#000000', size: 110, font: 'Anton', bold: false });
  if (preset === 'caption') { Object.assign(tp, { text: 'Legenda aqui', size: 54, bg: true, bgOpacity: 55, bold: false, font: 'Inter' }); tr.y = H * 0.36; }
  if (preset === 'poster') Object.assign(tp, { text: 'FURAX', size: 320, font: 'Bebas Neue', bold: false, color: '#ff7a1a', shadow: false });
  if (preset === 'elegant') Object.assign(tp, { text: 'Título elegante', size: 110, font: 'Playfair Display', italic: true, bold: false });
  const c = S.addGenerated('text', { textProps: tp, transform: tr, name: 'Texto' }, t, 5, trackId);
  S.overwrite(c);
  void W;
  return c;
};

APP.copyAttrs = (c, keys = ['color', 'fx', 'face', 'seg', 'transIn', 'transOut', 'crop', 'mask']) => {
  attrClipboard = {}; for (const k of keys) attrClipboard[k] = U.clone(c[k]);
  U.toast('Atributos copiados');
};
APP.pasteAttrs = () => {
  if (!attrClipboard) return U.toast('Nada copiado ainda.');
  S.commit();
  for (const c of S.selClips()) if (S.isVisual(c)) Object.assign(c, U.clone(attrClipboard));
  S.emit('clips');
};

APP.freezeFrame = (c, t, secs) => {
  if (!(t > c.start && t < c.start + c.dur)) t = c.start;
  S.commit();
  const fps = S.p.settings.fps;
  t = Math.round(t * fps) / fps;
  const srcT = R.srcTime(c, t);
  const after = S.p.clips.filter((x) => x.start >= t - 1e-6 && !S.track(x.trackId).locked);
  S.splitClips([c.id], t);
  for (const x of S.p.clips) if (x.start >= t - 1e-6 && !S.track(x.trackId).locked) x.start += secs;
  const f = U.clone(c);
  f.id = U.uid('c'); f.linkId = null; f.start = t; f.dur = secs; f.in = srcT; f.freeze = srcT;
  f.transIn = S.defaultTrans(); f.transOut = S.defaultTrans(); f.name = (c.name || 'Quadro') + ' (congelado)';
  S.p.clips.push(f);
  void after;
  S.selected.clear(); S.selected.add(f.id);
  S.emit('clips');
  U.toast('Quadro congelado por ' + secs + ' s');
};

APP.speedDialog = (c) => {
  const sp = U.el('input', { type: 'number', min: 0.1, max: 16, step: 0.05, value: c.speed || 1 });
  const keepDur = U.el('input', { type: 'checkbox' });
  sp.addEventListener('keydown', (e) => e.stopPropagation());
  UI.modal('Velocidade', U.el('div', { class: 'grid2' },
    U.el('label', { class: 'field' }, U.el('span', {}, 'Velocidade (1 = normal, 2 = dobro, 0.5 = câmera lenta)'), sp),
    U.el('label', { class: 'field' }, U.el('span', {}, 'Manter a duração na linha do tempo'), keepDur)), [
    { label: 'Cancelar' },
    { label: 'Aplicar', primary: true, fn: () => {
      const v = U.clamp(+sp.value || 1, 0.1, 16);
      S.commit();
      for (const x of S.withLinked([c.id]).map(S.clip)) {
        const srcLen = x.dur * (x.speed || 1);
        x.speed = v;
        if (!keepDur.checked) x.dur = srcLen / v;
        x.dur = Math.min(x.dur, S.maxDur(x));
      }
      S.emit('clips');
    } }], { width: '460px' });
};

APP.fillFrame = (c) => {
  const m = S.media(c.mediaId);
  if (!m || !m.width) return;
  const W = S.p.settings.width, H = S.p.settings.height;
  S.commit();
  c.transform.scale = Math.ceil(Math.max(W / m.width, H / m.height) / Math.min(W / m.width, H / m.height) * 100);
  c.transform.x = 0; c.transform.y = 0;
  S.emit('clips');
};

APP.matchSequence = (m) => {
  if (!m.width) return;
  S.commit();
  S.p.settings.width = m.width % 2 ? m.width + 1 : m.width;
  S.p.settings.height = m.height % 2 ? m.height + 1 : m.height;
  if (m.fps && m.kind === 'video') S.p.settings.fps = Math.round(m.fps * 1000) / 1000;
  S.emit('settings');
  U.toast(`Sequência agora em ${S.p.settings.width}x${S.p.settings.height}`);
};

// ---------- interação no monitor (conta-gotas, máscara, cantos, pincel) ----------
const ov = U.el('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } });
U.$('#monitorOverlay').appendChild(ov);
APP.viewToProject = (e) => {
  const r = view.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * S.p.settings.width - S.p.settings.width / 2, (e.clientY - r.top) / r.height * S.p.settings.height - S.p.settings.height / 2];
};
APP.projToOverlay = (x, y) => {
  const r = view.getBoundingClientRect(), o = ov.getBoundingClientRect();
  return [r.left - o.left + (x + S.p.settings.width / 2) / S.p.settings.width * r.width, r.top - o.top + (y + S.p.settings.height / 2) / S.p.settings.height * r.height];
};
APP.drawOverlay = () => {
  const o = U.$('#monitorOverlay').getBoundingClientRect();
  if (ov.width !== Math.round(o.width) || ov.height !== Math.round(o.height)) { ov.width = Math.round(o.width); ov.height = Math.round(o.height); }
  const g = ov.getContext('2d');
  g.clearRect(0, 0, ov.width, ov.height);
  const md = APP.mode;
  if (!md) return;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(8, 8, 520, 26);
  g.fillStyle = '#ffb347'; g.font = '12px Inter';
  g.fillText(md.hint || '', 16, 25);
  if (md.kind === 'pin') {
    const pts = md.clip.transform.pin.pts.map(([x, y]) => APP.projToOverlay(x, y));
    g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.stroke();
    for (const p of pts) { g.fillStyle = '#ffb347'; g.fillRect(p[0] - 6, p[1] - 6, 12, 12); }
  }
  if (md.kind === 'mask' && md.pts.length) {
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.beginPath();
    md.pts.forEach((p, i) => { const q = APP.projToOverlay(...p); if (i) g.lineTo(...q); else g.moveTo(...q); });
    g.stroke();
  }
  if (md.kind === 'paint' && md.cursor) {
    const r = view.getBoundingClientRect();
    const rad = md.size / S.p.settings.width * r.width;
    const q = APP.projToOverlay(...md.cursor);
    g.strokeStyle = md.erase ? '#ff7070' : '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.arc(q[0], q[1], rad, 0, Math.PI * 2); g.stroke();
  }
};
APP.endMode = () => {
  if (APP.mode && APP.mode.kind === 'paint') { PAINT.save(APP.mode.clip); }
  if (APP.mode && APP.mode.panel) APP.mode.panel.remove();
  APP.mode = null;
  U.$('#monitorOverlay').style.pointerEvents = 'none';
  APP.dirtyFrame = true;
  S.emit('clips');
};
APP.startMode = (m) => {
  APP.endMode();
  APP.mode = m;
  U.$('#monitorOverlay').style.pointerEvents = 'auto';
  ov.style.cursor = m.kind === 'paint' ? 'none' : 'crosshair';
  APP.dirtyFrame = true;
};

APP.eyedropper = (c) => APP.startMode({ kind: 'eye', clip: c, hint: 'Clique na cor do fundo que quer remover (Esc cancela)' });
APP.drawMask = (c) => APP.startMode({ kind: 'mask', clip: c, pts: [], hint: 'Arraste contornando a área. Solte para fechar a máscara (Esc cancela)' });
APP.editPin = (c) => {
  S.commit();
  if (!c.transform.pin) {
    const W = S.p.settings.width, H = S.p.settings.height;
    c.transform.pin = { on: true, pts: [[-W * 0.3, -H * 0.3], [W * 0.3, -H * 0.3], [W * 0.3, H * 0.3], [-W * 0.3, H * 0.3]] };
  }
  c.transform.pin.on = true;
  S.emit('clips');
  APP.startMode({ kind: 'pin', clip: c, drag: -1, hint: 'Arraste os 4 cantos até as bordas da tela/área. Esc para terminar.' });
};
APP.brushEffect = (clip, mode) => {
  // cria uma cópia do clipe por cima com o efeito, revelado só por onde o pincel passar
  S.commit();
  const n = U.clone(clip);
  n.id = U.uid('c'); n.linkId = null; n.name = (clip.name || '') + ' (pincel)';
  const vt = S.videoTracks();
  const idx = vt.findIndex((t) => t.id === clip.trackId);
  let tgt = vt[idx + 1];
  if (!tgt || S.clipsOn(tgt.id).some((x) => x.start < n.start + n.dur && x.start + x.dur > n.start)) tgt = S.addTrack('video');
  n.trackId = tgt.id;
  n.fx.sketch = { mode: 'sketch', ink: '#222222', paper: '#f4f1ea', amount: 60 };
  if (mode === 'sketchColor') n.fx.sketch = { mode: 'sketchColor', ink: '#3a2a1a', paper: '#fffaf0', amount: 60 };
  if (mode === 'watercolor') n.fx.sketch = { mode: 'watercolor', ink: '#1a1a1a', paper: '#fdfbf5', amount: 50 };
  if (mode === 'neonSketch') n.fx.sketch = { mode: 'neonSketch', ink: '#00e5ff', paper: '#000000', amount: 70 };
  if (mode === 'blurBrush') { n.fx.sketch = { mode: '' }; n.fx.blur = 25; }
  if (mode === 'bwBrush') { n.fx.sketch = { mode: '' }; n.color.look = 'bw'; }
  n.mask = { type: 'paint', paint: null, x: 0, y: 0, w: 800, h: 500, rot: 0, feather: 0, invert: false, points: [] };
  S.p.clips.push(n);
  S.selected.clear(); S.selected.add(n.id);
  S.emit('clips');
  APP.paintMode(n);
};
APP.paintMode = (c) => {
  const size = U.el('input', { type: 'range', min: 5, max: 400, value: 80 });
  const hard = U.el('input', { type: 'range', min: 0, max: 100, value: 40 });
  const ink = U.el('input', { type: 'color', value: (c.fx.sketch && c.fx.sketch.ink) || '#222222' });
  const paper = U.el('input', { type: 'color', value: (c.fx.sketch && c.fx.sketch.paper) || '#f4f1ea' });
  const palettes = [['Grafite', '#222222', '#f4f1ea'], ['Sépia', '#4a2c14', '#f3e3c3'], ['Azul', '#123a8a', '#eef3ff'], ['Vermelho', '#8a1020', '#fff0f0'], ['Neon', '#00e5ff', '#000000'], ['Rosa neon', '#ff2bd6', '#0a0010'], ['Giz', '#ffffff', '#1d2b22']];
  const panel = U.el('div', { style: { position: 'absolute', right: '10px', top: '40px', background: 'rgba(20,21,26,0.92)', border: '1px solid var(--line2)', borderRadius: '8px', padding: '10px', width: '230px', zIndex: 5, fontSize: '12px' } },
    U.el('b', {}, 'Pincel de efeito'),
    U.el('div', { class: 'field' }, U.el('span', {}, 'Tamanho'), size),
    U.el('div', { class: 'field' }, U.el('span', {}, 'Dureza'), hard),
    c.fx.sketch && c.fx.sketch.mode ? U.el('div', { style: { display: 'flex', gap: '8px', margin: '6px 0' } }, U.el('label', {}, 'Traço ', ink), U.el('label', {}, 'Papel ', paper)) : null,
    c.fx.sketch && c.fx.sketch.mode ? U.el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, palettes.map(([n, a, b]) => U.el('button', { class: 'btn small', onclick: () => { ink.value = a; paper.value = b; setCol(); } }, n))) : null,
    U.el('div', { class: 'btnrow' },
      U.el('button', { class: 'btn small', onclick: (e) => { APP.mode.erase = !APP.mode.erase; e.target.textContent = APP.mode.erase ? 'Pincel' : 'Borracha'; } }, 'Borracha'),
      U.el('button', { class: 'btn small', onclick: () => { const cv = PAINT.canvasFor(c); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); cv.__ver++; APP.dirtyFrame = true; } }, 'Tudo'),
      U.el('button', { class: 'btn small', onclick: () => { const cv = PAINT.canvasFor(c); const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); cv.__ver++; APP.dirtyFrame = true; } }, 'Limpar'),
      U.el('button', { class: 'btn small primary', onclick: () => APP.endMode() }, 'Pronto')));
  function setCol() { c.fx.sketch.ink = ink.value; c.fx.sketch.paper = paper.value; APP.dirtyFrame = true; S.dirty = true; }
  ink.oninput = setCol; paper.oninput = setCol;
  U.$('#monitor').appendChild(panel);
  APP.startMode({ kind: 'paint', clip: c, size: 80, hard: 40, erase: false, panel, hint: 'Pinte no monitor onde quer o efeito. Esc ou Pronto para terminar.' });
  APP.mode.panel = panel;
  size.oninput = () => { APP.mode.size = +size.value; };
  hard.oninput = () => { APP.mode.hard = +hard.value; };
};
function paintAt(m, x, y) {
  const cv = PAINT.canvasFor(m.clip);
  const g = cv.getContext('2d');
  const sx = cv.width / S.p.settings.width;
  const px = (x + S.p.settings.width / 2) * sx, py = (y + S.p.settings.height / 2) * sx, r = m.size * sx;
  const gr = g.createRadialGradient(px, py, r * (m.hard / 100), px, py, r);
  const col = m.erase ? '0,0,0' : '255,255,255';
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
  cv.__ver = (cv.__ver || 0) + 1;
  APP.dirtyFrame = true;
}
let ovDown = false;
ov.addEventListener('mousedown', async (e) => {
  const m = APP.mode; if (!m) return;
  const [x, y] = APP.viewToProject(e);
  ovDown = true;
  if (m.kind === 'eye') {
    const r = view.getBoundingClientRect();
    const px = Math.round((e.clientX - r.left) / r.width * engine.w), py = Math.round((1 - (e.clientY - r.top) / r.height) * engine.h);
    // lê o pixel do quadro sem efeitos do clipe
    const saved = m.clip.fx.chroma.on; m.clip.fx.chroma.on = false;
    R.compose(S.time, APP.q, false);
    const gl = engine.gl, buf = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, engine.fbos[engine.acc].fb);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    m.clip.fx.chroma.on = saved;
    S.commit();
    m.clip.fx.chroma.color = '#' + [buf[0], buf[1], buf[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    m.clip.fx.chroma.on = true;
    APP.endMode(); INS.render();
  } else if (m.kind === 'mask') { m.pts = [[x, y]]; }
  else if (m.kind === 'pin') {
    const pts = m.clip.transform.pin.pts;
    let best = -1, bd = 1e9;
    pts.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
    m.drag = best; S.commit();
  } else if (m.kind === 'paint') { paintAt(m, x, y); }
});
ov.addEventListener('mousemove', (e) => {
  const m = APP.mode; if (!m) return;
  const [x, y] = APP.viewToProject(e);
  if (m.kind === 'paint') { m.cursor = [x, y]; if (ovDown) paintAt(m, x, y); APP.drawOverlay(); return; }
  if (!ovDown) return;
  if (m.kind === 'mask') { const l = m.pts[m.pts.length - 1]; if (Math.hypot(l[0] - x, l[1] - y) > 6) m.pts.push([x, y]); APP.drawOverlay(); }
  if (m.kind === 'pin' && m.drag >= 0) { m.clip.transform.pin.pts[m.drag] = [x, y]; APP.dirtyFrame = true; }
});
window.addEventListener('mouseup', () => {
  if (!ovDown) return;
  ovDown = false;
  const m = APP.mode; if (!m) return;
  if (m.kind === 'mask' && m.pts.length > 2) {
    // simplifica para no máximo 40 pontos
    let pts = m.pts;
    while (pts.length > 40) pts = pts.filter((p, i) => i % 2 === 0);
    S.commit();
    m.clip.mask.type = 'pen'; m.clip.mask.points = pts;
    APP.endMode(); INS.render();
  }
  if (m.kind === 'paint') PAINT.save(m.clip);
});

// cor automática: ajusta exposição e contraste pelo quadro atual
APP.autoColor = (c) => {
  const saved = U.clone(c.color);
  c.color = S.defaultColor();
  R.compose(S.time, APP.q, false);
  const w = engine.w, h = engine.h;
  const buf = new Uint8Array(w * h * 4);
  engine.read(buf);
  let sum = 0, n = 0, lo = 255, hi = 0, rs = 0, gs = 0, bs = 0;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < buf.length; i += 4 * 7) { const l = Math.round(0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]); hist[l]++; sum += l; n++; rs += buf[i]; gs += buf[i + 1]; bs += buf[i + 2]; }
  let acc = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.01) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { hi = i; break; } }
  const mean = sum / Math.max(1, n);
  S.commit();
  c.color = saved;
  c.color.exposure = U.clamp(Math.log2(118 / Math.max(10, mean)), -1.5, 1.5);
  c.color.contrast = U.clamp(Math.round((255 / Math.max(40, hi - lo) - 1) * 40), -20, 40);
  c.color.temp = U.clamp(Math.round((bs - rs) / Math.max(1, n) / 3), -30, 30);
  c.color.vibrance = 15;
  S.emit('clips');
  U.toast('Cor automática aplicada');
};

APP.exportFrame = async () => {
  const r = await U.ipc.invoke('save-dialog', { title: 'Salvar quadro', defaultPath: 'quadro.png', filters: [{ name: 'PNG', extensions: ['png'] }, { name: 'JPEG', extensions: ['jpg'] }] });
  if (r.canceled || !r.filePath) return;
  const W = S.p.settings.width, H = S.p.settings.height;
  const cv = document.createElement('canvas');
  const e2 = new Engine(cv);
  e2.resize(W, H);
  const r2 = new Renderer(e2, 'export');
  await r2.prepare(S.time, S.p.settings.fps);
  r2.compose(S.time, 1, r.filePath.toLowerCase().endsWith('.png'));
  e2.present(false);
  const buf = new Uint8Array(W * H * 4);
  e2.read(buf);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d');
  const id = g.createImageData(W, H);
  for (let y = 0; y < H; y++) id.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  g.putImageData(id, 0, 0);
  const jpg = /\.jpe?g$/i.test(r.filePath);
  const data = out.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.95).split(',')[1];
  U.fs.writeFileSync(r.filePath, Buffer.from(data, 'base64'));
  for (const el of r2.els.values()) { el.removeAttribute('src'); el.load(); }
  U.toast('Quadro salvo');
};

// ---------- efeitos prontos (um clique) ----------
const needVisual = (c) => { if (!c || !(c.type === 'video' || c.type === 'image')) { U.toast('Selecione primeiro um clipe de vídeo ou foto da pessoa.'); return false; } return true; };
function trackAbove(c, n = 1) {
  const vt = S.videoTracks();
  let i = vt.findIndex((t) => t.id === c.trackId);
  for (let k = 0; k < n; k++) { i++; if (!vt[i]) { vt.push(S.addTrack('video')); } }
  return S.videoTracks()[i];
}
function freeTrackAbove(c) {
  const vt = S.videoTracks();
  for (let i = vt.findIndex((t) => t.id === c.trackId) + 1; i < vt.length; i++) {
    if (!S.clipsOn(vt[i].id).some((x) => x.start < c.start + c.dur && x.start + x.dur > c.start)) return vt[i];
  }
  return S.addTrack('video');
}
function insertTrackBelow(c) {
  const t = { id: U.uid('V'), kind: 'video', name: 'V', hidden: false, locked: false };
  const i = S.p.tracks.findIndex((x) => x.id === c.trackId);
  S.p.tracks.splice(i, 0, t);
  S.videoTracks().forEach((x, k) => { x.name = 'V' + (k + 1); });
  return t;
}
function dupAbove(c, extra = {}) {
  const n = U.clone(c); n.id = U.uid('c'); n.linkId = null;
  n.trackId = freeTrackAbove(c).id;
  Object.assign(n, extra);
  S.p.clips.push(n);
  return n;
}
function addOn(trackId, type, props, c) {
  const n = S.baseClip(Object.assign({ trackId, type, start: c.start, dur: c.dur }, props));
  S.p.clips.push(n);
  return n;
}

APP.personLayer = (c) => {
  if (!needVisual(c)) return;
  S.commit();
  const top = dupAbove(c, { name: (c.name || '') + ' (pessoa)' });
  top.seg = Object.assign(S.defaultSeg(), { on: true });
  const mid = freeTrackAbove(c);
  // move a pessoa para cima da trilha do texto
  const vt = S.videoTracks();
  if (vt.indexOf(S.track(top.trackId)) < vt.indexOf(mid)) top.trackId = freeTrackAbove(Object.assign({}, c, { trackId: mid.id })).id;
  const t = APP.addText(c.start, mid.id, 'poster');
  t.dur = c.dur;
  AI.init();
  S.selected.clear(); S.selected.add(t.id);
  S.emit('clips');
  U.toast('Pronto: o texto fica entre o fundo e a pessoa. Edite o texto na aba Controles.');
};

APP.posePanels = (c, n = 3) => {
  if (!needVisual(c)) return;
  S.commit();
  const W = S.p.settings.width;
  const bgT = insertTrackBelow(c);
  addOn(bgT.id, 'solid', { solidColor: '#000000', name: 'Fundo' }, c);
  const stripW = 100 / n;
  for (let i = 0; i < n; i++) {
    const p = U.clone(c);
    p.id = U.uid('c'); p.linkId = null; p.name = 'Pose ' + (i + 1);
    if (c.type === 'video') { p.freeze = c.in + (c.dur * (c.speed || 1)) * (i + 0.5) / n; }
    p.trackId = (i === 0 ? c.trackId : freeTrackAbove(Object.assign({}, c, { trackId: S.p.clips.find((x) => x.name === 'Pose ' + i).trackId })).id);
    p.mask = { type: 'rect', x: -W / 2 + W * (i + 0.5) / n, y: 0, w: W / n - 12, h: S.p.settings.height, rot: 0, feather: 2, invert: false, points: [] };
    p.color.look = 'bw'; p.color.contrast = 20;
    p.transform.x = -W / 2 + W * (i + 0.5) / n;
    p.transIn = { type: i % 2 ? 'slideD' : 'slideU', dur: 0.5 + i * 0.15 };
    S.p.clips.push(p);
  }
  S.p.clips = S.p.clips.filter((x) => x !== c);
  S.emit('clips');
  U.toast(`Montei ${n} faixas com quadros congelados. Ajuste posição e escala de cada pose em Controles.`);
  void stripW;
};

APP.mockup = (kind, c) => {
  S.commit();
  const sp = Object.assign(S.defaultShape(kind), G.shapeDefaults(kind));
  const t0 = c ? c.start : S.time, dur = c ? c.dur : 5;
  const devT = c ? freeTrackAbove(c) : S.track(S.freeTrack('video', t0, dur, 'V2'));
  const dev = S.baseClip({ trackId: devT.id, type: 'shape', start: t0, dur, shapeProps: sp, name: kind });
  S.p.clips.push(dev);
  if (c && (c.type === 'video' || c.type === 'image')) {
    const sc = G.SCREEN[kind];
    const w = sp.width, h = sp.height;
    const x0 = -w / 2 + w * sc.l, x1 = w / 2 - w * sc.r, y0 = -h / 2 + h * sc.t, y1 = h / 2 - h * sc.b;
    c.transform.pin = { on: true, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] };
    c.fx.border.radius = kind === 'phone' ? 40 : 4;
  } else U.toast('Dica: selecione uma foto/vídeo antes, para ela ir direto para dentro da tela.');
  S.selected.clear(); S.selected.add(dev.id);
  S.emit('clips');
};

APP.TEMPLATES = [
  { id: 'textBehind', name: 'Texto atrás da pessoa', tip: 'O título fica entre o fundo e a pessoa' },
  { id: 'doubleExp', name: 'Dupla exposição', tip: 'Paisagem dentro da silhueta' },
  { id: 'poses', name: 'Três poses em faixas (P&B)', tip: 'Quadros congelados em faixas verticais' },
  { id: 'halftonePoster', name: 'Pôster: rosto em pontinhos atrás', tip: 'Pessoa na frente, rosto gigante em meio-tom atrás' },
  { id: 'brushPortrait', name: 'Retrato P&B com pinceladas', tip: 'Pinceladas laranja e faixa borrada nos olhos' },
  { id: 'torn', name: 'Papel rasgando (abrindo a camada)', tip: 'Papel se abre e revela a pessoa' },
  { id: 'popOut', name: 'Saindo da moldura (post)', tip: 'Pessoa passa por cima da borda da foto' },
  { id: 'phone', name: 'Na tela do celular', tip: 'Foto/vídeo encaixado na tela de um celular' },
  { id: 'cardHand', name: 'Cartão de vidro na mão', tip: 'Cartão de visita brilhante preso na mão' },
  { id: 'neon', name: 'Contorno neon + energia', tip: 'Brilho em volta da pessoa recortada' },
  { id: 'disintegrate', name: 'Desintegrar em partículas', tip: 'A pessoa se desfaz em pedacinhos' },
  { id: 'halfFace', name: 'Metade do rosto em texto', tip: 'Frase grande sobre um lado do rosto' },
  { id: 'smokePoster', name: 'Pôster com fumaça laranja e azul', tip: 'Fumaça colorida dos lados' },
  { id: 'sketchDiag', name: 'Desenho a lápis: antes e depois', tip: 'Metade da imagem vira desenho na diagonal' },
  { id: 'bigEyes', name: 'Olhos grandes', tip: 'Aumenta os olhos com a ferramenta de rosto' },
  { id: 'freezeName', name: 'Congelar e pôr nome na mão', tip: 'Congela o quadro e prende um título na mão' }
];

APP.runTemplate = (id, c) => {
  const W = S.p.settings.width, H = S.p.settings.height;
  if (id === 'textBehind') return APP.personLayer(c);
  if (id === 'poses') return APP.posePanels(c, 3);
  if (id === 'phone') return APP.mockup('phone', c);
  if (id === 'brushPaint') return;
  if (id === 'sketchDiag') {
    if (!needVisual(c)) return;
    S.commit();
    const n = dupAbove(c, { name: 'Desenho' });
    n.fx.sketch = { mode: 'sketch', ink: '#222222', paper: '#f4f1ea', amount: 60 };
    n.mask = { type: 'pen', points: [[W * 0.1, -H / 2 - 50], [W / 2 + 50, -H / 2 - 50], [W / 2 + 50, H / 2 + 50], [-W * 0.1, H / 2 + 50]], feather: 4, invert: false, x: 0, y: 0, w: 1, h: 1, rot: 0 };
    S.emit('clips'); return;
  }
  if (id === 'cardHand' && !needVisual(c)) {
    S.commit();
    const sp = Object.assign(S.defaultShape('glassCard'), G.shapeDefaults('glassCard'));
    const k = S.addGenerated('shape', { shapeProps: sp, name: 'Cartão' }, S.time, 5);
    S.selected.clear(); S.selected.add(k.id); S.emit('clips'); return;
  }
  if (!needVisual(c)) return;
  S.commit();
  AI.init();
  switch (id) {
    case 'doubleExp': {
      const other = S.p.media.find((m) => (m.kind === 'image' || m.kind === 'video') && m.id !== c.mediaId);
      c.seg = Object.assign(S.defaultSeg(), { on: true, fillMediaId: other ? other.id : null, fillMix: 85 });
      const bg = insertTrackBelow(c);
      addOn(bg.id, 'solid', { solidColor: '#ffffff', name: 'Fundo' }, c);
      if (!other) U.toast('Importe uma foto de paisagem e escolha em "Dupla exposição" (aba Rosto e pessoa).');
      break;
    }
    case 'halftonePoster': {
      const bg = insertTrackBelow(c);
      addOn(bg.id, 'solid', { solidColor: '#f2efe8', name: 'Fundo' }, c);
      const big = U.clone(c); big.id = U.uid('c'); big.linkId = null; big.trackId = insertTrackBelow(c).id;
      big.transform.scale = 230; big.transform.opacity = 55; big.fx.halftone = { size: 16, color: '#1a1a1a', bg: '#f2efe8', transparent: true }; big.seg = Object.assign(S.defaultSeg(), { on: true }); big.name = 'Rosto em pontinhos';
      S.p.clips.push(big);
      c.seg = Object.assign(S.defaultSeg(), { on: true });
      const t = APP.addText(c.start, freeTrackAbove(c).id, 'elegant'); t.dur = c.dur; t.transform.x = -W * 0.28; t.transform.y = H * 0.38; t.textProps.size = 80;
      break;
    }
    case 'brushPortrait': {
      c.color.look = 'bw'; c.color.contrast = 25;
      const strokeT = freeTrackAbove(c);
      const b1 = addOn(strokeT.id, 'shape', { shapeProps: Object.assign(S.defaultShape('brush'), G.shapeDefaults('brush')), name: 'Pincelada' }, c);
      b1.transform.x = W * 0.12; b1.transform.y = H * 0.25; b1.transform.rotation = -12; b1.transform.blend = 'multiply';
      const band = dupAbove(c, { name: 'Faixa nos olhos' });
      band.fx.blur = 28; band.mask = { type: 'rect', x: 0, y: -H * 0.12, w: W * 0.6, h: H * 0.1, rot: -3, feather: 10, invert: false, points: [] };
      U.toast('Ajuste a faixa nos olhos em Controles > Máscara.');
      break;
    }
    case 'torn': {
      c.seg = Object.assign(S.defaultSeg(), { on: true });
      const bg = insertTrackBelow(c);
      addOn(bg.id, 'overlay', { ov: FX2.defaults('torn'), name: 'Papel rasgando' }, c);
      const bg2 = insertTrackBelow(S.p.clips.find((x) => x.trackId === bg.id));
      const back = U.clone(c); back.id = U.uid('c'); back.linkId = null; back.trackId = bg2.id; back.seg = S.defaultSeg(); back.name = 'Fundo de trás'; back.color.look = 'warm';
      S.p.clips.push(back);
      break;
    }
    case 'popOut': {
      const bgT = insertTrackBelow(c);
      addOn(bgT.id, 'solid', { solidColor: '#8a5a3c', name: 'Fundo' }, c);
      c.mask = { type: 'rect', x: 0, y: H * 0.04, w: W * 0.5, h: H * 0.72, rot: 0, feather: 0, invert: false, points: [] };
      c.fx.border = { width: 0, color: '#ffffff', radius: 0 };
      const frameT = freeTrackAbove(c);
      const fr = addOn(frameT.id, 'shape', { shapeProps: Object.assign(S.defaultShape('rect'), { width: W * 0.5 + 24, height: H * 0.72 + 24, color: 'rgba(0,0,0,0)', stroke: 14, strokeColor: '#ffffff' }), name: 'Moldura' }, c);
      fr.transform.y = H * 0.04;
      const person = dupAbove(Object.assign({}, c, { trackId: frameT.id }), { name: 'Pessoa saindo' });
      person.mask = { type: 'rect', x: 0, y: H * 0.04, w: W * 0.5, h: H * 0.72, rot: 0, feather: 0, invert: true, points: [] };
      person.seg = Object.assign(S.defaultSeg(), { on: true });
      U.toast('A parte da pessoa fora da moldura fica por cima. Ajuste o tamanho da moldura em Máscara.');
      break;
    }
    case 'cardHand': {
      const sp = Object.assign(S.defaultShape('glassCard'), G.shapeDefaults('glassCard'));
      const k = addOn(freeTrackAbove(c).id, 'shape', { shapeProps: sp, name: 'Cartão na mão' }, c);
      k.attach = { on: true, clipId: c.id, target: 'hand', offX: 0, offY: -260 };
      k.transform.scale = 70; k.transform.tiltY = -18; k.transform.tiltX = 8;
      k.transIn = { type: 'zoom', dur: 0.6 };
      k.fx.shadow = { on: true, dist: 16, blur: 22, opacity: 45 };
      S.selected.clear(); S.selected.add(k.id);
      U.toast('Edite nome, contatos e cores do cartão em Controles.');
      break;
    }
    case 'neon': c.seg = Object.assign(S.defaultSeg(), { on: true, outline: true, outlineColor: '#00e5ff', outlineWidth: 8, outlineGlow: 70, aura: true, auraColor: '#b388ff', auraAmount: 60 }); {
      const bg = insertTrackBelow(c); addOn(bg.id, 'overlay', { ov: FX2.defaults('bokehCity'), name: 'Cidade desfocada' }, c);
    } break;
    case 'disintegrate': {
      c.seg = Object.assign(S.defaultSeg(), { on: true, disAngle: -15, disDist: 500, disSize: 7 });
      const back = U.clone(c); back.id = U.uid('c'); back.linkId = null; back.trackId = insertTrackBelow(c).id; back.seg = Object.assign(S.defaultSeg(), { on: true, invert: true, bgBlur: 0 }); back.name = 'Fundo';
      S.p.clips.push(back);
      const a = Math.min(1, c.dur * 0.3), b = Math.min(c.dur, c.dur * 0.9);
      c.keys['seg.dis'] = [[a, 0], [b, 1]];
      U.toast('O efeito está animado com quadros-chave em Rosto e pessoa > Desintegrar.');
      break;
    }
    case 'halfFace': {
      c.color.look = 'bw';
      const t = APP.addText(c.start, freeTrackAbove(c).id, 'poster');
      t.dur = c.dur; t.textProps.text = 'SUA\nFRASE\nAQUI'; t.textProps.color = '#ffffff'; t.textProps.size = 220; t.textProps.lineHeight = 0.9;
      t.transform.x = W * 0.18;
      t.mask = { type: 'rect', x: W * 0.25, y: 0, w: W * 0.5, h: H, rot: 0, feather: 30, invert: false, points: [] };
      t.transform.blend = 'overlay';
      break;
    }
    case 'smokePoster': {
      c.seg = Object.assign(S.defaultSeg(), { on: true }); c.color.look = 'noir';
      const bg = insertTrackBelow(c);
      addOn(bg.id, 'overlay', { ov: FX2.defaults('smokeFire'), name: 'Fumaça' }, c);
      const t = APP.addText(c.start, freeTrackAbove(c).id, 'poster'); t.dur = c.dur; t.transform.y = H * 0.36;
      break;
    }
    case 'bigEyes': c.face = Object.assign(S.defaultFace(), { on: true, eyeSize: 45, smooth: 30, texture: 40 }); break;
    case 'freezeName': {
      APP.freezeFrame(c, S.time, 3);
      const f = S.firstSel();
      const t = APP.addText(f.start, freeTrackAbove(f).id, 'stroke');
      t.dur = f.dur; t.textProps.text = 'NOME';
      t.attach = { on: true, clipId: f.id, target: 'hand', offX: 0, offY: -120 };
      t.transIn = { type: 'zoom', dur: 0.5 };
      S.selected.clear(); S.selected.add(t.id);
      break;
    }
  }
  S.emit('clips');
};

// ---------- início ----------
APP.booting = true;
APP.boot = async () => {
  setTimeout(() => { APP.booting = false; }, 4000);
  await G.loadFonts();
  LIB.render(); INS.render(); TL.render(); APP.fitView();
  requestAnimationFrame(frame);
  AI.init().then(() => {
    U.$('#aiStatus').textContent = AI.ready ? `IA local pronta (${AI.delegate === 'GPU' ? 'placa de vídeo' : 'processador'})` : 'IA indisponível';
    APP.dirtyFrame = true;
    if (INS.tab === 'face') INS.render();
  });
  if (APP.updateGpuStatus) APP.updateGpuStatus();
  // recuperação automática
  const auto = U.path.join(U.USER_DATA, 'autosave.furax');
  setInterval(() => { if (S.dirty && S.p.clips.length) { try { APP.flushPaint(); U.fs.writeFileSync(auto, JSON.stringify(S.p)); } catch (e) {} } }, 60000);
  const args = U.ipc.sendSync('startup-file');
  if (process.env.FURAX_ROOM) setTimeout(() => CR.show(), 6000);
  if (process.env.FURAX_DLG) setTimeout(() => { try { eval(process.env.FURAX_DLG); } catch (e) { console.error(e); } }, 5000);
  if (process.env.FURAX_DEBUG) setInterval(() => { for (const [k, e] of R.els) console.warn('DBG', k, e.readyState, e.videoWidth, e.currentTime.toFixed(2), e.error && e.error.code); }, 4000);
  if (args) { if (/\.furax$/i.test(args)) APP.openFile(args); else APP.openAny(args); if (process.env.FURAX_T) { APP.seek(+process.env.FURAX_T); S.selected.add(process.env.FURAX_SEL || 'c1'); if (process.env.FURAX_WS) U.$(`.ws[data-ws="${process.env.FURAX_WS}"]`).click(); S.emit('selection'); if (process.env.FURAX_TAB) INS.show(process.env.FURAX_TAB); } }
  else if (window.WEL) WEL.show('home'); else APP.settingsDialog(true);
  U.ipc.send('app-ready');
};
window.__furaxReady.then(() => APP.boot());
