// Furax Studio - render de prévia da linha do tempo (barras vermelha, amarela e verde)
'use strict';

const RC = { segs: [], media: new Map(), useRenders: true, files: {}, busy: false };
window.RC = RC;
RC.dir = U.path.join(U.USER_DATA, 'render');
try { U.fs.mkdirSync(RC.dir, { recursive: true }); } catch (e) {}

const DEF_COLOR = JSON.stringify(S.defaultColor()), DEF_FX = JSON.stringify(S.defaultFx()), DEF_TR = JSON.stringify(S.defaultTransform());
// quanto pesa um clipe para tocar ao vivo
function weight(c) {
  let w = 0;
  if (c.type === 'model3d') w += 3;
  if ((c.face && c.face.on) || (c.seg && c.seg.on) || (c.attach && c.attach.on)) w += 3;
  if (c.type === 'nest' || c.type === 'multicam') w += 2;
  if (c.type === 'overlay') w += 1;
  if (c.speed && c.speed !== 1 && c.type === 'video') w += 1;
  if (JSON.stringify(c.fx) !== DEF_FX) w += (c.fx.blur || c.fx.glow || c.fx.sharpen) ? 2 : 1;
  if (JSON.stringify(c.color) !== DEF_COLOR) w += 1;
  if (JSON.stringify(c.transform) !== DEF_TR) w += 0.5;
  if (c.transIn && c.transIn.type !== 'none') w += 1;
  if (c.transOut && c.transOut.type !== 'none') w += 1;
  if (c.mask && c.mask.type !== 'none') w += 1;
  if (c.keys && Object.keys(c.keys).length) w += 0.5;
  if (c.lut && c.lut.path) w += 1;
  if (c.stab && c.stab.on) w += 1;
  return w;
}

RC.key = (sg, clips) => {
  const P = S.p;
  const used = new Set(clips.map((c) => c.mediaId).filter(Boolean));
  const media = P.media.filter((m) => used.has(m.id)).map((m) => { let mt = 0; try { mt = U.fs.statSync(m.path).mtimeMs; } catch (e) {} return [m.id, m.path, mt]; });
  const tracks = P.tracks.filter((t) => t.kind === 'video').map((t) => [t.id, t.hidden]);
  return U.hash(JSON.stringify([sg.start, sg.end, P.settings, tracks, clips.map((c) => Object.assign({}, c, { name: '' })), media, P.sequences ? P.sequences.length : 0]));
};

RC.compute = () => {
  const P = S.p;
  const vis = P.clips.filter((c) => S.isVisual(c) || c.type === 'nest' || c.type === 'multicam');
  const pts = new Set([0]);
  for (const c of vis) { pts.add(+c.start.toFixed(4)); pts.add(+(c.start + c.dur).toFixed(4)); }
  const arr = Array.from(pts).sort((a, b) => a - b);
  const segs = [];
  for (let i = 0; i < arr.length - 1; i++) {
    const a = arr[i], b = arr[i + 1];
    if (b - a < 1e-3) continue;
    const mid = (a + b) / 2;
    const clips = vis.filter((c) => mid >= c.start && mid < c.start + c.dur && !(S.track(c.trackId) || {}).hidden);
    if (!clips.length) continue;
    const w = clips.reduce((s, c) => s + weight(c), 0) + Math.max(0, clips.length - 1) * 0.7;
    const sg = { start: a, end: b, clips };
    sg.key = RC.key(sg, clips);
    sg.file = U.path.join(RC.dir, sg.key + '.mp4');
    sg.done = U.exists(sg.file);
    sg.status = sg.done ? 'done' : w >= 3 ? 'heavy' : w >= 1 ? 'light' : null;
    segs.push(sg);
  }
  RC.segs = segs;
  RC.media.clear();
  for (const sg of segs) if (sg.done) RC.media.set('__rc_' + sg.key, { id: '__rc_' + sg.key, path: sg.file, kind: 'video', canPlay: true, duration: sg.end - sg.start });
  if (window.TL && TL.drawRuler) TL.drawRuler();
};
let rcT = null;
S.on(() => { clearTimeout(rcT); rcT = setTimeout(RC.compute, 250); });

RC.clipAt = (t) => {
  for (const sg of RC.segs) {
    if (t >= sg.start && t < sg.end) {
      if (!sg.done) return null;
      if (!sg.clip) sg.clip = S.baseClip({ id: 'rc' + sg.key, type: 'video', mediaId: '__rc_' + sg.key, start: sg.start, in: 0, dur: sg.end - sg.start, trackId: '__rc' });
      return sg.clip;
    }
  }
  return null;
};

// manda os trechos para renderizar na Central de exportação (usa a placa de vídeo)
RC.render = (mode) => {
  RC.compute();
  let a = 0, b = S.duration();
  if (mode !== 'all' && (S.p.inPoint != null || S.p.outPoint != null)) { a = S.p.inPoint ?? 0; b = S.p.outPoint ?? S.duration(); }
  const todo = RC.segs.filter((sg) => sg.end > a && sg.start < b && !sg.done && (mode !== 'effects' || sg.status === 'heavy' || sg.status === 'light'));
  if (!todo.length) { U.toast('Nada para renderizar aqui: o trecho já está verde.'); return; }
  APP.flushPaint && APP.flushPaint();
  const P = JSON.parse(JSON.stringify(S.p));
  P.captionsOn = false;
  U.ipc.send('enc-job', { kind: 'preview', project: P, segs: todo.map((sg) => ({ start: sg.start, end: sg.end, out: sg.file })), title: `Render da linha do tempo (${todo.length} ${todo.length === 1 ? 'trecho' : 'trechos'})`, autostart: true, enc: CFG.get('renderEnc') || 'auto', q: CFG.get('renderQ') || 18 });
  U.toast(`Renderizando ${todo.length} ${todo.length === 1 ? 'trecho' : 'trechos'} com a placa de vídeo…`);
  U.$('#statusMsg').textContent = 'Renderizando…';
};
U.ipc.on('render-progress', (e, d) => {
  U.$('#statusMsg').textContent = d.done ? 'Render pronto' : `Renderizando ${Math.round(d.progress * 100)}%`;
  if (d.file || d.done) { RC.compute(); APP.dirtyFrame = true; }
});

RC.deleteAll = () => {
  let n = 0;
  try { for (const f of U.fs.readdirSync(RC.dir)) { try { U.fs.unlinkSync(U.path.join(RC.dir, f)); n++; } catch (e) {} } } catch (e) {}
  RC.compute(); APP.dirtyFrame = true;
  U.toast(n ? `${n} arquivos de render apagados.` : 'Não havia arquivos de render.');
};

Object.assign(APP.ext, {
  renderEffects: () => RC.render('effects'),
  renderInOut: () => RC.render('inout'),
  renderAll: () => RC.render('all'),
  deleteRenders: () => RC.deleteAll()
});
setTimeout(RC.compute, 1200);
