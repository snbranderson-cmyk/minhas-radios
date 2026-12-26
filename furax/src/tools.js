// Furax Studio - ferramentas da linha do tempo (no estilo dos editores profissionais)
// Seleção de trilha, edição em cascata, rolante, esticar velocidade, deslizar conteúdo,
// deslizar clipe, caneta (máscara), zoom e formas.
'use strict';

(() => {
  const tracksEl = U.$('#tlTracks');
  const scroller = U.$('#tlScroll');
  const EDGE = 9; // pixels perto da borda que contam como "borda"
  let drag = null;

  const fps = () => S.p.settings.fps;
  const snapF = (t) => Math.round(t * fps()) / fps();
  const onTrack = (trackId) => S.clipsOn(trackId).slice().sort((a, b) => a.start - b.start);
  const unlocked = (c) => c && !S.track(c.trackId).locked;
  const withLink = (c) => [c, S.linked(c)].filter(Boolean);
  const mediaLen = (c) => { const m = S.media(c.mediaId); return m && m.kind !== 'image' && m.duration ? m.duration : Infinity; };
  const isMediaClip = (c) => c.type === 'video' || c.type === 'audio';

  function edgeOf(clipEl, clientX) {
    const r = clipEl.getBoundingClientRect();
    if (clientX - r.left < EDGE) return 'l';
    if (r.right - clientX < EDGE) return 'r';
    return null;
  }
  function neighbors(c) {
    const list = onTrack(c.trackId);
    const i = list.indexOf(c);
    return { prev: list[i - 1] || null, next: list[i + 1] || null };
  }
  const snap = (o) => Object.assign({}, { start: o.start, dur: o.dur, in: o.in, speed: o.speed || 1 });

  // cursor de cada ferramenta
  const CURSOR = { trackFwd: 'e-resize', ripple: 'col-resize', rolling: 'col-resize', rate: 'ew-resize', slip: 'ew-resize', slide: 'ew-resize', zoom: 'zoom-in', rect: 'crosshair', ellipse: 'crosshair', pen: 'crosshair' };
  const oldSelect = APP.selectTool;
  APP.selectTool = (t) => {
    oldSelect(t);
    if (CURSOR[t]) tracksEl.style.cursor = CURSOR[t];
    if (t === 'pen') {
      const c = S.firstSel();
      if (c && S.isVisual(c)) startPen(c);
      else U.toast('Caneta: clique num clipe de vídeo ou imagem na linha do tempo e desenhe a máscara no monitor.');
    }
  };

  function startPen(c) {
    if (!c.mask) return;
    S.commit();
    c.mask.type = 'pen';
    UI.changed('clip');
    INS.render && INS.render();
    APP.drawMask(c);
    U.toast('Desenhe a máscara no monitor. Depois ajuste borda suave, inverter e rastreamento em Controles de efeito > Máscara.');
  }

  tracksEl.addEventListener('mousedown', (e) => {
    const tool = TL.tool;
    if (e.button !== 0 || !CURSOR[tool]) return;
    const clipEl = e.target.closest('.clip');
    const c = clipEl ? S.clip(clipEl.dataset.id) : null;
    const t = TL.timeAtX(e.clientX);
    const tr = TL.trackAtY(e.clientY - tracksEl.getBoundingClientRect().top);
    e.stopImmediatePropagation(); e.preventDefault();

    // ----- zoom -----
    if (tool === 'zoom') {
      TL.setZoom(TL.pps * (e.altKey ? 1 / 1.6 : 1.6), t);
      return;
    }
    // ----- formas -----
    if (tool === 'rect' || tool === 'ellipse') {
      if (!tr || tr.kind !== 'video') return U.toast('Clique numa trilha de vídeo (V1, V2…).');
      LIB.dropOn({ kind: 'shape', shape: tool === 'rect' ? 'rect' : 'circle' }, null, t, tr);
      APP.selectTool('select');
      return;
    }
    // ----- caneta -----
    if (tool === 'pen') {
      if (!c || !S.isVisual(c)) return U.toast('A caneta desenha máscara em clipe de vídeo ou imagem.');
      S.selected.clear(); S.selected.add(c.id); S.emit('selection');
      startPen(c);
      return;
    }
    // ----- selecionar trilha à frente / atrás -----
    if (tool === 'trackFwd') {
      const back = e.shiftKey;
      const only = e.altKey && tr ? tr.id : null;
      S.selected.clear();
      for (const x of S.p.clips) {
        if (only && x.trackId !== only) continue;
        if (back ? x.start < t : x.start + x.dur > t) S.selected.add(x.id);
      }
      S.emit('selection');
      const ids = Array.from(S.selected).filter((id) => unlocked(S.clip(id)));
      if (!ids.length) return;
      drag = { kind: 'moveAll', x0: e.clientX, ids, orig: ids.map((id) => ({ id, start: S.clip(id).start })), moved: false };
      return;
    }
    if (!c || !unlocked(c)) return;
    S.selected.clear(); for (const x of withLink(c)) S.selected.add(x.id); S.emit('selection');
    const side = edgeOf(clipEl, e.clientX);

    if (tool === 'ripple') {
      if (!side) return U.toast('Edição em cascata: arraste a borda do clipe (início ou fim).');
      const end = c.start + c.dur;
      const after = S.p.clips.filter((x) => !withLink(c).includes(x) && unlocked(x) && x.start >= (side === 'r' ? end : c.start) - 1e-6);
      drag = { kind: 'ripple', side, x0: e.clientX, main: withLink(c).map((x) => ({ c: x, o: snap(x) })), after: after.map((x) => ({ c: x, start: x.start })) };
      return;
    }
    if (tool === 'rolling') {
      let a = null, b = null;
      const { prev, next } = neighbors(c);
      if (side === 'r' && next && Math.abs(next.start - (c.start + c.dur)) < 1 / fps() + 1e-6) { a = c; b = next; }
      else if (side === 'l' && prev && Math.abs(prev.start + prev.dur - c.start) < 1 / fps() + 1e-6) { a = prev; b = c; }
      if (!a) return U.toast('Edição rolante: arraste o corte entre dois clipes encostados.');
      const pairs = [[a, b]];
      const la = S.linked(a), lb = S.linked(b);
      if (la && lb && la.trackId === lb.trackId) pairs.push([la, lb]);
      drag = { kind: 'rolling', x0: e.clientX, pairs: pairs.map(([p, q]) => ({ a: p, b: q, ao: snap(p), bo: snap(q) })) };
      return;
    }
    if (tool === 'rate') {
      if (!isMediaClip(c)) return U.toast('Esticar velocidade funciona em clipes de vídeo e áudio.');
      drag = { kind: 'rate', side: side || 'r', x0: e.clientX, main: withLink(c).map((x) => ({ c: x, o: snap(x) })) };
      return;
    }
    if (tool === 'slip') {
      if (!isMediaClip(c)) return U.toast('Deslizar conteúdo funciona em clipes de vídeo e áudio.');
      drag = { kind: 'slip', x0: e.clientX, main: withLink(c).map((x) => ({ c: x, o: snap(x) })) };
      return;
    }
    if (tool === 'slide') {
      const parts = withLink(c).map((x) => { const n = neighbors(x); return { c: x, o: snap(x), prev: n.prev && Math.abs(n.prev.start + n.prev.dur - x.start) < 1e-3 ? { c: n.prev, o: snap(n.prev) } : null, next: n.next && Math.abs(n.next.start - (x.start + x.dur)) < 1e-3 ? { c: n.next, o: snap(n.next) } : null }; });
      drag = { kind: 'slide', x0: e.clientX, parts };
    }
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.x0) / TL.pps;
    if (!drag.moved) { if (Math.abs(e.clientX - drag.x0) < 3) return; S.commit(); drag.moved = true; }
    const f = 1 / fps();
    if (drag.kind === 'moveAll') {
      let d = snapF(dx);
      const minS = Math.min(...drag.orig.map((o) => o.start));
      if (minS + d < 0) d = -minS;
      for (const o of drag.orig) S.clip(o.id).start = o.start + d;
    } else if (drag.kind === 'ripple') {
      let delta = 0;
      for (const m of drag.main) {
        const c = m.c, o = m.o, sp = o.speed;
        if (drag.side === 'r') {
          let nd = U.clamp(snapF(o.dur + dx), f, (mediaLen(c) - o.in) / sp);
          c.dur = nd; delta = nd - o.dur;
        } else {
          // começo: o clipe fica no lugar, o conteúdo muda e o resto anda junto
          let d = snapF(dx);
          d = Math.max(d, -o.in / sp); d = Math.min(d, o.dur - f);
          c.in = o.in + d * sp; c.dur = o.dur - d; delta = -d;
        }
      }
      for (const a of drag.after) a.c.start = Math.max(0, a.start + delta);
    } else if (drag.kind === 'rolling') {
      for (const p of drag.pairs) {
        let d = snapF(dx);
        d = Math.max(d, -(p.ao.dur - f)); d = Math.min(d, p.bo.dur - f);
        d = Math.min(d, (mediaLen(p.a) - p.ao.in) / p.ao.speed - p.ao.dur);
        d = Math.max(d, -p.bo.in / p.bo.speed);
        p.a.dur = p.ao.dur + d;
        p.b.start = p.bo.start + d; p.b.dur = p.bo.dur - d; p.b.in = p.bo.in + d * p.bo.speed;
      }
    } else if (drag.kind === 'rate') {
      for (const m of drag.main) {
        const c = m.c, o = m.o;
        const nd = Math.max(f * 2, snapF(drag.side === 'r' ? o.dur + dx : o.dur - dx));
        const sp = U.clamp(o.speed * o.dur / nd, 0.1, 16);
        c.speed = Math.round(sp * 1000) / 1000;
        c.dur = o.dur * o.speed / c.speed;
        if (drag.side === 'l') c.start = o.start + o.dur - c.dur;
      }
      U.$('#statusMsg').textContent = `Velocidade: ${Math.round(drag.main[0].c.speed * 100)}%`;
    } else if (drag.kind === 'slip') {
      for (const m of drag.main) {
        const c = m.c, o = m.o;
        const maxIn = Math.max(0, mediaLen(c) - o.dur * o.speed);
        c.in = U.clamp(o.in - dx * o.speed, 0, isFinite(maxIn) ? maxIn : 1e9);
      }
      U.$('#statusMsg').textContent = `Conteúdo começa em ${U.tc(drag.main[0].c.in, fps())}`;
    } else if (drag.kind === 'slide') {
      let d = snapF(dx);
      for (const p of drag.parts) {
        if (p.prev) d = Math.max(d, -(p.prev.o.dur - f)); else d = Math.max(d, -p.o.start);
        if (p.next) { d = Math.min(d, p.next.o.dur - f); d = Math.max(d, -p.next.o.in / p.next.o.speed); }
        if (p.prev) d = Math.min(d, (mediaLen(p.prev.c) - p.prev.o.in) / p.prev.o.speed - p.prev.o.dur);
      }
      for (const p of drag.parts) {
        p.c.start = p.o.start + d;
        if (p.prev) p.prev.c.dur = p.prev.o.dur + d;
        if (p.next) { p.next.c.start = p.next.o.start + d; p.next.c.dur = p.next.o.dur - d; p.next.c.in = p.next.o.in + d * p.next.o.speed; }
      }
    }
    S.emit('clipsLive');
    APP.dirtyFrame = true;
  });

  window.addEventListener('mouseup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    if (d.kind === 'moveAll') for (const id of d.ids) { const c = S.clip(id); if (c) S.overwrite(c); }
    if (d.kind === 'rate') U.$('#statusMsg').textContent = 'Pronto';
    S.emit('clips');
  });
})();
