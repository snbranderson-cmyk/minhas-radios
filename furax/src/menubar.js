// Furax Studio - barra de menus (Arquivo, Editar, Clipe, Sequência, ..., Ajustes, Ajuda)
'use strict';

const MENUS = [
  ['Arquivo', [['Tela inicial', 'home'], ['Novo projeto', 'new', 'Ctrl+N'], ['Abrir projeto…', 'open', 'Ctrl+O'], ['Salvar', 'save', 'Ctrl+S'], ['Salvar como…', 'saveas', 'Ctrl+Shift+S'], '-',
    ['Importar mídia…', 'import', 'Ctrl+I'], ['Importar LUT (.cube)…', 'importLut'], '-',
    ['Exportar…', 'export', 'Ctrl+M'], ['Exportar quadro…', 'exportFrame'], ['Exportar legendas (.srt)…', 'exportSrt'], ['Central de exportação', 'encoder'], '-', ['Sair', 'requestClose']]],
  ['Editar', [['Desfazer', 'undo', 'Ctrl+Z'], ['Refazer', 'redo', 'Ctrl+Y'], '-', ['Copiar', 'copy', 'Ctrl+C'], ['Colar', 'paste', 'Ctrl+V'], ['Duplicar', 'duplicate', 'Ctrl+D'], ['Apagar', 'delete'], ['Apagar e fechar o espaço', 'rippleDelete'], '-', ['Atalhos do teclado…', 'shortcuts']]],
  ['Clipe', [['Cortar no cursor', 'split'], ['Velocidade / duração…', 'speed'], ['Remapear tempo (velocidade variável)', 'timeRemap'], ['Congelar quadro', 'freeze'], ['Separar áudio do vídeo', 'unlinkAudio'], '-',
    ['Estabilizar vídeo', 'stabilize'], ['Reenquadrar com IA (vertical, quadrado…)', 'autoReframe'], ['Criar proxy deste vídeo', 'makeProxy'], '-',
    ['Aninhar (juntar em uma sequência)', 'nest'], ['Criar clipe multicâmera…', 'multicam'], '-', ['Redefinir cor', 'resetColor']]],
  ['Sequência', [['Configurações da sequência…', 'settings'], ['Nova sequência', 'newSequence'], '-',
    ['Renderizar efeitos da entrada à saída', 'renderEffects', 'Enter'], ['Renderizar da entrada à saída', 'renderInOut'], ['Renderizar a sequência inteira', 'renderAll'], ['Apagar arquivos de render', 'deleteRenders'], '-',
    ['Legendas…', 'captions'], ['Legendas automáticas (fala para texto)…', 'autoCaptions'], ['Editar pela transcrição…', 'transcript'], ['Abaixar música quando houver fala', 'autoDuck'], '-',
    ['Adicionar trilha de vídeo', 'addVideoTrack'], ['Adicionar trilha de áudio', 'addAudioTrack'], '-', ['Marcar entrada', 'markIn', 'I'], ['Marcar saída', 'markOut', 'O'], ['Limpar entrada e saída', 'clearInOut']]],
  ['Gráficos', [['Novo título', 'newTitle'], ['Terço inferior (nome)', 'lowerThird'], ['Salvar como modelo de gráfico…', 'saveTemplate'], ['Modelos de gráficos', 'graphicsTab']]],
  ['Exibir', [['Aumentar zoom', 'zoomIn'], ['Diminuir zoom', 'zoomOut'], '-', ['Qualidade da reprodução: completa', 'q1'], ['Qualidade da reprodução: 1/2', 'q2'], ['Qualidade da reprodução: 1/4', 'q4'], ['Usar proxies na reprodução', 'toggleProxies'], '-', ['Tela cheia', 'fullscreen']]],
  ['Janela', [['Edição', 'ws:edit'], ['Cor', 'ws:color'], ['Efeitos', 'ws:effects'], ['Áudio', 'ws:audio'], ['Gráficos e 3D', 'ws:graphics'], '-', ['Sala de cor', 'colorRoom'], ['Editor de curvas de quadros-chave', 'graphEditor'], ['Mixer de áudio', 'mixer']]],
  ['Ajustes', [['Configurações…', 'prefs', 'Ctrl+,'], ['Desempenho e placa de vídeo…', 'gpu'], ['Reprodução e proxies…', 'prefs:play'], ['Render e cache…', 'prefs:render'], ['Atalhos do teclado…', 'shortcuts']]],
  ['Ajuda', [['Atalhos do teclado', 'shortcuts'], ['Sobre o Furax Studio', 'about']]]
];
const mb = U.el('nav', { id: 'menubar' });
for (const [title, items] of MENUS) {
  const b = U.el('button', { class: 'mb' }, title);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const r = b.getBoundingClientRect();
    UI.ctx(r.left, r.bottom + 2, items.map((it) => it === '-' ? '-' : { label: it[2] ? `${it[0]}\u2003\u2003${it[2]}` : it[0], fn: () => APP.cmd(it[1]) }));
    U.$('#ctxMenu').classList.add('menu-drop');
  });
  mb.appendChild(b);
}
U.$('#topbar .brand').after(mb);
