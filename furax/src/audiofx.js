// Furax Studio - efeitos de áudio, redução de ruído e abaixar a música na fala
'use strict';

const AFX_PRESETS = [
  ['Voz clara', { hp: 80, low: -2, mid: 3, high: 2, comp: 45, denoise: 30, reverb: 0, gate: 10 }],
  ['Podcast', { hp: 70, low: 2, mid: 2, high: 1, comp: 60, denoise: 25, reverb: 0, gate: 15 }],
  ['Tirar ruído de fundo', { hp: 60, low: 0, mid: 0, high: 0, comp: 0, denoise: 70, reverb: 0, gate: 20 }],
  ['Rádio', { hp: 300, low: -6, mid: 6, high: -4, comp: 70, denoise: 0, reverb: 0, gate: 0 }],
  ['Telefone', { hp: 450, low: -12, mid: 8, high: -12, comp: 50, denoise: 0, reverb: 0, gate: 0 }],
  ['Salão (eco)', { hp: 0, low: 1, mid: 0, high: 0, comp: 10, denoise: 0, reverb: 55, gate: 0 }],
  ['Música mais cheia', { hp: 0, low: 4, mid: -1, high: 3, comp: 25, denoise: 0, reverb: 0, gate: 0 }],
  ['Sem efeitos', AUD.defaultAfx()]
];
INS.hooks.push((c) => {
  if (c.type !== 'audio') return null;
  if (!c.afx) c.afx = AUD.defaultAfx();
  const sl = (k, label, min, max, step = 1) => UI.slider(c, 'afx.' + k, { label, min, max, step, def: 0 });
  const pre = U.el('div', { class: 'chips' }, AFX_PRESETS.map(([n, v]) => U.el('button', { class: 'chip', onclick: () => { S.commit(); c.afx = Object.assign(AUD.defaultAfx(), v); UI.changed('clip'); INS.render(); } }, n)));
  return UI.section('Efeitos de áudio', [pre,
    sl('denoise', 'Redução de ruído', 0, 100), sl('gate', 'Cortar chiado entre falas', 0, 100), sl('hp', 'Cortar graves abaixo de (Hz)', 0, 600, 10),
    sl('low', 'Graves (dB)', -15, 15, 0.5), sl('mid', 'Médios / presença da voz (dB)', -15, 15, 0.5), sl('high', 'Agudos (dB)', -15, 15, 0.5),
    sl('comp', 'Compressor (volume mais igual)', 0, 100), sl('reverb', 'Eco / ambiente', 0, 100),
    U.el('div', { class: 'hint' }, 'A redução de ruído completa é aplicada na exportação e no render; a prévia mostra uma aproximação.')]);
});

// Abaixar a música quando houver fala (ducking automático)
APP.autoDuck = () => {
  const at = S.audioTracks();
  if (at.length < 2) { U.toast('Coloque a fala numa trilha de áudio e a música em outra.'); return; }
  const mk = (def) => { const s = U.el('select', {}, at.map((t) => U.el('option', { value: t.id }, t.name))); s.value = def; return s; };
  const voice = mk(at[0].id), music = mk(at[1].id);
  const amount = U.el('input', { type: 'number', value: -14, min: -40, max: -2, step: 1 });
  const sens = U.el('input', { type: 'range', min: 1, max: 100, value: 50 });
  UI.modal('Abaixar música quando houver fala', U.el('div', { class: 'grid2' },
    U.el('label', { class: 'field' }, U.el('span', {}, 'Trilha da fala'), voice),
    U.el('label', { class: 'field' }, U.el('span', {}, 'Trilha da música'), music),
    U.el('label', { class: 'field' }, U.el('span', {}, 'Quanto abaixar (dB)'), amount),
    U.el('label', { class: 'field' }, U.el('span', {}, 'Sensibilidade'), sens)), [
    { label: 'Cancelar' },
    { label: 'Aplicar', primary: true, fn: () => {
      const thr = 4 + (100 - +sens.value) * 0.3; // % do pico
      const res = 0.05;
      const dur = S.duration();
      const act = new Uint8Array(Math.ceil(dur / res) + 1);
      for (const c of S.clipsOn(voice.value)) {
        const m = S.media(c.mediaId); if (!m || !m.peaks) continue;
        for (let t = c.start; t < c.start + c.dur; t += res) {
          const st = c.in + (t - c.start) * (c.speed || 1);
          const i = Math.floor(st * (m.peakRate || 50));
          if (m.peaks[i] > thr) act[Math.floor(t / res)] = 1;
        }
      }
      // segura 0,4 s depois da fala e junta buracos curtos
      const hold = Math.round(0.4 / res);
      const on = new Uint8Array(act.length);
      let last = -1e9;
      for (let i = 0; i < act.length; i++) { if (act[i]) last = i; on[i] = i - last <= hold ? 1 : 0; }
      for (let i = act.length - 1, nx = 1e9; i >= 0; i--) { if (act[i]) nx = i; if (nx - i <= 3) on[i] = 1; }
      const spans = [];
      for (let i = 0; i < on.length; i++) { if (on[i] && (i === 0 || !on[i - 1])) spans.push([i * res, i * res]); if (on[i]) spans[spans.length - 1][1] = (i + 1) * res; }
      if (!spans.length) { U.toast('Não encontrei fala na trilha escolhida.'); return; }
      S.commit();
      const g = Math.pow(10, +amount.value / 20), ramp = 0.25;
      let n = 0;
      for (const c of S.clipsOn(music.value)) {
        const base = c.volume ?? 100;
        const k = [[0, base, 'ease']];
        for (const [a, b] of spans) {
          const ta = a - c.start, tb = b - c.start;
          if (tb < 0 || ta > c.dur) continue;
          k.push([Math.max(0, ta - ramp), base, 'ease'], [Math.max(0, ta), base * g, 'ease'], [Math.min(c.dur, tb), base * g, 'ease'], [Math.min(c.dur, tb + ramp), base, 'ease']);
          n++;
        }
        k.push([c.dur, base, 'ease']);
        k.sort((x, y) => x[0] - y[0]);
        c.keys.volume = k.filter((q, i) => i === 0 || q[0] - k[i - 1][0] > 0.01);
      }
      UI.changed('clip');
      U.toast(`Pronto: a música abaixa em ${n} trechos de fala.`);
    } }], { width: '520px' });
};
APP.ext.autoDuck = () => APP.autoDuck();
