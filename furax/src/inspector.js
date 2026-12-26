// Furax Studio - painel da direita: controles do clipe, cor, rosto/pessoa e mixer
'use strict';

const INS = { tab: 'controls' };
window.INS = INS;
let body = U.$('#rightBody');
INS.dock = 'color';
INS.hooks = [];
INS.hooksFirst = [];

U.$$('#rightTabs button').forEach((b) => b.addEventListener('click', () => INS.show(b.dataset.tab)));
INS.show = (tab) => {
  INS.tab = tab;
  U.$$('#rightTabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  INS.render();
};

INS.render = () => {
  UI.liveRows = [];
  const keepScroll = body.scrollTop;
  body.innerHTML = '';
  const c = S.firstSel();
  UI.curClip = c;
  if (INS.tab === 'mixer') body.appendChild(INS.mixer());
  else if (!c) body.appendChild(U.el('div', { class: 'noclip' }, 'Selecione um clipe na linha do tempo para ver os controles.'));
  else if (INS.tab === 'controls') INS.controls(c);
  else if (INS.tab === 'color') INS.colorPanel(c);
  else if (INS.tab === 'face') INS.facePanel(c);
  body.scrollTop = keepScroll;
  INS.renderDock();
};
INS.renderDock = () => {
  const saved = body;
  body = U.$('#dockBody');
  if (!body) { body = saved; return; }
  const keep = body.scrollTop;
  body.innerHTML = '';
  U.$('#dockTitle').textContent = { color: 'Cor Furax', face: 'Rosto e pessoa', mixer: 'Mixer de áudio' }[INS.dock];
  const c = S.firstSel();
  if (INS.dock === 'mixer') body.appendChild(INS.mixer());
  else if (!c) body.appendChild(U.el('div', { class: 'noclip' }, 'Selecione um clipe para ajustar a cor.'));
  else if (INS.dock === 'color') INS.colorPanel(c);
  else INS.facePanel(c);
  body.scrollTop = keep;
  body = saved;
};

const P = (o) => o;
const sl = (c, path, label, min, max, o = {}) => UI.slider(c, path, Object.assign({ label, min, max }, o));

INS.controls = (c) => {
  const m = S.media(c.mediaId);
  const head = U.el('div', { class: 'hint' }, U.el('b', {}, c.name || (m && m.name) || c.type), ` · ${U.tc(c.dur, S.p.settings.fps)}`);
  body.appendChild(head);
  for (const h of INS.hooksFirst) { const el = h(c); if (el) body.appendChild(el); }
  if (S.isVisual(c)) {
    body.appendChild(UI.section('Movimento', [
      sl(c, 'transform.x', 'Posição X', -S.p.settings.width, S.p.settings.width, { kf: true }),
      sl(c, 'transform.y', 'Posição Y', -S.p.settings.height, S.p.settings.height, { kf: true }),
      sl(c, 'transform.scale', 'Escala %', 1, 400, { kf: true, def: 100 }),
      sl(c, 'transform.rotation', 'Rotação °', -360, 360, { kf: true }),
      sl(c, 'transform.tiltX', 'Inclinação 3D X', -80, 80, { kf: true }),
      sl(c, 'transform.tiltY', 'Inclinação 3D Y', -80, 80, { kf: true }),
      UI.check(c, 'transform.flipH', 'Espelhar horizontal'),
      UI.check(c, 'transform.flipV', 'Espelhar vertical'),
      U.el('div', { class: 'btnrow' },
        UI.button('Encaixar nos 4 cantos…', () => APP.editPin(c), 'small'),
        c.transform.pin && c.transform.pin.on ? UI.button('Tirar encaixe', () => { S.commit(); c.transform.pin.on = false; UI.changed('clip'); }, 'small') : null,
        UI.button('Centralizar', () => { S.commit(); Object.assign(c.transform, { x: 0, y: 0 }); UI.changed('clip'); }, 'small'),
        UI.button('Preencher a tela', () => APP.fillFrame(c), 'small'))
    ]));
    body.appendChild(UI.section('Opacidade e mesclagem', [
      sl(c, 'transform.opacity', 'Opacidade %', 0, 100, { kf: true, def: 100 }),
      UI.select(c, 'transform.blend', 'Modo de mesclagem', G.BLENDS)
    ]));
    const vids = S.p.clips.filter((x) => (x.type === 'video' || x.type === 'image') && x.id !== c.id);
    body.appendChild(UI.section('Prender na mão ou rosto', [
      U.el('div', { class: 'hint' }, 'Segue a mão (ou o rosto) da pessoa de outro clipe, quadro a quadro.'),
      UI.check(c, 'attach.on', 'Ligado', (v) => { if (v && !c.attach.clipId && vids.length) c.attach.clipId = (vids.find((x) => x.start <= c.start + 0.01 && x.start + x.dur > c.start) || vids[0]).id; AI.init(); }),
      UI.select(c, 'attach.clipId', 'Seguir o clipe', [['', '—'], ...vids.map((x) => [x.id, (x.name || 'clipe') + ' (' + S.track(x.trackId).name + ')'])]),
      UI.select(c, 'attach.target', 'Ponto', [['hand', 'Palma da mão'], ['index', 'Ponta do dedo'], ['thumb', 'Polegar'], ['face', 'Testa (rosto)']]),
      sl(c, 'attach.offX', 'Ajuste X', -800, 800),
      sl(c, 'attach.offY', 'Ajuste Y', -800, 800)
    ]));
    body.appendChild(UI.section('Máscara', [
      UI.select(c, 'mask.type', 'Tipo', [['none', 'Nenhuma'], ['rect', 'Retângulo'], ['ellipse', 'Elipse'], ['pen', 'Desenho livre (caneta)']], () => INS.render()),
      c.mask.type !== 'none' && c.mask.type !== 'pen' ? sl(c, 'mask.x', 'Centro X', -2000, 2000, { kf: true }) : null,
      c.mask.type !== 'none' && c.mask.type !== 'pen' ? sl(c, 'mask.y', 'Centro Y', -2000, 2000, { kf: true }) : null,
      c.mask.type !== 'none' && c.mask.type !== 'pen' ? sl(c, 'mask.w', 'Largura', 1, 4000, { kf: true }) : null,
      c.mask.type !== 'none' && c.mask.type !== 'pen' ? sl(c, 'mask.h', 'Altura', 1, 4000, { kf: true }) : null,
      c.mask.type !== 'none' && c.mask.type !== 'pen' ? sl(c, 'mask.rot', 'Rotação', -180, 180) : null,
      c.mask.type !== 'none' ? sl(c, 'mask.feather', 'Suavizar borda', 0, 300) : null,
      c.mask.type !== 'none' ? sl(c, 'mask.expand', 'Expansão', -300, 300) : null,
      c.mask.type !== 'none' ? sl(c, 'mask.opacity', 'Opacidade da máscara %', 0, 100) : null,
      c.mask.type !== 'none' ? UI.check(c, 'mask.invert', 'Inverter') : null,
      c.mask.type !== 'none' ? UI.check(c, 'mask.fxOnly', 'Aplicar efeitos e cor só dentro da máscara (o resto do vídeo fica normal)') : null,
      c.mask.type === 'pen' ? U.el('div', { class: 'btnrow' }, UI.button('Desenhar no monitor', () => APP.drawMask(c), 'primary small'), UI.button('Limpar', () => { S.commit(); c.mask.points = []; UI.changed('clip'); }, 'small')) : null,
      c.mask.type === 'pen' ? U.el('div', { class: 'hint' }, 'Arraste no monitor contornando a área (ex.: a pessoa toda). Solte para fechar.') : null
    ]));
    const otherTracks = S.videoTracks().filter((t) => t.id !== c.trackId);
    body.appendChild(UI.section('Usar outra camada como máscara', [
      U.el('div', { class: 'hint' }, 'O clipe aparece só onde a camada escolhida tem conteúdo (ex.: um texto grande vira "janela" para este vídeo). A camada usada some da tela.'),
      UI.check(c, 'matte.on', 'Ligado', (v) => { if (v && !c.matte.trackId && otherTracks.length) c.matte.trackId = otherTracks[otherTracks.length - 1].id; }),
      UI.select(c, 'matte.trackId', 'Camada (trilha)', [['', '—'], ...otherTracks.map((t) => [t.id, t.name])]),
      UI.check(c, 'matte.invert', 'Inverter'),
      UI.check(c, 'matte.luma', 'Usar o brilho (luma) em vez da transparência')
    ]));
    if (c.type !== 'adjust') body.appendChild(UI.section('Corte das bordas', [
      sl(c, 'crop.l', 'Esquerda %', 0, 100), sl(c, 'crop.r', 'Direita %', 0, 100), sl(c, 'crop.t', 'Topo %', 0, 100), sl(c, 'crop.b', 'Base %', 0, 100)
    ]));
    body.appendChild(UI.section('Transições', [
      UI.select(c, 'transIn.type', 'Entrada', G.TRANSITIONS),
      sl(c, 'transIn.dur', 'Duração entrada (s)', 0.05, 5, { step: 0.05 }),
      UI.select(c, 'transOut.type', 'Saída', G.TRANSITIONS),
      sl(c, 'transOut.dur', 'Duração saída (s)', 0.05, 5, { step: 0.05 })
    ]));
  }
  if (c.type === 'video' || c.type === 'audio') {
    body.appendChild(UI.section('Velocidade e congelar', [
      U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, 'Velocidade'), U.el('div', { class: 'full' }, UI.button(`${c.speed || 1}x · mudar…`, () => APP.speedDialog(c), 'small'))),
      c.type === 'video' ? U.el('div', { class: 'btnrow' },
        UI.button(c.freeze != null ? 'Descongelar' : 'Congelar o clipe inteiro neste quadro', () => { S.commit(); c.freeze = c.freeze != null ? null : S.time >= c.start && S.time < c.start + c.dur ? c.in + (S.time - c.start) * (c.speed || 1) : c.in; UI.changed('clip'); INS.render(); }, 'small'),
        UI.button('Inserir quadro congelado (3 s)', () => APP.freezeFrame(c, S.time, 3), 'small')) : null
    ]));
  }
  if (S.isVisual(c) && c.type !== 'adjust') INS.fxSections(c);
  if (c.type === 'adjust') { INS.fxSections(c); body.appendChild(U.el('div', { class: 'hint' }, 'A camada de ajuste aplica cor e efeitos em tudo que está nas trilhas de baixo. Use a aba Cor.')); }
  if (c.type === 'text') {
    const t = 'textProps.';
    body.appendChild(UI.section('Texto', [
      UI.textArea(c, t + 'text', 'Texto'),
      INS.fontPicker(c, t + 'font'),
      sl(c, t + 'size', 'Tamanho', 8, 600),
      UI.color(c, t + 'color', 'Cor'),
      UI.check(c, t + 'bold', 'Negrito'), UI.check(c, t + 'italic', 'Itálico'),
      UI.select(c, t + 'align', 'Alinhamento', [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']]),
      sl(c, t + 'spacing', 'Espaço entre letras', -10, 60),
      sl(c, t + 'lineHeight', 'Altura da linha', 0.7, 2.5, { step: 0.05 }),
      sl(c, t + 'strokeWidth', 'Contorno', 0, 30), UI.color(c, t + 'strokeColor', 'Cor do contorno'),
      UI.check(c, t + 'shadow', 'Sombra'),
      UI.check(c, t + 'bg', 'Fundo atrás do texto'), UI.color(c, t + 'bgColor', 'Cor do fundo'), sl(c, t + 'bgOpacity', 'Opacidade do fundo', 0, 100)
    ]));
  }
  if (c.type === 'shape') {
    const s = 'shapeProps.';
    const card = c.shapeProps.kind === 'glassCard';
    body.appendChild(UI.section(card ? 'Cartão de vidro' : 'Forma', [
      UI.select(c, s + 'kind', 'Tipo', G.SHAPES.concat(G.FRAMES, G.DEVICES, [['glassCard', 'Cartão de vidro']]), () => INS.render()),
      UI.color(c, s + 'color', card ? 'Degradê: cor 1' : 'Cor'), UI.color(c, s + 'color2', card ? 'Degradê: cor 2' : 'Cor 2 / texto'),
      sl(c, s + 'width', 'Largura', 10, 4000), sl(c, s + 'height', 'Altura', 10, 4000),
      sl(c, s + 'radius', 'Arredondar', 0, 400), sl(c, s + 'stroke', 'Borda / espessura', 0, 200), UI.color(c, s + 'strokeColor', 'Cor da borda'),
      card ? null : UI.textArea(c, s + 'text', 'Texto (barra de nome, balão, polaroide)'),
      card ? UI.textArea(c, s + 'name', 'Nome') : null,
      card ? UI.textArea(c, s + 'subtitle', 'Profissão / @perfil') : null,
      card ? UI.textArea(c, s + 'lines', 'Contatos (um por linha)') : null,
      card ? UI.select(c, s + 'photo', 'Foto', [['', 'Sem foto'], ...S.p.media.filter((m) => m.kind === 'image').map((m) => [m.id, m.name])]) : null,
      card ? sl(c, s + 'glass', 'Transparência do vidro', 0, 100) : null
    ]));
  }
  if (c.type === 'solid') body.appendChild(UI.section('Cor sólida', [UI.color(c, 'solidColor', 'Cor')]));
  if (c.type === 'overlay') {
    const o = 'ov.';
    body.appendChild(UI.section('Sobreposição', [
      UI.select(c, o + 'kind', 'Efeito', FX2.OVERLAYS.concat(FX2.BACKGROUNDS), (v) => { const d = FX2.defaults(v); c.ov.color = d.color; c.ov.color2 = d.color2; INS.render(); }),
      UI.color(c, o + 'color', 'Cor 1'), UI.color(c, o + 'color2', 'Cor 2'),
      sl(c, o + 'size', 'Tamanho', 5, 200), sl(c, o + 'speed', 'Velocidade', 5, 200), sl(c, o + 'density', 'Quantidade', 5, 200),
      sl(c, o + 'seed', 'Variação', 1, 99),
      c.ov.kind === 'countdown' ? sl(c, o + 'from', 'Contar a partir de', 1, 60) : null
    ]));
  }
  if (c.type === 'model3d') INS.panel3d(c);
  for (const h of INS.hooks) { const el = h(c); if (el) body.appendChild(el); }
  if (c.type === 'audio') {
    body.appendChild(UI.section('Áudio', [
      sl(c, 'volume', 'Volume %', 0, 300, { kf: true, def: 100, linked: false }),
      sl(c, 'fadeIn', 'Aumentar no início (s)', 0, 10, { step: 0.1 }),
      sl(c, 'fadeOut', 'Diminuir no fim (s)', 0, 10, { step: 0.1 }),
      UI.check(c, 'muted', 'Silenciar este clipe')
    ]));
  }
};

INS.fontPicker = (c, path) => {
  const inp = U.el('input', { list: 'fontList', value: S.get(c, path) });
  let dl = U.$('#fontList');
  if (!dl) { dl = U.el('datalist', { id: 'fontList' }, G.FONTS.map((f) => U.el('option', { value: f }))); document.body.appendChild(dl); }
  inp.addEventListener('change', () => { S.commit(); S.set(c, path, inp.value); UI.changed('param'); });
  inp.addEventListener('keydown', (e) => e.stopPropagation());
  return U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, 'Fonte'), U.el('div', { class: 'full' }, inp));
};

INS.fxSections = (c) => {
  const f = 'fx.';
  body.appendChild(UI.section('Efeitos de imagem', [
    sl(c, f + 'blur', 'Desfoque', 0, 150),
    sl(c, 'color.sharpen', 'Nitidez', 0, 100),
    sl(c, f + 'glow', 'Brilho (glow)', 0, 100),
    sl(c, f + 'pixelate', 'Pixelizar', 0, 60),
    sl(c, f + 'grain', 'Granulado', 0, 100),
    sl(c, f + 'posterize', 'Posterizar (níveis)', 0, 16),
    UI.check(c, f + 'invert', 'Inverter cores'),
    UI.select(c, f + 'mirror', 'Espelho (caleidoscópio)', [['none', 'Nenhum'], ['h', 'Metade horizontal'], ['v', 'Metade vertical']]),
    sl(c, f + 'halftone.size', 'Meio-tom (pontinhos)', 0, 60),
    c.fx.halftone.size > 0 ? UI.color(c, f + 'halftone.color', 'Cor dos pontos') : null,
    c.fx.halftone.size > 0 ? UI.color(c, f + 'halftone.bg', 'Cor do fundo') : null,
    c.fx.halftone.size > 0 ? UI.check(c, f + 'halftone.transparent', 'Fundo transparente') : null
  ]));
  body.appendChild(UI.section('Chroma key (fundo verde/azul)', [
    UI.check(c, f + 'chroma.on', 'Ligado'),
    U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, 'Cor a remover'), U.el('div', { class: 'full', style: { display: 'flex', gap: '6px' } },
      (() => { const i = U.el('input', { type: 'color', value: c.fx.chroma.color }); i.oninput = () => { S.commitCoalesce('ck'); c.fx.chroma.color = i.value; UI.changed('param'); }; return i; })(),
      UI.button('Conta-gotas', () => APP.eyedropper(c), 'small'))),
    sl(c, f + 'chroma.tol', 'Tolerância', 0, 100), sl(c, f + 'chroma.soft', 'Suavidade', 0, 100), sl(c, f + 'chroma.spill', 'Tirar reflexo verde', 0, 100)
  ]));
  body.appendChild(UI.section('Borda, cantos e sombra', [
    sl(c, f + 'border.width', 'Borda', 0, 100), UI.color(c, f + 'border.color', 'Cor da borda'), sl(c, f + 'border.radius', 'Cantos arredondados', 0, 600),
    UI.check(c, f + 'shadow.on', 'Sombra projetada'), sl(c, f + 'shadow.dist', 'Distância', 0, 100), sl(c, f + 'shadow.blur', 'Desfoque da sombra', 0, 100), sl(c, f + 'shadow.opacity', 'Opacidade da sombra', 0, 100)
  ]));
};

INS.panel3d = (c) => {
  const d = 'd3.';
  body.appendChild(UI.section('Objeto 3D', [
    UI.select(c, d + 'kind', 'Objeto', (window.T3 ? T3.KINDS : []), () => INS.render()),
    c.d3.kind === 'text' ? UI.textArea(c, d + 'text', 'Texto 3D') : null,
    c.d3.kind === 'text' ? UI.select(c, d + 'font', 'Fonte 3D', window.T3 ? T3.FONTS : []) : null,
    c.d3.kind === 'file' ? U.el('div', { class: 'btnrow' }, UI.button('Escolher modelo (.glb, .gltf, .obj)…', async () => {
      const r = await U.ipc.invoke('open-dialog', { properties: ['openFile'], filters: [{ name: 'Modelos 3D', extensions: ['glb', 'gltf', 'obj'] }] });
      if (!r.canceled && r.filePaths[0]) { S.commit(); c.d3.file = r.filePaths[0]; UI.changed('clip'); INS.render(); }
    }, 'small'), U.el('span', { class: 'hint' }, c.d3.file ? U.path.basename(c.d3.file) : '')) : null,
    UI.select(c, d + 'material', 'Material', window.T3 ? T3.MATERIALS : []),
    UI.color(c, d + 'color', 'Cor'), UI.color(c, d + 'color2', 'Cor 2'),
    c.d3.kind === 'text' ? sl(c, d + 'depth', 'Profundidade', 1, 200) : null,
    c.d3.kind === 'text' ? sl(c, d + 'bevel', 'Chanfro', 0, 20) : null,
    sl(c, d + 'size', 'Tamanho', 10, 400)
  ]));
  body.appendChild(UI.section('Posição 3D e animação', [
    sl(c, d + 'rotX', 'Girar X', -180, 180, { kf: true }), sl(c, d + 'rotY', 'Girar Y', -180, 180, { kf: true }), sl(c, d + 'rotZ', 'Girar Z', -180, 180, { kf: true }),
    sl(c, d + 'posX', 'Posição X', -1500, 1500, { kf: true }), sl(c, d + 'posY', 'Posição Y', -1000, 1000, { kf: true }), sl(c, d + 'posZ', 'Profundidade Z', -3000, 800, { kf: true }),
    sl(c, d + 'scale', 'Escala %', 1, 400, { kf: true }),
    sl(c, d + 'spin', 'Girar sozinho (°/s)', -360, 360),
    UI.check(c, d + 'float', 'Flutuar'),
    UI.select(c, d + 'intro', 'Entrada', [['none', 'Nenhuma'], ['zoom', 'Zoom'], ['drop', 'Cair de cima'], ['spin', 'Girando']]),
    sl(c, d + 'introDur', 'Duração da entrada (s)', 0.1, 5, { step: 0.1 })
  ]));
  body.appendChild(UI.section('Luz e sombra 3D', [
    sl(c, d + 'lightAngle', 'Direção da luz', -180, 180), sl(c, d + 'lightHeight', 'Altura da luz', 0, 90), sl(c, d + 'light', 'Intensidade', 0, 300),
    UI.color(c, d + 'lightColor', 'Cor da luz'), sl(c, d + 'ambient', 'Luz ambiente', 0, 200),
    UI.check(c, d + 'shadow', 'Sombra no chão'), UI.check(c, d + 'envLight', 'Reflexos de estúdio')
  ]));
};

// ---------- Cor ----------
INS.colorPanel = (c) => {
  if (!S.isVisual(c)) { body.appendChild(U.el('div', { class: 'noclip' }, 'Cor vale para clipes de vídeo, imagem, gráficos e camadas de ajuste.')); return; }
  const k = 'color.';
  body.appendChild(U.el('div', { class: 'btnrow', style: { padding: '8px 10px' } },
    UI.button('Abrir Sala de cor', () => CR.show(), 'primary small'),
    UI.button('Cor automática', () => APP.autoColor(c), 'small'),
    UI.button('Redefinir cor', () => { S.commit(); c.color = S.defaultColor(); UI.changed('clip'); INS.render(); }, 'small'),
    UI.button('Copiar cor', () => APP.copyAttrs(c, ['color']), 'small'),
    UI.button('Colar cor', () => APP.pasteAttrs(), 'small')));
  body.appendChild(UI.section('Correção básica', [
    sl(c, k + 'temp', 'Temperatura', -100, 100), sl(c, k + 'tint', 'Tonalidade', -100, 100),
    sl(c, k + 'exposure', 'Exposição', -3, 3, { step: 0.05 }), sl(c, k + 'contrast', 'Contraste', -100, 100),
    sl(c, k + 'highlights', 'Realces', -100, 100), sl(c, k + 'shadows', 'Sombras', -100, 100),
    sl(c, k + 'whites', 'Brancos', -100, 100), sl(c, k + 'blacks', 'Pretos', -100, 100),
    sl(c, k + 'saturation', 'Saturação', 0, 200, { def: 100 })
  ]));
  const li = G.LOOKS.findIndex((l) => l[0] === c.color.look);
  const step = (d) => { S.commit(); c.color.look = G.LOOKS[(li + d + G.LOOKS.length) % G.LOOKS.length][0]; UI.changed('clip'); };
  body.appendChild(UI.section('Criativo', [
    U.el('div', { class: 'lookpick' }, U.el('button', { class: 'tbtn', html: U.icons.stepB, onclick: () => step(-1) }),
      U.el('div', { class: 'lookname', style: { background: 'linear-gradient(135deg,' + (LOOK_SW[c.color.look] || '#444') + ', #1b1c22)' } }, G.LOOKS[li < 0 ? 0 : li][1]),
      U.el('button', { class: 'tbtn', html: U.icons.stepF, onclick: () => step(1) })),
    UI.select(c, k + 'look', 'Look (estilo pronto)', G.LOOKS),
    sl(c, k + 'lookAmount', 'Intensidade do look', 0, 100, { def: 100 }),
    sl(c, k + 'fade', 'Filme desbotado', 0, 100), sl(c, k + 'sharpen', 'Nitidez', 0, 100), sl(c, k + 'vibrance', 'Vibração', -100, 100)
  ]));
  body.appendChild(UI.section('Curvas', [INS.curveEditor(c)]));
  body.appendChild(UI.section('Rodas de cor', [INS.wheels(c)]));
  const names = [['red', 'Vermelho', '#ff4040'], ['orange', 'Laranja', '#ff9a30'], ['yellow', 'Amarelo', '#ffe040'], ['green', 'Verde', '#40d060'], ['aqua', 'Ciano', '#40e0e0'], ['blue', 'Azul', '#4070ff'], ['purple', 'Roxo', '#a050ff'], ['magenta', 'Magenta', '#ff40c0']];
  INS.hslSel = INS.hslSel || 'red';
  const pick = U.el('div', { class: 'chan' }, names.map(([n, l, col]) => {
    const b = U.el('button', { class: INS.hslSel === n ? 'on' : '', title: l, style: { background: col, height: '18px' } });
    b.onclick = () => { INS.hslSel = n; INS.render(); };
    return b;
  }));
  const cur = names.find((x) => x[0] === INS.hslSel);
  body.appendChild(UI.section('Matiz, saturação e luminância (HSL)', [
    pick, U.el('div', { class: 'hint' }, 'Ajustando: ' + cur[1]),
    sl(c, k + 'hsl.' + INS.hslSel + '.h', 'Matiz', -60, 60), sl(c, k + 'hsl.' + INS.hslSel + '.s', 'Saturação', -100, 100), sl(c, k + 'hsl.' + INS.hslSel + '.l', 'Luminância', -100, 100)
  ]));
  body.appendChild(UI.section('Vinheta', [
    sl(c, k + 'vignette.amount', 'Quantidade', -100, 100), sl(c, k + 'vignette.mid', 'Ponto médio', 0, 100),
    sl(c, k + 'vignette.round', 'Arredondamento', 0, 100), sl(c, k + 'vignette.feather', 'Difusão', 0, 100)
  ]));
};

const LOOK_SW = { none: '#555', bw: '#999', sepia: '#a5794a', vintage: '#c9a27a', cinema: '#2b7a8a', warm: '#e09040', cool: '#4a7ad0', faded: '#b0a8a0', noir: '#222', vivid: '#e04080', summer: '#f0c040', dusk: '#b05a8a', dream: '#e0c0e0', matrix: '#2a8a3a', kodak: '#c08a50', bleach: '#8a9090' };
INS.curveEditor = (c) => {
  INS.curveCh = INS.curveCh || 'master';
  const wrap = U.el('div');
  const chans = [['master', 'Brilho'], ['r', 'Vermelho'], ['g', 'Verde'], ['b', 'Azul']];
  wrap.appendChild(U.el('div', { class: 'chan' }, chans.map(([k, l]) => U.el('button', { class: INS.curveCh === k ? 'on' : '', onclick: () => { INS.curveCh = k; INS.render(); } }, l))));
  const box = U.el('div', { class: 'curve-box' });
  const cv = U.el('canvas', { width: 300, height: 220 });
  box.appendChild(cv);
  wrap.appendChild(box);
  wrap.appendChild(U.el('div', { class: 'hint' }, 'Clique para criar ponto, arraste para mover, clique com o botão direito para apagar.'));
  wrap.appendChild(UI.button('Redefinir curva', () => { S.commit(); c.color.curves[INS.curveCh] = [[0, 0], [1, 1]]; UI.changed('param'); draw(); }, 'small'));
  const col = { master: '#ffffff', r: '#ff5c5c', g: '#5cff7a', b: '#5c8cff' }[INS.curveCh];
  const pts = () => c.color.curves[INS.curveCh];
  function draw() {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.fillStyle = '#0c0d10'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#262932'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); }
    g.strokeStyle = '#3a3e4a'; g.beginPath(); g.moveTo(0, H); g.lineTo(W, 0); g.stroke();
    const lut = G.curveLut(pts());
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 256; i++) { const x = i / 255 * W, y = H - lut[i] * H; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = col;
    for (const [x, y] of pts()) { g.beginPath(); g.arc(x * W, H - y * H, 5, 0, Math.PI * 2); g.fill(); }
  }
  draw();
  let dragI = -1;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [U.clamp((e.clientX - r.left) / r.width, 0, 1), U.clamp(1 - (e.clientY - r.top) / r.height, 0, 1)]; };
  cv.addEventListener('mousedown', (e) => {
    const [x, y] = pos(e);
    const p = pts();
    let idx = p.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 0.05);
    S.commit();
    if (e.button === 2) { if (idx > 0 && idx < p.length - 1) { p.splice(idx, 1); UI.changed('param'); draw(); } return; }
    if (idx < 0) { p.push([x, y]); p.sort((a, b) => a[0] - b[0]); idx = p.findIndex((q) => q[0] === x && q[1] === y); }
    dragI = idx;
    UI.changed('param'); draw();
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', (e) => {
    if (dragI < 0 || !cv.isConnected) return;
    const [x, y] = pos(e);
    const p = pts();
    const lo = dragI > 0 ? p[dragI - 1][0] + 0.01 : 0, hi = dragI < p.length - 1 ? p[dragI + 1][0] - 0.01 : 1;
    p[dragI] = [dragI === 0 ? 0 : dragI === p.length - 1 ? 1 : U.clamp(x, lo, hi), y];
    UI.changed('param'); draw();
  });
  window.addEventListener('mouseup', () => { dragI = -1; });
  return wrap;
};

INS.wheels = (c) => {
  const wrap = U.el('div', { class: 'wheels' });
  for (const [k, l] of [['shadows', 'Sombras'], ['mids', 'Meios-tons'], ['highs', 'Realces']]) {
    const w = c.color.wheels[k];
    const cv = U.el('canvas', { width: 96, height: 96 });
    const draw = () => {
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 96, 96);
      for (let a = 0; a < 360; a += 2) {
        g.beginPath(); g.moveTo(48, 48); g.arc(48, 48, 46, (a - 1) * Math.PI / 180, (a + 2) * Math.PI / 180);
        g.fillStyle = `hsl(${(360 - a) % 360},70%,50%)`; g.fill();
      }
      const rg = g.createRadialGradient(48, 48, 0, 48, 48, 46); rg.addColorStop(0, 'rgba(60,60,60,1)'); rg.addColorStop(1, 'rgba(60,60,60,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(48, 48, 46, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(48 + w.x * 46, 48 - w.y * 46, 5, 0, Math.PI * 2); g.stroke();
    };
    draw();
    let down = false;
    const set = (e) => {
      const r = cv.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = -(e.clientY - r.top - r.height / 2) / (r.height / 2);
      const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
      w.x = x; w.y = y; draw(); UI.changed('param');
    };
    cv.addEventListener('mousedown', (e) => { down = true; S.commit(); set(e); });
    cv.addEventListener('dblclick', () => { S.commit(); w.x = 0; w.y = 0; w.l = 0; draw(); UI.changed('param'); INS.render(); });
    window.addEventListener('mousemove', (e) => { if (down && cv.isConnected) set(e); });
    window.addEventListener('mouseup', () => { down = false; });
    const lum = U.el('input', { type: 'range', min: -100, max: 100, value: w.l });
    lum.oninput = () => { S.commitCoalesce('wl' + k); w.l = +lum.value; UI.changed('param'); };
    wrap.appendChild(U.el('div', { class: 'wheel' }, cv, l, lum));
  }
  return U.el('div', {}, wrap, U.el('div', { class: 'hint' }, 'Arraste o ponto para tingir. Dois cliques zeram a roda.'));
};

// ---------- Rosto e pessoa ----------
INS.facePanel = (c) => {
  const ok = c.type === 'video' || c.type === 'image';
  if (!ok) { body.appendChild(U.el('div', { class: 'noclip' }, 'Estas ferramentas valem para clipes de vídeo e de foto.')); return; }
  body.appendChild(U.el('div', { class: 'hint' }, AI.ready ? `IA pronta (${AI.delegate === 'GPU' ? 'usando a placa de vídeo' : 'usando o processador'}). Tudo roda no seu PC.` : AI.failed ? 'A IA não carregou: ' + AI.lastErr : 'Carregando a IA…'));
  const f = 'face.';
  body.appendChild(UI.section('Retoque do rosto', [
    U.el('div', { class: 'btnrow' }, UI.button('Automático', () => { S.commit(); AI.autoFace(c.face); AI.init(); UI.changed('clip'); INS.render(); }, 'primary small'), UI.button('Zerar', () => { S.commit(); c.face = S.defaultFace(); UI.changed('clip'); INS.render(); }, 'small')),
    UI.check(c, f + 'on', 'Ligado', (v) => { if (v) AI.init(); }),
    U.el('div', { class: 'hint' }, 'Pele'),
    sl(c, f + 'smooth', 'Suavizar pele', 0, 100), sl(c, f + 'texture', 'Manter textura', 0, 100), sl(c, f + 'tone', 'Uniformizar tom', 0, 100),
    sl(c, f + 'darkCircles', 'Clarear olheiras', 0, 100), sl(c, f + 'brighten', 'Iluminar rosto', -100, 100),
    U.el('div', { class: 'hint' }, 'Formato'),
    sl(c, f + 'eyeSize', 'Tamanho dos olhos', -100, 100), sl(c, f + 'eyeHeight', 'Altura dos olhos', -100, 100),
    sl(c, f + 'noseWidth', 'Largura do nariz', -100, 100), sl(c, f + 'noseHeight', 'Comprimento do nariz', -100, 100),
    sl(c, f + 'mouthWidth', 'Largura da boca', -100, 100), sl(c, f + 'smile', 'Sorriso', -100, 100),
    sl(c, f + 'faceWidth', 'Largura do rosto', -100, 100), sl(c, f + 'jaw', 'Mandíbula', -100, 100),
    sl(c, f + 'chin', 'Queixo', -100, 100), sl(c, f + 'forehead', 'Testa', -100, 100)
  ]));
  const s = 'seg.';
  const fills = S.p.media.filter((m) => m.kind === 'image' || m.kind === 'video');
  body.appendChild(UI.section('Recorte de pessoa', [
    U.el('div', { class: 'hint' }, 'Tira o fundo da pessoa sem tela verde, em foto e vídeo. Ponha um fundo novo na trilha de baixo.'),
    UI.check(c, s + 'on', 'Ligado', (v) => { if (v) AI.init(); }),
    sl(c, s + 'thr', 'Limite', 0.05, 0.95, { step: 0.01 }), sl(c, s + 'feather', 'Suavizar borda', 0, 0.4, { step: 0.01 }),
    UI.check(c, s + 'invert', 'Inverter (tirar a pessoa, deixar o fundo)'),
    sl(c, s + 'bgBlur', 'Desfocar fundo em vez de tirar', 0, 60),
    U.el('div', { class: 'btnrow' }, UI.button('Criar camada da pessoa por cima', () => APP.personLayer(c), 'small'), UI.button('Painéis com poses…', () => APP.posePanels(c), 'small'))
  ]));
  body.appendChild(UI.section('Contorno e energia', [
    UI.check(c, s + 'outline', 'Contorno brilhante'), UI.color(c, s + 'outlineColor', 'Cor do contorno'),
    sl(c, s + 'outlineWidth', 'Espessura', 1, 40), sl(c, s + 'outlineGlow', 'Brilho', 0, 100),
    UI.check(c, s + 'aura', 'Aura de energia'), UI.color(c, s + 'auraColor', 'Cor da aura'), sl(c, s + 'auraAmount', 'Força da aura', 0, 100)
  ]));
  body.appendChild(UI.section('Desintegrar em partículas', [
    U.el('div', { class: 'hint' }, 'Anime "Progresso" de 0 a 1 com o losango (quadros-chave).'),
    sl(c, s + 'dis', 'Progresso', 0, 1, { step: 0.01, kf: true }),
    sl(c, s + 'disAngle', 'Direção °', -180, 180), sl(c, s + 'disDist', 'Distância', 20, 1500), sl(c, s + 'disSize', 'Tamanho das partículas', 2, 40)
  ]));
  body.appendChild(UI.section('Dupla exposição', [
    U.el('div', { class: 'hint' }, 'Mostra outra foto/vídeo (ex.: paisagem) dentro da silhueta da pessoa.'),
    UI.select(c, s + 'fillMediaId', 'Imagem de dentro', [['', 'Nenhuma'], ...fills.map((m) => [m.id, m.name])], (v) => { if (v) { c.seg.on = true; AI.init(); } else c.seg.fillMediaId = null; }),
    sl(c, s + 'fillMix', 'Mistura', 0, 100)
  ]));
};

// ---------- Mixer ----------
INS.mixer = () => {
  const wrap = U.el('div', { class: 'mixer' });
  const strip = (name, getDb, setDb, extra) => {
    const fader = U.el('input', { type: 'range', class: 'fader', min: -60, max: 12, step: 0.5, value: getDb() });
    const db = U.el('div', { class: 'db' }, getDb().toFixed(1) + ' dB');
    fader.oninput = () => { S.commitCoalesce('mx' + name); setDb(+fader.value); db.textContent = (+fader.value).toFixed(1) + ' dB'; };
    fader.ondblclick = () => { setDb(0); fader.value = 0; db.textContent = '0.0 dB'; };
    return U.el('div', { class: 'strip' }, U.el('div', { class: 'nm' }, name), extra || null, fader, db);
  };
  for (const t of S.audioTracks()) {
    const pad = U.el('div', { class: 'pan', title: 'Posição do som: esquerda/direita e frente/trás (para 5.1 e 7.1)' });
    const dot = U.el('div', { class: 'dot' });
    pad.appendChild(dot);
    const place = () => { dot.style.left = ((t.pan.x + 1) / 2 * 100) + '%'; dot.style.top = ((1 - (t.pan.y + 1) / 2) * 100) + '%'; };
    place();
    let down = false;
    const set = (e) => { const r = pad.getBoundingClientRect(); t.pan.x = U.clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); t.pan.y = U.clamp(1 - (e.clientY - r.top) / r.height * 2, -1, 1); place(); S.dirty = true; };
    pad.addEventListener('mousedown', (e) => { down = true; S.commit(); set(e); });
    pad.addEventListener('dblclick', () => { t.pan.x = 0; t.pan.y = 1; place(); });
    window.addEventListener('mousemove', (e) => { if (down && pad.isConnected) set(e); });
    window.addEventListener('mouseup', () => { down = false; });
    const mini = (label, key, min, max) => { const r = U.el('input', { type: 'range', min, max, value: t.pan[key], style: { width: '76px' }, title: label }); r.oninput = () => { S.commitCoalesce('pn' + key + t.id); t.pan[key] = +r.value / (key === 'width' ? 100 : 1); }; if (key === 'width') r.value = t.pan.width * 100; return U.el('div', { style: { fontSize: '10px', color: 'var(--tx3)', textAlign: 'center' } }, label, r); };
    const mb = U.el('div', { class: 'mb' },
      U.el('button', { class: 'm' + (t.muted ? ' on' : ''), onclick: () => { S.commit(); t.muted = !t.muted; S.emit('tracks'); INS.render(); } }, 'M'),
      U.el('button', { class: 's' + (t.solo ? ' on' : ''), onclick: () => { S.commit(); t.solo = !t.solo; S.emit('tracks'); INS.render(); } }, 'S'));
    wrap.appendChild(strip(t.name, () => t.volume || 0, (v) => { t.volume = v; }, U.el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } }, pad, mini('Largura', 'width', 0, 100), mini('Centro', 'center', 0, 100), mini('Grave (LFE)', 'lfe', 0, 100), mb)));
  }
  wrap.appendChild(strip('Master', () => S.p.master.volume || 0, (v) => { S.p.master.volume = v; }));
  return U.el('div', {}, U.el('div', { class: 'hint' }, 'Cada trilha de áudio tem volume e posição. Na exportação em 5.1 ou 7.1, a posição do ponto decide em quais caixas o som sai.'), wrap);
};
