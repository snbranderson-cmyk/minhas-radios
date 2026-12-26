// Furax Studio - estabilizar, reenquadrar com IA e LUTs
'use strict';

// ---------- estabilizar (vidstab) ----------
APP.stabilize = async (c) => {
  if (!c || c.type !== 'video') { U.toast('Selecione um clipe de vídeo.'); return; }
  const m = S.media(c.mediaId); if (!m) return;
  const lvl = U.el('select', {}, U.el('option', { value: '12' }, 'Leve'), U.el('option', { value: '30' }, 'Média'), U.el('option', { value: '60' }, 'Forte'));
  lvl.value = '30';
  const crop = U.el('select', {}, U.el('option', { value: '1' }, 'Aproximar para esconder bordas'), U.el('option', { value: '0' }, 'Manter tamanho (bordas pretas)'));
  UI.modal('Estabilizar vídeo', U.el('div', { class: 'grid2' }, U.el('label', { class: 'field' }, U.el('span', {}, 'Força'), lvl), U.el('label', { class: 'field' }, U.el('span', {}, 'Bordas'), crop)), [
    { label: 'Cancelar' },
    { label: 'Estabilizar', primary: true, fn: async () => {
      const key = U.hash(m.path + lvl.value + crop.value);
      const out = U.path.join(U.CACHE_DIR, 'stab_' + key + '.mp4');
      const fin = () => {
        let sm = S.p.media.find((x) => x.path === out);
        if (!sm) { sm = Object.assign({}, m, { id: U.uid('m'), path: out, name: m.name.replace(/\.[^.]+$/, '') + ' (estabilizado).mp4', proxy: null, eproxy: null, canPlay: true }); S.p.media.push(sm); }
        S.commit(); c.stab = { on: true, orig: m.id, level: +lvl.value }; c.mediaId = sm.id; S.emit('clips'); S.emit('media');
        U.toast('Vídeo estabilizado.');
      };
      if (U.exists(out)) return fin();
      m.status = 'Estabilizando 0%'; S.emit('media');
      U.toast('Estabilizando… o vídeo continua editável enquanto isso.');
      const hw = CFG.get('hwDecode') !== 'off' ? ['-hwaccel', 'auto'] : [];
      const prog = (base) => (t) => { m.status = 'Estabilizando ' + Math.round(base + 50 * t / Math.max(0.1, m.duration)) + '%'; S.emit('media'); };
      const r1 = await U.ffmpeg(['-y', ...hw, '-i', m.path, '-vf', 'vidstabdetect=shakiness=6:accuracy=15:result=furax.trf', '-f', 'null', '-'], { cwd: U.CACHE_DIR, onProgress: prog(0) });
      if (r1.code !== 0) { m.status = ''; S.emit('media'); U.toast('Não consegui analisar o tremor do vídeo.', 'err'); return; }
      const r2 = await U.ffmpeg(['-y', ...hw, '-i', m.path, '-vf', `vidstabtransform=input=furax.trf:smoothing=${lvl.value}:optzoom=${crop.value === '1' ? 1 : 0}:interpol=bicubic,unsharp=5:5:0.6:3:3:0.3`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out], { cwd: U.CACHE_DIR, onProgress: prog(50) });
      m.status = ''; S.emit('media');
      if (r2.code !== 0) { U.toast('A estabilização falhou.', 'err'); return; }
      MEDIA.analyze && (await MEDIA.canPlay({ kind: 'video', path: out }));
      fin();
    } }], { width: '460px' });
};
INS.hooks.push((c) => {
  if (c.type !== 'video') return null;
  const kids = [UI.button(c.stab && c.stab.on ? 'Estabilizar de novo…' : 'Estabilizar vídeo…', () => APP.stabilize(c), 'small'), UI.button('Reenquadrar com IA…', () => APP.autoReframe(), 'small')];
  if (c.stab && c.stab.on) kids.push(UI.button('Tirar estabilização', () => { S.commit(); c.mediaId = c.stab.orig; c.stab = null; S.emit('clips'); INS.render(); }, 'small'));
  return UI.section('Estabilizar e reenquadrar', [U.el('div', { class: 'btnrow' }, kids)]);
});

// ---------- reenquadrar com IA (cria uma sequência no formato novo seguindo a pessoa) ----------
APP.autoReframe = () => {
  const fmt = U.el('select', {}, [['1080x1920', 'Vertical 9:16 (Reels, TikTok, Shorts)'], ['1080x1350', 'Retrato 4:5 (feed)'], ['1080x1080', 'Quadrado 1:1'], ['1920x1080', 'Horizontal 16:9']].map(([v, l]) => U.el('option', { value: v }, l)));
  const speed = U.el('select', {}, U.el('option', { value: 'slow' }, 'Movimento suave'), U.el('option', { value: 'fast' }, 'Segue mais rápido'));
  UI.modal('Reenquadrar com IA', U.el('div', {}, U.el('p', { class: 'hint' }, 'Cria uma cópia da sequência no formato novo. A IA acha o rosto ou a pessoa em cada trecho e move o vídeo para ela ficar no meio.'),
    U.el('div', { class: 'grid2' }, U.el('label', { class: 'field' }, U.el('span', {}, 'Formato'), fmt), U.el('label', { class: 'field' }, U.el('span', {}, 'Acompanhar'), speed))), [
    { label: 'Cancelar' },
    { label: 'Reenquadrar', primary: true, fn: () => APP.doReframe(fmt.value, speed.value) }], { width: '520px' });
};
APP.doReframe = async (size, speed) => {
  if (!AI.ready) { U.toast('A IA ainda está carregando. Tente de novo em alguns segundos.'); return; }
  const [W, H] = size.split('x').map(Number);
  const cur = S.curSeq();
  const tracks = U.clone(cur.tracks);
  const idMap = new Map();
  const clips = U.clone(cur.clips).map((c) => { const n = U.uid('c'); idMap.set(c.id, n); c.id = n; return c; });
  for (const c of clips) if (c.linkId) c.linkId = idMap.get(c.linkId) || null;
  const settings = Object.assign({}, cur.settings, { width: W, height: H });
  const q = S.makeSeq((S.p.seqName || 'Sequência') + ` (${W}x${H})`, settings, tracks, clips);
  S.p.seqs.push(q);
  const vids = clips.filter((c) => c.type === 'video' || c.type === 'image');
  const el = document.createElement('video'); el.muted = true; el.crossOrigin = 'anonymous';
  let done = 0;
  U.$('#statusMsg').textContent = 'Reenquadrando…';
  for (const c of vids) {
    const m = S.media(c.mediaId); if (!m || !m.width) continue;
    const sw = m.width, sh = m.height;
    const contain = Math.min(W / sw, H / sh), cover = Math.max(W / sw, H / sh);
    c.transform.scale = Math.round(cover / contain * 1000) / 10;
    const maxX = Math.max(0, (sw * cover - W) / 2), maxY = Math.max(0, (sh * cover - H) / 2);
    const pts = [];
    const step = Math.max(0.25, Math.min(1, c.dur / 40));
    const src = c.type === 'image' ? Object.assign(new Image(), { src: U.fileUrl(m.path) }) : el;
    if (c.type === 'video') { el.src = U.fileUrl(m.eproxy && U.exists(m.eproxy) ? m.eproxy : m.path); await waitEvt(el, 'loadeddata', 10000); }
    else await waitEvt(src, 'load', 8000);
    for (let tl = 0; tl <= c.dur + 1e-3; tl += step) {
      if (c.type === 'video') { el.currentTime = c.in + tl * (c.speed || 1); await waitEvt(el, 'seeked', 4000); }
      let cx = null, cy = null;
      const f = AI.detectFaces(src, 'rf' + c.id + tl);
      if (f && f.length) { let best = f[0], bs = 0; for (const lm of f) { const xs = lm.map((p) => p.x); const s2 = Math.max(...xs) - Math.min(...xs); if (s2 > bs) { bs = s2; best = lm; } } cx = best.reduce((a, p) => a + p.x, 0) / best.length; cy = best.reduce((a, p) => a + p.y, 0) / best.length; }
      else {
        const sg = AI.segment(src, 'rs' + c.id + tl);
        if (sg) { let sx = 0, sy = 0, n = 0; for (let y = 0; y < sg.h; y += 4) for (let x = 0; x < sg.w; x += 4) { const v = sg.data[y * sg.w + x]; if (v > 128) { sx += x; sy += y; n++; } } if (n > 20) { cx = sx / n / sg.w; cy = sy / n / sg.h; } }
      }
      pts.push([tl, cx, cy]);
      if (c.type === 'image') break;
    }
    // preenche buracos e suaviza
    let lastX = 0.5, lastY = 0.4;
    for (const p of pts) { if (p[1] == null) { p[1] = lastX; p[2] = lastY; } lastX = p[1]; lastY = p[2]; }
    const k = speed === 'fast' ? 0.6 : 0.3;
    for (let i = 1; i < pts.length; i++) { pts[i][1] = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k; pts[i][2] = pts[i - 1][2] + (pts[i][2] - pts[i - 1][2]) * k; }
    const toX = (fx) => U.clamp((0.5 - fx) * sw * cover, -maxX, maxX), toY = (fy) => U.clamp((0.45 - fy) * sh * cover, -maxY, maxY);
    if (pts.length === 1 || c.type === 'image') { c.transform.x = Math.round(toX(pts[0][1])); c.transform.y = Math.round(toY(pts[0][2])); delete c.keys['transform.x']; delete c.keys['transform.y']; }
    else {
      c.keys['transform.x'] = pts.map((p) => [p[0], Math.round(toX(p[1])), 'ease']);
      if (maxY > 1) c.keys['transform.y'] = pts.map((p) => [p[0], Math.round(toY(p[2])), 'ease']);
    }
    done++;
    U.$('#statusMsg').textContent = `Reenquadrando ${done} de ${vids.length}…`;
  }
  el.removeAttribute('src');
  U.$('#statusMsg').textContent = 'Pronto';
  S.switchSeq(q.id); APP.fitView();
  U.toast(`Sequência ${W}x${H} criada. Confira e ajuste a posição onde quiser.`);
};

// ---------- LUTs (.cube) ----------
APP.parseCube = G.parseCube;
APP.importLut = async (c) => {
  const r = await U.ipc.invoke('open-dialog', { title: 'Escolher LUT', properties: ['openFile'], filters: [{ name: 'LUT 3D', extensions: ['cube'] }] });
  if (r.canceled || !r.filePaths[0]) return;
  const f = r.filePaths[0];
  const lut = APP.parseCube(U.fs.readFileSync(f, 'utf8'));
  if (!lut) { U.toast('Esse arquivo .cube não é uma LUT 3D válida.', 'err'); return; }
  const dir = U.path.join(U.USER_DATA, 'luts'); try { U.fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
  const dst = U.path.join(dir, U.path.basename(f));
  try { U.fs.copyFileSync(f, dst); } catch (e) {}
  const targets = c ? [c] : S.selClips().filter(S.isVisual);
  S.commit();
  for (const x of targets) x.lut = { path: dst, amount: 100 };
  UI.changed('clip'); INS.render();
  U.toast(targets.length ? 'LUT aplicada.' : 'LUT guardada. Selecione um clipe e escolha na lista de LUTs.');
};
APP.lutList = () => { const dir = U.path.join(U.USER_DATA, 'luts'); try { return U.fs.readdirSync(dir).filter((f) => /\.cube$/i.test(f)).map((f) => U.path.join(dir, f)); } catch (e) { return []; } };
INS.hooks.push((c) => {
  if (!S.isVisual(c) || c.type === 'audio') return null;
  const list = APP.lutList();
  const sel = U.el('select', {}, U.el('option', { value: '' }, 'Nenhuma'), list.map((p) => U.el('option', { value: p }, U.path.basename(p))));
  sel.value = c.lut && c.lut.path ? c.lut.path : '';
  sel.onchange = () => { S.commit(); c.lut = sel.value ? { path: sel.value, amount: (c.lut && c.lut.amount) || 100 } : null; UI.changed('clip'); INS.render(); };
  const kids = [U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, 'LUT'), sel), U.el('div', { class: 'btnrow' }, UI.button('Importar LUT (.cube)…', () => APP.importLut(c), 'small'))];
  if (c.lut && c.lut.path) kids.splice(1, 0, UI.slider(c, 'lut.amount', { label: 'Intensidade %', min: 0, max: 100, def: 100 }));
  return UI.section('LUT de cor', kids);
});
Object.assign(APP.ext, {
  stabilize: (sel) => APP.stabilize(sel.find((c) => c.type === 'video')),
  autoReframe: () => APP.autoReframe(),
  importLut: () => APP.importLut(null)
});
