// Furax Studio - legendas automáticas, editor de legendas e edição pela transcrição
'use strict';

const CAP = {};
window.CAP = CAP;
CAP.MODELS = [['onnx-community/whisper-base_timestamped', 'Rápida (baixa ~90 MB na primeira vez)'], ['onnx-community/whisper-small_timestamped', 'Mais precisa (baixa ~300 MB na primeira vez)']];

// mistura o som da sequência em 16 kHz mono
CAP.audioOf = async (range) => {
  const tmp = U.path.join(U.os.tmpdir(), 'furax_stt_' + Date.now() + '.wav');
  const job = Object.assign(EXP.defaults(), { format: 'wav', acodec: 'pcm16', srate: 16000, layout: 'mono', output: tmp });
  const P = JSON.parse(JSON.stringify(S.p));
  const b = EXP.buildArgs(P, job, range, {});
  const r = await U.ffmpeg(b.args);
  if (r.code !== 0 || !U.exists(tmp)) throw new Error('não consegui ler o som da sequência');
  const buf = U.fs.readFileSync(tmp); try { U.fs.unlinkSync(tmp); } catch (e) {}
  let off = 12; while (off < buf.length - 8 && buf.toString('ascii', off, off + 4) !== 'data') off += 8 + buf.readUInt32LE(off + 4);
  const pcm = new Int16Array(buf.buffer.slice(buf.byteOffset + off + 8, buf.byteOffset + buf.length - ((buf.length - off - 8) % 2)));
  const f = new Float32Array(pcm.length); for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768;
  return f;
};

// junta palavras em legendas curtas
CAP.group = (words, maxChars = 42, maxDur = 4.5) => {
  const caps = []; let cur = null;
  for (const w of words) {
    const txt = w.w.trim(); if (!txt) continue;
    const gap = cur ? w.t0 - cur.end : 0;
    if (!cur || (cur.text + ' ' + txt).length > maxChars || w.t1 - cur.start > maxDur || gap > 0.7 || /[.!?]$/.test(cur.text)) {
      cur = { start: w.t0, end: w.t1, text: txt, words: [w] }; caps.push(cur);
    } else { cur.text += ' ' + txt; cur.end = w.t1; cur.words.push(w); }
  }
  for (let i = 0; i < caps.length - 1; i++) caps[i].end = Math.min(Math.max(caps[i].end, caps[i].start + 0.8), caps[i + 1].start);
  return caps;
};

CAP.auto = () => {
  const lang = U.el('select', {}, [['portuguese', 'Português'], ['english', 'Inglês'], ['spanish', 'Espanhol'], ['auto', 'Detectar sozinho']].map(([v, l]) => U.el('option', { value: v }, l)));
  const model = U.el('select', {}, CAP.MODELS.map(([v, l]) => U.el('option', { value: v }, l)));
  model.value = CFG.get('sttModel') || CAP.MODELS[0][0];
  const chars = U.el('input', { type: 'number', value: 42, min: 15, max: 80 });
  const range = U.el('select', {}, U.el('option', { value: 'all' }, 'Sequência inteira'), U.el('option', { value: 'io' }, 'Da entrada à saída'));
  UI.modal('Legendas automáticas', U.el('div', {},
    U.el('p', { class: 'hint', style: { marginTop: 0 } }, 'O Furax Studio escuta a fala da sequência e escreve as legendas. Roda no seu computador (placa de vídeo quando der). Na primeira vez baixa o modelo de voz da internet; depois funciona sem internet.'),
    U.el('div', { class: 'grid2' },
      U.el('label', { class: 'field' }, U.el('span', {}, 'Idioma da fala'), lang),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Qualidade'), model),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Letras por legenda'), chars),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Trecho'), range))), [
    { label: 'Cancelar' },
    { label: 'Criar legendas', primary: true, fn: () => { CFG.set('sttModel', model.value); CFG.set('sttLang', lang.value); CAP.run(lang.value, model.value, +chars.value, range.value); } }], { width: '600px' });
};

// botão da barra de ferramentas: um clique, sem janela (clipe selecionado ou a sequência toda)
CAP.quick = () => {
  const sel = Array.from(S.selected).map(S.clip).filter((c) => c && (c.type === 'video' || c.type === 'audio'));
  const r = sel.length ? { start: Math.min(...sel.map((c) => c.start)), end: Math.max(...sel.map((c) => c.start + c.dur)) } : 'all';
  U.toast(sel.length ? 'Criando legendas do clipe selecionado… o andamento aparece embaixo, à esquerda.' : 'Criando legendas da sequência… o andamento aparece embaixo, à esquerda.');
  CAP.run(CFG.get('sttLang') || 'portuguese', CFG.get('sttModel') || CAP.MODELS[0][0], 42, r);
};

CAP.run = async (lang, model, maxChars, which) => {
  const r = (which && typeof which === 'object') ? which : which === 'io' && (S.p.inPoint != null || S.p.outPoint != null) ? { start: S.p.inPoint ?? 0, end: S.p.outPoint ?? S.duration() } : { start: 0, end: S.duration() };
  if (r.end - r.start < 0.5) { U.toast('A sequência está vazia.'); return; }
  const st = U.$('#statusMsg');
  st.textContent = 'Legendas: lendo o som…';
  let audio;
  try { audio = await CAP.audioOf(r); } catch (e) { U.toast('Erro: ' + e.message, 'err'); return; }
  const wurl = location.href.includes('app.asar/') ? new URL('stt-worker.js', location.href.replace('app.asar/', 'app.asar.unpacked/')).href : 'stt-worker.js';
  const w = new Worker(wurl, { type: 'module' });
  const files = {};
  w.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'progress' && d.p && d.p.file) {
      if (d.p.status === 'progress') files[d.p.file] = d.p.progress || 0;
      const vals = Object.values(files); const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      st.textContent = d.p.status === 'progress' ? `Legendas: baixando o modelo de voz ${Math.round(avg)}%` : 'Legendas: preparando o modelo…';
    } else if (d.type === 'stage') st.textContent = 'Legendas: escutando e escrevendo…';
    else if (d.type === 'error') { w.terminate(); st.textContent = 'Legendas: erro'; U.toast('Não consegui criar as legendas: ' + d.msg + '. Na primeira vez é preciso internet para baixar o modelo de voz.', 'err'); }
    else if (d.type === 'done') {
      w.terminate();
      const chunks = d.out.chunks || [{ text: d.out.text, timestamp: [0, r.end - r.start] }];
      const words = [];
      for (const ch of chunks) {
        const [a, b] = ch.timestamp || [0, 0];
        const parts = ch.text.trim().split(/\s+/);
        if (parts.length === 1) words.push({ t0: r.start + a, t1: r.start + (b ?? a + 0.5), w: parts[0] });
        else parts.forEach((p, i) => { const t0 = a + (((b ?? a + 2) - a) * i) / parts.length, t1 = a + (((b ?? a + 2) - a) * (i + 1)) / parts.length; words.push({ t0: r.start + t0, t1: r.start + t1, w: p }); });
      }
      S.commit();
      const keep = (S.p.captions || []).filter((c) => c.end <= r.start || c.start >= r.end);
      S.p.captions = keep.concat(CAP.group(words, maxChars)).sort((a, b) => a.start - b.start);
      S.p.captionsOn = true;
      st.textContent = 'Legendas prontas';
      S.emit('all'); APP.dirtyFrame = true;
      U.toast(`${S.p.captions.length} legendas criadas. Edite em Sequência > Legendas.`);
      CAP.editor();
    }
  };
  w.onerror = (e) => { st.textContent = 'Legendas: erro'; U.toast('O módulo de fala não abriu: ' + (e.message || 'erro'), 'err'); };
  w.postMessage({ cmd: 'run', model, audio, lang, gpu: CFG.get('aiDevice') !== 'CPU' }, [audio.buffer]);
};

// ---------- editor de legendas ----------
CAP.editor = () => {
  if (!S.p.captions) S.p.captions = [];
  S.p.captionStyle = Object.assign({ size: 64, pos: 'bottom', color: '#ffffff', bg: true, font: 'Inter', upper: false }, S.p.captionStyle || {});
  const st = S.p.captionStyle;
  const list = U.el('div', { class: 'cap-list' });
  const tcIn = (c, k) => { const i = U.el('input', { value: c[k].toFixed(2), type: 'number', step: 0.05 }); i.addEventListener('keydown', (e) => e.stopPropagation()); i.onchange = () => { S.commit(); c[k] = +i.value; S.emit('all'); }; return i; };
  const draw = () => {
    list.innerHTML = '';
    S.p.captions.forEach((c, i) => {
      const tx = U.el('input', { value: c.text, class: 'cap-text' }); tx.addEventListener('keydown', (e) => e.stopPropagation());
      tx.onchange = () => { S.commit(); c.text = tx.value; c.words = null; S.emit('all'); APP.dirtyFrame = true; };
      list.appendChild(U.el('div', { class: 'cap-row' },
        U.el('button', { class: 'tbtn', title: 'Ir para', onclick: () => APP.seek(c.start + 0.01) }, '▶'), tcIn(c, 'start'), tcIn(c, 'end'), tx,
        U.el('button', { class: 'tbtn', title: 'Apagar', html: U.icons.trash, onclick: () => { S.commit(); S.p.captions.splice(i, 1); draw(); S.emit('all'); } })));
    });
    if (!S.p.captions.length) list.appendChild(U.el('div', { class: 'hint' }, 'Nenhuma legenda ainda. Use Legendas automáticas, importe um .srt ou adicione uma no cursor.'));
  };
  const styleSel = (k, opts) => { const s = U.el('select', {}, opts.map(([v, l]) => U.el('option', { value: String(v) }, l))); s.value = String(st[k]); s.onchange = () => { st[k] = s.value === 'true' ? true : s.value === 'false' ? false : isNaN(+s.value) ? s.value : +s.value; APP.dirtyFrame = true; S.emit('param'); }; return s; };
  const color = U.el('input', { type: 'color', value: st.color }); color.oninput = () => { st.color = color.value; APP.dirtyFrame = true; S.emit('param'); };
  const show = U.el('input', { type: 'checkbox' }); show.checked = !!S.p.captionsOn; show.onchange = () => { S.p.captionsOn = show.checked; APP.dirtyFrame = true; S.emit('param'); };
  draw();
  UI.modal('Legendas', U.el('div', {},
    U.el('div', { class: 'cap-style' },
      U.el('label', {}, show, ' Mostrar no vídeo'),
      styleSel('font', G.FONTS.slice(0, 40).map((f) => [f, f])), styleSel('size', [[44, 'Pequena'], [64, 'Média'], [84, 'Grande'], [110, 'Enorme']]),
      styleSel('pos', [['bottom', 'Embaixo'], ['middle', 'No meio'], ['top', 'Em cima']]), styleSel('bg', [[true, 'Com fundo'], [false, 'Sem fundo (contorno)']]),
      styleSel('upper', [[false, 'Normal'], [true, 'MAIÚSCULAS']]), color),
    list,
    U.el('div', { class: 'btnrow' },
      UI.button('Legenda no cursor', () => { S.commit(); S.p.captions.push({ start: S.time, end: S.time + 2, text: 'Nova legenda' }); S.p.captions.sort((a, b) => a.start - b.start); draw(); S.emit('all'); }, 'small'),
      UI.button('Importar .srt…', () => CAP.importSrt(draw), 'small'),
      UI.button('Exportar .srt…', () => CAP.exportSrt(), 'small'),
      UI.button('Legendas automáticas…', () => CAP.auto(), 'small'),
      UI.button('Apagar todas', () => { S.commit(); S.p.captions = []; draw(); S.emit('all'); }, 'small'))),
  [{ label: 'Fechar', primary: true }], { width: '900px' });
};
CAP.importSrt = async (after) => {
  const r = await U.ipc.invoke('open-dialog', { title: 'Importar legendas', properties: ['openFile'], filters: [{ name: 'Legendas', extensions: ['srt', 'vtt'] }] });
  if (r.canceled || !r.filePaths[0]) return;
  const txt = U.fs.readFileSync(r.filePaths[0], 'utf8').replace(/^\ufeff/, '');
  const tm = (s) => { const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(s) || /(\d+):(\d+)[,.](\d+)/.exec(s); if (!m) return 0; return m.length === 5 ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : +m[1] * 60 + +m[2] + +m[3] / 1000; };
  const caps = [];
  for (const block of txt.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/).filter((l) => l.trim());
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split('-->');
    caps.push({ start: tm(a) + S.time * 0, end: tm(b), text: lines.slice(ti + 1).join(' ').replace(/<[^>]+>/g, '') });
  }
  S.commit(); S.p.captions = caps; S.p.captionsOn = true; S.emit('all'); APP.dirtyFrame = true;
  U.toast(`${caps.length} legendas importadas.`); if (after) after();
};
CAP.exportSrt = async () => {
  if (!S.p.captions || !S.p.captions.length) { U.toast('Não há legendas.'); return; }
  const r = await U.ipc.invoke('save-dialog', { title: 'Salvar legendas', defaultPath: U.path.join(U.outDir(), (S.p.name || 'legendas') + '.srt'), filters: [{ name: 'SRT', extensions: ['srt'] }] });
  if (r.canceled || !r.filePath) return;
  U.fs.writeFileSync(r.filePath, '\ufeff' + EXP.toSrt(S.p.captions));
  U.toast('Legendas salvas.');
};

// ---------- editar pela transcrição: apagar palavras corta o vídeo ----------
S.rippleRange = (t0, t1) => {
  const d = t1 - t0; if (d <= 0.01) return;
  for (const c of S.p.clips.slice()) {
    if (c.start < t0 && c.start + c.dur > t0 + 1e-3) S.splitAt(c, t0);
  }
  for (const c of S.p.clips.slice()) {
    if (c.start < t1 - 1e-3 && c.start + c.dur > t1 + 1e-3) S.splitAt(c, t1);
  }
  S.p.clips = S.p.clips.filter((c) => !(c.start >= t0 - 1e-3 && c.start + c.dur <= t1 + 1e-3));
  for (const c of S.p.clips) if (c.start >= t1 - 1e-3) c.start -= d;
  if (S.p.captions) {
    S.p.captions = S.p.captions.filter((c) => !(c.start >= t0 && c.end <= t1));
    for (const c of S.p.captions) {
      if (c.words) { c.words = c.words.filter((w) => !(w.t0 >= t0 - 1e-3 && w.t1 <= t1 + 1e-3)); for (const w of c.words) if (w.t0 >= t1 - 1e-3) { w.t0 -= d; w.t1 -= d; } c.text = c.words.map((w) => w.w.trim()).join(' ') || c.text; }
      if (c.start >= t1 - 1e-3) { c.start -= d; c.end -= d; } else if (c.end > t0) c.end = Math.max(c.start + 0.2, c.end - d);
    }
  }
  S.p.markers = (S.p.markers || []).filter((m) => m.t < t0 || m.t > t1).map((m) => (m.t >= t1 ? Object.assign(m, { t: m.t - d }) : m));
};
CAP.transcript = () => {
  const caps = S.p.captions || [];
  const words = [];
  for (const c of caps) if (c.words && c.words.length) words.push(...c.words); else words.push({ t0: c.start, t1: c.end, w: c.text });
  if (!words.length) { U.toast('Primeiro crie as legendas automáticas: a transcrição vem delas.'); CAP.auto(); return; }
  const sel = new Set(); let anchor = null;
  const box = U.el('div', { class: 'tr-box' });
  const spans = words.map((w, i) => {
    const sp = U.el('span', { class: 'tr-w', title: U.tc(w.t0, S.p.settings.fps) }, w.w.trim() + ' ');
    sp.onclick = (e) => {
      if (e.shiftKey && anchor != null) { const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)]; for (let k = a; k <= b; k++) sel.add(k); }
      else { if (sel.has(i)) sel.delete(i); else sel.add(i); anchor = i; }
      APP.seek(w.t0 + 0.01); paint();
    };
    box.appendChild(sp); return sp;
  });
  const paint = () => spans.forEach((sp, i) => sp.classList.toggle('on', sel.has(i)));
  // marca pausas longas para cortar silêncio
  const silence = () => { for (let i = 1; i < words.length; i++) if (words[i].t0 - words[i - 1].t1 > 1.0) { spans[i - 1].classList.add('gap'); } };
  silence();
  UI.modal('Editar pela transcrição', U.el('div', {},
    U.el('p', { class: 'hint', style: { marginTop: 0 } }, 'Clique nas palavras (Shift+clique marca um trecho). Apagar remove esse pedaço do vídeo, do som e das legendas, e fecha o espaço. Pontos laranja = pausa longa.'),
    box,
    U.el('div', { class: 'btnrow' },
      UI.button('Apagar palavras marcadas', () => {
        if (!sel.size) { U.toast('Marque as palavras primeiro.'); return; }
        const idx = Array.from(sel).sort((a, b) => a - b);
        const ranges = [];
        for (const i of idx) { const w = words[i]; const last = ranges[ranges.length - 1]; if (last && i === last.i + 1) { last.t1 = w.t1; last.i = i; } else ranges.push({ t0: w.t0, t1: w.t1, i }); }
        S.commit();
        for (const r of ranges.reverse()) S.rippleRange(Math.max(0, r.t0 - 0.03), r.t1 + 0.03);
        S.emit('all'); APP.dirtyFrame = true; U.$('.modal-bg') && U.$('.modal-bg').remove(); CAP.transcript();
        U.toast('Trecho removido.');
      }, 'primary small'),
      UI.button('Cortar pausas longas (mais de 1 s)', () => {
        const gaps = []; for (let i = 1; i < words.length; i++) { const g = words[i].t0 - words[i - 1].t1; if (g > 1.0) gaps.push([words[i - 1].t1 + 0.25, words[i].t0 - 0.25]); }
        if (!gaps.length) { U.toast('Não achei pausas longas.'); return; }
        S.commit(); for (const [a, b] of gaps.reverse()) S.rippleRange(a, b); S.emit('all'); APP.dirtyFrame = true;
        U.$('.modal-bg') && U.$('.modal-bg').remove(); U.toast(`${gaps.length} pausas cortadas.`);
      }, 'small'))),
  [{ label: 'Fechar', primary: true }], { width: '820px' });
};

Object.assign(APP.ext, {
  autoCaptions: () => CAP.auto(),
  quickCaptions: () => CAP.quick(),
  captions: () => CAP.editor(),
  transcript: () => CAP.transcript(),
  exportSrt: () => CAP.exportSrt()
});
