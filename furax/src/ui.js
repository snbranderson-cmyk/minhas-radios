// Furax Studio - peças de interface (controles, janelas, menus)
'use strict';

const UI = {};
window.UI = UI;

const openSecs = new Set(JSON.parse(localStorage.getItem('openSecs') || '["Movimento","Correção básica","Retoque do rosto","Recorte de pessoa","Texto","Objeto 3D","Áudio","Sobreposição"]'));
UI.section = (title, body, opts = {}) => {
  const sec = U.el('div', { class: 'sec' + (openSecs.has(title) || opts.open ? ' open' : '') });
  const h = U.el('h4', {}, U.el('span', { html: U.icons.chevron.replace('<svg ', '<svg class="chev" ') }), title, opts.right ? U.el('span', { class: 'r' }, opts.right) : null);
  h.addEventListener('click', (e) => {
    if (e.target.closest('.r')) return;
    sec.classList.toggle('open');
    if (sec.classList.contains('open')) openSecs.add(title); else openSecs.delete(title);
    localStorage.setItem('openSecs', JSON.stringify(Array.from(openSecs)));
  });
  const b = U.el('div', { class: 'body' });
  for (const x of [].concat(body)) if (x) b.appendChild(x);
  sec.append(h, b);
  return sec;
};

UI.tl = () => (S.time - (UI.curClip ? UI.curClip.start : 0));

// Avisa que algo mudou (prévia e linha do tempo)
UI.changed = (what = 'clip') => { S.emit(what); };

// Controle deslizante ligado a um parâmetro do clipe
UI.slider = (c, path, o = {}) => {
  const min = o.min ?? 0, max = o.max ?? 100, step = o.step ?? 1;
  const cur = () => S.val(c, path, S.time - c.start);
  const fmt = (v) => (step < 1 ? (+v).toFixed(step < 0.1 ? 2 : 1) : Math.round(v));
  const range = U.el('input', { type: 'range', min, max, step, value: cur() });
  const num = U.el('input', { type: 'number', min: o.numMin ?? min * 10, max: o.numMax ?? max * 10, step, value: fmt(cur()) });
  const set = (v, from) => {
    v = +v;
    if (!isFinite(v)) return;
    S.commitCoalesce(c.id + path);
    S.setVal(c, path, v, S.time - c.start);
    if (o.linked) { const l = S.linked(c); if (l) S.setVal(l, path, v, S.time - l.start); }
    if (from !== 'range') range.value = v;
    if (from !== 'num') num.value = fmt(v);
    if (o.onChange) o.onChange(v);
    UI.changed('param');
  };
  range.addEventListener('input', () => set(range.value, 'range'));
  num.addEventListener('change', () => set(num.value, 'num'));
  range.addEventListener('dblclick', () => set(o.def ?? S.get(S.baseClip({}), path) ?? 0));
  let kf = U.el('span');
  if (o.kf) {
    kf = U.el('button', { class: 'kfbtn' + (S.hasKeys(c, path) ? ' on' : ''), title: 'Animar (quadros-chave): liga e grava o valor no cursor', html: '<svg viewBox="0 0 12 12" width="11" height="11"><path d="M6 1l5 5-5 5-5-5z" fill="' + (S.hasKeys(c, path) ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.4"/></svg>' });
    kf.addEventListener('click', () => { S.commit(); S.toggleKeys(c, path, S.time - c.start); UI.changed('clip'); });
  }
  const row = U.el('div', { class: 'row' + (o.kf ? '' : ' nokf') }, kf, U.el('label', { title: o.label }, o.label), range, num);
  row.__refresh = () => { const v = cur(); range.value = v; num.value = fmt(v); };
  UI.liveRows.push(row);
  return row;
};
UI.liveRows = [];
UI.refreshLive = () => { for (const r of UI.liveRows) if (r.isConnected && r.__refresh) r.__refresh(); };

UI.check = (c, path, label, onChange) => {
  const cb = U.el('input', { type: 'checkbox' });
  cb.checked = !!S.get(c, path);
  cb.addEventListener('change', () => { S.commit(); S.set(c, path, cb.checked); if (onChange) onChange(cb.checked); UI.changed('param'); });
  return U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, label), U.el('div', { class: 'full' }, cb));
};

UI.select = (c, path, label, options, onChange) => {
  const sel = U.el('select', {});
  for (const [v, l] of options) sel.appendChild(U.el('option', { value: v }, l));
  sel.value = S.get(c, path);
  sel.addEventListener('change', () => { S.commit(); let v = sel.value; if (/^-?\d+(\.\d+)?$/.test(v) && typeof S.get(c, path) === 'number') v = +v; S.set(c, path, v); if (onChange) onChange(v); UI.changed('param'); });
  return U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, label), U.el('div', { class: 'full' }, sel));
};

UI.color = (c, path, label, onChange) => {
  const inp = U.el('input', { type: 'color', value: S.get(c, path) || '#ffffff' });
  inp.addEventListener('input', () => { S.commitCoalesce(c.id + path); S.set(c, path, inp.value); if (onChange) onChange(inp.value); UI.changed('param'); });
  return U.el('div', { class: 'row nokf' }, U.el('span'), U.el('label', {}, label), U.el('div', { class: 'full' }, inp));
};

UI.textArea = (c, path, label, onChange) => {
  const ta = U.el('textarea', { rows: 3 });
  ta.value = S.get(c, path) || '';
  ta.addEventListener('input', () => { S.commitCoalesce(c.id + path); S.set(c, path, ta.value); if (onChange) onChange(ta.value); UI.changed('param'); });
  ta.addEventListener('keydown', (e) => e.stopPropagation());
  return U.el('div', { style: { margin: '4px 0' } }, U.el('label', { style: { color: 'var(--tx2)', fontSize: '12px' } }, label), ta);
};

UI.button = (label, fn, cls = '') => U.el('button', { class: 'btn ' + cls, onclick: fn }, label);

// ---------- janela (modal) ----------
UI.modal = (title, body, buttons = [], opts = {}) => {
  const root = U.$('#modalRoot');
  const bg = U.el('div', { class: 'modal-bg' });
  const close = () => { bg.remove(); if (opts.onClose) opts.onClose(); };
  const foot = U.el('footer', {}, opts.footLeft ? U.el('span', { class: 'left' }, opts.footLeft) : null);
  for (const b of buttons) foot.appendChild(U.el('button', { class: 'btn ' + (b.primary ? 'primary' : ''), onclick: () => { const r = b.fn ? b.fn(close) : null; if (r !== false && !b.keep) close(); } }, b.label));
  const m = U.el('div', { class: 'modal', style: opts.width ? { width: opts.width } : {} },
    U.el('header', {}, title, U.el('button', { class: 'x', onclick: close }, '×')),
    U.el('div', { class: 'mbody' }, body), foot);
  bg.appendChild(m);
  bg.addEventListener('mousedown', (e) => { if (e.target === bg && !opts.sticky) close(); });
  root.appendChild(bg);
  m.__close = close;
  return m;
};

UI.alert = (title, text) => UI.modal(title, U.el('div', { style: { lineHeight: '1.6' }, html: text }), [{ label: 'OK', primary: true }]);

// ---------- menu de contexto ----------
UI.ctx = (x, y, items) => {
  const m = U.$('#ctxMenu');
  m.innerHTML = '';
  for (const it of items) {
    if (it === '-') { m.appendChild(U.el('hr')); continue; }
    if (!it) continue;
    m.appendChild(U.el('div', { onclick: () => { m.classList.add('hidden'); it.fn(); } }, it.label));
  }
  m.classList.remove('hidden');
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 6) + 'px';
  m.style.top = Math.min(y, innerHeight - r.height - 6) + 'px';
};
document.addEventListener('mousedown', (e) => { if (!e.target.closest('#ctxMenu')) U.$('#ctxMenu').classList.add('hidden'); });

UI.icon = (name) => U.el('span', { html: U.icons[name] || '' });
UI.setIcons = (root = document) => { for (const b of U.$$('[data-icon]', root)) { const n = b.getAttribute('data-icon'); if (!b.__iconDone) { b.insertAdjacentHTML('afterbegin', U.icons[n] || ''); b.__iconDone = true; } } };
UI.status = (msg) => { const s = U.$('#statusMsg'); if (s) s.textContent = msg; };
