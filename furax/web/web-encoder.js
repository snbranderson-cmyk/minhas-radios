// Furax Studio para iPad - grava o vídeo (no lugar do ffmpeg do Windows).
// Desenha cada quadro com o mesmo motor do editor e grava com o codificador do próprio iPad (WebCodecs).
'use strict';
(() => {
  const VFS = window.__VFS, WEB = window.WEB;
  const post = (m) => parent.postMessage(m, '*');
  const queue = [];
  let cur = null, engine = null, renderer = null, fontsOk = null;
  const cv = document.getElementById('encCanvas');
  const ensure = () => { if (!engine) { engine = new Engine(cv); renderer = new Renderer(engine, 'export'); } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmtTime = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m ? `${m} min ${s % 60} s` : `${s} s`; };

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'job') { queue.push(d.job); pump(); }
    if (d.type === 'cancel') { if (cur && cur.id === d.id) cur.cancel = true; else { const i = queue.findIndex((q) => q.id === d.id); if (i >= 0) { queue.splice(i, 1); post({ type: 'canceled', id: d.id }); } } }
  });

  const nice = (err) => {
    const m = String((err && err.message) || err || '');
    if (/quota|space|espaço/i.test(m)) return 'Falta espaço no iPad. Apague alguns vídeos e tente de novo.';
    if (/memory|memória|allocation/i.test(m)) return 'O iPad ficou sem memória. Tente uma resolução menor (1080p ou 720p) ou exporte um trecho por vez.';
    if (/not supported|NotSupported|unsupported/i.test(m)) return 'O iPad não aceitou esse formato. Escolha MP4 com H.264. (' + m.slice(0, 120) + ')';
    return m || 'erro desconhecido';
  };

  async function pump() {
    if (cur || !queue.length) return;
    cur = queue.shift();
    try {
      const r = await run(cur);
      if (cur.cancel) post({ type: 'canceled', id: cur.id });
      else post({ type: 'done', id: cur.id, path: r.path, warn: r.warn });
    } catch (err) {
      console.error(err);
      if (cur.cancel) post({ type: 'canceled', id: cur.id });
      else post({ type: 'error', id: cur.id, msg: nice(err) });
    }
    if (renderer) { try { renderer.closeReaders(); renderer.gc(); } catch (e) {} }
    cur = null;
    pump();
  }

  // ---------- escolher o codificador ----------
  const H264 = ['avc1.640034', 'avc1.640033', 'avc1.640032', 'avc1.64002A', 'avc1.640028', 'avc1.4D0034', 'avc1.4D0028', 'avc1.42E01F'];
  const HEVC = ['hvc1.1.6.L153.B0', 'hvc1.1.6.L150.B0', 'hvc1.1.6.L123.B0', 'hvc1.1.6.L120.B0'];
  async function pickVideo(vc, w, h, fps, bitrate) {
    if (!window.VideoEncoder) throw new Error('Este iPad não tem o gravador de vídeo do navegador. Atualize o iPadOS para 17 ou mais novo.');
    const tries = (vc === 'hevc' ? HEVC.map((c) => [c, 'hevc']) : []).concat(H264.map((c) => [c, 'avc']));
    for (const [codec, kind] of tries) {
      const cfg = { codec, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality' };
      if (kind === 'avc') cfg.avc = { format: 'avc' }; else cfg.hevc = { format: 'hevc' };
      try { const r = await VideoEncoder.isConfigSupported(cfg); if (r && r.supported) return { cfg: r.config || cfg, kind }; } catch (e) {}
    }
    throw new Error(`O iPad não consegue gravar vídeo em ${w}×${h}. Escolha 1080p ou 720p.`);
  }
  async function pickAudio(sr, ch, br) {
    if (!window.AudioEncoder) return null;
    for (const [codec, kind] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
      const cfg = { codec, sampleRate: kind === 'opus' ? 48000 : sr, numberOfChannels: ch, bitrate: br };
      try { const r = await AudioEncoder.isConfigSupported(cfg); if (r && r.supported) return { cfg: r.config || cfg, kind }; } catch (e) {}
    }
    return null;
  }
  // reamostra o som (Opus só aceita 48 kHz)
  async function resample(buf, sr) {
    if (buf.sampleRate === sr) return buf;
    const ctx = new OfflineAudioContext(buf.numberOfChannels, Math.ceil(buf.duration * sr), sr);
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start();
    return ctx.startRendering();
  }
  async function encodeAudio(buf, enc, onChunk, j) {
    const ch = buf.numberOfChannels, sr = buf.sampleRate, n = buf.length, step = 1024 * 8;
    const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    for (let o = 0; o < n; o += step) {
      if (j.cancel) return;
      const len = Math.min(step, n - o);
      const data = new Float32Array(len * ch);
      for (let c = 0; c < ch; c++) data.set(chans[c].subarray(o, o + len), c * len);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: len, numberOfChannels: ch, timestamp: Math.round(o * 1e6 / sr), data });
      enc.encode(ad); ad.close();
      while (enc.encodeQueueSize > 8) await sleep(4);
    }
  }
  // WAV (PCM)
  function wavOf(buf, bits) {
    const ch = buf.numberOfChannels, sr = buf.sampleRate, n = buf.length, bps = bits / 8;
    const out = new DataView(new ArrayBuffer(44 + n * ch * bps));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * bps, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * bps, true); out.setUint16(32, ch * bps, true); out.setUint16(34, bits, true);
    w(36, 'data'); out.setUint32(40, n * ch * bps, true);
    const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i]));
      if (bits === 16) { out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2; }
      else { const x = Math.round(v < 0 ? v * 8388608 : v * 8388607); out.setUint8(o, x & 255); out.setUint8(o + 1, (x >> 8) & 255); out.setUint8(o + 2, (x >> 16) & 255); o += 3; }
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  // ---------- trabalho de exportação ----------
  async function run(j) {
    const job = Object.assign({}, j.job);
    const fmt = EXP.FORMATS[job.format];
    if (!fmt) throw new Error('Esse formato não grava no iPad. Use MP4.');
    const status = (s, p) => post({ type: 'progress', id: j.id, status: s, progress: p || 0 });
    status('Abrindo o projeto…');
    S.p = S.normalize(JSON.parse(JSON.stringify(j.project)));
    if (AI.clearCache) AI.clearCache();
    if (!fontsOk) fontsOk = G.loadFonts();
    await fontsOk;
    const P = S.p;
    const range = j.range || { start: 0, end: S.duration() };
    const dur = Math.max(0.04, range.end - range.start);
    const hasVideo = fmt.v.length > 0;
    const hasAudio = fmt.a.length > 0 && !!job.acodec && !job.noAudio;
    const warn = [];
    const needsAI = P.clips.some((c) => (c.face && c.face.on) || (c.seg && c.seg.on) || (c.attach && c.attach.on));
    if (hasVideo && needsAI) { status('Carregando a IA…'); await AI.init(); if (!AI.ready) warn.push('A IA não carregou: rosto e recorte saíram sem efeito.'); }
    if (hasVideo && P.clips.some((c) => c.type === 'model3d') && !(window.T3 && T3.ready)) await new Promise((r) => { window.addEventListener('t3ready', r, { once: true }); setTimeout(r, 20000); });
    const W = P.settings.width, H = P.settings.height;
    const fps = job.fpsMode === 'seq' || !job.fpsMode ? P.settings.fps : +job.fpsMode;
    let outW = job.width || W, outH = job.height || H;
    if (job.format === 'gif') { const k = Math.min(1, 480 / Math.min(outW, outH)); outW = Math.round(outW * k); outH = Math.round(outH * k); }
    outW = Math.max(2, Math.round(outW / 2) * 2); outH = Math.max(2, Math.round(outH / 2) * 2);
    const name = U.path.basename(job.output || j.title || 'video.' + fmt.ext).replace(/\.[^.]+$/, '');
    const outPath = (() => { let p = `/Exportados/${name}.${fmt.seq ? 'zip' : fmt.ext}`; for (let i = 2; VFS.existsSync(p); i++) p = `/Exportados/${name} (${i}).${fmt.seq ? 'zip' : fmt.ext}`; return p; })();

    // ----- som -----
    let abuf = null;
    if (hasAudio || (hasVideo && fmt.a.length)) {
      if (hasAudio) {
        status('Misturando o som…', 0.01);
        const chs = (EXP.LAYOUTS[job.layout || 'stereo'] || { ch: 2 }).ch;
        abuf = await WEB.audio.mix(P, range, { sr: Math.min(48000, job.srate || 48000), channels: chs });
        if (job.loudnorm) warn.push('Normalizar volume não existe no iPad: o som saiu no volume da mixagem.');
      }
    }
    if (j.cancel) return {};

    // ----- só áudio -----
    if (!hasVideo) {
      if (!abuf) throw new Error('A sequência não tem som para exportar.');
      let blob;
      if (job.format === 'wav') blob = wavOf(abuf, job.acodec === 'pcm24' ? 24 : 16);
      else {
        const a = await pickAudio(abuf.sampleRate, abuf.numberOfChannels, (job.abitrate || 192) * 1000);
        if (!a || a.kind !== 'aac') throw new Error('O iPad não grava AAC aqui. Escolha WAV.');
        const target = new Mp4Muxer.ArrayBufferTarget();
        const mux = new Mp4Muxer.Muxer({ target, audio: { codec: 'aac', numberOfChannels: abuf.numberOfChannels, sampleRate: abuf.sampleRate }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
        let encErr = null;
        const enc = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => { encErr = e; } });
        enc.configure(a.cfg);
        status('Gravando o som…', 0.5);
        await encodeAudio(abuf, enc, null, j);
        await enc.flush(); enc.close();
        if (encErr) throw encErr;
        mux.finalize();
        blob = new Blob([target.buffer], { type: 'audio/mp4' });
      }
      VFS.putBlob(outPath, blob);
      return { path: outPath, warn: warn.join(' ') };
    }

    // ----- motor de imagem -----
    ensure();
    engine.resize(W, H);
    renderer.burnCaptions = job.captions === 'burn';
    const wm = job.wmOn && job.wmPath && VFS.existsSync(job.wmPath);
    if (wm) P.media.push({ id: '__wm', path: job.wmPath, kind: 'image', name: 'marca' });
    renderer.outOverlay = (job.tcOn || (job.nameOn && job.nameText) || wm) ? { tc: job.tcOn, tcPos: job.tcPos, name: job.nameOn ? job.nameText : '', wm, wmPos: job.wmPos, wmScale: job.wmScale, wmOpacity: job.wmOpacity } : null;
    if (wm) { const im = renderer.imageEl('__wm'); if (!im.complete) await WEB.waitEvt(im, 'load', 8000); }
    if (job.captions === 'srt' || job.captions === 'embed') {
      if (P.captions && P.captions.length) { VFS.writeFileSync(outPath.replace(/\.[^.]+$/, '') + '.srt', '\ufeff' + EXP.toSrt(P.captions, range.start, range.end)); warn.push('As legendas foram num arquivo .srt separado.'); }
    }
    // tela do tamanho da saída (encaixar, preencher ou esticar)
    const same = outW === W && outH === H;
    const out = document.createElement('canvas'); out.width = outW; out.height = outH;
    const og = out.getContext('2d', { alpha: false });
    const drawOut = () => {
      if (same) { og.drawImage(cv, 0, 0); return; }
      og.fillStyle = '#000'; og.fillRect(0, 0, outW, outH);
      let dw = outW, dh = outH;
      if (job.fitMode !== 'stretch') { const k = job.fitMode === 'fill' ? Math.max(outW / W, outH / H) : Math.min(outW / W, outH / H); dw = W * k; dh = H * k; }
      og.drawImage(cv, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
    };
    const frames = Math.max(1, Math.round(dur * fps));
    const t0 = performance.now();
    const frameLoop = async (each) => {
      for (let i = 0; i < frames; i++) {
        if (j.cancel) return false;
        const t = range.start + i / fps;
        await renderer.prepare(t, fps);
        renderer.compose(t, 1, false);
        engine.present(false, false);
        drawOut();
        await each(i);
        if (i % 4 === 0) {
          const el = (performance.now() - t0) / 1000, sp = (i + 1) / Math.max(0.001, el);
          status(`Quadro ${i + 1} de ${frames} · ${sp.toFixed(1)} quadros/s · falta ${fmtTime((frames - i - 1) / sp)}`, 0.03 + 0.9 * (i + 1) / frames);
        }
        if (i % 240 === 239) renderer.gc();
      }
      return true;
    };

    // ----- GIF -----
    if (job.format === 'gif') {
      const { GIFEncoder, quantize, applyPalette } = await import(window.__FURAX_SITE + 'lib/gifenc.esm.js');
      const gif = GIFEncoder();
      const delay = Math.round(1000 / fps);
      const ok = await frameLoop(async () => {
        const px = og.getImageData(0, 0, outW, outH).data;
        const pal = quantize(px, 256); const idx = applyPalette(px, pal);
        gif.writeFrame(idx, outW, outH, { palette: pal, delay });
      });
      if (!ok) return {};
      gif.finish();
      VFS.putBlob(outPath, new Blob([gif.bytes()], { type: 'image/gif' }));
      return { path: outPath, warn: warn.join(' ') };
    }

    // ----- sequência de imagens (zip) -----
    if (fmt.seq) {
      const parts = {};
      const type = job.format === 'jpgseq' ? 'image/jpeg' : 'image/png';
      const ok = await frameLoop(async (i) => {
        const b = await new Promise((r) => out.toBlob(r, type, 0.92));
        parts[`${name}_${String(i + 1).padStart(5, '0')}.${fmt.ext}`] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }];
      });
      if (!ok) return {};
      status('Juntando as imagens no zip…', 0.95);
      VFS.putBlob(outPath, new Blob([fflate.zipSync(parts)], { type: 'application/zip' }));
      return { path: outPath, warn: warn.join(' ') };
    }

    // ----- MP4 / MOV -----
    const bitrate = Math.round((EXP.bitrateFor(job, dur) || job.bitrate || 12) * 1e6);
    const v = await pickVideo(job.vcodec, outW, outH, fps, bitrate);
    if (job.vcodec === 'hevc' && v.kind !== 'hevc') warn.push('O iPad não grava H.265 aqui: saiu em H.264.');
    let a = null;
    if (abuf) {
      a = await pickAudio(abuf.sampleRate, abuf.numberOfChannels, (job.abitrate || 192) * 1000);
      if (!a) warn.push('O iPad não conseguiu gravar o som: o vídeo saiu sem som. Exporte o som em WAV e junte depois.');
      else if (a.kind === 'opus') { abuf = await resample(abuf, 48000); warn.push('O som saiu em Opus (o iPad não gravou AAC).'); }
    }
    const target = new Mp4Muxer.ArrayBufferTarget();
    const mux = new Mp4Muxer.Muxer({
      target,
      video: { codec: v.kind, width: outW, height: outH, frameRate: fps },
      audio: a ? { codec: a.kind, numberOfChannels: abuf.numberOfChannels, sampleRate: abuf.sampleRate } : undefined,
      fastStart: 'in-memory', firstTimestampBehavior: 'offset'
    });
    let encErr = null;
    const venc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => { encErr = e; } });
    venc.configure(v.cfg);
    const keyEvery = Math.max(1, Math.round(fps * 2));
    const fdur = Math.round(1e6 / fps);
    const ok = await frameLoop(async (i) => {
      if (encErr) throw encErr;
      const vf = new VideoFrame(out, { timestamp: i * fdur, duration: fdur });
      venc.encode(vf, { keyFrame: i % keyEvery === 0 });
      vf.close();
      while (venc.encodeQueueSize > 6) await sleep(3);
    });
    if (!ok) { try { venc.close(); } catch (e) {} return {}; }
    status('Terminando o vídeo…', 0.94);
    await venc.flush(); venc.close();
    if (encErr) throw encErr;
    if (a) {
      status('Gravando o som…', 0.96);
      const aenc = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => { encErr = e; } });
      aenc.configure(a.cfg);
      await encodeAudio(abuf, aenc, null, j);
      await aenc.flush(); aenc.close();
      if (encErr) throw encErr;
    }
    mux.finalize();
    VFS.putBlob(outPath, new Blob([target.buffer], { type: job.format === 'mov' ? 'video/quicktime' : 'video/mp4' }));
    return { path: outPath, warn: warn.join(' ') };
  }

  window.__furaxReady.then(() => post({ type: 'ready' }));
})();
