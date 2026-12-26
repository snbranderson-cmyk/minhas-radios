// Furax Studio para iPad - toque e Apple Pencil funcionando como o mouse do Windows.
// Um dedo (ou a Pencil) = clicar e arrastar. Segurar = botão direito. Dois toques = clique duplo.
// Dois dedos na linha do tempo = rolar; pinça = zoom.
'use strict';
(() => {
  const isForm = (el) => el && el.closest && el.closest('input,textarea,select,option,[contenteditable=""],[contenteditable="true"]');
  const pts = new Map();
  let lastTouchAt = 0, lastTap = null, pendingClick = null, synthClickAt = 0, gesture = null;

  const fire = (type, target, src, detail) => {
    const ev = new MouseEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window, detail: detail || 1,
      clientX: src.clientX, clientY: src.clientY, screenX: src.screenX, screenY: src.screenY,
      button: type === 'contextmenu' ? 2 : 0, buttons: type === 'mouseup' || type === 'click' || type === 'dblclick' ? 0 : 1,
      ctrlKey: !!src.ctrlKey, shiftKey: !!src.shiftKey, altKey: !!src.altKey, metaKey: !!src.metaKey
    });
    ev.__furaxTouch = true;
    (target || document).dispatchEvent(ev);
    return ev;
  };
  const at = (e) => document.elementFromPoint(e.clientX, e.clientY) || document.body;

  // o iPad às vezes manda os eventos de mouse dele também: ignora para não contar duas vezes
  for (const t of ['mousedown', 'mouseup', 'mousemove', 'contextmenu']) {
    document.addEventListener(t, (e) => {
      if (e.__furaxTouch || !e.isTrusted) return;
      if (performance.now() - lastTouchAt < 900) { e.stopImmediatePropagation(); if (t !== 'mousemove') e.preventDefault(); }
    }, true);
  }
  document.addEventListener('click', (e) => {
    if (e.__furaxTouch) return;
    if (e.isTrusted && pendingClick) { pendingClick = null; return; }
    if (e.isTrusted && performance.now() - synthClickAt < 500) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  const startGesture = () => {
    const [a, b] = Array.from(pts.values());
    gesture = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), inTl: !!(a.target.closest && a.target.closest('#timeline')) };
  };

  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    lastTouchAt = performance.now();
    if (isForm(e.target)) return;
    const st = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), target: e.target, moved: false, ctx: false, ev: e };
    pts.set(e.pointerId, st);
    if (pts.size === 2) {
      // segundo dedo: termina o arrasto do primeiro e começa rolar/zoom
      const first = Array.from(pts.values())[0];
      clearTimeout(first.timer);
      if (!first.ended) { fire('mouseup', at(first.ev), first.ev); first.ended = true; }
      startGesture();
      e.preventDefault();
      return;
    }
    if (pts.size > 2) return;
    if (e.target.closest && e.target.closest('.tabbody, .modal .mbody, .wel-main, .exp-plist, #webExports .list')) {
      // listas que rolam: deixa o iPad rolar, mas avisa o programa do toque
    } else e.preventDefault();
    fire('mousedown', e.target, e);
    st.timer = setTimeout(() => {
      if (st.moved || st.ended || pts.size !== 1) return;
      st.ctx = true;
      fire('mouseup', at(st.ev), st.ev); st.ended = true;
      fire('contextmenu', at(st.ev), st.ev);
      if (navigator.vibrate) try { navigator.vibrate(10); } catch (err) {}
    }, 550);
  }, { capture: true, passive: false });

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return;
    const st = pts.get(e.pointerId);
    if (!st) return;
    lastTouchAt = performance.now();
    st.x = e.clientX; st.y = e.clientY; st.ev = e;
    if (gesture && pts.size >= 2) {
      e.preventDefault();
      const [a, b] = Array.from(pts.values());
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.inTl && window.TL) {
        const sc = document.getElementById('tlScroll');
        if (sc) { sc.scrollLeft -= mx - gesture.mx; sc.scrollTop -= my - gesture.my; }
        if (gesture.d > 30 && Math.abs(d / gesture.d - 1) > 0.04 && TL.setZoom) { TL.setZoom(TL.pps * d / gesture.d); gesture.d = d; }
      }
      gesture.mx = mx; gesture.my = my;
      return;
    }
    if (!st.moved && Math.hypot(e.clientX - st.sx, e.clientY - st.sy) > 8) { st.moved = true; clearTimeout(st.timer); }
    if (st.ended) return;
    fire('mousemove', at(e), e);
  }, { capture: true, passive: false });

  const end = (e, cancelled) => {
    if (e.pointerType === 'mouse') return;
    const st = pts.get(e.pointerId);
    if (!st) return;
    lastTouchAt = performance.now();
    pts.delete(e.pointerId);
    clearTimeout(st.timer);
    if (gesture) { if (pts.size < 2) gesture = null; return; }
    if (st.ended) return;
    const tgt = at(e);
    fire('mouseup', tgt, e);
    if (cancelled || st.moved || st.ctx) return;
    // clique (se o iPad não mandar o dele) e clique duplo
    const now = performance.now();
    pendingClick = { target: st.target };
    setTimeout(() => {
      if (!pendingClick) return;
      const t = pendingClick.target; pendingClick = null;
      synthClickAt = performance.now();
      fire('click', t.isConnected ? t : tgt, e);
    }, 60);
    if (lastTap && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) {
      setTimeout(() => fire('dblclick', st.target.isConnected ? st.target : tgt, e, 2), 70);
      lastTap = null;
    } else lastTap = { t: now, x: e.clientX, y: e.clientY };
  };
  document.addEventListener('pointerup', (e) => end(e, false), true);
  document.addEventListener('pointercancel', (e) => end(e, true), true);

  // pinça do iPad não aumenta a página inteira
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('gesturechange', (e) => e.preventDefault());
})();
