// Furax Studio - painel da esquerda: mídias do projeto, efeitos, gráficos e 3D
'use strict';

const LIB = { tab: 'project' };
window.LIB = LIB;
const lbody = U.$('#leftBody');

U.$$('#leftTabs button').forEach((b) => b.addEventListener('click', () => LIB.show(b.dataset.tab)));
LIB.show = (tab) => {
  LIB.tab = tab;
  U.$$('#leftTabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  LIB.render();
};

LIB.render = () => {
  lbody.innerHTML = '';
  if (LIB.tab === 'project') LIB.bin();
  else if (LIB.tab === 'effects') LIB.effects();
  else if (LIB.tab === 'graphics') LIB.graphics();
  else LIB.three();
};

let binFilter = '';
LIB.bin = () => {
  const search = U.el('input', { type: 'search', placeholder: 'Buscar mídia…', value: binFilter });
  search.addEventListener('input', () => { binFilter = search.value; drawItems(); });
  search.addEventListener('keydown', (e) => e.stopPropagation());
  lbody.appendChild(U.el('div', { class: 'bin-tools' }, U.el('button', { class: 'btn', onclick: () => APP.cmd('import'), html: U.icons.import + ' Importar' }), search));
  const grid = U.el('div', { class: 'bin' });
  lbody.appendChild(grid);
  function drawItems() {
    grid.innerHTML = '';
    const items = S.p.media.filter((m) => !binFilter || m.name.toLowerCase().includes(binFilter.toLowerCase()));
    if (!items.length) { grid.appendChild(U.el('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'Arraste vídeos, músicas e fotos para cá,', U.el('br'), 'ou clique em Importar.')); return; }
    for (const m of items) {
      const th = U.el('div', { class: 'th2', html: m.thumb ? '' : U.icons[m.kind === 'audio' ? 'music' : m.kind === 'image' ? 'image' : 'film'] });
      if (m.thumb) th.style.backgroundImage = `url(${m.thumb})`;
      const it = U.el('div', { class: 'mi', draggable: 'true', title: `${m.name}\n${m.width ? m.width + 'x' + m.height + ' · ' : ''}${m.duration ? U.short(m.duration) : ''}${m.proxy ? '\n(usando cópia compatível)' : ''}` },
        th, m.duration ? U.el('span', { class: 'du' }, U.short(m.duration)) : null, U.el('div', { class: 'nm' }, m.name),
        m.status ? U.el('div', { class: 'pr' }, m.status) : null);
      it.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/media-id', m.id); });
      it.addEventListener('dblclick', () => APP.insertMedia(m));
      it.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        UI.ctx(e.clientX, e.clientY, [
          { label: 'Pôr na linha do tempo (no cursor)', fn: () => APP.insertMedia(m) },
          (m.kind === 'video' || m.kind === 'image') ? { label: 'Ajustar a sequência ao tamanho desta mídia', fn: () => APP.matchSequence(m) } : null,
          { label: 'Mostrar na pasta', fn: () => U.ipc.send('show-in-folder', m.path) },
          { label: 'Tirar do projeto', fn: () => { if (S.p.clips.some((c) => c.mediaId === m.id)) return U.toast('Esta mídia está em uso na linha do tempo.'); S.p.media = S.p.media.filter((x) => x !== m); S.emit('media'); } }
        ]);
      });
      grid.appendChild(it);
    }
  }
  drawItems();
  LIB.redrawBin = drawItems;
};

function sec(title, items, open) {
  const s = U.el('div', { class: 'lib-sec' + (open ? ' open' : '') });
  const h = U.el('h4', { html: U.icons.chevron + ' ' + title });
  h.onclick = () => s.classList.toggle('open');
  const box = U.el('div', { class: 'lib-items' });
  for (const it of items) {
    const el = U.el('div', { class: 'li', draggable: 'true', title: it.tip || 'Clique para aplicar no clipe selecionado (ou arraste para a linha do tempo)' }, it.color ? U.el('span', { class: 'sw', style: { background: it.color } }) : null, it.label);
    el.addEventListener('click', () => LIB.apply(it.data));
    el.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/lib', JSON.stringify(it.data)));
    box.appendChild(el);
  }
  s.append(h, box);
  return s;
}

const LOOK_COLORS = { none: '#555', bw: '#999', sepia: '#a5794a', vintage: '#c9a27a', cinema: '#2b7a8a', warm: '#e09040', cool: '#4a7ad0', faded: '#b0a8a0', noir: '#222', vivid: '#e04080', summer: '#f0c040', dusk: '#b05a8a', dream: '#e0c0e0', matrix: '#2a8a3a', kodak: '#c08a50', bleach: '#8a9090' };

LIB.effects = () => {
  lbody.appendChild(U.el('div', { class: 'hint' }, 'Clique para aplicar no clipe selecionado, ou arraste para cima de um clipe.'));
  lbody.appendChild(sec('Efeitos prontos (um clique)', APP.TEMPLATES.map((t) => ({ label: t.name, tip: t.tip, data: { kind: 'template', id: t.id } })), true));
  lbody.appendChild(sec('Looks de cor', G.LOOKS.filter((l) => l[0] !== 'none').map(([k, l]) => ({ label: l, color: LOOK_COLORS[k], data: { kind: 'look', look: k } })), true));
  lbody.appendChild(sec('Efeitos de imagem', G.FX_PRESETS.map((p, i) => ({ label: p.name, data: { kind: 'fx', i } }))));
  lbody.appendChild(sec('Pincel de efeito', [
    ['sketch', 'Lápis (grafite)'], ['sketchColor', 'Lápis de cor'], ['watercolor', 'Aquarela'], ['neonSketch', 'Traço neon'], ['blurBrush', 'Desfoque'], ['bwBrush', 'Preto e branco']
  ].map(([k, l]) => ({ label: l, tip: 'Pinte no monitor: o efeito aparece por onde o pincel passar', data: { kind: 'brush', mode: k } }))));
  lbody.appendChild(sec('Transições', G.TRANSITIONS.filter((t) => t[0] !== 'none').map(([k, l]) => ({ label: l, tip: 'Clique: entrada e saída. Arraste para o começo ou fim do clipe.', data: { kind: 'trans', type: k } }))));
  lbody.appendChild(sec('Outros', [
    { label: 'Camada de ajuste', tip: 'Aplica cor e efeitos em tudo abaixo', data: { kind: 'adjust' } },
    { label: 'Retoque do rosto (automático)', data: { kind: 'face' } },
    { label: 'Recorte de pessoa', data: { kind: 'seg' } }
  ]));
};

LIB.graphics = () => {
  lbody.appendChild(sec('Títulos', [
    { label: 'Título simples', data: { kind: 'text', preset: 'simple' } },
    { label: 'Título com fundo', data: { kind: 'text', preset: 'box' } },
    { label: 'Título com contorno', data: { kind: 'text', preset: 'stroke' } },
    { label: 'Legenda embaixo', data: { kind: 'text', preset: 'caption' } },
    { label: 'Título grande (pôster)', data: { kind: 'text', preset: 'poster' } },
    { label: 'Título elegante', data: { kind: 'text', preset: 'elegant' } }
  ], true));
  lbody.appendChild(sec('Animações por cima do vídeo', FX2.OVERLAYS.map(([k, l]) => ({ label: l, color: FX2.defaults(k).color, data: { kind: 'overlay', ov: k } })), true));
  lbody.appendChild(sec('Fundos prontos', FX2.BACKGROUNDS.map(([k, l]) => ({ label: l, color: FX2.defaults(k).color2, data: { kind: 'overlay', ov: k, bg: true } }))));
  lbody.appendChild(sec('Formas', G.SHAPES.map(([k, l]) => ({ label: l, data: { kind: 'shape', shape: k } }))));
  lbody.appendChild(sec('Molduras', G.FRAMES.map(([k, l]) => ({ label: l, data: { kind: 'shape', shape: k } }))));
  lbody.appendChild(sec('Aparelhos (mockups)', G.DEVICES.map(([k, l]) => ({ label: l, tip: 'Selecione uma foto/vídeo e clique: ele vai para dentro da tela', data: { kind: 'device', shape: k } }))));
  lbody.appendChild(sec('Cartões', [{ label: 'Cartão de vidro (cartão de visita)', data: { kind: 'shape', shape: 'glassCard' } }, { label: 'Cartão de vidro preso na mão', data: { kind: 'template', id: 'cardHand' } }]));
  lbody.appendChild(sec('Cor sólida', ['#000000', '#ffffff', '#ff7a45', '#7f5af0', '#2cb67d', '#c8b6ff'].map((c) => ({ label: c, color: c, data: { kind: 'solid', color: c } }))));
};

LIB.three = () => {
  if (!window.T3 || !T3.ready) { lbody.appendChild(U.el('div', { class: 'empty' }, 'Carregando o 3D…')); window.addEventListener('t3ready', () => LIB.tab === 'three' && LIB.render(), { once: true }); return; }
  lbody.appendChild(sec('Texto 3D', T3.MATERIALS.map(([k, l]) => ({ label: 'Texto 3D · ' + l, data: { kind: 'model3d', d3: { kind: 'text', material: k } } })), true));
  lbody.appendChild(sec('Objetos prontos', T3.KINDS.filter((k) => k[0] !== 'text' && k[0] !== 'file').map(([k, l]) => ({ label: l, data: { kind: 'model3d', d3: { kind: k } } })), true));
  lbody.appendChild(sec('Importar', [{ label: 'Modelo .glb / .gltf / .obj…', data: { kind: 'model3d', d3: { kind: 'file' }, pick: true } }], true));
  lbody.appendChild(U.el('div', { class: 'hint' }, 'Depois de pôr na linha do tempo, ajuste material, luz, rotação e animação na aba Controles. O losango ao lado do controle grava quadros-chave.'));
};

// aplica um item da biblioteca: no clipe selecionado ou como clipe novo
LIB.apply = (d) => LIB.dropOn(d, S.firstSel(), S.time, null);

LIB.dropOn = async (d, clip, t, track) => {
  const needClip = ['look', 'fx', 'trans', 'face', 'seg', 'brush'].includes(d.kind);
  if (needClip && (!clip || !S.isVisual(clip))) return U.toast('Selecione (ou solte em cima de) um clipe de vídeo ou imagem.');
  S.commit();
  const start = Math.max(0, t);
  const tid = track && track.kind === 'video' ? track.id : null;
  let made = null;
  switch (d.kind) {
    case 'look': clip.color.look = d.look; clip.color.lookAmount = 100; break;
    case 'fx': G.FX_PRESETS[d.i].apply(clip); break;
    case 'trans': {
      const nearEnd = clip && t > clip.start + clip.dur / 2;
      if (track) { if (nearEnd) clip.transOut = { type: d.type, dur: 0.6 }; else clip.transIn = { type: d.type, dur: 0.6 }; }
      else { clip.transIn = { type: d.type, dur: 0.6 }; clip.transOut = { type: d.type, dur: 0.6 }; }
      break;
    }
    case 'face': AI.autoFace(clip.face); AI.init(); break;
    case 'seg': clip.seg.on = true; AI.init(); break;
    case 'brush': APP.brushEffect(clip, d.mode); return;
    case 'adjust': made = S.addGenerated('adjust', { name: 'Camada de ajuste' }, start, 5, tid || 'V3'); break;
    case 'text': made = APP.addText(start, tid, d.preset); break;
    case 'overlay': {
      const ov = FX2.defaults(d.ov);
      made = S.addGenerated('overlay', { ov, name: FX2.label(d.ov) }, start, d.ov === 'countdown' ? 3 : 6, tid || (d.bg ? 'V1' : 'V3'));
      if (!d.bg && ['smoke', 'smokeSpiral', 'sparks', 'fireworks', 'bokeh', 'liquid', 'energy', 'fireflies'].includes(d.ov)) made.transform.blend = 'screen';
      break;
    }
    case 'shape': {
      const sp = Object.assign(S.defaultShape(d.shape), G.shapeDefaults(d.shape));
      made = S.addGenerated('shape', { shapeProps: sp, name: (G.SHAPES.concat(G.FRAMES, G.DEVICES, [['glassCard', 'Cartão de vidro']]).find((x) => x[0] === d.shape) || [])[1] }, start, 5, tid);
      break;
    }
    case 'device': APP.mockup(d.shape, clip); return;
    case 'solid': made = S.addGenerated('solid', { solidColor: d.color, name: 'Cor ' + d.color }, start, 5, tid || 'V1'); break;
    case 'model3d': {
      if (!window.T3) break;
      const d3 = Object.assign(T3.defaults(d.d3.kind), d.d3);
      if (d.pick) {
        const r = await U.ipc.invoke('open-dialog', { properties: ['openFile'], filters: [{ name: 'Modelos 3D', extensions: ['glb', 'gltf', 'obj'] }] });
        if (r.canceled || !r.filePaths[0]) return;
        d3.file = r.filePaths[0];
      }
      made = S.addGenerated('model3d', { d3, name: '3D' }, start, 5, tid);
      break;
    }
    case 'template': APP.runTemplate(d.id, clip); return;
  }
  if (made) { S.overwrite(made); S.selected.clear(); S.selected.add(made.id); }
  S.emit('clips');
};
