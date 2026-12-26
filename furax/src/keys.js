// Furax Studio - atalhos de teclado configuráveis
'use strict';

const KEYS = {};
window.KEYS = KEYS;
const step = () => 1 / S.p.settings.fps;
// [id, rótulo, atalho padrão, ação]
KEYS.ACTIONS = [
  ['play', 'Reproduzir / pausar', 'Space', () => APP.play()],
  ['stop', 'Pausar', 'K', () => APP.play(false)],
  ['playFwd', 'Tocar para frente', 'L', () => APP.play(true)],
  ['back1s', 'Voltar 1 segundo', 'J', () => APP.seek(S.time - 1)],
  ['frameBack', 'Quadro anterior', 'ArrowLeft', () => APP.seek(S.time - step())],
  ['frameFwd', 'Próximo quadro', 'ArrowRight', () => APP.seek(S.time + step())],
  ['back5', 'Voltar 1 segundo (rápido)', 'Shift+ArrowLeft', () => APP.seek(S.time - 1)],
  ['fwd5', 'Avançar 1 segundo', 'Shift+ArrowRight', () => APP.seek(S.time + 1)],
  ['prevEdit', 'Corte anterior', 'ArrowUp', () => { const p = S.editPoints().filter((x) => x < S.time - 1e-3); APP.seek(p.length ? p[p.length - 1] : 0); TL.follow(); }],
  ['nextEdit', 'Próximo corte', 'ArrowDown', () => { const p = S.editPoints().find((x) => x > S.time + 1e-3); if (p != null) APP.seek(p); TL.follow(); }],
  ['toStart', 'Ir para o início', 'Home', () => APP.cmd('toStart')],
  ['toEnd', 'Ir para o fim', 'End', () => APP.cmd('toEnd')],
  ['delete', 'Apagar clipe', 'Delete', () => APP.cmd('delete')],
  ['delete2', 'Apagar clipe (tecla 2)', 'Backspace', () => APP.cmd('delete')],
  ['rippleDelete', 'Apagar e fechar o espaço', 'Shift+Delete', () => APP.cmd('rippleDelete')],
  ['toolSelect', 'Ferramenta de seleção', 'V', () => APP.selectTool('select')],
  ['toolRazor', 'Navalha (cortar)', 'C', () => APP.selectTool('razor')],
  ['toolText', 'Texto', 'T', () => APP.selectTool('text')],
  ['toolHand', 'Mão', 'H', () => APP.selectTool('hand')],
  ['toolTrack', 'Selecionar trilha à frente', 'A', () => APP.selectTool('trackFwd')],
  ['toolRipple', 'Edição em cascata', 'B', () => APP.selectTool('ripple')],
  ['toolRolling', 'Edição rolante', 'N', () => APP.selectTool('rolling')],
  ['toolRate', 'Esticar velocidade', 'R', () => APP.selectTool('rate')],
  ['toolSlip', 'Deslizar conteúdo', 'Y', () => APP.selectTool('slip')],
  ['toolSlide', 'Deslizar clipe', 'U', () => APP.selectTool('slide')],
  ['toolPen', 'Caneta (máscara)', 'P', () => APP.selectTool('pen')],
  ['toolZoom', 'Zoom', 'Z', () => APP.selectTool('zoom')],
  ['quickCaptions', 'Legenda automática (um clique)', 'Ctrl+Alt+L', () => APP.cmd('quickCaptions')],
  ['split', 'Cortar no cursor', 'Ctrl+K', () => APP.cmd('split')],
  ['split2', 'Cortar no cursor (tecla 2)', 'S', () => APP.cmd('split')],
  ['snap', 'Liga/desliga o ímã', 'Shift+S', () => U.$('#snapBtn').click()],
  ['markIn', 'Marcar entrada', 'I', () => APP.cmd('markIn')],
  ['markOut', 'Marcar saída', 'O', () => APP.cmd('markOut')],
  ['clearInOut', 'Limpar entrada e saída', 'Ctrl+Shift+X', () => APP.cmd('clearInOut')],
  ['marker', 'Adicionar marcador', 'M', () => { S.commit(); S.p.markers.push({ t: S.time, color: '#4cc9f0' }); TL.drawRuler(); }],
  ['zoomIn', 'Aumentar zoom', '=', () => APP.cmd('zoomIn')],
  ['zoomOut', 'Diminuir zoom', '-', () => APP.cmd('zoomOut')],
  ['render', 'Renderizar efeitos (da entrada à saída)', 'Enter', () => APP.cmd('renderEffects')],
  ['renderAll', 'Renderizar a sequência inteira', 'Shift+Enter', () => APP.cmd('renderAll')],
  ['nest', 'Aninhar clipes selecionados', 'Alt+N', () => APP.cmd('nest')],
  ['speed', 'Velocidade / duração', 'Ctrl+R', () => APP.cmd('speed')],
  ['keyframe', 'Adicionar quadro-chave', 'Ctrl+Alt+K', () => APP.cmd('addKeyframe')],
  ['captions', 'Legendas automáticas', 'Ctrl+Shift+L', () => APP.cmd('autoCaptions')],
  ['exportFrame', 'Exportar quadro', 'Ctrl+Shift+E', () => APP.cmd('exportFrame')],
  ['export', 'Exportar', 'Ctrl+M', () => APP.cmd('export')],
  ['prefs', 'Configurações', 'Ctrl+,', () => APP.cmd('prefs')],
  ['escape', 'Sair do modo de pincel/máscara', 'Escape', () => APP.endMode()],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ['cam' + n, 'Multicâmera: câmera ' + n, String(n), () => APP.cmd('cam' + n)])
];
KEYS.combo = (e) => {
  let k = e.key;
  if (k === ' ') k = 'Space';
  else if (k.length === 1) k = k.toUpperCase();
  if (k === '+') k = '=';
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey && !['Shift'].includes(k) && !(k.length === 1 && !/[A-Z0-9=\-,]/.test(k))) mods.push('Shift');
  return [...mods, k].join('+');
};
KEYS.map = () => {
  const custom = CFG.get('shortcuts') || {};
  const m = new Map();
  for (const [id, , def, fn] of KEYS.ACTIONS) { const c = custom[id] ?? def; if (c) m.set(c, fn); }
  return m;
};
let keyMap = null;
KEYS.reload = () => { keyMap = KEYS.map(); };
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=range]):not([type=checkbox]), textarea, select')) return;
  if (U.$('.modal-bg')) { if (e.key === 'Escape') U.$('.modal-bg').remove(); return; }
  if (!keyMap) KEYS.reload();
  const fn = keyMap.get(KEYS.combo(e));
  if (fn) { e.preventDefault(); fn(); }
});

// tela para trocar os atalhos
KEYS.editor = () => {
  const custom = Object.assign({}, CFG.get('shortcuts') || {});
  const box = U.el('div', { class: 'keys-list' });
  const draw = () => {
    box.innerHTML = '';
    const used = new Map();
    for (const [id, , def] of KEYS.ACTIONS) { const c = custom[id] ?? def; if (c) used.set(c, (used.get(c) || 0) + 1); }
    for (const [id, label, def] of KEYS.ACTIONS) {
      const c = custom[id] ?? def;
      const btn = U.el('button', { class: 'keycap' + (c && used.get(c) > 1 ? ' dup' : '') }, c || '—');
      btn.onclick = () => {
        btn.textContent = 'Aperte as teclas…'; btn.classList.add('wait');
        const h = (e) => {
          e.preventDefault(); e.stopPropagation();
          if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
          window.removeEventListener('keydown', h, true);
          custom[id] = e.key === 'Escape' ? (custom[id] ?? def) : KEYS.combo(e);
          draw();
        };
        window.addEventListener('keydown', h, true);
      };
      box.appendChild(U.el('div', { class: 'keyrow' }, U.el('span', {}, label), btn,
        U.el('button', { class: 'tbtn', title: 'Voltar ao padrão', onclick: () => { delete custom[id]; draw(); } }, '↺'),
        U.el('button', { class: 'tbtn', title: 'Sem atalho', onclick: () => { custom[id] = ''; draw(); } }, '×')));
    }
  };
  draw();
  return { el: box, save: () => { CFG.set('shortcuts', custom); KEYS.reload(); }, reset: () => { for (const k in custom) delete custom[k]; draw(); } };
};
