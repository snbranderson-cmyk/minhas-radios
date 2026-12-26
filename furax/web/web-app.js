// Furax Studio para iPad (navegador) - janelas de abrir e salvar, central de exportação e ajustes do iPad.
'use strict';
(() => {
  const VFS = window.__VFS, IPC = window.__IPC, WEB = window.WEB, SITE = window.__FURAX_SITE;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- escolher arquivos no iPad ----------
  const pickNow = (opt) => new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    if (opt.multiple) inp.multiple = true;
    if (opt.accept) inp.accept = opt.accept;
    inp.style.cssText = 'position:fixed;left:-1000px;top:0;opacity:0';
    document.body.appendChild(inp);
    let done = false;
    const fin = (list) => { if (done) return; done = true; inp.remove(); resolve(list); };
    inp.addEventListener('change', () => fin(Array.from(inp.files || [])));
    inp.addEventListener('cancel', () => fin([]));
    // se o iPad fechar sem escolher, a tela volta a ter foco
    const onFocus = () => setTimeout(() => { if (!inp.files || !inp.files.length) fin([]); }, 1500);
    setTimeout(() => window.addEventListener('focus', onFocus, { once: true }), 400);
    inp.click();
  });
  WEB.pickFiles = (opt = {}) => {
    const act = navigator.userActivation;
    if (!act || act.isActive) return pickNow(opt);
    // sem toque recente o iPad não abre a janela: pede um toque
    return new Promise((resolve) => {
      let picked = false;
      const m = UI.modal(opt.title || 'Escolher arquivo', U.el('div', { style: { lineHeight: '1.6' } }, opt.text || 'Toque em Escolher para abrir seus arquivos.'), [
        { label: 'Cancelar' },
        { label: 'Escolher', primary: true, fn: () => { picked = true; pickNow(opt).then(resolve); } }
      ], { onClose: () => { if (!picked) resolve([]); } });
      return m;
    });
  };
  const uniq = (dir, name) => {
    name = String(name || 'arquivo').replace(/[\\/:*?"<>|]/g, '-');
    let p = U.path.join(dir, name);
    const ext = U.path.extname(name), base = name.slice(0, name.length - ext.length);
    for (let i = 2; VFS.existsSync(p); i++) p = U.path.join(dir, `${base} (${i})${ext}`);
    return p;
  };
  // guarda o arquivo escolhido dentro do app (para abrir de novo depois)
  WEB.storeFile = async (f, dir) => {
    const kind = window.MEDIA ? MEDIA.kindOf(f.name) : null;
    const same = U.path.join(dir, f.name);
    const old = VFS.existsSync(same) ? VFS.statSync(same) : null;
    if (old && old.size === f.size && (kind === 'video' || kind === 'audio' || kind === 'image')) return same; // já está no app
    const p = uniq(dir, f.name);
    if (kind === 'video' || kind === 'audio' || f.size > 48 * 1048576) VFS.putBlob(p, f);
    else VFS.writeFileSync(p, new Uint8Array(await f.arrayBuffer()));
    return p;
  };
  const exts = (filters) => {
    const e = new Set();
    for (const f of filters || []) for (const x of f.extensions || []) if (x !== '*') e.add(String(x).toLowerCase());
    return e;
  };
  const isMediaPick = (e) => e.size && Array.from(e).every((x) => window.MEDIA && MEDIA.kindOf('a.' + x));

  IPC.handle('open-dialog', async (opts = {}) => {
    const props = opts.properties || [];
    const ex = exts(opts.filters);
    const media = isMediaPick(ex);
    if (props.includes('openDirectory')) {
      if (/pasta para salvar/i.test(opts.title || '')) return { canceled: false, filePaths: ['/Exportados'] };
      const files = await WEB.pickFiles({ multiple: true, title: opts.title || 'Escolher arquivos', text: 'O iPad não escolhe pastas. Escolha os arquivos de dentro da pasta (dá para marcar vários).' });
      if (!files.length) return { canceled: true, filePaths: [] };
      const dir = '/Midias/pasta-' + Date.now();
      for (const f of files) await WEB.storeFile(f, dir);
      return { canceled: false, filePaths: [dir] };
    }
    const files = await WEB.pickFiles({ multiple: props.includes('multiSelections'), accept: media ? 'video/*,audio/*,image/*,.mov,.mp4,.m4v,.mp3,.m4a,.wav,.aac,.heic' : '', title: opts.title });
    if (!files.length) return { canceled: true, filePaths: [] };
    if (files.length > 3) U.toast(`Trazendo ${files.length} arquivos para o Furax…`);
    const out = [];
    for (const f of files) {
      const e = U.path.extname(f.name).slice(1).toLowerCase();
      let dir = '/Midias';
      if (e === 'furax') dir = '/Documentos/Furax Studio';
      else if (['prproj', 'xml', 'fcpxml', 'edl'].includes(e)) dir = '/Documentos/Furax Studio/Importados/' + Date.now();
      else if (e === 'cube') dir = '/Dados/luts';
      else if (['glb', 'gltf', 'obj'].includes(e)) dir = '/Midias/3D';
      else if (['srt', 'vtt'].includes(e)) dir = '/tmp';
      out.push(await WEB.storeFile(f, dir));
    }
    return { canceled: false, filePaths: out };
  });

  IPC.handle('save-dialog', async (opts = {}) => {
    const name = U.path.basename(opts.defaultPath || 'arquivo');
    const ext = U.path.extname(name).toLowerCase();
    const dir = ext === '.furax' ? '/Documentos/Furax Studio' : '/Exportados';
    const p = U.path.join(dir, name);
    if (ext !== '.furax' && !/salvar como/i.test(opts.title || '')) {
      // quadro, legendas e outros: quando o arquivo ficar pronto, oferece salvar no iPad
      const t0 = Date.now();
      const before = VFS.existsSync(p) ? VFS.statSync(p).mtimeMs : 0;
      const poll = setInterval(() => {
        if (VFS.existsSync(p) && VFS.statSync(p).mtimeMs !== before) { clearInterval(poll); WEB.offerFile(p); }
        else if (Date.now() - t0 > 15000) clearInterval(poll);
      }, 300);
    }
    return { canceled: false, filePath: p };
  });

  IPC.handle('message-box', async (opts = {}) => new Promise((resolve) => {
    const btns = opts.buttons || ['OK'];
    let answered = false;
    UI.modal(opts.title || 'Furax Studio', U.el('div', { style: { lineHeight: '1.6' } }, opts.message || ''),
      btns.map((b, i) => ({ label: b, primary: i === (opts.defaultId || 0), fn: () => { answered = true; resolve({ response: i }); } })),
      { onClose: () => { if (!answered) resolve({ response: opts.cancelId ?? btns.length - 1 }); } });
  }));

  const chipName = () => {
    try {
      const gl = (window.APP && APP.engine && APP.engine.gl) || document.createElement('canvas').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'Apple GPU';
    } catch (e) { return 'Apple GPU'; }
  };
  IPC.handle('gpu-info', async () => ({ devices: [{ name: 'Parte gráfica do chip do iPad (' + chipName() + ')', vendor: 'Apple', active: true }] }));
  IPC.handleSync('show-in-folder', (p) => WEB.offerFile(p));
  IPC.handleSync('open-external', (u) => { if (/^https?:/i.test(String(u))) window.open(String(u), '_blank'); });
  IPC.handleSync('close-now', () => U.toast('Para fechar, use o gesto de fechar apps do iPad. Seu trabalho fica salvo.'));
  IPC.handle('enc-file-settings', async () => null);

  // ---------- salvar um arquivo pronto no iPad (Fotos ou Arquivos) ----------
  WEB.shareFile = async (p) => {
    const blob = VFS.blobOf(p);
    if (!blob) { U.toast('Arquivo não encontrado.', 'err'); return; }
    const name = U.path.basename(p);
    const file = new File([blob], name, { type: blob.type || VFS.mimeOf(p) });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    WEB.download(p);
  };
  WEB.download = (p) => {
    const a = document.createElement('a');
    a.href = VFS.blobUrl(p); a.download = U.path.basename(p);
    document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
  };
  WEB.offerFile = (p) => {
    if (!VFS.existsSync(p)) { U.toast('O arquivo ainda não está pronto.'); return; }
    const isVid = /\.(mp4|mov|m4v|gif|png|jpg|jpeg)$/i.test(p);
    UI.modal('Arquivo pronto', U.el('div', { style: { lineHeight: '1.6' } },
      U.el('p', { style: { marginTop: 0 } }, U.el('b', {}, U.path.basename(p))),
      U.el('p', { class: 'hint' }, isVid ? 'Toque em Salvar no iPad. Na lista que abrir, escolha "Salvar vídeo" (vai para o Fotos) ou "Salvar em Arquivos".' : 'Toque em Salvar no iPad e escolha "Salvar em Arquivos".')), [
      { label: 'Fechar' },
      { label: 'Baixar', fn: () => WEB.download(p) },
      { label: 'Salvar no iPad', primary: true, fn: () => { WEB.shareFile(p); } }
    ], { width: '460px' });
  };

  // ---------- Central de exportação (roda numa janela escondida) ----------
  const XP = WEB.exports = { jobs: [], frame: null, ready: null, panel: null };
  const ensureFrame = () => {
    if (XP.ready) return XP.ready;
    XP.ready = new Promise((res) => {
      const f = document.createElement('iframe');
      f.src = '../web/encoder.html';
      f.setAttribute('aria-hidden', 'true');
      f.style.cssText = 'position:fixed;left:-5000px;top:0;width:640px;height:400px;border:0;pointer-events:none';
      XP.frame = f;
      XP.onReady = res;
      document.body.appendChild(f);
    });
    return XP.ready;
  };
  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (!XP.frame || e.source !== XP.frame.contentWindow) return;
    if (d.type === 'ready') { XP.onReady && XP.onReady(); return; }
    const j = XP.jobs.find((x) => x.id === d.id);
    if (!j) return;
    if (d.type === 'progress') { j.progress = d.progress; j.status = d.status; j.state = 'running'; }
    if (d.type === 'done') {
      j.state = 'done'; j.progress = 1; j.out = d.path; j.status = d.warn || 'Pronto';
      U.toast('Vídeo exportado: ' + U.path.basename(d.path), 'ok');
      if (!XP.panel) XP.show();
    }
    if (d.type === 'error') { j.state = 'error'; j.status = d.msg; U.toast('A exportação falhou: ' + d.msg, 'err'); if (!XP.panel) XP.show(); }
    if (d.type === 'canceled') { j.state = 'canceled'; j.status = 'Cancelado'; }
    XP.draw();
  });
  XP.add = async (j) => {
    if (j.kind === 'preview') { U.toast('No iPad não precisa renderizar antes. Se a prévia travar, escolha qualidade 1/4 embaixo da prévia.'); return; }
    const job = { id: U.uid('x'), title: j.title || (j.job && U.path.basename(j.job.output)) || 'Vídeo', state: j.autostart === false ? 'waiting' : 'queued', progress: 0, status: 'Na fila', data: j };
    XP.jobs.push(job);
    XP.show();
    if (job.state === 'queued') XP.start(job);
  };
  XP.start = async (job) => {
    job.state = 'queued'; job.status = 'Preparando…'; XP.draw();
    await ensureFrame();
    XP.frame.contentWindow.postMessage({ type: 'job', job: { id: job.id, project: job.data.project, job: job.data.job, range: job.data.range, title: job.title } }, '*');
  };
  XP.show = () => {
    if (XP.panel) { XP.draw(); return; }
    const p = U.el('div', { id: 'webExports' },
      U.el('header', {}, U.el('b', {}, 'Central de exportação'), U.el('button', { class: 'x', onclick: () => { p.remove(); XP.panel = null; } }, '×')),
      U.el('div', { class: 'hint', style: { padding: '0 12px 6px' } }, 'A exportação roda aqui no iPad. Deixe o Furax aberto até terminar. Pode continuar editando.'),
      U.el('div', { class: 'list' }));
    document.body.appendChild(p);
    XP.panel = p; XP.draw();
  };
  XP.draw = () => {
    if (!XP.panel) return;
    const list = XP.panel.querySelector('.list');
    list.innerHTML = '';
    if (!XP.jobs.length) list.appendChild(U.el('div', { class: 'hint', style: { padding: '12px' } }, 'Nada na fila. Toque em Exportar para gravar o vídeo.'));
    for (const j of XP.jobs.slice().reverse()) {
      const row = U.el('div', { class: 'xp-row ' + j.state },
        U.el('div', { class: 'xp-t' }, j.title),
        U.el('div', { class: 'xp-bar' }, U.el('div', { style: { width: Math.round((j.progress || 0) * 100) + '%' } })),
        U.el('div', { class: 'xp-s' }, j.status || ''),
        U.el('div', { class: 'btnrow' },
          j.state === 'waiting' ? UI.button('Começar', () => XP.start(j), 'small primary') : null,
          (j.state === 'running' || j.state === 'queued') ? UI.button('Cancelar', () => { XP.frame && XP.frame.contentWindow.postMessage({ type: 'cancel', id: j.id }, '*'); }, 'small') : null,
          j.state === 'done' ? UI.button('Salvar no iPad (Fotos ou Arquivos)', () => WEB.shareFile(j.out), 'small primary') : null,
          j.state === 'done' ? UI.button('Baixar', () => WEB.download(j.out), 'small') : null,
          ['done', 'error', 'canceled'].includes(j.state) ? UI.button('Tirar da lista', () => { XP.jobs = XP.jobs.filter((x) => x !== j); XP.draw(); }, 'small') : null));
      list.appendChild(row);
    }
  };
  IPC.handleSync('open-encoder', () => XP.show());
  IPC.handleSync('enc-job', (j) => XP.add(j));

  // ---------- coisas que no iPad funcionam diferente ----------
  APP.stabilize = () => UI.alert('Estabilizar vídeo', 'Estabilizar ainda não funciona na versão do iPad (no Windows usa o ffmpeg).<br>Dica: grave com o estabilizador da câmera do celular ligado.');
  APP.syncByAudio = async (vids) => {
    const env = async (c) => {
      const m = S.media(c.mediaId); if (!m || !m.hasAudio) return null;
      try {
        const buf = await WEB.audio.decode(m.path);
        const mono = WEB.audio.monoOf(buf, 1000);
        const a = mono.subarray(Math.floor(c.in * 1000), Math.floor(c.in * 1000) + 60000);
        const out = new Float32Array(Math.floor(a.length / 10));
        for (let i = 0; i < out.length; i++) { let s2 = 0; for (let k = 0; k < 10; k++) s2 += Math.abs(a[i * 10 + k]); out[i] = s2 / 10; }
        return out;
      } catch (e) { return null; }
    };
    U.toast('Sincronizando pelo som…');
    const ref = await env(vids[0]);
    if (!ref) { U.toast('O primeiro vídeo não tem som; usei a posição na linha do tempo.'); return; }
    for (const c of vids.slice(1)) {
      const e = await env(c); if (!e) continue;
      let best = 0, bestLag = 0;
      for (let lag = -1500; lag <= 1500; lag++) { let s2 = 0; for (let i = 0; i < ref.length; i += 2) { const j = i + lag; if (j >= 0 && j < e.length) s2 += ref[i] * e[j]; } if (s2 > best) { best = s2; bestLag = lag; } }
      c.start = vids[0].start - bestLag / 100;
      if (c.start < 0) { c.in += -c.start; c.dur += c.start; c.start = 0; }
    }
  };
  if (window.CAP) {
    CAP.audioOf = async (range) => {
      const P = JSON.parse(JSON.stringify(S.p));
      const r = range === 'all' || !range ? { start: 0, end: S.duration() } : range;
      const buf = await WEB.audio.mix(P, r, { sr: 16000, channels: 1 });
      return buf.getChannelData(0).slice();
    };
  }
  APP.gpuDialog = () => {
    UI.modal('Placa de vídeo', U.el('div', { style: { lineHeight: '1.6' } },
      U.el('p', { style: { marginTop: 0 } }, 'O iPad não tem placa de vídeo separada. O Furax Studio usa sozinho a parte gráfica do chip do iPad para a prévia, a cor, os efeitos, o 3D e a IA. Não tem placa para escolher.'),
      U.el('p', {}, 'Chip: ', U.el('b', {}, chipName())),
      U.el('p', {}, 'IA (rosto e recorte): ', U.el('b', {}, AI.ready ? (AI.delegate === 'GPU' ? 'parte gráfica do chip' : 'processador') : 'liga quando você usar')),
      U.el('p', { class: 'hint' }, 'Se a prévia travar, escolha a qualidade 1/4 embaixo da prévia. A exportação sai sempre na qualidade escolhida.')), [{ label: 'Fechar', primary: true }], { width: '520px' });
  };
  if (window.RC) { RC.useRenders = false; }

  // ---------- aviso para pôr na Tela de Início ----------
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  WEB.installHint = () => {
    if (standalone || !WEB.isIOS || localStorage.getItem('furaxHintOff')) return;
    const b = U.el('div', { id: 'webInstall' },
      U.el('span', { html: 'Para abrir como app: toque em <b>Compartilhar</b> <span class="shr">⬆</span> e depois em <b>Adicionar à Tela de Início</b>.' }),
      U.el('button', { onclick: () => { b.remove(); localStorage.setItem('furaxHintOff', '1'); } }, 'Entendi'));
    document.body.appendChild(b);
  };

  // ---------- partida ----------
  window.__furaxReady.then(() => {
    const sp = document.getElementById('webSplash');
    if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 600); }
    WEB.installHint();
    // salva o projeto aberto de tempos em tempos (o iPad pode fechar o app sozinho)
    setInterval(() => { try { if (S.dirty && S.file && S.p.clips.length) { APP.flushPaint && APP.flushPaint(); S.save(S.file); } } catch (e) {} }, 45000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { try { if (S.dirty && S.p.clips.length) { APP.flushPaint && APP.flushPaint(); if (S.file) S.save(S.file); else VFS.writeFileSync('/Dados/autosave.furax', JSON.stringify(S.p)); } } catch (e) {} } });
  });
})();
