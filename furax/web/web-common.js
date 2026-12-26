// Furax Studio para iPad (navegador) - troca o que no Windows usava o ffmpeg por coisas do próprio navegador.
// Vale para o editor e para a exportação.
'use strict';
(() => {
  const VFS = window.__VFS;
  const SITE = window.__FURAX_SITE;
  const WEB = window.WEB = window.WEB || {};
  WEB.isIOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  U.fileUrl = (p) => VFS.blobUrl(p);
  U.ffmpeg = async () => ({ code: -1, stdout: Buffer.alloc(0), stderr: 'O ffmpeg não existe no iPad.' });
  U.canWrite = () => true;
  U.outDir = () => '/Exportados';
  U.SAFE_OUT = '/Exportados';
  U.VERSION = U.VERSION || '1.0.3';

  const waitEvt = (el, evs, ms) => new Promise((res) => {
    let done = false;
    const f = (e) => { if (done) return; done = true; for (const ev of evs) el.removeEventListener(ev, f); res(e && e.type); };
    for (const ev of evs) el.addEventListener(ev, f);
    setTimeout(() => f({ type: 'timeout' }), ms);
  });
  WEB.waitEvt = waitEvt;

  // ---------- ler informações do arquivo ----------
  U.probe = async (file) => {
    const info = { duration: 0, width: 0, height: 0, fps: 30, hasVideo: false, hasAudio: false, vcodec: '', acodec: '', rotation: 0, isImageCodec: false };
    const kind = window.MEDIA && MEDIA.kindOf ? MEDIA.kindOf(file) : null;
    const url = VFS.blobUrl(file);
    if (!url) return info;
    if (kind === 'image') {
      const im = new Image(); im.src = url;
      await waitEvt(im, ['load', 'error'], 15000);
      info.width = im.naturalWidth; info.height = im.naturalHeight; info.hasVideo = info.width > 0; info.isImageCodec = true; info.vcodec = 'png';
      return info;
    }
    const el = document.createElement(kind === 'audio' ? 'audio' : 'video');
    el.muted = true; el.preload = 'metadata'; el.playsInline = true; el.src = url;
    const ev = await waitEvt(el, ['loadedmetadata', 'error'], 20000);
    if (ev === 'loadedmetadata') {
      info.duration = isFinite(el.duration) ? el.duration : 0;
      if (el.videoWidth) { info.hasVideo = true; info.width = el.videoWidth; info.height = el.videoHeight; info.vcodec = 'h264'; }
      if (el.audioTracks) info.hasAudio = el.audioTracks.length > 0;
      else info.hasAudio = kind === 'audio' || info.hasVideo;
      if (kind === 'audio') info.hasAudio = true;
      if (info.hasAudio) info.acodec = 'aac';
      if (info.hasVideo && 'requestVideoFrameCallback' in el && info.duration > 0.5) {
        try {
          el.currentTime = Math.min(1, info.duration / 3);
          await waitEvt(el, ['seeked'], 3000);
          const t = await new Promise((res) => {
            const ts = []; let n = 0;
            const cb = (now, md) => { ts.push(md.mediaTime); if (++n < 8) el.requestVideoFrameCallback(cb); else res(ts); };
            el.requestVideoFrameCallback(cb); el.play().catch(() => res(ts)); setTimeout(() => res(ts), 1500);
          });
          el.pause();
          const d = []; for (let i = 1; i < t.length; i++) if (t[i] > t[i - 1]) d.push(t[i] - t[i - 1]);
          if (d.length > 2) { d.sort((a, b) => a - b); const f = 1 / d[Math.floor(d.length / 2)]; if (f > 5 && f < 250) info.fps = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120].reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a)); }
        } catch (e) {}
      }
    }
    el.removeAttribute('src'); try { el.load(); } catch (e) {}
    return info;
  };

  // ---------- som: abrir e misturar (no lugar do ffmpeg) ----------
  const AU = WEB.audio = {};
  let decCtx = null;
  AU.ctx = () => { if (!decCtx) decCtx = new (window.AudioContext || window.webkitAudioContext)(); return decCtx; };
  AU.decode = async (path) => {
    const blob = VFS.blobOf(path);
    if (!blob) throw new Error('arquivo não encontrado');
    if (blob.size > 1500 * 1048576) throw new Error('arquivo grande demais para ler o som no iPad');
    const ab = await blob.arrayBuffer();
    return await new Promise((res, rej) => { const p = AU.ctx().decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  };
  // mistura o som da sequência (mesma regra da exportação do Windows)
  AU.mix = async (P, range, opt = {}) => {
    const sr = opt.sr || 48000, chans = opt.channels || 2, layout = chans === 1 ? 'mono' : 'stereo';
    const dur = Math.max(0.05, range.end - range.start);
    const len = Math.ceil(dur * sr);
    const ctx = new OfflineAudioContext(chans, len, sr);
    const master = ctx.createGain();
    master.gain.value = Math.pow(10, ((P.master && P.master.volume) || 0) / 20);
    master.connect(ctx.destination);
    const anySolo = P.tracks.some((t) => t.kind === 'audio' && t.solo);
    const cache = new Map();
    const clips = P.clips.filter((c) => c.type === 'audio');
    let done = 0;
    for (const c of clips) {
      done++;
      if (opt.onProgress) opt.onProgress(done / Math.max(1, clips.length));
      const tr = P.tracks.find((t) => t.id === c.trackId);
      if (!tr || tr.muted || c.muted || (anySolo && !tr.solo)) continue;
      const m = P.media.find((x) => x.id === c.mediaId);
      if (!m) continue;
      const cs = Math.max(c.start, range.start), ce = Math.min(c.start + c.dur, range.end);
      if (ce <= cs + 0.001) continue;
      let buf = cache.get(m.path);
      if (buf === undefined) { try { buf = await AU.decode(m.path); } catch (e) { console.warn('som', m.name, e); buf = null; } cache.set(m.path, buf); }
      if (!buf) continue;
      const speed = c.speed || 1;
      const srcStart = c.freeze != null ? c.freeze : c.in + (cs - c.start) * speed;
      const srcLen = (ce - cs) * speed;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.playbackRate.value = speed;
      // efeitos do clipe (como na prévia)
      let node = src;
      const a = Object.assign({ hp: 0, low: 0, mid: 0, high: 0, comp: 0, denoise: 0, reverb: 0, gate: 0 }, c.afx || {});
      const chain = [];
      const hpF = a.hp || (a.denoise ? 60 + a.denoise : 0);
      if (hpF > 0) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hpF; chain.push(f); }
      if (a.low) { const f = ctx.createBiquadFilter(); f.type = 'lowshelf'; f.frequency.value = 120; f.gain.value = a.low; chain.push(f); }
      if (a.mid) { const f = ctx.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 2500; f.Q.value = 0.9; f.gain.value = a.mid; chain.push(f); }
      if (a.high) { const f = ctx.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 6000; f.gain.value = a.high; chain.push(f); }
      if (a.comp > 0) { const f = ctx.createDynamicsCompressor(); f.threshold.value = -10 - a.comp * 0.3; f.ratio.value = 1 + a.comp / 12; chain.push(f); }
      for (const f of chain) { node.connect(f); node = f; }
      // volume, quadros-chave e entradas/saídas suaves
      const g = ctx.createGain();
      const trGain = Math.pow(10, (tr.volume || 0) / 20);
      const when = cs - range.start;
      const volAt = (tl) => {
        const ks = c.keys && c.keys.volume;
        if (ks && ks.length) {
          if (tl <= ks[0][0]) return ks[0][1] / 100;
          for (let i = 0; i < ks.length - 1; i++) if (tl < ks[i + 1][0]) { const k = (tl - ks[i][0]) / Math.max(0.001, ks[i + 1][0] - ks[i][0]); return (ks[i][1] + (ks[i + 1][1] - ks[i][1]) * k) / 100; }
          return ks[ks.length - 1][1] / 100;
        }
        return (c.volume ?? 100) / 100;
      };
      const steps = Math.max(2, Math.min(4000, Math.ceil((ce - cs) * 30)));
      const curve = new Float32Array(steps);
      for (let i = 0; i < steps; i++) {
        const tl = (cs - c.start) + (ce - cs) * i / (steps - 1);
        let v = volAt(tl) * trGain;
        if (c.fadeIn > 0 && tl < c.fadeIn) v *= tl / c.fadeIn;
        if (c.fadeOut > 0 && tl > c.dur - c.fadeOut) v *= Math.max(0, (c.dur - tl) / c.fadeOut);
        curve[i] = v;
      }
      g.gain.setValueAtTime(curve[0], when);
      try { g.gain.setValueCurveAtTime(curve, when, Math.max(0.01, ce - cs)); } catch (e) { g.gain.value = curve[0]; }
      node.connect(g);
      // posição nos canais (igual ao Windows, em estéreo)
      if (chans === 2) {
        const pan = tr.pan || { x: 0, y: 1, width: 1 };
        const gl = EXP.panGains(pan, layout, -1), gr = EXP.panGains(pan, layout, 1);
        const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
        const up = ctx.createGain(); up.channelCount = 2; up.channelCountMode = 'explicit'; up.channelInterpretation = 'speakers';
        g.connect(up); up.connect(split);
        const mk = (v, from, to) => { const x = ctx.createGain(); x.gain.value = v; split.connect(x, from); x.connect(merge, 0, to); };
        mk(gl[0], 0, 0); mk(gr[0], 1, 0); mk(gl[1], 0, 1); mk(gr[1], 1, 1);
        merge.connect(master);
      } else g.connect(master);
      src.start(when, Math.max(0, srcStart), Math.max(0.01, srcLen));
    }
    cache.clear();
    return await ctx.startRendering();
  };
  // pedaço do som em 1 canal (para legendas, sincronia e forma de onda)
  AU.monoOf = (buf, rate) => {
    const n = buf.numberOfChannels, len = Math.floor(buf.duration * rate);
    const out = new Float32Array(len);
    const step = buf.sampleRate / rate;
    const chs = []; for (let c = 0; c < n; c++) chs.push(buf.getChannelData(c));
    for (let i = 0; i < len; i++) { const j = Math.floor(i * step); let s = 0; for (let c = 0; c < n; c++) s += chs[c][j] || 0; out[i] = s / n; }
    return out;
  };

  // ---------- mídia: miniaturas, forma de onda, cópias ----------
  if (window.MEDIA) {
    MEDIA.makeProxy = async (m) => {
      m.status = 'Este formato não abre no iPad';
      U.toast(`O iPad não abre o arquivo ${m.name}. Use MP4, MOV, M4V, MP3, M4A, WAV, JPG, PNG ou HEIC.`, 'err');
    };
    MEDIA.makeEditProxy = async () => {};
    MEDIA.thumbs = async (m) => {
      const url = VFS.blobUrl(m.path);
      if (m.kind === 'image') {
        const im = new Image(); im.src = url; await waitEvt(im, ['load', 'error'], 15000);
        if (!im.naturalWidth) return;
        const cv = document.createElement('canvas'); cv.width = 160; cv.height = Math.max(2, Math.round(160 * im.naturalHeight / im.naturalWidth));
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        m.thumb = cv.toDataURL('image/jpeg', 0.7); m.strip = m.thumb; m.stripN = 1;
        return;
      }
      const el = document.createElement('video');
      el.muted = true; el.playsInline = true; el.preload = 'auto'; el.src = url;
      if ((await waitEvt(el, ['loadeddata', 'error'], 20000)) !== 'loadeddata' || !el.videoWidth) { el.removeAttribute('src'); return; }
      const n = U.clamp(Math.round(m.duration / 2), 4, 16);
      const cv = document.createElement('canvas'); cv.width = 96 * n; cv.height = 54;
      const g = cv.getContext('2d');
      const cover = (dx, w, h) => { const k = Math.max(w / el.videoWidth, h / el.videoHeight); const sw = w / k, sh = h / k; g.drawImage(el, (el.videoWidth - sw) / 2, (el.videoHeight - sh) / 2, sw, sh, dx, 0, w, h); };
      for (let i = 0; i < n; i++) {
        el.currentTime = Math.min(Math.max(0, m.duration - 0.1), (i + 0.5) * m.duration / n);
        await waitEvt(el, ['seeked'], 4000);
        cover(i * 96, 96, 54);
      }
      m.strip = cv.toDataURL('image/jpeg', 0.6); m.stripN = n;
      el.currentTime = Math.min(1, m.duration / 3); await waitEvt(el, ['seeked'], 4000);
      const t = document.createElement('canvas'); t.width = 240; t.height = Math.max(2, Math.round(240 * el.videoHeight / el.videoWidth));
      t.getContext('2d').drawImage(el, 0, 0, t.width, t.height);
      m.thumb = t.toDataURL('image/jpeg', 0.7);
      el.removeAttribute('src'); try { el.load(); } catch (e) {}
    };
    MEDIA.waveform = async (m) => {
      try {
        const b = VFS.blobOf(m.path);
        if (!b || b.size > 700 * 1048576) return;
        const buf = await AU.decode(m.path);
        const mono = AU.monoOf(buf, 2000);
        const per = 40, peaks = [];
        for (let i = 0; i < mono.length; i += per) { let mx = 0; for (let j = i; j < Math.min(mono.length, i + per); j++) { const v = Math.abs(mono[j]); if (v > mx) mx = v; } peaks.push(Math.round(Math.min(1, mx) * 100)); }
        m.peaks = peaks; m.peakRate = 50;
      } catch (e) { console.warn('forma de onda', e); }
    };
  }
  if (window.CFG) { if (CFG.get('autoProxy') !== false) CFG.set('autoProxy', false); CFG.set('ffRead', false); }

  // ---------- fontes (do site) ----------
  if (window.G) {
    G.loadFonts = async () => {
      await Promise.all(G.BUNDLED_FONTS.map(async ([fam, file, weight]) => {
        try { const ff = new FontFace(fam, `url("${VFS.assetUrl('/app/fonts/' + file)}")`, { weight }); await ff.load(); document.fonts.add(ff); } catch (e) { console.warn('fonte', file, e); }
      }));
    };
  }

  // ---------- IA (MediaPipe): carrega do site só quando for usar ----------
  if (window.AI) {
    const MP = '/app/node_modules/@mediapipe/tasks-vision/';
    const orig = AI.init;
    AI.init = (lazy) => {
      if (AI.ready || AI.loading) return AI.loading || Promise.resolve();
      const needs = window.S && S.p && (S.p.clips || []).some((c) => (c.face && c.face.on) || (c.seg && c.seg.on) || (c.attach && c.attach.on));
      if (window.APP && APP.booting && !needs) { setTimeout(() => { const st = U.$('#aiStatus'); if (st && !AI.ready) st.textContent = 'IA: liga quando você usar rosto ou recorte'; }, 50); return Promise.resolve(); }
      AI.loading = (async () => {
        try {
          U.$('#aiStatus') && (U.$('#aiStatus').textContent = 'IA: baixando (uma vez só)…');
          if (!window.__MP_VISION) window.__MP_VISION = await import(SITE + 'lib/mediapipe/vision_bundle.mjs');
          await Promise.all([MP + 'wasm/vision_wasm_internal.js', MP + 'wasm/vision_wasm_internal.wasm', '/app/models/face_landmarker.task', '/app/models/selfie_segmenter.tflite', '/app/models/hand_landmarker.task'].map((p) => VFS.prefetch(p)));
        } catch (e) { AI.failed = true; AI.lastErr = String(e && e.message || e); return; }
        AI.loading = null;
        await orig();
        const st = U.$('#aiStatus'); if (st) st.textContent = AI.ready ? `IA pronta (${AI.delegate === 'GPU' ? 'parte gráfica do chip' : 'processador'})` : 'IA indisponível';
        if (window.APP) APP.dirtyFrame = true;
      })();
      return AI.loading;
    };
  }

  // ---------- formatos que o Safari do iPad consegue gravar ----------
  if (window.EXP) {
    EXP.WEB_FORMATS = {
      mp4: { label: 'MP4 (vídeo)', ext: 'mp4', v: ['h264', 'hevc'], a: ['aac'] },
      mov: { label: 'QuickTime (MOV)', ext: 'mov', v: ['h264', 'hevc'], a: ['aac'] },
      gif: { label: 'GIF animado', ext: 'gif', v: ['gif'], a: [] },
      wav: { label: 'Somente áudio: WAV', ext: 'wav', v: [], a: ['pcm16', 'pcm24'] },
      m4a: { label: 'Somente áudio: M4A (AAC)', ext: 'm4a', v: [], a: ['aac'] },
      pngseq: { label: 'Sequência de imagens PNG (zip)', ext: 'png', v: ['png'], a: [], seq: true },
      jpgseq: { label: 'Sequência de imagens JPEG (zip)', ext: 'jpg', v: ['mjpeg'], a: [], seq: true }
    };
    EXP.FORMATS = EXP.WEB_FORMATS;
    for (const k of Object.keys(EXP.LAYOUTS)) if (!['mono', 'stereo'].includes(k)) delete EXP.LAYOUTS[k];
    EXP.PRESETS = EXP.PRESETS.filter((p) => {
      const s = p.s || {}; const f = EXP.FORMATS[s.format];
      if (!f) return false;
      if (f.v.length && s.vcodec && !f.v.includes(s.vcodec)) return false;
      if (s.layout && !EXP.LAYOUTS[s.layout]) s.layout = 'stereo';
      if (s.acodec && f.a.length && !f.a.includes(s.acodec)) s.acodec = f.a[0];
      return true;
    });
    EXP.detectHw = async () => ({});
    const val = EXP.validate;
    EXP.validate = (job) => {
      const msgs = [];
      if (!EXP.FORMATS[job.format]) { msgs.push('Esse formato não grava no iPad. Use MP4.'); return msgs; }
      try { msgs.push(...val(job).filter((m) => !/Duas passagens|HDR/.test(m))); } catch (e) {}
      if (job.transparent) msgs.push('Fundo transparente não grava no iPad.');
      return msgs;
    };
    const def = EXP.defaults;
    EXP.defaults = () => Object.assign(def(), { rateMode: 'bitrate', bitrate: 12, passes: 1, colorSpace: 'rec709', bitDepth: 8, abitrate: 192 });
  }
})();
