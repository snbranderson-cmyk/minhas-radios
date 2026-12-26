// Furax Studio - tela inicial (Início, Aprender, Modelos, Recentes, Projetos em equipe)
'use strict';

const WEL = {};
window.WEL = WEL;

// ----- projetos recentes -----
WEL.recent = () => (CFG.get('recent') || []).filter((f) => U.exists(f));
WEL.addRecent = (f) => { if (!f || !/\.furax$/i.test(f)) return; const r = (CFG.get('recent') || []).filter((x) => x !== f); r.unshift(f); CFG.set('recent', r.slice(0, 30)); };
const _save = S.save; S.save = (f) => { _save(f); WEL.addRecent(f); };
const _load = S.load; S.load = (f) => { _load(f); WEL.addRecent(f); };

const ago = (ms) => {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'agora mesmo';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) { const h = Math.round(s / 3600); return `há ${h} ${h === 1 ? 'hora' : 'horas'}`; }
  const d = Math.round(s / 86400);
  return d === 1 ? 'ontem' : `há ${d} dias`;
};
const size = (b) => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const ico = (name) => U.el('span', { class: 'wel-ico', html: {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  learn: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/><path d="M12 1v1M4 5l1 1M20 5l-1 1M1 11h1M22 11h1"/></svg>',
  tpl: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>',
  recent: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  team: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c.5-3.5 3.5-5.5 7-5.5s6.5 2 7 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.5 0 4.5 1.5 5 4"/></svg>'
}[name] });

WEL.tab = 'home';
WEL.show = (tab) => {
  WEL.tab = tab || WEL.tab || 'home';
  if (WEL.root) WEL.root.remove();
  const root = U.el('div', { id: 'welcome' });
  WEL.root = root;
  const VER = U.ipc.sendSync('app-version');
  U.ipc.send('set-title', 'Furax Studio ' + VER + ' - Início');
  const nav = U.el('nav', { class: 'wel-nav' });
  for (const [k, l, i] of [['home', 'Início', 'home'], ['learn', 'Aprender', 'learn'], ['tpl', 'Modelos', 'tpl'], ['recent', 'Recentes', 'recent'], ['team', 'Projetos em equipe', 'team']]) {
    nav.appendChild(U.el('div', { class: 'wel-item' + (WEL.tab === k ? ' on' : ''), onclick: () => WEL.show(k) }, ico(i), U.el('span', {}, l)));
  }
  nav.appendChild(U.el('div', { class: 'wel-ver' }, 'Furax Studio versão ' + VER));
  const main = U.el('div', { class: 'wel-main' });
  const side = U.el('div', { class: 'wel-side' });
  root.append(
    U.el('header', { class: 'wel-hero' }, U.el('img', { src: (THEME.cur === 'light' ? 'img/logo-stack-dark.png' : 'img/logo-stack.png'), alt: 'Furax Studio' })),
    U.el('div', { class: 'wel-body' },
      U.el('aside', { class: 'wel-left' },
        U.el('button', { class: 'wel-new', onclick: () => WEL.newProject() }, 'Novo projeto…'),
        U.el('button', { class: 'wel-open', onclick: () => WEL.openProject() }, 'Abrir projeto…'),
        U.el('div', { class: 'wel-sep' }), nav),
      main, side));
  // conteúdo
  if (WEL.tab === 'home' || WEL.tab === 'recent') {
    main.append(U.el('h1', {}, 'Bem-vindo de volta ao Furax Studio'), U.el('h2', {}, 'Recentes'), WEL.table(WEL.tab === 'home' ? 8 : 30));
  } else if (WEL.tab === 'learn') {
    main.append(U.el('h1', {}, 'Aprender'), U.el('div', { class: 'wel-cards' }, [
      ['Primeiros passos', 'Importe vídeos arrastando para o painel Projeto. Arraste para a linha do tempo. S corta no cursor.'],
      ['Cor como no cinema', 'Selecione o clipe e abra a Sala de cor: antes e depois, gráfico de brilho e três rodas.'],
      ['Legendas automáticas', 'Sequência > Legendas automáticas. O Furax escuta a fala e escreve. Edite em Sequência > Legendas.'],
      ['Multicâmera', 'Selecione os vídeos das câmeras > Clipe > Criar clipe multicâmera. Toque e aperte 1, 2, 3 para cortar.'],
      ['Renderizar', 'Barra vermelha na régua = pode travar. Aperte Enter: renderiza e fica verde, liso.'],
      ['Exportar para redes', 'Exportar > escolha Instagram, WhatsApp, TikTok ou YouTube. O tamanho do arquivo aparece na hora.'],
      ['4K liso', 'Vídeo 4K ganha cópia leve sozinho (proxy). A exportação usa sempre o original.'],
      ['Atalhos', 'Ajustes > Configurações > Atalhos do teclado. Clique e aperte as teclas novas.']
    ].map(([t, d]) => U.el('div', { class: 'wel-card' }, U.el('b', {}, t), U.el('p', {}, d)))));
  } else if (WEL.tab === 'tpl') {
    main.append(U.el('h1', {}, 'Começar com um modelo'), U.el('div', { class: 'wel-cards' }, [
      ['YouTube 1080p', 1920, 1080, 30, '16:9 · 30 qps'], ['YouTube 4K', 3840, 2160, 30, '16:9 · 4K'], ['Reels, TikTok e Shorts', 1080, 1920, 30, 'vertical 9:16'],
      ['Instagram feed', 1080, 1350, 30, 'retrato 4:5'], ['Quadrado', 1080, 1080, 30, '1:1'], ['Cinema 24 qps', 1920, 1080, 24, '16:9 · 24 qps'], ['WhatsApp Status', 1080, 1920, 30, 'vertical, leve'], ['Câmera lenta 60 qps', 1920, 1080, 60, '16:9 · 60 qps']
    ].map(([t, w, h, fps, d]) => U.el('div', { class: 'wel-card click', onclick: () => WEL.startWith(t, w, h, fps) }, U.el('div', { class: 'wel-ratio', style: { aspectRatio: `${w}/${h}` } }), U.el('b', {}, t), U.el('p', {}, `${w}×${h} · ${d}`)))));
  } else if (WEL.tab === 'team') {
    main.append(U.el('h1', {}, 'Projetos em equipe'), U.el('div', { class: 'wel-empty' },
      U.el('p', {}, 'Editar o mesmo projeto com outras pessoas ainda não está disponível nesta versão.'),
      U.el('p', { class: 'hint' }, 'Por enquanto, para trabalhar junto: salve o projeto (.furax) e a pasta de mídias numa pasta compartilhada (Google Drive, OneDrive ou pendrive). Quem abrir no Furax Studio continua de onde você parou.')));
  }
  side.appendChild(U.el('div', { class: 'wel-news' }, U.el('div', { class: 'wel-news-k' }, 'Novidades'), U.el('div', { class: 'wel-news-t' }, 'Conheça as ferramentas novas do Furax Studio: legendas automáticas, multicâmera e render com a placa de vídeo'),
    U.el('button', { class: 'wel-link', onclick: () => WEL.show('learn') }, 'Ver dicas e atalhos')));
  side.appendChild(U.el('div', { class: 'wel-news' }, U.el('div', { class: 'wel-news-k' }, 'Trouxe de outro editor?'), U.el('div', { class: 'wel-news-t sm' }, 'Abra projetos do Premiere (.prproj), XML do Final Cut/Premiere e EDL em Abrir projeto.')));
  document.body.appendChild(root);
};
WEL.table = (n) => {
  const list = WEL.recent().slice(0, n);
  if (!list.length) return U.el('div', { class: 'wel-empty' }, U.el('p', {}, 'Nenhum projeto ainda.'), U.el('p', { class: 'hint' }, 'Clique em Novo projeto para começar, ou em Abrir projeto para trazer um projeto do Premiere.'));
  const t = U.el('table', { class: 'wel-table' }, U.el('tr', {}, U.el('th', {}), U.el('th', {}, 'Nome'), U.el('th', {}, 'Data de modificação'), U.el('th', {}, 'Tamanho'), U.el('th', {}, 'Tipo')));
  for (const f of list) {
    let st = null; try { st = U.fs.statSync(f); } catch (e) { continue; }
    const tr = U.el('tr', { onclick: () => WEL.open(f), title: f },
      U.el('td', {}, U.el('img', { class: 'wel-pico', src: 'img/projeto.png' })),
      U.el('td', {}, U.el('div', { class: 'wel-name' }, U.path.basename(f)), U.el('div', { class: 'wel-sub' }, 'Editado ' + ago(st.mtimeMs))),
      U.el('td', {}, ago(st.mtimeMs)), U.el('td', {}, size(st.size)), U.el('td', {}, 'Projeto'));
    tr.addEventListener('contextmenu', (e) => { e.preventDefault(); UI.ctx(e.clientX, e.clientY, [{ label: 'Abrir', fn: () => WEL.open(f) }, { label: 'Mostrar na pasta', fn: () => U.ipc.send('show-in-folder', f) }, { label: 'Tirar da lista', fn: () => { CFG.set('recent', (CFG.get('recent') || []).filter((x) => x !== f)); WEL.show(); } }]); });
    t.appendChild(tr);
  }
  return t;
};
WEL.hide = () => { if (WEL.root) { WEL.root.remove(); WEL.root = null; } S.updateTitle && S.updateTitle(); APP.fitView && APP.fitView(); };
WEL.open = (f) => { WEL.hide(); APP.openAny ? APP.openAny(f) : APP.openFile(f); };
WEL.newProject = () => { WEL.hide(); S.p = S.newProject(); S.file = null; S.dirty = false; S.selected.clear(); S.emit('all'); APP.settingsDialog(true); };
WEL.startWith = (name, w, h, fps) => { WEL.hide(); S.p = S.newProject(); Object.assign(S.p.settings, { width: w, height: h, fps }); S.p.name = name; S.file = null; S.dirty = false; S.selected.clear(); S.emit('all'); APP.fitView(); U.toast(`Projeto ${w}×${h} pronto. Importe seus vídeos.`); };
WEL.openProject = async () => {
  const r = await U.ipc.invoke('open-dialog', { title: 'Abrir projeto', properties: ['openFile'], filters: [{ name: 'Projetos (Furax, Premiere, XML, EDL)', extensions: ['furax', 'prproj', 'xml', 'fcpxml', 'edl'] }, { name: 'Projeto do Furax Studio', extensions: ['furax'] }] });
  if (r.canceled || !r.filePaths[0]) return;
  WEL.open(r.filePaths[0]);
};
APP.ext.home = () => WEL.show('home');
