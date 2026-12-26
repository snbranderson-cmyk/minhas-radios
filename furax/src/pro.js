// Furax Studio - sequências, aninhamento e multicâmera
'use strict';

// ----- abas de sequência na linha do tempo -----
const seqTabs = U.el('div', { id: 'seqTabs' });
U.$('#tlToolbar .seqtab').replaceWith(seqTabs);
function drawSeqTabs() {
  seqTabs.innerHTML = '';
  const all = S.allSeqs().filter((q) => q.id === S.p.seqId || !q.hiddenTab);
  for (const q of all) {
    const tab = U.el('span', { class: 'seqtab' + (q.id === S.p.seqId ? ' on' : '') + (q.multicam ? ' mc' : ''), title: q.name, onclick: () => { if (q.id !== S.p.seqId) { S.switchSeq(q.id); APP.fitView(); } } }, q.name);
    tab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      UI.ctx(e.clientX, e.clientY, [
        { label: 'Renomear…', fn: () => APP.prompt('Nome da sequência', q.name, (n) => { if (!n) return; if (q.id === S.p.seqId) S.p.seqName = n; else q.name = n; S.emit('all'); }) },
        q.id !== S.p.seqId ? { label: 'Fechar aba', fn: () => { q.hiddenTab = true; drawSeqTabs(); } } : null,
        { label: 'Nova sequência', fn: () => APP.cmd('newSequence') }
      ]);
    });
    seqTabs.appendChild(tab);
  }
  seqTabs.appendChild(U.el('button', { class: 'tbtn seqadd', title: 'Nova sequência', onclick: () => APP.cmd('newSequence') }, '+'));
  const nm = U.$('#seqName'); if (nm) nm.textContent = S.p.seqName || 'Sequência 1';
}
S.on(() => drawSeqTabs());
setTimeout(drawSeqTabs, 300);

// ----- painel de clipe aninhado / multicâmera -----
INS.hooksFirst.push((c) => {
  if (c.type !== 'nest' && c.type !== 'multicam') return null;
  const q = S.seqById(c.seqId);
  if (!q) return U.el('div', { class: 'hint' }, 'A sequência deste clipe não existe mais.');
  const kids = [UI.button('Abrir a sequência de dentro', () => { q.hiddenTab = false; S.switchSeq(q.id); APP.fitView(); }, 'small')];
  if (c.type === 'multicam') {
    const grid = U.el('div', { class: 'mc-grid' });
    const vt = q.tracks.filter((t) => t.kind === 'video');
    vt.forEach((t, i) => {
      const inner = q.clips.find((x) => x.trackId === t.id);
      const m = inner && S.media(inner.mediaId);
      const th = m && (m.strip || m.thumb) ? (m.strip || m.thumb) : null;
      const b = U.el('div', { class: 'mc-cam' + ((c.angle || 0) === i ? ' on' : ''), onclick: () => APP.cmd('cam' + (i + 1)) },
        th ? U.el('img', { src: th }) : U.el('div', { class: 'mc-ph' }),
        U.el('span', {}, `${i + 1}. ${(q.angles && q.angles[i]) || t.name}`));
      grid.appendChild(b);
    });
    kids.push(U.el('div', { class: 'hint' }, 'Durante a reprodução, aperte 1 a 9 para cortar para a câmera. Parado, o número troca a câmera do trecho.'), grid);
  }
  return UI.section(c.type === 'multicam' ? 'Multicâmera' : 'Sequência aninhada', kids);
});

// troca de câmera: tocando = corta no cursor; parado = troca o trecho
APP.switchCam = (n) => {
  const t = S.time;
  const mc = S.p.clips.find((c) => c.type === 'multicam' && t >= c.start && t < c.start + c.dur);
  if (!mc) return;
  const q = S.seqById(mc.seqId);
  const angles = q ? q.tracks.filter((x) => x.kind === 'video').length : 0;
  if (n >= angles) return;
  S.commit();
  if (APP.playing && t - mc.start > 0.05) {
    const right = S.splitAt(mc, t);
    if (right) right.angle = n;
  } else mc.angle = n;
  S.emit('clips');
  APP.dirtyFrame = true;
};
for (let i = 1; i <= 9; i++) APP.ext['cam' + i] = () => APP.switchCam(i - 1);

Object.assign(APP.ext, {
  newSequence: () => { S.newSequence(); APP.fitView(); U.toast('Sequência nova criada.'); },
  nest: (sel) => {
    const ids = sel.filter((c) => S.isVisual(c)).map((c) => c.id);
    if (!ids.length) { U.toast('Selecione os clipes de vídeo, foto ou gráfico para aninhar.'); return; }
    S.commit(); const n = S.nest(ids); S.selected.clear(); if (n) S.selected.add(n.id); S.emit('clips'); U.toast('Clipes aninhados. Clique duas vezes no painel para abrir a sequência de dentro.');
  },
  multicam: (sel) => {
    const vids = sel.filter((c) => c.type === 'video' || c.type === 'image');
    if (vids.length < 2) { U.toast('Selecione de 2 a 9 vídeos (as câmeras) para criar a multicâmera.'); return; }
    const pick = U.el('select', {}, U.el('option', { value: 'timeline' }, 'Como estão na linha do tempo'), U.el('option', { value: 'start' }, 'Pelo começo de cada vídeo'), U.el('option', { value: 'audio' }, 'Pelo som (automático)'));
    UI.modal('Criar clipe multicâmera', U.el('div', {}, U.el('p', { class: 'hint' }, `${vids.length} câmeras. Como sincronizar?`), pick), [
      { label: 'Cancelar' },
      { label: 'Criar', primary: true, fn: async () => {
        if (pick.value === 'audio') await APP.syncByAudio(vids);
        S.commit(); const mc = S.makeMulticam(vids.slice(0, 9).map((c) => c.id), pick.value === 'start' ? 'start' : 'timeline');
        S.selected.clear(); if (mc) S.selected.add(mc.id); S.emit('clips'); INS.render();
        U.toast('Multicâmera pronta. Toque e aperte 1, 2, 3… para cortar entre as câmeras.');
      } }], { width: '420px' });
  }
});

// sincroniza vídeos pelo som (correlação do envelope de volume)
APP.syncByAudio = async (vids) => {
  const env = async (c) => {
    const m = S.media(c.mediaId); if (!m || !m.hasAudio) return null;
    const r = (await U.ffmpeg(['-v', 'error', '-ss', String(c.in), '-t', '60', '-i', m.path, '-ac', '1', '-ar', '1000', '-f', 's16le', '-'])).stdout;
    if (!r) return null;
    const a = new Int16Array(r.buffer, r.byteOffset, Math.floor(r.length / 2));
    const out = new Float32Array(Math.floor(a.length / 10));
    for (let i = 0; i < out.length; i++) { let s2 = 0; for (let k = 0; k < 10; k++) s2 += Math.abs(a[i * 10 + k]); out[i] = s2 / 10; }
    return out; // 100 amostras por segundo
  };
  U.toast('Sincronizando pelo som…');
  const ref = await env(vids[0]);
  if (!ref) { U.toast('O primeiro vídeo não tem som; usei a posição na linha do tempo.'); return; }
  for (const c of vids.slice(1)) {
    const e = await env(c); if (!e) continue;
    let best = 0, bestLag = 0;
    const maxLag = 1500; // ±15 s
    for (let lag = -maxLag; lag <= maxLag; lag += 1) {
      let s2 = 0;
      for (let i = 0; i < ref.length; i += 2) { const j = i + lag; if (j >= 0 && j < e.length) s2 += ref[i] * e[j]; }
      if (s2 > best) { best = s2; bestLag = lag; }
    }
    c.start = vids[0].start - bestLag / 100;
    if (c.start < 0) { c.in += -c.start; c.dur += c.start; c.start = 0; }
  }
};

TL.ctxHooks.push((c) => [
  S.isVisual(c) ? { label: 'Aninhar selecionados', fn: () => APP.cmd('nest') } : null,
  (c.type === 'video') ? { label: 'Criar multicâmera com os selecionados…', fn: () => APP.cmd('multicam') } : null,
  (c.type === 'nest' || c.type === 'multicam') ? { label: 'Abrir a sequência de dentro', fn: () => { const q = S.seqById(c.seqId); if (q) { q.hiddenTab = false; S.switchSeq(q.id); APP.fitView(); } } } : null
]);
