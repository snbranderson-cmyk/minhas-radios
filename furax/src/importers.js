// Furax Studio - abrir projetos de outros editores: Premiere (.prproj), XML (Final Cut 7 / Premiere) e EDL
'use strict';

const IMP = {};
window.IMP = IMP;
const TICKS = 254016000000; // tiques do Premiere por segundo

// acha a mídia: caminho original, mesma pasta do projeto, ou subpastas
IMP.locate = (p, baseDir) => {
  if (!p) return null;
  if (U.exists(p)) return p;
  const name = p.split(/[\\/]/).pop();
  const tries = [U.path.join(baseDir, name)];
  for (const t of tries) if (U.exists(t)) return t;
  const walk = (dir, depth) => {
    if (depth > 3) return null;
    let ents = []; try { ents = U.fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return null; }
    for (const e of ents) if (e.isFile() && e.name.toLowerCase() === name.toLowerCase()) return U.path.join(dir, e.name);
    for (const e of ents) if (e.isDirectory() && !e.name.startsWith('.')) { const r = walk(U.path.join(dir, e.name), depth + 1); if (r) return r; }
    return null;
  };
  return walk(baseDir, 0);
};

// monta o projeto do Furax a partir de uma lista neutra de sequências
// seqs: [{ name, width, height, fps, tracks: [{ kind, items: [{ path, start, end, in }] }] }]
IMP.build = async (seqs, srcFile) => {
  if (!seqs.length) throw new Error('não achei nenhuma sequência nesse arquivo');
  const baseDir = U.path.dirname(srcFile);
  S.p = S.newProject();
  S.p.name = U.path.basename(srcFile).replace(/\.[^.]+$/, '');
  S.file = null; S.selected.clear(); S.undoStack = []; S.redoStack = [];
  const missing = new Set(), mediaOf = new Map();
  const allPaths = new Set();
  for (const q of seqs) for (const t of q.tracks) for (const it of t.items) allPaths.add(it.path);
  const found = [];
  for (const p of allPaths) { const f = IMP.locate(p, baseDir); if (f) { mediaOf.set(p, f); found.push(f); } else missing.add(p); }
  const added = await MEDIA.importFiles(Array.from(new Set(found)));
  const byPath = new Map(added.filter((m) => m && m.path).map((m) => [m.path, m]));
  const built = [];
  for (const q of seqs) {
    const tracks = [], clips = [];
    let v = 0, a = 0;
    for (const t of q.tracks) {
      const id = t.kind === 'video' ? 'V' + (++v) : 'A' + (++a);
      tracks.push(t.kind === 'video' ? { id, kind: 'video', name: id, hidden: false, locked: false } : { id, kind: 'audio', name: id, muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() });
      for (const it of t.items) {
        const f = mediaOf.get(it.path); const m = f && byPath.get(f);
        if (!m || it.end - it.start < 0.01) continue;
        const kind = t.kind === 'audio' ? 'audio' : (m.kind === 'image' ? 'image' : 'video');
        clips.push(S.baseClip({ type: kind, mediaId: m.id, trackId: id, start: it.start, dur: it.end - it.start, in: Math.max(0, it.in || 0), speed: it.speed || 1, name: it.name || m.name }));
      }
    }
    while (v < 3) { const id = 'V' + (++v); tracks.unshift({ id, kind: 'video', name: id, hidden: false, locked: false }); }
    while (a < 2) { const id = 'A' + (++a); tracks.push({ id, kind: 'audio', name: id, muted: false, solo: false, locked: false, volume: 0, pan: S.defaultPan() }); }
    const vt = tracks.filter((t) => t.kind === 'video').sort((x, y) => +x.id.slice(1) - +y.id.slice(1));
    const at = tracks.filter((t) => t.kind === 'audio').sort((x, y) => +x.id.slice(1) - +y.id.slice(1));
    built.push(S.makeSeq(q.name || 'Sequência', { width: q.width || 1920, height: q.height || 1080, fps: q.fps || 30, bg: '#000000' }, vt.concat(at), clips));
  }
  // a primeira sequência fica ativa
  const first = built[0];
  for (const k of S.SEQ_FIELDS) S.p[k] = first[k] ?? S.p[k];
  S.p.seqId = first.id; S.p.seqName = first.name;
  S.p.seqs = built.slice(1);
  S.dirty = true;
  S.emit('all'); APP.fitView();
  const n = built.reduce((s2, q) => s2 + q.clips.length, 0);
  let msg = `Importado: ${built.length} ${built.length === 1 ? 'sequência' : 'sequências'} e ${n} cortes.`;
  if (missing.size) msg += ` ${missing.size} ${missing.size === 1 ? 'arquivo de mídia não foi achado' : 'arquivos de mídia não foram achados'}.`;
  U.toast(msg);
  if (missing.size) UI.alert('Mídias não encontradas', 'Coloque estes arquivos na mesma pasta do projeto e abra de novo:<br><br>' + Array.from(missing).slice(0, 20).map((p) => U.path.basename(p)).join('<br>'));
  return built;
};

// ---------- Premiere (.prproj = XML compactado) ----------
IMP.prproj = (file) => {
  let buf = U.fs.readFileSync(file);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = require('zlib').gunzipSync(buf);
  const doc = new DOMParser().parseFromString(buf.toString('utf8'), 'application/xml');
  const byId = new Map(), byUid = new Map();
  for (const el of doc.getElementsByTagName('*')) {
    const id = el.getAttribute('ObjectID'), uid = el.getAttribute('ObjectUID');
    if (id && el.parentNode === doc.documentElement) byId.set(id, el);
    if (uid && el.parentNode === doc.documentElement) byUid.set(uid, el);
  }
  const ref = (el, tag) => { // segue o primeiro <tag ObjectRef|ObjectURef>
    if (!el) return null;
    for (const c of el.getElementsByTagName(tag)) { const r = c.getAttribute('ObjectRef'), u = c.getAttribute('ObjectURef'); if (r && byId.has(r)) return byId.get(r); if (u && byUid.has(u)) return byUid.get(u); }
    return null;
  };
  const refs = (el, tag) => { const out = []; if (!el) return out; for (const c of el.getElementsByTagName(tag)) { const r = c.getAttribute('ObjectRef'), u = c.getAttribute('ObjectURef'); const t = (r && byId.get(r)) || (u && byUid.get(u)); if (t) out.push(t); } return out; };
  const txt = (el, tag) => { if (!el) return null; const c = el.getElementsByTagName(tag)[0]; return c ? c.textContent.trim() : null; };
  const seqs = [];
  for (const sq of byUid.values()) {
    if (sq.tagName !== 'Sequence') continue;
    const name = txt(sq, 'Name') || 'Sequência';
    const groups = refs(sq, 'Second');
    const q = { name, tracks: [], width: 0, height: 0, fps: 0 };
    for (const g of groups) {
      const isV = g.tagName === 'VideoTrackGroup', isA = g.tagName === 'AudioTrackGroup';
      if (!isV && !isA) continue;
      if (isV) {
        const fr = txt(g, 'FrameRate'); if (fr && +fr > 0) q.fps = Math.round(TICKS / +fr * 1000) / 1000;
        const rect = txt(g, 'FrameRect'); if (rect) { const p = rect.split(',').map(Number); if (p.length === 4) { q.width = p[2]; q.height = p[3]; } }
      }
      for (const tr of refs(g, 'Track')) {
        const items = [];
        for (const ti of refs(tr, 'TrackItem')) {
          const start = +(txt(ti, 'Start') || 0) / TICKS, end = +(txt(ti, 'End') || 0) / TICKS;
          const sub = ref(ti, 'SubClip'); const clip = ref(sub, 'Clip');
          const inP = +(txt(clip, 'InPoint') || 0) / TICKS;
          const src = ref(clip, 'Source'); const media = ref(src, 'Media');
          const path = txt(media, 'ActualMediaFilePath') || txt(media, 'FilePath');
          const speed = +(txt(clip, 'PlaybackSpeed') || 1) || 1;
          if (path && end > start) items.push({ path, start, end, in: inP, speed: Math.abs(speed), name: txt(sub, 'Name') });
        }
        q.tracks.push({ kind: isV ? 'video' : 'audio', items });
      }
    }
    if (q.tracks.some((t) => t.items.length)) seqs.push(q);
  }
  return seqs;
};

// ---------- XML do Final Cut 7 / Premiere (xmeml) ----------
IMP.xmeml = (file) => {
  const doc = new DOMParser().parseFromString(U.fs.readFileSync(file, 'utf8'), 'application/xml');
  if (!doc.getElementsByTagName('xmeml').length) throw new Error(doc.getElementsByTagName('fcpxml').length ? 'XML do Final Cut X (FCPXML) ainda não é aceito; exporte como "Final Cut Pro XML" (versão 7)' : 'esse XML não é de projeto de vídeo');
  const kid = (el, tag) => { if (!el) return null; for (const c of el.children) if (c.tagName === tag) return c; return null; };
  const kidTxt = (el, tag) => { const c = kid(el, tag); return c ? c.textContent.trim() : null; };
  const files = new Map();
  for (const f of doc.getElementsByTagName('file')) {
    const id = f.getAttribute('id'); const url = kidTxt(f, 'pathurl');
    if (id && url) files.set(id, decodeURIComponent(url.replace(/^file:\/\/(localhost)?/i, '')).replace(/^\/([A-Za-z]:)/, '$1'));
  }
  const seqs = [];
  for (const sq of doc.getElementsByTagName('sequence')) {
    const rate = kid(sq, 'rate'); const tb = +kidTxt(rate, 'timebase') || 30; const ntsc = kidTxt(rate, 'ntsc') === 'TRUE';
    const fps = ntsc ? Math.round(tb * 1000 / 1001 * 1000) / 1000 : tb;
    const media = kid(sq, 'media');
    const sc = media && media.getElementsByTagName('samplecharacteristics')[0];
    const q = { name: kidTxt(sq, 'name') || 'Sequência', fps, width: +(sc && kidTxt(sc, 'width')) || 1920, height: +(sc && kidTxt(sc, 'height')) || 1080, tracks: [] };
    for (const kind of ['video', 'audio']) {
      const g = kid(media, kind); if (!g) continue;
      for (const tr of g.children) {
        if (tr.tagName !== 'track') continue;
        const items = [];
        for (const ci of tr.children) {
          if (ci.tagName !== 'clipitem') continue;
          const st = +kidTxt(ci, 'start'), en = +kidTxt(ci, 'end'), inn = +kidTxt(ci, 'in');
          if (!(st >= 0) || !(en > st)) continue;
          const f = kid(ci, 'file'); const path = f && (files.get(f.getAttribute('id')) || (kidTxt(f, 'pathurl') && decodeURIComponent(kidTxt(f, 'pathurl').replace(/^file:\/\/(localhost)?/i, '')).replace(/^\/([A-Za-z]:)/, '$1')));
          if (path) items.push({ path, start: st / tb, end: en / tb, in: inn / tb, name: kidTxt(ci, 'name') });
        }
        q.tracks.push({ kind, items });
      }
    }
    seqs.push(q);
  }
  return seqs;
};

// ---------- EDL (CMX 3600) ----------
IMP.edl = async (file) => {
  const lines = U.fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const fps = 30;
  const tc = (s, rate) => { const p = s.split(/[:;]/).map(Number); return p[0] * 3600 + p[1] * 60 + p[2] + p[3] / rate; };
  const evs = [];
  let cur = null;
  for (const l of lines) {
    const m = /^(\d{3,6})\s+(\S+)\s+(V|A\d*|AA|B|AA\/V|A\/V)\s+C\S*\s+(\d\d[:;]\d\d[:;]\d\d[:;]\d\d)\s+(\d\d[:;]\d\d[:;]\d\d[:;]\d\d)\s+(\d\d[:;]\d\d[:;]\d\d[:;]\d\d)\s+(\d\d[:;]\d\d[:;]\d\d[:;]\d\d)/.exec(l.trim());
    if (m) { cur = { reel: m[2], track: m[3], sIn: m[4], sOut: m[5], rIn: m[6], rOut: m[7], name: null }; evs.push(cur); continue; }
    const n = /^\*\s*FROM CLIP NAME:\s*(.+)$/i.exec(l.trim());
    if (n && cur) cur.name = n[1].trim();
  }
  if (!evs.length) throw new Error('não achei cortes nessa EDL');
  const rate = /DROP|;/.test(lines.join('\n')) ? 29.97 : fps;
  const t0 = Math.min(...evs.map((e) => tc(e.rIn, rate)));
  const vItems = [], aItems = [];
  for (const e of evs) {
    const nm = e.name || e.reel;
    const it = { path: nm, start: tc(e.rIn, rate) - t0, end: tc(e.rOut, rate) - t0, in: tc(e.sIn, rate) - (/^\d+$/.test(e.reel) ? 0 : 0), name: nm };
    if (e.track.includes('V')) vItems.push(it);
    if (e.track.startsWith('A') || e.track === 'B') aItems.push(Object.assign({}, it));
  }
  // a EDL não guarda pastas: pergunta onde estão as mídias se não achar
  const baseDir = U.path.dirname(file);
  if (vItems.concat(aItems).some((i) => !IMP.locate(i.path, baseDir))) {
    const r = await U.ipc.invoke('open-dialog', { title: 'Onde estão os vídeos desta EDL?', properties: ['openDirectory'] });
    if (!r.canceled && r.filePaths[0]) for (const i of vItems.concat(aItems)) { const f = IMP.locate(i.path, r.filePaths[0]); if (f) i.path = f; }
  }
  // tempo de origem: a EDL usa o código de tempo do arquivo; sem ele, usa a diferença do começo
  return [{ name: U.path.basename(file).replace(/\.[^.]+$/, ''), fps: rate, width: 1920, height: 1080, tracks: [{ kind: 'video', items: vItems }, { kind: 'audio', items: aItems }] }];
};

// abre qualquer tipo de projeto
APP.openAny = async (f) => {
  const ext = U.path.extname(f).slice(1).toLowerCase();
  try {
    if (ext === 'furax' || ext === 'json') return APP.openFile(f);
    if (MEDIA.kindOf(f)) { if (window.WEL && WEL.root) WEL.hide(); const added = await MEDIA.importFiles([f]); if (added[0] && added[0].id) { S.commit(); S.addMediaClip(added[0], S.duration()); S.emit('clips'); } return; }
    let seqs;
    if (ext === 'prproj') seqs = IMP.prproj(f);
    else if (ext === 'xml' || ext === 'fcpxml') seqs = IMP.xmeml(f);
    else if (ext === 'edl') seqs = await IMP.edl(f);
    else { U.toast('Esse tipo de arquivo não abre no Furax Studio.'); return; }
    await IMP.build(seqs, f);
  } catch (e) {
    console.error(e);
    UI.alert('Não consegui abrir', `O arquivo <b>${U.path.basename(f)}</b> não abriu: ${String(e.message || e)}.<br><br>Dica: no Premiere, use Arquivo > Exportar > Final Cut Pro XML e abra o .xml aqui.`);
  }
};
Object.assign(APP.ext, { openAny: async () => { const r = await U.ipc.invoke('open-dialog', { title: 'Abrir projeto', properties: ['openFile'], filters: [{ name: 'Projetos (Furax, Premiere, XML, EDL)', extensions: ['furax', 'prproj', 'xml', 'edl'] }] }); if (!r.canceled && r.filePaths[0]) APP.openAny(r.filePaths[0]); } });
