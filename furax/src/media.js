// Furax Studio - importação de mídia: leitura, miniaturas, forma de onda e cópia compatível (proxy)
'use strict';

const MEDIA = {};
window.MEDIA = MEDIA;

const VIDEO_EXT = ['mp4', 'mov', 'm4v', 'mkv', 'avi', 'webm', 'wmv', 'asf', 'flv', 'f4v', 'mts', 'm2ts', 'm2t', 'ts', 'tod', '3gp', '3g2', 'mpg', 'mpeg', 'mpe', 'mpv', 'm2v', 'm1v', 'vob', 'mod', 'mxf', 'ogv', 'dv', 'dif', 'gxf', 'hevc', 'h264', 'h265', 'avc', 'qt', 'rmvb', 'divx', 'xvid', 'y4m', 'vp9', 'insv', 'lrv'];
const AUDIO_EXT = ['mp3', 'wav', 'bwf', 'aac', 'm4a', 'm4b', 'flac', 'ogg', 'oga', 'opus', 'wma', 'aif', 'aiff', 'aifc', 'ac3', 'eac3', 'dts', 'mp2', 'mpa', 'caf', 'amr', 'alac', 'ape', 'wv', 'mka', 'au', 'snd'];
const IMAGE_EXT = ['jpg', 'jpeg', 'jpe', 'jfif', 'png', 'webp', 'gif', 'bmp', 'dib', 'tif', 'tiff', 'heic', 'heif', 'avif', 'svg', 'ico', 'tga', 'psd', 'exr', 'dpx', 'dng', 'jxl', 'pcx'];
MEDIA.ALL_EXT = VIDEO_EXT.concat(AUDIO_EXT, IMAGE_EXT);
MEDIA.MODEL_EXT = ['glb', 'gltf', 'obj'];

MEDIA.kindOf = (file) => {
  const e = U.path.extname(file).slice(1).toLowerCase();
  if (VIDEO_EXT.includes(e)) return 'video';
  if (AUDIO_EXT.includes(e)) return 'audio';
  if (IMAGE_EXT.includes(e)) return 'image';
  if (MEDIA.MODEL_EXT.includes(e)) return 'model';
  return null;
};

MEDIA.importFiles = async (files) => {
  const added = [];
  for (const f of files) {
    const kind = MEDIA.kindOf(f);
    if (!kind) { U.toast('Formato não reconhecido: ' + U.path.basename(f), 'err'); continue; }
    if (kind === 'model') { added.push({ model: f }); continue; }
    const exist = S.p.media.find((m) => m.path === f);
    if (exist) { added.push(exist); continue; }
    const m = { id: U.uid('m'), path: f, name: U.path.basename(f), kind, duration: 0, width: 0, height: 0, hasAudio: false, status: 'Lendo…' };
    S.p.media.push(m);
    added.push(m);
    S.emit('media');
    MEDIA.analyze(m).then(() => S.emit('media'));
  }
  S.dirty = true; S.updateTitle();
  return added;
};

MEDIA.analyze = async (m) => {
  const info = await U.probe(m.path);
  m.duration = m.kind === 'image' ? 0 : info.duration;
  m.width = info.width; m.height = info.height; m.fps = info.fps;
  m.rotation = info.rotation || 0; m.hdr = !!info.hdr; m.rotChecked = true;
  m.hasAudio = info.hasAudio; m.vcodec = info.vcodec; m.acodec = info.acodec;
  if (m.kind === 'video' && !info.hasVideo && info.hasAudio) m.kind = 'audio';
  if (m.kind === 'video' && info.isImageCodec && info.duration < 0.1) { m.kind = 'image'; m.duration = 0; }
  m.status = '';
  S.emit('media');
  // a mídia roda direto na prévia? se não, cria cópia compatível
  const ok = await MEDIA.canPlay(m);
  m.canPlay = ok;
  if (!ok) await MEDIA.makeProxy(m);
  // vídeo 4K ou maior: cria cópia leve para editar liso (a exportação usa o original)
  if (m.kind === 'video' && Math.max(m.width, m.height) >= 2500 && CFG.get('autoProxy') !== false) MEDIA.makeEditProxy(m);
  if (m.kind === 'video' || m.kind === 'image') await MEDIA.thumbs(m);
  if (m.hasAudio || m.kind === 'audio') await MEDIA.waveform(m);
  m.status = '';
  S.emit('media');
};

MEDIA.canPlay = (m) => new Promise((resolve) => {
  let el;
  if (m.kind === 'image') { el = new Image(); el.onload = () => resolve(el.naturalWidth > 0); el.onerror = () => resolve(false); el.src = U.fileUrl(m.path); setTimeout(() => resolve(false), 15000); return; }
  el = document.createElement(m.kind === 'audio' ? 'audio' : 'video');
  el.muted = true; el.preload = 'auto';
  const done = (v) => { el.removeAttribute('src'); try { el.load(); } catch (e) {} resolve(v); };
  el.addEventListener('loadeddata', () => done(m.kind === 'audio' ? true : el.videoWidth > 0));
  el.addEventListener('error', () => done(false));
  setTimeout(() => done(false), 15000);
  el.src = U.fileUrl(m.path);
});

MEDIA.makeProxy = async (m) => {
  const out = U.path.join(U.CACHE_DIR, U.hash(m.path + (U.fs.statSync(m.path).mtimeMs || '')) + (m.kind === 'audio' ? '.m4a' : m.kind === 'image' ? '.png' : '.mp4'));
  if (U.exists(out)) { m.proxy = out; return; }
  m.status = 'Preparando 0%';
  S.emit('media');
  let args;
  const hw = CFG.get('hwDecode') !== 'off' ? ['-hwaccel', 'auto'] : [];
  if (m.kind === 'image') args = ['-y', '-i', m.path, '-frames:v', '1', out];
  else if (m.kind === 'audio') args = ['-y', '-i', m.path, '-vn', '-c:a', 'aac', '-b:a', '256k', out];
  else args = ['-y', ...hw, '-i', m.path, '-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-movflags', '+faststart', out];
  const r = await U.ffmpeg(args, { onProgress: (t) => { if (m.duration) { m.status = 'Preparando ' + Math.round(t / m.duration * 100) + '%'; S.emit('mediaStatus'); } } });
  if (r.code === 0) m.proxy = out;
  else { m.status = 'Erro ao ler'; U.toast('Não consegui ler ' + m.name, 'err'); }
};

// Tira de miniaturas para a linha do tempo
MEDIA.thumbs = async (m) => {
  const src = m.proxy && U.exists(m.proxy) ? m.proxy : m.path;
  if (m.kind === 'image') {
    const r = await U.ffmpeg(['-i', src, '-frames:v', '1', '-vf', 'scale=160:-2', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-q:v', '5', '-']);
    if (r.code === 0 && r.stdout.length) { m.thumb = 'data:image/jpeg;base64,' + r.stdout.toString('base64'); m.strip = m.thumb; m.stripN = 1; }
    return;
  }
  const n = U.clamp(Math.round(m.duration / 2), 4, 24);
  const r = await U.ffmpeg(['-skip_frame', 'nokey', '-i', src, '-vf', `fps=${(n / Math.max(0.5, m.duration)).toFixed(5)},scale=96:54:force_original_aspect_ratio=increase,crop=96:54,tile=${n}x1`, '-frames:v', '1', '-vsync', 'vfr', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-q:v', '6', '-']);
  if (r.code === 0 && r.stdout.length) { m.strip = 'data:image/jpeg;base64,' + r.stdout.toString('base64'); m.stripN = n; }
  const r2 = await U.ffmpeg(['-ss', String(Math.min(1, m.duration / 3)), '-i', src, '-frames:v', '1', '-vf', 'scale=240:-2', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-q:v', '5', '-']);
  if (r2.code === 0 && r2.stdout.length) m.thumb = 'data:image/jpeg;base64,' + r2.stdout.toString('base64');
};

// Forma de onda: 50 picos por segundo
MEDIA.waveform = async (m) => {
  const r = await U.ffmpeg(['-i', m.path, '-vn', '-ac', '1', '-ar', '2000', '-f', 's16le', '-']);
  if (r.code !== 0 || !r.stdout.length) return;
  const buf = r.stdout;
  const n = Math.floor(buf.length / 2);
  const per = 40;
  const peaks = [];
  for (let i = 0; i < n; i += per) {
    let mx = 0;
    for (let j = i; j < Math.min(n, i + per); j++) { const v = Math.abs(buf.readInt16LE(j * 2)); if (v > mx) mx = v; }
    peaks.push(Math.round(mx / 327.67));
  }
  m.peaks = peaks;
  m.peakRate = 50;
};

MEDIA.pickAndImport = async () => {
  const r = await U.ipc.invoke('open-dialog', {
    title: 'Importar mídia', properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Vídeo, áudio e imagem', extensions: MEDIA.ALL_EXT }, { name: 'Todos os arquivos', extensions: ['*'] }]
  });
  if (r.canceled || !r.filePaths.length) return [];
  return MEDIA.importFiles(r.filePaths);
};

// Proxy de edição: cópia menor (1/3 da resolução) para tocar 4K/8K liso
MEDIA.makeEditProxy = async (m) => {
  if (m.kind !== 'video') return;
  const out = U.path.join(U.CACHE_DIR, 'px_' + U.hash(m.path + (U.fs.statSync(m.path).mtimeMs || '')) + '.mp4');
  if (U.exists(out)) { m.eproxy = out; S.emit('media'); return; }
  m.status = 'Proxy 0%'; S.emit('media');
  const hw = CFG.get('hwDecode') !== 'off' ? ['-hwaccel', 'auto'] : [];
  const h = Math.max(360, Math.round((m.height || 2160) / 3 / 2) * 2);
  const enc = (CFG.get('hwAvail') || {}).nvenc ? ['-c:v', 'h264_nvenc', '-cq', '23'] : (CFG.get('hwAvail') || {}).qsv ? ['-c:v', 'h264_qsv', '-global_quality', '25'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21'];
  const tmp = out + '.tmp.mp4';
  const run = (e) => U.ffmpeg(['-y', ...hw, '-i', m.path, '-map', '0:v:0', '-map', '0:a?', '-vf', `scale=-2:${h}`, ...e, '-g', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp], {
    onProgress: (t) => { m.status = 'Proxy ' + Math.round(100 * t / Math.max(0.1, m.duration)) + '%'; S.emit('media'); }
  });
  let r = await run(enc);
  if (r.code !== 0 && enc[1] !== 'libx264') r = await run(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21']);
  if (r.code === 0) { try { U.fs.renameSync(tmp, out); m.eproxy = out; } catch (e) {} }
  m.status = ''; S.emit('media');
};
