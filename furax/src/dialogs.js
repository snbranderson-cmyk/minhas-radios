// Furax Studio - janelas: sequência, exportação, placa de vídeo, atalhos
'use strict';

APP.settingsDialog = (isNew) => {
  const s = S.p.settings;
  const presets = [
    ['1920x1080', 'Full HD 1080p (16:9)'], ['3840x2160', '4K UHD (16:9)'], ['2560x1440', '2K 1440p (16:9)'], ['1280x720', 'HD 720p (16:9)'],
    ['1080x1920', 'Vertical Reels/TikTok/Stories (9:16)'], ['1080x1080', 'Quadrado (1:1)'], ['1080x1350', 'Instagram retrato (4:5)'], ['4096x2160', 'Cinema DCI 4K']
  ];
  const sel = U.el('select', {}, presets.map(([v, l]) => U.el('option', { value: v }, l)), U.el('option', { value: 'custom' }, 'Personalizado'));
  const w = U.el('input', { type: 'number', value: s.width, step: 2 }), h = U.el('input', { type: 'number', value: s.height, step: 2 });
  const fps = U.el('select', {}, [23.976, 24, 25, 29.97, 30, 50, 59.94, 60].map((f) => U.el('option', { value: f }, f + ' quadros/s')));
  fps.value = String(s.fps);
  sel.value = presets.some((p) => p[0] === `${s.width}x${s.height}`) ? `${s.width}x${s.height}` : 'custom';
  sel.onchange = () => { if (sel.value !== 'custom') { const [a, b] = sel.value.split('x'); w.value = a; h.value = b; } };
  for (const i of [w, h]) i.addEventListener('keydown', (e) => e.stopPropagation());
  UI.modal(isNew ? 'Nova sequência' : 'Configurações da sequência', U.el('div', {},
    isNew ? U.el('p', { style: { color: 'var(--tx2)', marginTop: 0 } }, 'Escolha o formato do vídeo. Dá para mudar depois em Sequência.') : null,
    U.el('div', { class: 'grid2' },
      U.el('label', { class: 'field', style: { gridColumn: '1/-1' } }, U.el('span', {}, 'Formato'), sel),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Largura'), w),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Altura'), h),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Quadros por segundo'), fps))), [
    { label: 'Cancelar' },
    { label: 'OK', primary: true, fn: () => {
      S.commit();
      s.width = Math.max(16, Math.round(+w.value / 2) * 2); s.height = Math.max(16, Math.round(+h.value / 2) * 2); s.fps = +fps.value;
      S.emit('settings');
    } }], { width: '520px' });
};

// ---------- Exportar ----------
let lastJob = null;
// estimativa do tamanho do arquivo (MB)
EXP.estimateMB = (job, P, dur) => {
  const fmt = EXP.FORMATS[job.format];
  const W = job.width || P.settings.width, H = job.height || P.settings.height;
  const fps = job.fpsMode === 'seq' ? P.settings.fps : +job.fpsMode;
  let v = 0;
  if (fmt.v.length) {
    const vc = job.vcodec, vs = EXP.VCODECS[vc];
    const px = W * H * fps;
    const tb = EXP.bitrateFor(job, dur);
    if (tb) v = tb;
    else if (vs.rate && (job.rateMode !== 'crf' || vs.noCrf)) v = job.bitrate || 12;
    else if (vs.rate) v = px * 0.11 * Math.pow(2, (18 - (job.quality ?? 18)) / 6) * ({ hevc: 0.6, av1: 0.5, vp9: 0.65, vp8: 0.9 }[vc] || 1) / 1e6;
    else if (vc.startsWith('prores')) v = px / (1920 * 1080 * 30) * ({ prores_proxy: 45, prores_lt: 102, prores: 147, prores_hq: 220, prores_4444: 330 }[vc]);
    else if (vc.startsWith('dnxhr')) v = px / (1920 * 1080 * 30) * ({ dnxhr_lb: 45, dnxhr_sq: 145, dnxhr_hq: 220, dnxhr_hqx: 220, dnxhr_444: 440 }[vc]);
    else if (vc === 'gif') v = px * 0.3 / 1e6;
    else v = px * 1.2 / 1e6;
  }
  let a = 0;
  if (fmt.a.length && job.acodec) {
    const ac = EXP.ACODECS[job.acodec], ch = EXP.LAYOUTS[job.layout || 'stereo'].ch;
    if (ac.br) a = (job.abitrate || 192) / 1000;
    else if (job.acodec.startsWith('pcm')) a = (job.srate || 48000) * ch * (job.acodec.includes('24') ? 24 : job.acodec.includes('32') ? 32 : 16) / 1e6;
    else a = (job.srate || 48000) * ch * 16 * 0.6 / 1e6;
  }
  return (v + a) * dur / 8;
};

APP.exportDialog = async () => {
  const job = Object.assign(EXP.defaults(), lastJob || {});
  job.name = S.p.name || 'video';
  const avail = await EXP.detectHw(false);
  const P = S.p;
  const fields = {};
  const field = (label, el, full) => U.el('label', { class: 'field', style: full ? { gridColumn: '1/-1' } : {} }, U.el('span', {}, label), el);
  const stop = (i) => { i.addEventListener('keydown', (e) => e.stopPropagation()); return i; };
  const mkSel = (key, opts, onch) => {
    const sel = U.el('select', {}, opts.map(([v, l]) => U.el('option', { value: v }, l)));
    sel.value = String(job[key]);
    sel.onchange = () => { job[key] = isNaN(+sel.value) || sel.value === '' ? sel.value : +sel.value; if (onch) onch(); else refresh(); };
    fields[key] = sel;
    return sel;
  };
  const mkNum = (key, min, max, step = 1) => {
    const i = stop(U.el('input', { type: 'number', min, max, step, value: job[key] }));
    i.onchange = () => { job[key] = +i.value; refresh(); };
    return i;
  };
  const mkChk = (key, onch) => { const c = U.el('input', { type: 'checkbox' }); c.checked = !!job[key]; c.onchange = () => { job[key] = c.checked; if (onch) onch(); else refresh(); }; return c; };
  const outInp = stop(U.el('input', { value: '', style: { flex: 1 } }));
  const pickOut = async () => {
    const fmt = EXP.FORMATS[job.format];
    const r = await U.ipc.invoke('save-dialog', { title: 'Salvar como', defaultPath: outInp.value || U.path.join(U.outDir(), job.name + '.' + fmt.ext), filters: [{ name: fmt.label, extensions: [fmt.ext] }] });
    if (!r.canceled && r.filePath) outInp.value = r.filePath;
  };
  const fixExt = () => {
    const fmt = EXP.FORMATS[job.format];
    if (!outInp.value) outInp.value = U.path.join(U.outDir(), job.name + '.' + fmt.ext);
    else outInp.value = outInp.value.replace(/\.[^.\\/]+$/, '') + '.' + fmt.ext;
  };
  // ----- coluna de predefinições -----
  let curPreset = null;
  const presetCol = U.el('div', { class: 'exp-presets' });
  const search = stop(U.el('input', { placeholder: 'Buscar predefinição…', class: 'exp-search' }));
  search.oninput = () => drawPresets();
  const applyPreset = (p) => { const keep = { output: job.output, range: job.range, name: job.name }; Object.assign(job, EXP.defaults(), p.s, keep); curPreset = p; fixExt(); build(); drawPresets(); };
  function drawPresets() {
    const q = search.value.toLowerCase();
    const user = (CFG.get('userPresets') || []).map((p) => Object.assign({ g: 'Minhas predefinições', user: true }, p));
    const all = [...user, ...EXP.PRESETS].filter((p) => !q || p.name.toLowerCase().includes(q) || p.g.toLowerCase().includes(q));
    const list = U.el('div', { class: 'exp-plist' });
    let g = null;
    for (const p of all) {
      if (p.g !== g) { g = p.g; list.appendChild(U.el('div', { class: 'exp-pg' }, g)); }
      list.appendChild(U.el('div', { class: 'exp-p' + (curPreset === p || (curPreset && curPreset.name === p.name) ? ' on' : ''), onclick: () => applyPreset(p) }, U.el('span', {}, p.name),
        p.user ? U.el('button', { class: 'tbtn', title: 'Apagar', html: U.icons.trash, onclick: (e) => { e.stopPropagation(); CFG.set('userPresets', (CFG.get('userPresets') || []).filter((x) => x.name !== p.name)); drawPresets(); } }) : null));
    }
    presetCol.innerHTML = '';
    presetCol.append(search, list, U.el('div', { class: 'btnrow' }, UI.button('Salvar predefinição…', () => APP.prompt('Nome da predefinição', curPreset && curPreset.user ? curPreset.name : 'Minha exportação', (name) => {
      if (!name) return;
      const st = Object.assign({}, job); delete st.output; delete st.name; delete st.range;
      const ups = (CFG.get('userPresets') || []).filter((x) => x.name !== name);
      ups.unshift({ name, s: st }); CFG.set('userPresets', ups); drawPresets(); U.toast('Predefinição salva.');
    }), 'small')));
  }
  // ----- configurações -----
  const body = U.el('div', { class: 'exp-body' });
  const warn = U.el('div', { class: 'warn' });
  const summary = U.el('div', { class: 'exp-sum' });
  const sec = (title, ...kids) => U.el('div', { class: 'exp-sec' }, U.el('div', { class: 'exp-h' }, title), U.el('div', { class: 'grid2' }, kids.filter(Boolean)));
  function build() {
    body.innerHTML = '';
    const fmt = EXP.FORMATS[job.format];
    if (fmt.v.length && !fmt.v.includes(job.vcodec)) job.vcodec = fmt.v[0];
    if (fmt.a.length && !fmt.a.includes(job.acodec)) job.acodec = fmt.a[0];
    body.appendChild(sec('Formato',
      field('Formato', mkSel('format', Object.entries(EXP.FORMATS).map(([k, f]) => [k, f.label]), () => { fixExt(); build(); })),
      fmt.v.length ? field('Codec de vídeo', mkSel('vcodec', fmt.v.map((k) => [k, EXP.VCODECS[k].label]), build)) : null));
    if (fmt.v.length) {
      const vs = EXP.VCODECS[job.vcodec];
      const sz = U.el('select', {}, EXP.RESOLUTIONS.map(([v, l]) => U.el('option', { value: v }, v === '0x0' ? l + ' (' + P.settings.width + 'x' + P.settings.height + ')' : l)));
      const cur = `${job.width}x${job.height}`;
      sz.value = EXP.RESOLUTIONS.some((r) => r[0] === cur) ? cur : 'custom';
      sz.onchange = () => { if (sz.value !== 'custom') { const [a, b] = sz.value.split('x'); job.width = +a; job.height = +b; } else if (!job.width) { job.width = P.settings.width; job.height = P.settings.height; } build(); };
      const custom = sz.value === 'custom' ? U.el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, mkNum('width', 16, 8192, 2), '×', mkNum('height', 16, 8192, 2)) : null;
      const isH = job.vcodec === 'h264', isHe = job.vcodec === 'hevc';
      body.appendChild(sec('Vídeo',
        field('Resolução', sz), custom ? field('Largura × altura', custom) : null,
        field('Se a proporção mudar', mkSel('fitMode', [['fit', 'Encaixar (barras pretas)'], ['fill', 'Preencher (corta as bordas)'], ['stretch', 'Esticar']])),
        field('Quadros por segundo', mkSel('fpsMode', [['seq', 'Igual à sequência (' + P.settings.fps + ')'], ...EXP.FPS.map((f) => [String(f), String(f).replace('.', ',') + ' qps'])])),
        field('Proporção do pixel', mkSel('par', EXP.PARS)),
        field('Ordem dos campos', mkSel('fieldOrder', [['progressive', 'Progressivo'], ['tff', 'Campo superior primeiro'], ['bff', 'Campo inferior primeiro']])),
        (isH || isHe) ? field('Perfil', mkSel('profile', isH ? [['auto', 'Automático'], ['baseline', 'Baseline'], ['main', 'Main'], ['high', 'High'], ['high10', 'High 10 (10 bits)']] : [['auto', 'Automático'], ['main', 'Main'], ['main10', 'Main 10 (10 bits)']])) : null,
        (isH || isHe) ? field('Nível', mkSel('level', [['auto', 'Automático'], ...['3.1', '4.0', '4.1', '4.2', '5.0', '5.1', '5.2', '6.0', '6.1', '6.2'].map((l) => [l, l])])) : null,
        ['h264', 'hevc', 'av1', 'vp9'].includes(job.vcodec) ? field('Profundidade de cor', mkSel('bitDepth', [[8, '8 bits'], [10, '10 bits']])) : null,
        field('Espaço de cor', mkSel('colorSpace', [['rec709', 'Rec. 709 (padrão)'], ['rec2020', 'Rec. 2020'], ['hlg', 'HDR HLG (Rec. 2100)'], ['pq', 'HDR10 PQ (Rec. 2100)']])),
        vs.alpha ? field('Fundo transparente', mkChk('transparent')) : null));
      if (vs.rate) {
        const modes = vs.noCrf ? [['bitrate', 'VBR (taxa variável)'], ['cbr', 'CBR (taxa constante)']] : [['crf', 'Qualidade constante'], ['bitrate', 'VBR (taxa variável)'], ['cbr', 'CBR (taxa constante)']];
        const byRate = job.rateMode !== 'crf' || vs.noCrf;
        const hwOpts = [['auto', 'Automático (melhor disponível)'], ['cpu', 'Só processador']];
        if (avail.qsv) hwOpts.push(['qsv', 'Intel Quick Sync']);
        if (avail.nvenc) hwOpts.push(['nvenc', 'NVIDIA NVENC']);
        if (avail.amf) hwOpts.push(['amf', 'AMD AMF']);
        body.appendChild(sec('Qualidade e taxa de bits',
          field('Controle da taxa', mkSel('rateMode', modes, build)),
          byRate ? field('Passagens', mkSel('passes', [[1, '1 passagem'], [2, '2 passagens (melhor qualidade por MB)']])) : null,
          byRate ? field('Taxa de bits alvo (Mbps)', mkNum('bitrate', 0.2, 800, 0.5)) : field('Qualidade (0 = máxima, 18 = ótima, 28 = leve)', mkNum('quality', 0, 51)),
          byRate && job.rateMode !== 'cbr' ? field('Taxa máxima (Mbps, 0 = automática)', mkNum('maxBitrate', 0, 1000, 0.5)) : null,
          field('Tamanho máximo do arquivo (MB, 0 = livre)', mkNum('targetMB', 0, 100000, 1)),
          field('Quadro-chave a cada (segundos, 0 = automático)', mkNum('keyint', 0, 60, 0.5)),
          (vs.enc.qsv || vs.enc.nvenc || vs.enc.amf) ? field('Codificar com', mkSel('hw', hwOpts)) : null,
          (job.vcodec === 'h264' || job.vcodec === 'hevc') ? field('Velocidade no processador', mkSel('speedPreset', [['ultrafast', 'Mais rápido'], ['veryfast', 'Muito rápido'], ['fast', 'Rápido'], ['medium', 'Equilibrado'], ['slow', 'Lento (arquivo menor)'], ['veryslow', 'Muito lento']])) : null));
      }
    }
    if (fmt.a.length) {
      const ac = EXP.ACODECS[job.acodec];
      body.appendChild(sec('Áudio',
        field('Codec de áudio', mkSel('acodec', fmt.a.map((k) => [k, EXP.ACODECS[k].label]), build)),
        field('Canais', mkSel('layout', Object.entries(EXP.LAYOUTS).map(([k, l]) => [k, l.label]))),
        field('Taxa de amostragem', mkSel('srate', [[32000, '32 kHz'], [44100, '44,1 kHz'], [48000, '48 kHz'], [88200, '88,2 kHz'], [96000, '96 kHz']])),
        job.acodec === 'flac' ? field('Bits por amostra', mkSel('abits', [[16, '16 bits'], [24, '24 bits']])) : null,
        ac.br ? field('Taxa de bits do áudio (kbps)', mkSel('abitrate', [64, 96, 128, 160, 192, 256, 320, 384, 448, 512, 640, 768].map((v) => [v, v + ' kbps']))) : null));
    }
    if (fmt.v.length || fmt.a.length) {
      const hasCaps = P.captions && P.captions.length;
      body.appendChild(sec('Legendas',
        field('Legendas', mkSel('captions', [['none', 'Sem legendas'], ['burn', 'Gravar na imagem'], ['srt', 'Arquivo .srt separado'], ['embed', 'Dentro do arquivo (MP4, MOV, MKV)']])),
        U.el('div', { class: 'hint' }, hasCaps ? `${P.captions.length} legendas no projeto.` : 'O projeto ainda não tem legendas. Use Legendas automáticas no menu Sequência.')));
    }
    if (fmt.v.length) {
      const wmPick = UI.button(job.wmPath ? U.path.basename(job.wmPath) : 'Escolher imagem…', async () => {
        const r = await U.ipc.invoke('open-dialog', { title: 'Marca d\'água', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] });
        if (!r.canceled && r.filePaths[0]) { job.wmPath = r.filePaths[0]; job.wmOn = true; build(); }
      }, 'small');
      const nameInp = stop(U.el('input', { value: job.nameText || '' })); nameInp.oninput = () => { job.nameText = nameInp.value; };
      const pos = [['tl', 'Em cima, esquerda'], ['tr', 'Em cima, direita'], ['bl', 'Embaixo, esquerda'], ['br', 'Embaixo, direita'], ['c', 'Centro']];
      body.appendChild(sec('Efeitos na saída',
        field('Marca d\'água (imagem)', U.el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, mkChk('wmOn'), wmPick)),
        job.wmOn ? field('Posição da marca', mkSel('wmPos', pos)) : null,
        job.wmOn ? field('Tamanho da marca (% da largura)', mkNum('wmScale', 2, 100)) : null,
        job.wmOn ? field('Opacidade da marca (%)', mkNum('wmOpacity', 5, 100)) : null,
        field('Código de tempo na imagem', U.el('div', { style: { display: 'flex', gap: '8px' } }, mkChk('tcOn', build), job.tcOn ? mkSel('tcPos', pos.slice(0, 4)) : null)),
        field('Nome na imagem', U.el('div', { style: { display: 'flex', gap: '8px' } }, mkChk('nameOn', build), job.nameOn ? nameInp : null)),
        fmt.a.length ? field('Normalizar volume', mkSel('loudnorm', [[0, 'Não'], [-14, 'Internet e redes (−14 LUFS)'], [-16, 'Podcast (−16 LUFS)'], [-23, 'TV (−23 LUFS)'], [-24, 'TV EUA (−24 LUFS)']])) : null));
    } else if (fmt.a.length) body.appendChild(sec('Efeitos na saída', field('Normalizar volume', mkSel('loudnorm', [[0, 'Não'], [-14, 'Internet (−14 LUFS)'], [-16, 'Podcast (−16 LUFS)'], [-23, 'TV (−23 LUFS)']]))));
    const ranges = [['all', 'Sequência inteira']];
    if (P.inPoint != null || P.outPoint != null) ranges.push(['io', 'Da entrada à saída']);
    if (P.workArea) ranges.push(['work', 'Área de trabalho']);
    body.appendChild(sec('Saída',
      field('Trecho', mkSel('range', ranges)),
      field('Salvar em', U.el('div', { style: { display: 'flex', gap: '6px' } }, outInp, U.el('button', { class: 'btn', onclick: pickOut }, 'Escolher…')), true)));
    body.append(warn);
    refresh();
  }
  const rangeOf = () => job.range === 'io' ? { start: P.inPoint ?? 0, end: P.outPoint ?? S.duration() } : job.range === 'work' && P.workArea ? { start: P.workArea[0], end: P.workArea[1] } : { start: 0, end: S.duration() };
  function refresh() {
    const msgs = EXP.validate(job);
    if (curPreset && curPreset.warn) msgs.push(curPreset.warn);
    const range = rangeOf();
    const dur = range.end - range.start;
    if (job.targetMB > 0 && EXP.bitrateFor(job, dur) < 0.5) msgs.push('O tamanho máximo é muito pequeno para essa duração; a imagem vai ficar ruim.');
    warn.innerHTML = msgs.map((m) => '• ' + m).join('<br>');
    const fmt = EXP.FORMATS[job.format];
    const mb = EXP.estimateMB(job, P, dur);
    const W = job.width || P.settings.width, H = job.height || P.settings.height;
    const fps = job.fpsMode === 'seq' ? P.settings.fps : job.fpsMode;
    summary.innerHTML = '';
    summary.append(
      U.el('div', {}, U.el('b', {}, fmt.label), fmt.v.length ? ` · ${EXP.VCODECS[job.vcodec].label} · ${W}x${H} · ${fps} qps` : ''),
      fmt.a.length && job.acodec ? U.el('div', {}, `${EXP.ACODECS[job.acodec].label} · ${EXP.LAYOUTS[job.layout || 'stereo'].label} · ${(job.srate || 48000) / 1000} kHz`) : null,
      U.el('div', {}, `Duração: ${U.short(dur)}`),
      U.el('div', { class: 'exp-size' }, `Tamanho estimado: ${mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.max(0.1, mb).toFixed(mb < 10 ? 1 : 0) + ' MB'}`));
  }
  fixExt();
  build();
  drawPresets();
  const send = (autostart) => {
    if (!S.duration()) { U.toast('A linha do tempo está vazia.'); return false; }
    const msgs = EXP.validate(job);
    if (msgs.length) { U.toast(msgs[0], 'err'); return false; }
    job.output = outInp.value;
    if (!job.output) { U.toast('Escolha onde salvar.'); return false; }
    lastJob = Object.assign({}, job);
    APP.flushPaint();
    U.ipc.send('enc-job', { kind: 'sequence', project: JSON.parse(JSON.stringify(S.p)), job: Object.assign({}, job), range: rangeOf(), title: U.path.basename(job.output), autostart });
    U.toast(autostart ? 'Exportando na Central de exportação. Pode continuar editando.' : 'Enviado para a fila da Central de exportação.');
  };
  const box = U.el('div', { class: 'exp-wrap' }, presetCol, body, summary);
  UI.modal('Exportar', box, [
    { label: 'Cancelar' },
    { label: 'Enviar para a fila', fn: () => send(false) },
    { label: 'Exportar agora', primary: true, fn: () => send(true) }
  ], { width: '1120px', footLeft: 'A exportação roda na Central de exportação, em segundo plano. Pode continuar editando.' });
};

// ---------- Placa de vídeo ----------
APP.gpuDialog = async () => {
  const info = await U.ipc.invoke('gpu-info');
  const list = U.el('div', { class: 'gpu-list' });
  const devs = (info && info.devices) || [];
  if (!devs.length) list.appendChild(U.el('div', { class: 'hint' }, 'Não consegui listar as placas.'));
  for (const d of devs) list.appendChild(U.el('div', { class: 'gpu-item' }, U.el('b', {}, d.name), U.el('span', { class: 'hint' }, d.vendor), d.active ? U.el('span', { class: 'ok' }, 'em uso') : null));
  const power = U.el('select', {}, U.el('option', { value: 'high-performance' }, 'Placa mais forte (recomendado)'), U.el('option', { value: 'low-power' }, 'Placa de economia de energia'));
  power.value = CFG.get('gpuPower') || 'high-performance';
  const enc = U.el('select', {}, U.el('option', { value: 'auto' }, 'Automático'), U.el('option', { value: 'qsv' }, 'Intel Quick Sync'), U.el('option', { value: 'nvenc' }, 'NVIDIA NVENC'), U.el('option', { value: 'amf' }, 'AMD AMF'), U.el('option', { value: 'cpu' }, 'Só processador'));
  enc.value = CFG.get('encoder') || 'auto';
  const dec = U.el('select', {}, U.el('option', { value: 'auto' }, 'Ligada (automática)'), U.el('option', { value: 'off' }, 'Desligada'));
  dec.value = CFG.get('hwDecode') || 'auto';
  const ai = U.el('select', {}, U.el('option', { value: 'GPU' }, 'Placa de vídeo'), U.el('option', { value: 'CPU' }, 'Processador'));
  ai.value = CFG.get('aiDevice') || 'GPU';
  const res = U.el('div', { class: 'hint' });
  const runTest = async () => {
    res.textContent = 'Testando…';
    const a = await EXP.detectHw(true);
    const gl = APP.engine.gl;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    res.innerHTML = `Prévia, cor, efeitos e 3D: <b class="ok">${r}</b><br>` +
      `IA (rosto e recorte): <b class="${AI.ready ? 'ok' : 'bad'}">${AI.ready ? (AI.delegate === 'GPU' ? 'placa de vídeo' : 'processador') : 'não carregou'}</b><br>` +
      `Codificar vídeo: Intel <b class="${a.qsv ? 'ok' : 'bad'}">${a.qsv ? 'funciona' : 'não'}</b> · NVIDIA <b class="${a.nvenc ? 'ok' : 'bad'}">${a.nvenc ? 'funciona' : 'não'}</b> · AMD <b class="${a.amf ? 'ok' : 'bad'}">${a.amf ? 'funciona' : 'não'}</b>` +
      (!a.qsv && !a.nvenc && !a.amf ? '<br>Sem codificador na placa: a exportação usa o processador.' : '');
  };
  UI.modal('Placa de vídeo', U.el('div', {},
    U.el('p', { style: { marginTop: 0, color: 'var(--tx2)' } }, 'O Furax Studio usa a placa de vídeo em todo o programa: prévia, cor, efeitos, 3D, IA de rosto e recorte, leitura e exportação de vídeo. Se algo falhar, ele volta sozinho para o processador.'),
    U.el('b', {}, 'Placas encontradas'), list,
    U.el('div', { class: 'grid2' },
      U.el('label', { class: 'field' }, U.el('span', {}, 'Placa para o programa (vale ao reabrir)'), power),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Codificador padrão na exportação'), enc),
      U.el('label', { class: 'field' }, U.el('span', {}, 'Leitura de vídeo pela placa'), dec),
      U.el('label', { class: 'field' }, U.el('span', {}, 'IA (rosto e recorte) roda na'), ai)),
    U.el('div', { class: 'btnrow' }, UI.button('Testar agora', runTest, 'primary')), res), [
    { label: 'Fechar' },
    { label: 'Salvar', primary: true, fn: () => {
      const restart = power.value !== CFG.get('gpuPower') || ai.value !== CFG.get('aiDevice');
      CFG.set('gpuPower', power.value); CFG.set('encoder', enc.value); CFG.set('hwDecode', dec.value); CFG.set('aiDevice', ai.value);
      if (restart) U.toast('Feche e abra o programa para trocar a placa.');
    } }], { width: '640px' });
  runTest();
};

APP.shortcutsDialog = () => {
  const rows = [['Espaço', 'Reproduzir / pausar'], ['J / K / L', 'Voltar 1 s / pausar / tocar'], ['← →', 'Quadro anterior / próximo (Shift: 1 segundo)'], ['↑ ↓', 'Corte anterior / próximo'],
    ['V', 'Ferramenta de seleção'], ['C', 'Navalha (cortar)'], ['T', 'Texto'], ['H', 'Mão'], ['S ou Ctrl+K', 'Cortar no cursor'], ['Delete', 'Apagar'], ['Shift+Delete', 'Apagar e fechar o espaço'],
    ['I / O', 'Marcar entrada / saída'], ['M', 'Marcador'], ['Ctrl+Z / Ctrl+Y', 'Desfazer / refazer'], ['Ctrl+C / Ctrl+V / Ctrl+D', 'Copiar / colar / duplicar'], ['Ctrl+roda do mouse', 'Zoom na linha do tempo'], ['Alt+clique', 'Selecionar só vídeo ou só áudio'], ['Ctrl+M', 'Exportar'], ['Esc', 'Sair do modo de pincel/máscara']];
  UI.modal('Atalhos do teclado', U.el('table', { style: { width: '100%', borderCollapse: 'collapse' } }, rows.map(([k, d]) => U.el('tr', {}, U.el('td', { style: { padding: '4px 8px', color: 'var(--acc2)', fontFamily: 'Consolas' } }, k), U.el('td', { style: { padding: '4px 8px' } }, d)))), [{ label: 'OK', primary: true }], { width: '560px' });
};
