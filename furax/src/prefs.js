// Furax Studio - Ajustes > Configurações
'use strict';

APP.prefs = async (section = 'general') => {
  const nav = U.el('div', { class: 'pf-nav' });
  const body = U.el('div', { class: 'pf-body' });
  const pending = {};
  const setP = (k, v) => { pending[k] = v; };
  const getP = (k, d) => (k in pending ? pending[k] : (CFG.get(k) ?? d));
  let keysEd = null;
  const row = (label, el, hint) => U.el('div', { class: 'pf-row' }, U.el('div', {}, U.el('div', {}, label), hint ? U.el('div', { class: 'hint' }, hint) : null), el);
  const sel = (k, d, opts) => { const s = U.el('select', {}, opts.map(([v, l]) => U.el('option', { value: String(v) }, l))); s.value = String(getP(k, d)); s.onchange = () => setP(k, isNaN(+s.value) || s.value === '' ? s.value : +s.value); return s; };
  const sw = (k, d, onch) => { const c = U.el('input', { type: 'checkbox', class: 'switch' }); c.checked = getP(k, d) !== false && getP(k, d) !== 'off' && getP(k, d) !== 'CPU' && getP(k, d) !== 'cpu'; c.onchange = () => onch ? onch(c.checked) : setP(k, c.checked); return c; };
  const sections = {
    general: ['Geral', () => [
      row('Aparência', (() => { const s2 = U.el('select', {}, THEME.LIST.map(([v, l]) => U.el('option', { value: v }, l))); s2.value = CFG.get('theme') || 'dark'; s2.onchange = () => { setP('theme', s2.value); THEME.apply(s2.value); }; return s2; })(), 'Muda na hora. A imagem do vídeo não muda de cor.'),
      row('Salvar automaticamente', sel('autosaveMin', 1, [[1, 'A cada 1 minuto'], [3, 'A cada 3 minutos'], [5, 'A cada 5 minutos'], [0, 'Desligado']]), 'Guarda uma cópia de segurança do projeto.'),
      row('Duração padrão de fotos e títulos', sel('stillDur', 5, [[3, '3 segundos'], [5, '5 segundos'], [8, '8 segundos'], [10, '10 segundos']])),
      row('Duração padrão das transições', sel('transDur', 0.5, [[0.25, '0,25 s'], [0.5, '0,5 s'], [1, '1 s'], [1.5, '1,5 s']])),
      row('Pasta para salvar vídeos', (() => {
        const lbl = U.el('div', { class: 'hint', style: { wordBreak: 'break-all' } }, getP('outDir', '') || U.VIDEOS_DIR);
        const b = UI.button('Escolher pasta…', async () => {
          const r = await U.ipc.invoke('open-dialog', { title: 'Pasta para salvar vídeos', properties: ['openDirectory', 'createDirectory'] });
          if (!r.canceled && r.filePaths[0]) { setP('outDir', r.filePaths[0]); lbl.textContent = r.filePaths[0]; }
        }, 'small');
        return U.el('div', {}, lbl, b);
      })(), 'Se o Windows não deixar gravar na pasta Vídeos, escolha outra aqui. Mesmo assim, se a pasta recusar, o vídeo é salvo em "Furax Studio - Videos exportados", na sua pasta de usuário.'),
      row('Projetos do Premiere (.prproj)', UI.button('Tornar o Furax o programa padrão…', () => APP.makeDefault(), 'small'), 'O Furax já aparece em "Abrir com" para .prproj, .xml e .edl. Para abrir sempre com ele, o Windows pede que você escolha.')]],
    gpu: ['Desempenho e placa de vídeo', () => {
      const box = U.el('div');
      (async () => {
        const info = await U.ipc.invoke('gpu-info');
        const devs = (info && info.devices) || [];
        const list = U.el('div', { class: 'gpu-list' });
        const cur = getP('gpuPower', 'high-performance');
        if (!devs.length) list.appendChild(U.el('div', { class: 'hint' }, 'Não consegui listar as placas.'));
        devs.forEach((d, i) => {
          const isLow = /intel|uhd|iris/i.test(d.name) && devs.length > 1;
          const want = isLow ? 'low-power' : 'high-performance';
          const r = U.el('input', { type: 'radio', name: 'gpuPick' }); r.checked = devs.length === 1 || cur === want;
          r.onchange = () => setP('gpuPower', want);
          list.appendChild(U.el('label', { class: 'gpu-item' }, r, U.el('b', {}, d.name), U.el('span', { class: 'hint' }, isLow ? 'integrada (economia)' : 'principal (mais forte)'), d.active ? U.el('span', { class: 'ok' }, 'em uso agora') : null));
        });
        const gl = APP.engine.gl, ext = gl.getExtension('WEBGL_debug_renderer_info');
        const glName = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        const soft = /swiftshader|software|llvmpipe/i.test(glName);
        const hw = await EXP.detectHw(false);
        const st = (ok, txt) => U.el('span', { class: ok ? 'ok' : 'bad' }, txt);
        const encName = hw.nvenc ? 'NVIDIA NVENC' : hw.qsv ? 'Intel Quick Sync' : hw.amf ? 'AMD AMF' : '';
        box.append(
          U.el('p', { class: 'hint', style: { marginTop: 0 } }, 'A placa de vídeo liga sozinha quando o Furax Studio abre. Aqui você escolhe qual placa usar e em que partes do programa.'),
          U.el('div', { class: 'pf-h' }, 'Placas encontradas'), list,
          U.el('div', { class: 'pf-h' }, 'Perfil pronto'),
          row('Intel Quick Sync (gráfico Intel)', UI.button('Usar perfil Intel', () => {
            for (const [k, v] of Object.entries({ hwDecode: 'auto', gpuEffects: true, aiDevice: 'GPU', encoder: 'auto', previewQuality: 0.5, autoPreview: true, fastCut: true, ffRead: true, gpuPower: 'high-performance' })) setP(k, v);
            U.toast('Perfil Intel escolhido. Clique em Salvar. Exportação e render vão pela Intel Quick Sync, e a prévia fica em 1/2 para não travar.');
          }, 'small'), 'Para PCs só com o gráfico da Intel: leitura e gravação de vídeo pela Quick Sync, cortes simples sem redesenhar e prévia leve.'),
          row('Prévia se ajusta sozinha', sw('autoPreview', true), 'Se a prévia travar tocando, ela baixa a qualidade da prévia. O vídeo final não muda.'),
          row('Corte direto na exportação', sw('fastCut', true), 'Quando o trecho só tem cortes, sem efeito, o vídeo sai muito mais rápido.'),
          U.el('div', { class: 'pf-h' }, 'Usar a placa de vídeo para'),
          row('Reprodução e leitura de vídeo (4K, H.265)', sw('hwDecode', 'auto', (v) => setP('hwDecode', v ? 'auto' : 'off')), 'Decodifica o vídeo na placa: deixa o 4K liso.'),
          row('Efeitos, cor, 3D e prévia', sw('gpuEffects', true), 'Desligue só se a imagem ficar com defeito.'),
          row('IA (rosto, recorte de pessoa, mão)', sw('aiDevice', 'GPU', (v) => setP('aiDevice', v ? 'GPU' : 'CPU'))),
          row('Exportação e render', sw('encoder', 'auto', (v) => setP('encoder', v ? 'auto' : 'cpu')), 'H.264 e H.265 saem pela placa quando ela aceita.'),
          U.el('div', { class: 'pf-h' }, 'Situação agora'),
          U.el('div', { class: 'pf-status' },
            U.el('div', {}, 'Prévia e efeitos: ', st(!soft, soft ? 'processador (' + glName + ')' : glName)),
            U.el('div', {}, 'IA: ', st(AI.ready && AI.delegate === 'GPU', AI.ready ? (AI.delegate === 'GPU' ? 'placa de vídeo' : 'processador') : 'carregando')),
            U.el('div', {}, 'Codificar vídeo: ', st(!!encName, encName || 'processador (nenhum codificador da placa respondeu)')),
            U.el('div', {}, 'Leitura de vídeo: ', st(CFG.get('hwDecode') !== 'off', CFG.get('hwDecode') !== 'off' ? 'pela placa' : 'pelo processador'))),
          U.el('div', { class: 'btnrow' }, UI.button('Testar a placa de novo', async () => { await EXP.detectHw(true); APP.prefs('gpu'); U.$$('.modal-bg')[0] && U.$$('.modal-bg')[0].remove(); }, 'small')),
          U.el('p', { class: 'hint' }, 'Trocar a placa ou ligar/desligar efeitos vale ao fechar e abrir o programa.'));
      })();
      return [box];
    }],
    play: ['Reprodução e proxies', () => [
      row('Qualidade da reprodução', (() => { const s = U.el('select', {}, U.el('option', { value: '1' }, 'Completa'), U.el('option', { value: '0.5' }, '1/2'), U.el('option', { value: '0.25' }, '1/4')); s.value = String(APP.q); s.onchange = () => { U.$('#quality').value = s.value; U.$('#quality').dispatchEvent(new Event('change')); }; return s; })(), 'Para 4K, 1/2 já fica nítido e mais leve.'),
      row('Criar proxies sozinho para vídeo 4K ou maior', sw('autoProxy', true), 'Cópia leve só para editar. A exportação sempre usa o original.'),
      row('Usar proxies na reprodução', (() => { const c = U.el('input', { type: 'checkbox', class: 'switch' }); c.checked = S.p.useProxies !== false; c.onchange = () => { S.p.useProxies = c.checked; APP.dirtyFrame = true; }; return c; })()),
      row('Criar proxies para toda a mídia agora', UI.button('Criar proxies', () => { for (const m of S.p.media) if (m.kind === 'video') MEDIA.makeEditProxy(m); U.toast('Criando proxies em segundo plano.'); }, 'small')),
      row('Cache de mídia', UI.button('Limpar cache', () => { APP.clearCache(); }, 'small'), 'Apaga cópias e miniaturas guardadas. Elas são refeitas quando precisar.')]],
    render: ['Render e cache', () => [
      row('Arquivos de render', UI.button('Apagar arquivos de render', () => APP.cmd('deleteRenders'), 'small'), 'Prévias já renderizadas da linha do tempo.'),
      row('Renderizar com', sel('renderEnc', 'auto', [['auto', 'Placa de vídeo (mais rápido)'], ['cpu', 'Processador']])),
      row('Qualidade do render', sel('renderQ', 18, [[14, 'Máxima'], [18, 'Alta'], [23, 'Normal (arquivos menores)']])),
      row('Pasta', U.el('div', { class: 'hint' }, U.path.join(U.USER_DATA, 'render')))]],
    keys: ['Atalhos do teclado', () => { keysEd = KEYS.editor(); return [U.el('p', { class: 'hint', style: { marginTop: 0 } }, 'Clique no atalho e aperte as teclas novas. Vermelho = atalho repetido.'), keysEd.el, U.el('div', { class: 'btnrow' }, UI.button('Voltar tudo ao padrão', () => keysEd.reset(), 'small'))]; }]
  };
  const show = (k) => {
    section = k;
    U.$$('.pf-nav div', nav).forEach((d) => d.classList.toggle('on', d.dataset.k === k));
    body.innerHTML = '';
    body.append(U.el('div', { class: 'pf-title' }, sections[k][0]), ...sections[k][1]().filter(Boolean));
  };
  for (const [k, [label]] of Object.entries(sections)) nav.appendChild(U.el('div', { 'data-k': k, onclick: () => show(k) }, label));
  UI.modal('Configurações', U.el('div', { class: 'pf-wrap' }, nav, body), [
    { label: 'Cancelar', fn: () => THEME.apply() },
    { label: 'Salvar', primary: true, fn: () => {
      const restart = ['gpuPower', 'gpuEffects', 'aiDevice', 'hwDecode'].some((k) => k in pending && pending[k] !== CFG.get(k));
      for (const [k, v] of Object.entries(pending)) CFG.set(k, v);
      if (keysEd) keysEd.save();
      THEME.apply();
      if (restart) U.toast('Feche e abra o Furax Studio para aplicar a troca da placa.');
      APP.updateGpuStatus();
    } }], { width: '880px' });
  show(sections[section] ? section : 'general');
};

APP.makeDefault = () => {
  UI.modal('Abrir .prproj sempre com o Furax', U.el('div', {},
    U.el('p', {}, 'O Windows não deixa um programa se colocar como padrão sozinho. Leva 20 segundos:'),
    U.el('ol', {}, U.el('li', {}, 'Clique em Abrir as configurações do Windows (abaixo).'), U.el('li', {}, 'Na busca, digite .prproj e clique nela.'), U.el('li', {}, 'Escolha Furax Studio e confirme.')),
    U.el('p', { class: 'hint' }, 'Outro jeito: clique com o botão direito num arquivo .prproj, Abrir com, Escolher outro aplicativo, Furax Studio, marque "Sempre usar".')),
  [{ label: 'Fechar' }, { label: 'Abrir as configurações do Windows', primary: true, fn: () => U.ipc.send('open-external', 'ms-settings:defaultapps') }], { width: '560px' });
};
APP.clearCache = () => {
  let n = 0;
  try { for (const f of U.fs.readdirSync(U.CACHE_DIR)) { const used = S.p.media.some((m) => (m.proxy || '').endsWith(f) || (m.eproxy || '').endsWith(f)); if (!used) { try { U.fs.unlinkSync(U.path.join(U.CACHE_DIR, f)); n++; } catch (e) {} } } } catch (e) {}
  U.toast(`${n} arquivos de cache apagados.`);
};

// ícone da placa na barra de baixo (clique abre as configurações)
APP.updateGpuStatus = () => {
  const el = U.$('#gpuStatus');
  if (!el) return;
  const gl = APP.engine && APP.engine.gl;
  let soft = false;
  if (gl) { const ext = gl.getExtension('WEBGL_debug_renderer_info'); const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; soft = /swiftshader|software|llvmpipe/i.test(r); }
  const name = U.ipc.sendSync('gpu-summary') || 'placa de vídeo';
  el.innerHTML = '';
  el.append(U.el('span', { class: 'gdot ' + (soft ? 'off' : 'on') }), soft ? 'Placa: processador' : 'Placa: ' + name);
  el.title = 'Desempenho e placa de vídeo (clique para configurar)';
  el.style.cursor = 'pointer';
  el.onclick = () => APP.prefs('gpu');
};
setTimeout(APP.updateGpuStatus, 1500);

// comandos da barra de menus
Object.assign(APP.ext, {
  'prefs': () => APP.prefs('general'),
  'prefs:': (sel, sub) => APP.prefs(sub),
  'ws:': (sel, w) => { const b = U.$(`.ws[data-ws="${w}"]`); if (b) b.click(); },
  q1: () => { U.$('#quality').value = '1'; U.$('#quality').dispatchEvent(new Event('change')); },
  q2: () => { U.$('#quality').value = '0.5'; U.$('#quality').dispatchEvent(new Event('change')); },
  q4: () => { U.$('#quality').value = '0.25'; U.$('#quality').dispatchEvent(new Event('change')); },
  toggleProxies: () => { S.p.useProxies = S.p.useProxies === false; U.toast(S.p.useProxies ? 'Proxies ligados na reprodução.' : 'Reprodução com a mídia original.'); APP.dirtyFrame = true; },
  makeProxy: (sel) => { const ms = new Set(sel.filter((c) => c.type === 'video').map((c) => c.mediaId)); for (const id of ms) MEDIA.makeEditProxy(S.media(id)); U.toast(ms.size ? 'Criando proxy…' : 'Selecione um clipe de vídeo.'); },
  fullscreen: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); },
  colorRoom: () => CR.show(),
  mixer: () => INS.show('mixer'),
  freeze: (sel) => sel[0] && sel[0].type === 'video' && APP.freezeFrame(sel[0], S.time, 3),
  speed: (sel) => sel[0] && APP.speedDialog && APP.speedDialog(sel[0]),
  graphicsTab: () => LIB.show('graphics'),
  newTitle: () => APP.addText(S.time)
});
