// Furax Studio - formatos de exportação e montagem do comando do ffmpeg
'use strict';

const EXP = {};
window.EXP = EXP;

// ---------- codecs de vídeo ----------
EXP.VCODECS = {
  h264: { label: 'H.264 (AVC)', enc: { sw: 'libx264', qsv: 'h264_qsv', nvenc: 'h264_nvenc', amf: 'h264_amf' }, pix: 'yuv420p', rate: true },
  hevc: { label: 'H.265 (HEVC)', enc: { sw: 'libx265', qsv: 'hevc_qsv', nvenc: 'hevc_nvenc', amf: 'hevc_amf' }, pix: 'yuv420p', rate: true },
  av1: { label: 'AV1', enc: { sw: 'libaom-av1', qsv: 'av1_qsv', nvenc: 'av1_nvenc', amf: 'av1_amf' }, pix: 'yuv420p', rate: true },
  vp9: { label: 'VP9', enc: { sw: 'libvpx-vp9' }, pix: 'yuv420p', rate: true, alpha: 'yuva420p' },
  vp8: { label: 'VP8', enc: { sw: 'libvpx' }, pix: 'yuv420p', rate: true },
  prores_proxy: { label: 'Apple ProRes 422 Proxy', enc: { sw: 'prores_ks' }, args: ['-profile:v', '0'], pix: 'yuv422p10le' },
  prores_lt: { label: 'Apple ProRes 422 LT', enc: { sw: 'prores_ks' }, args: ['-profile:v', '1'], pix: 'yuv422p10le' },
  prores: { label: 'Apple ProRes 422', enc: { sw: 'prores_ks' }, args: ['-profile:v', '2'], pix: 'yuv422p10le' },
  prores_hq: { label: 'Apple ProRes 422 HQ', enc: { sw: 'prores_ks' }, args: ['-profile:v', '3'], pix: 'yuv422p10le' },
  prores_4444: { label: 'Apple ProRes 4444 (aceita transparência)', enc: { sw: 'prores_ks' }, args: ['-profile:v', '4'], pix: 'yuv444p10le', alpha: 'yuva444p10le' },
  dnxhr_lb: { label: 'DNxHR LB (leve)', enc: { sw: 'dnxhd' }, args: ['-profile:v', 'dnxhr_lb'], pix: 'yuv422p' },
  dnxhr_sq: { label: 'DNxHR SQ (padrão)', enc: { sw: 'dnxhd' }, args: ['-profile:v', 'dnxhr_sq'], pix: 'yuv422p' },
  dnxhr_hq: { label: 'DNxHR HQ (alta)', enc: { sw: 'dnxhd' }, args: ['-profile:v', 'dnxhr_hq'], pix: 'yuv422p' },
  dnxhr_hqx: { label: 'DNxHR HQX (10 bits)', enc: { sw: 'dnxhd' }, args: ['-profile:v', 'dnxhr_hqx'], pix: 'yuv422p10le' },
  dnxhr_444: { label: 'DNxHR 444', enc: { sw: 'dnxhd' }, args: ['-profile:v', 'dnxhr_444'], pix: 'yuv444p10le' },
  qtrle: { label: 'Animação QuickTime (aceita transparência)', enc: { sw: 'qtrle' }, pix: 'rgb24', alpha: 'argb' },
  png: { label: 'PNG em vídeo (sem perda, transparência)', enc: { sw: 'png' }, pix: 'rgb24', alpha: 'rgba' },
  ffv1: { label: 'FFV1 (sem perda, arquivamento)', enc: { sw: 'ffv1' }, args: ['-level', '3'], pix: 'yuv420p' },
  xvid: { label: 'MPEG-4 Parte 2 (Xvid)', enc: { sw: 'libxvid' }, pix: 'yuv420p', rate: true, noCrf: true },
  mjpeg: { label: 'Motion JPEG', enc: { sw: 'mjpeg' }, pix: 'yuvj420p', args: ['-q:v', '3'] },
  mpeg2: { label: 'MPEG-2', enc: { sw: 'mpeg2video' }, pix: 'yuv420p', rate: true, noCrf: true },
  wmv2: { label: 'Windows Media Video 8', enc: { sw: 'wmv2' }, pix: 'yuv420p', rate: true, noCrf: true },
  gif: { label: 'GIF animado', enc: { sw: 'gif' }, pix: 'pal8' }
};

// ---------- codecs de áudio ----------
EXP.ACODECS = {
  aac: { label: 'AAC', enc: 'aac', maxCh: 8, br: true },
  ac3: { label: 'Dolby Digital (AC-3)', enc: 'ac3', maxCh: 6, br: true, rates: [32000, 44100, 48000] },
  eac3: { label: 'Dolby Digital Plus (E-AC-3)', enc: 'eac3', maxCh: 6, br: true, rates: [32000, 44100, 48000] },
  flac: { label: 'FLAC (sem perda)', enc: 'flac', maxCh: 8 },
  alac: { label: 'Apple Lossless (ALAC)', enc: 'alac', maxCh: 8 },
  opus: { label: 'Opus', enc: 'libopus', maxCh: 8, br: true, rates: [48000], extra: ['-mapping_family', '1'] },
  vorbis: { label: 'Vorbis', enc: 'libvorbis', maxCh: 8, br: true },
  mp3: { label: 'MP3', enc: 'libmp3lame', maxCh: 2, br: true, rates: [32000, 44100, 48000] },
  mp2: { label: 'MPEG Áudio Camada 2', enc: 'mp2', maxCh: 2, br: true, rates: [32000, 44100, 48000] },
  wmav2: { label: 'Windows Media Audio', enc: 'wmav2', maxCh: 2, br: true },
  pcm16: { label: 'PCM 16 bits (sem compressão)', enc: 'pcm_s16le', maxCh: 8 },
  pcm24: { label: 'PCM 24 bits (sem compressão)', enc: 'pcm_s24le', maxCh: 8 },
  pcm32f: { label: 'PCM 32 bits flutuante', enc: 'pcm_f32le', maxCh: 8 },
  pcm16be: { label: 'PCM 16 bits (AIFF)', enc: 'pcm_s16be', maxCh: 8 },
  pcm24be: { label: 'PCM 24 bits (AIFF)', enc: 'pcm_s24be', maxCh: 8 }
};

// ---------- formatos (contêineres) ----------
EXP.FORMATS = {
  mp4: { label: 'MP4', ext: 'mp4', v: ['h264', 'hevc', 'av1'], a: ['aac', 'ac3', 'eac3', 'flac', 'opus', 'alac'], extra: ['-movflags', '+faststart'] },
  mov: { label: 'QuickTime (MOV)', ext: 'mov', v: ['h264', 'hevc', 'prores_proxy', 'prores_lt', 'prores', 'prores_hq', 'prores_4444', 'dnxhr_lb', 'dnxhr_sq', 'dnxhr_hq', 'dnxhr_hqx', 'dnxhr_444', 'qtrle', 'png', 'mjpeg'], a: ['aac', 'pcm16', 'pcm24', 'alac', 'ac3'], extra: ['-movflags', '+faststart'] },
  mkv: { label: 'Matroska (MKV)', ext: 'mkv', v: ['h264', 'hevc', 'av1', 'vp9', 'ffv1', 'prores'], a: ['aac', 'ac3', 'eac3', 'flac', 'opus', 'vorbis', 'pcm16', 'pcm24'] },
  webm: { label: 'WebM', ext: 'webm', v: ['vp9', 'vp8', 'av1'], a: ['opus', 'vorbis'] },
  avi: { label: 'AVI', ext: 'avi', v: ['xvid', 'mjpeg', 'h264'], a: ['mp3', 'ac3', 'pcm16'] },
  mxf: { label: 'MXF (OP1a)', ext: 'mxf', v: ['dnxhr_lb', 'dnxhr_sq', 'dnxhr_hq', 'dnxhr_hqx', 'mpeg2'], a: ['pcm24', 'pcm16'], fpsOnly: [23.976, 24, 25, 29.97, 50, 59.94] },
  mpg: { label: 'MPEG-2 (.mpg)', ext: 'mpg', v: ['mpeg2'], a: ['mp2', 'ac3'] },
  wmv: { label: 'Windows Media (WMV)', ext: 'wmv', v: ['wmv2'], a: ['wmav2'] },
  gif: { label: 'GIF animado', ext: 'gif', v: ['gif'], a: [] },
  wav: { label: 'Somente áudio: WAV', ext: 'wav', v: [], a: ['pcm16', 'pcm24', 'pcm32f'] },
  flac: { label: 'Somente áudio: FLAC', ext: 'flac', v: [], a: ['flac'] },
  mp3: { label: 'Somente áudio: MP3', ext: 'mp3', v: [], a: ['mp3'] },
  m4a: { label: 'Somente áudio: M4A (AAC/ALAC)', ext: 'm4a', v: [], a: ['aac', 'alac'] },
  ac3f: { label: 'Somente áudio: AC-3', ext: 'ac3', v: [], a: ['ac3'] },
  eac3f: { label: 'Somente áudio: E-AC-3', ext: 'eac3', v: [], a: ['eac3'] },
  ogg: { label: 'Somente áudio: OGG', ext: 'ogg', v: [], a: ['vorbis', 'opus'] },
  aiff: { label: 'Somente áudio: AIFF', ext: 'aiff', v: [], a: ['pcm16be', 'pcm24be'] },
  pngseq: { label: 'Sequência de imagens PNG', ext: 'png', v: ['png'], a: [], seq: true },
  jpgseq: { label: 'Sequência de imagens JPEG', ext: 'jpg', v: ['mjpeg'], a: [], seq: true },
  tifseq: { label: 'Sequência de imagens TIFF', ext: 'tif', v: ['tiff'], a: [], seq: true }
};
EXP.VCODECS.tiff = { label: 'TIFF', enc: { sw: 'tiff' }, pix: 'rgb24', alpha: 'rgba' };

EXP.LAYOUTS = { mono: { label: 'Mono', ch: 1 }, stereo: { label: 'Estéreo', ch: 2 }, '5.1': { label: '5.1 Surround', ch: 6 }, '7.1': { label: '7.1 Surround', ch: 8 } };
// posições das caixas (x: esquerda -1 .. direita 1, y: trás -1 .. frente 1)
EXP.SPEAKERS = {
  mono: [['FC', 0, 1]],
  stereo: [['FL', -1, 1], ['FR', 1, 1]],
  '5.1': [['FL', -0.7, 0.85], ['FR', 0.7, 0.85], ['FC', 0, 1], ['LFE', 0, 0], ['BL', -0.85, -0.6], ['BR', 0.85, -0.6]],
  '7.1': [['FL', -0.7, 0.85], ['FR', 0.7, 0.85], ['FC', 0, 1], ['LFE', 0, 0], ['BL', -0.6, -0.85], ['BR', 0.6, -0.85], ['SL', -1, 0], ['SR', 1, 0]]
};
EXP.FFLAYOUT = { mono: 'mono', stereo: 'stereo', '5.1': '5.1', '7.1': '7.1' };

// ---------- predefinições ----------
const H264 = (w, h, fps, mbps, extra) => Object.assign({ format: 'mp4', vcodec: 'h264', width: w, height: h, fpsMode: fps, rateMode: 'bitrate', bitrate: mbps, profile: 'high', acodec: 'aac', abitrate: 256, layout: 'stereo', srate: 48000, fitMode: 'fill', loudnorm: -14 }, extra || {});
EXP.PRESETS = [
  // redes sociais
  { g: 'Instagram', name: 'Instagram Reels (9:16)', s: H264(1080, 1920, 30, 12), warn: 'Vídeo vertical para Reels.' },
  { g: 'Instagram', name: 'Instagram Stories (9:16)', s: H264(1080, 1920, 30, 10), warn: 'Os Stories mostram até 60 segundos por parte; vídeos maiores são divididos.' },
  { g: 'Instagram', name: 'Instagram Feed retrato (4:5)', s: H264(1080, 1350, 30, 10) },
  { g: 'Instagram', name: 'Instagram Feed quadrado (1:1)', s: H264(1080, 1080, 30, 10) },
  { g: 'WhatsApp', name: 'WhatsApp vídeo (até 16 MB)', s: H264(1280, 720, 30, 4, { fitMode: 'fit', targetMB: 15, abitrate: 128 }), warn: 'Ajusta a qualidade para o arquivo ficar com até 16 MB.' },
  { g: 'WhatsApp', name: 'WhatsApp Status (vertical)', s: H264(1080, 1920, 30, 6, { abitrate: 128 }), warn: 'O Status mostra até 60 segundos por vez.' },
  { g: 'WhatsApp', name: 'WhatsApp HD', s: H264(1920, 1080, 30, 8, { fitMode: 'fit', abitrate: 160 }) },
  { g: 'TikTok e Kwai', name: 'TikTok (9:16)', s: H264(1080, 1920, 30, 12) },
  { g: 'TikTok e Kwai', name: 'TikTok 60 qps (9:16)', s: H264(1080, 1920, 60, 16) },
  { g: 'TikTok e Kwai', name: 'Kwai (9:16)', s: H264(1080, 1920, 30, 10) },
  { g: 'YouTube', name: 'YouTube 1080p', s: H264(1920, 1080, 'seq', 12, { rateMode: 'crf', quality: 18, abitrate: 320, fitMode: 'fit' }) },
  { g: 'YouTube', name: 'YouTube 1080p 60 qps', s: H264(1920, 1080, 60, 16, { abitrate: 320, fitMode: 'fit' }) },
  { g: 'YouTube', name: 'YouTube 1440p (2K)', s: H264(2560, 1440, 'seq', 24, { abitrate: 320, fitMode: 'fit' }) },
  { g: 'YouTube', name: 'YouTube 4K', s: H264(3840, 2160, 'seq', 45, { abitrate: 384, fitMode: 'fit' }) },
  { g: 'YouTube', name: 'YouTube 4K HDR (H.265)', s: H264(3840, 2160, 'seq', 50, { vcodec: 'hevc', profile: 'main10', bitDepth: 10, colorSpace: 'hlg', abitrate: 384, fitMode: 'fit' }) },
  { g: 'YouTube', name: 'YouTube Shorts (9:16)', s: H264(1080, 1920, 'seq', 12), warn: 'Shorts aceitam vídeos de até 3 minutos.' },
  { g: 'Outras redes', name: 'Facebook (1080p)', s: H264(1920, 1080, 30, 10, { fitMode: 'fit' }) },
  { g: 'Outras redes', name: 'Facebook Reels / Stories', s: H264(1080, 1920, 30, 10) },
  { g: 'Outras redes', name: 'X (Twitter)', s: H264(1920, 1080, 30, 8, { fitMode: 'fit' }), warn: 'Contas sem assinatura no X postam vídeos de até 2 min 20 s.' },
  { g: 'Outras redes', name: 'LinkedIn', s: H264(1920, 1080, 30, 8, { fitMode: 'fit' }) },
  { g: 'Outras redes', name: 'Pinterest (2:3)', s: H264(1000, 1500, 30, 8) },
  { g: 'Outras redes', name: 'Telegram', s: H264(1920, 1080, 30, 6, { fitMode: 'fit', abitrate: 160 }) },
  { g: 'Outras redes', name: 'Vimeo 1080p', s: H264(1920, 1080, 'seq', 20, { abitrate: 320, fitMode: 'fit' }) },
  // padrão
  { g: 'Alta qualidade', name: 'Alta qualidade 1080p (H.264)', s: H264(1920, 1080, 'seq', 20, { rateMode: 'crf', quality: 16, abitrate: 320, fitMode: 'fit', loudnorm: 0 }) },
  { g: 'Alta qualidade', name: 'Alta qualidade 4K (H.265)', s: H264(3840, 2160, 'seq', 60, { vcodec: 'hevc', rateMode: 'crf', quality: 18, abitrate: 320, fitMode: 'fit', loudnorm: 0 }) },
  { g: 'Alta qualidade', name: 'Duas passagens 1080p (melhor por MB)', s: H264(1920, 1080, 'seq', 10, { passes: 2, abitrate: 256, fitMode: 'fit', loudnorm: 0 }) },
  { g: 'Alta qualidade', name: 'Arquivo leve H.265', s: { format: 'mp4', vcodec: 'hevc', rateMode: 'crf', quality: 24, acodec: 'aac', abitrate: 192, layout: 'stereo' } },
  { g: 'Alta qualidade', name: 'Web (WebM VP9)', s: { format: 'webm', vcodec: 'vp9', rateMode: 'crf', quality: 31, acodec: 'opus', abitrate: 160, layout: 'stereo', srate: 48000 } },
  { g: 'Alta qualidade', name: 'AV1 (menor arquivo)', s: { format: 'mp4', vcodec: 'av1', rateMode: 'crf', quality: 26, acodec: 'aac', abitrate: 192, layout: 'stereo' } },
  { g: 'Cinema e master', name: 'Cinema 5.1 (MKV)', s: { format: 'mkv', vcodec: 'hevc', rateMode: 'crf', quality: 18, acodec: 'eac3', abitrate: 640, layout: '5.1', srate: 48000 } },
  { g: 'Cinema e master', name: 'Cinema 7.1 sem perda (MKV)', s: { format: 'mkv', vcodec: 'h264', rateMode: 'crf', quality: 16, acodec: 'flac', abits: 24, layout: '7.1', srate: 48000 } },
  { g: 'Cinema e master', name: 'Master ProRes 422 HQ', s: { format: 'mov', vcodec: 'prores_hq', acodec: 'pcm24', layout: 'stereo', srate: 48000 } },
  { g: 'Cinema e master', name: 'ProRes 4444 com transparência', s: { format: 'mov', vcodec: 'prores_4444', acodec: 'pcm24', layout: 'stereo', transparent: true } },
  { g: 'Cinema e master', name: 'DNxHR HQ (MXF)', s: { format: 'mxf', vcodec: 'dnxhr_hq', acodec: 'pcm24', layout: 'stereo', srate: 48000, fpsMode: 29.97 } },
  { g: 'Cinema e master', name: 'Transmissão TV 1080i (MPEG-2)', s: { format: 'mxf', vcodec: 'mpeg2', width: 1920, height: 1080, fpsMode: 29.97, fieldOrder: 'tff', rateMode: 'bitrate', bitrate: 50, acodec: 'pcm24', layout: 'stereo', loudnorm: -23 } },
  { g: 'Outros', name: 'GIF animado', s: { format: 'gif', vcodec: 'gif', width: 640, height: 360, fpsMode: 15 } },
  { g: 'Outros', name: 'Sequência PNG', s: { format: 'pngseq', vcodec: 'png' } },
  { g: 'Somente áudio', name: 'Áudio WAV 24 bits 96 kHz', s: { format: 'wav', acodec: 'pcm24', layout: 'stereo', srate: 96000 } },
  { g: 'Somente áudio', name: 'Áudio MP3 320', s: { format: 'mp3', acodec: 'mp3', abitrate: 320, layout: 'stereo', srate: 44100 } },
  { g: 'Somente áudio', name: 'Podcast (MP3, −16 LUFS)', s: { format: 'mp3', acodec: 'mp3', abitrate: 192, layout: 'stereo', srate: 44100, loudnorm: -16 } }
];
EXP.RESOLUTIONS = [['0x0', 'Igual à sequência'], ['7680x4320', '8K (7680x4320)'], ['4096x2160', 'DCI 4K (4096x2160)'], ['3840x2160', '4K UHD (3840x2160)'], ['2560x1440', '2K (2560x1440)'], ['1920x1080', 'Full HD 1080p (1920x1080)'], ['1280x720', 'HD 720p (1280x720)'], ['854x480', 'SD 480p (854x480)'], ['640x360', '360p (640x360)'],
  ['2160x3840', 'Vertical 4K (2160x3840)'], ['1080x1920', 'Vertical 1080 (1080x1920)'], ['720x1280', 'Vertical 720 (720x1280)'], ['1080x1350', 'Retrato 4:5 (1080x1350)'], ['1000x1500', 'Retrato 2:3 (1000x1500)'], ['1080x1080', 'Quadrado (1080x1080)'], ['custom', 'Personalizada…']];
EXP.FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 100, 120, 15, 12];
EXP.PARS = [[1, 'Quadrado (1,0)'], [0.9091, 'D1/DV NTSC (0,9091)'], [1.2121, 'D1/DV NTSC widescreen (1,2121)'], [1.0940, 'D1/DV PAL (1,0940)'], [1.4587, 'D1/DV PAL widescreen (1,4587)'], [1.3333, 'HDV 1080 anamórfico (1,333)'], [1.5, 'DVCPRO HD (1,5)'], [2, 'Anamórfico 2:1 (2,0)']];


EXP.defaults = () => ({
  name: 'Sem título', format: 'mp4', vcodec: 'h264', width: 0, height: 0, fpsMode: 'seq', fitMode: 'fit',
  rateMode: 'crf', quality: 18, bitrate: 12, maxBitrate: 0, speedPreset: 'medium', hw: 'auto', transparent: false,
  acodec: 'aac', abitrate: 320, srate: 48000, layout: 'stereo', loudnorm: 0,
  range: 'all', output: '',
  profile: 'auto', level: 'auto', passes: 1, keyint: 0, bitDepth: 8, colorSpace: 'rec709', fieldOrder: 'progressive', par: 1, targetMB: 0,
  captions: 'none', wmOn: false, wmPath: '', wmPos: 'br', wmScale: 15, wmOpacity: 80, tcOn: false, tcPos: 'tl', nameOn: false, nameText: '',
  abits: 16
});

// ---------- placa de vídeo para codificar ----------
EXP.hwCache = null;
EXP.detectHw = async (force) => {
  if (EXP.hwCache && !force) return EXP.hwCache;
  const saved = CFG.get('hwAvail');
  if (saved && !force) { EXP.hwCache = saved; return saved; }
  const test = async (enc) => {
    const r = await U.ffmpeg(['-hide_banner', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:r=30:d=0.3', '-c:v', enc, '-frames:v', '5', '-f', 'null', '-']);
    return r.code === 0;
  };
  const out = { qsv: await test('h264_qsv'), nvenc: await test('h264_nvenc'), amf: await test('h264_amf') };
  out.qsvHevc = out.qsv && await test('hevc_qsv');
  out.nvencHevc = out.nvenc && await test('hevc_nvenc');
  out.amfHevc = out.amf && await test('hevc_amf');
  EXP.hwCache = out;
  CFG.set('hwAvail', out);
  return out;
};

EXP.pickEncoder = (vc, hwPref, avail) => {
  const spec = EXP.VCODECS[vc];
  if (!spec) return { enc: null, kind: 'sw' };
  const order = hwPref === 'auto' ? ['nvenc', 'qsv', 'amf'] : hwPref === 'cpu' ? [] : [hwPref];
  for (const k of order) {
    if (!spec.enc[k] || !avail) continue;
    const ok = vc === 'hevc' ? avail[k + 'Hevc'] : vc === 'h264' ? avail[k] : false;
    if (ok) return { enc: spec.enc[k], kind: k };
  }
  return { enc: spec.enc.sw, kind: 'sw' };
};

// Ganhos de cada canal de saída para um lado (esquerdo/direito) da trilha
EXP.panGains = (pan, layout, side) => {
  const sp = EXP.SPEAKERS[layout];
  const w = (pan.width ?? 1) * 0.6;
  const sx = U.clamp((pan.x || 0) + side * w, -1.2, 1.2), sy = pan.y ?? 1;
  const g = sp.map(([name, x, y]) => {
    if (name === 'LFE') return 0;
    if (layout === 'stereo') { const p = (U.clamp(sx, -1, 1) + 1) / 2; return name === 'FL' ? Math.cos(p * Math.PI / 2) : Math.sin(p * Math.PI / 2); }
    if (layout === 'mono') return 0.7;
    const d = Math.hypot(sx - x, sy - y) + 0.15;
    return 1 / Math.pow(d, 3);
  });
  if (layout !== 'stereo' && layout !== 'mono') {
    const norm = Math.sqrt(g.reduce((a, b) => a + b * b, 0)) || 1;
    for (let i = 0; i < g.length; i++) g[i] /= norm;
    sp.forEach(([name], i) => {
      if (name === 'FC') g[i] = Math.min(1, g[i] + (pan.center || 0) / 100 * 0.7);
      if (name === 'LFE') g[i] = (pan.lfe || 0) / 100 * 0.7;
    });
  }
  return g;
};

function atempoChain(speed) {
  const out = [];
  let s = speed;
  while (s > 2.0) { out.push('atempo=2.0'); s /= 2; }
  while (s < 0.5) { out.push('atempo=0.5'); s /= 0.5; }
  if (Math.abs(s - 1) > 1e-4) out.push('atempo=' + s.toFixed(5));
  return out;
}

// Monta a lista de argumentos para o ffmpeg
// P = projeto (cópia), job = configurações, range = {start, end}

// "Corte direto": quando o trecho só tem cortes simples de vídeo (sem efeito, cor, movimento,
// texto, transição…), o ffmpeg corta e junta sozinho, com a placa de vídeo, sem desenhar quadro a quadro.
EXP.PLAIN_SKIP = new Set(['id', 'trackId', 'type', 'start', 'dur', 'in', 'name', 'mediaId', 'volume', 'fadeIn', 'fadeOut', 'muted', 'linkId', 'afx', 'label', 'color_label', 'labelColor']);
EXP.isEmptyVal = (v) => v === null || v === undefined || v === false || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
EXP.plainClip = (c) => {
  if (c.type !== 'video' || (c.speed || 1) !== 1) return false;
  const base = S.baseClip({});
  const keys = new Set([...Object.keys(c), ...Object.keys(base)]);
  for (const k of keys) {
    if (EXP.PLAIN_SKIP.has(k) || k === 'speed') continue;
    let a = c[k], b = base[k];
    if (k === 'keys') { a = Object.assign({}, a || {}); delete a.volume; for (const kk of Object.keys(a)) if (EXP.isEmptyVal(a[kk])) delete a[kk]; b = {}; }
    if (EXP.isEmptyVal(a) && EXP.isEmptyVal(b)) continue;
    if (JSON.stringify(a) !== JSON.stringify(b)) return false;
  }
  return true;
};
EXP.simplePieces = (P, range, job) => {
  if (['pq', 'hlg', 'rec2020'].includes(job.colorSpace) || job.vcodec === 'gif') return null;
  if (job.transparent || job.captions === 'burn' || job.tcOn || (job.nameOn && job.nameText) || job.wmOn) return null;
  if (P.lut || (P.adjust && P.adjust.on)) return null;
  const vtr = P.tracks.filter((t) => t.kind !== 'audio' && !t.hidden).map((t) => t.id);
  const vis = P.clips.filter((c) => vtr.includes(c.trackId) && c.type !== 'audio' && c.start < range.end - 1e-6 && c.start + c.dur > range.start + 1e-6);
  if (!vis.every(EXP.plainClip)) return null;
  // nenhum par de clipes ao mesmo tempo (um por cima do outro)
  const sorted = vis.slice().sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) if (sorted[i].start < sorted[i - 1].start + sorted[i - 1].dur - 1e-4) return null;
  const pieces = [];
  let t = range.start;
  for (const c of sorted) {
    const m = P.media.find((x) => x.id === c.mediaId);
    if (!m || !m.path || !m.width || m.hdr || m.rotChecked !== true) return null;
    const cs = Math.max(c.start, range.start), ce = Math.min(c.start + c.dur, range.end);
    if (cs > t + 1e-4) pieces.push({ gap: cs - t });
    pieces.push({ path: m.path, src: c.in + (cs - c.start), dur: ce - cs });
    t = ce;
  }
  if (range.end > t + 1e-4) pieces.push({ gap: range.end - t });
  return pieces;
};

EXP.buildArgs = (P, job, range, avail, opt = {}) => {
  const fmt = EXP.FORMATS[job.format];
  const hasVideo = fmt.v.length > 0;
  const hasAudio = fmt.a.length > 0 && job.acodec && !job.noAudio;
  const W = P.settings.width, H = P.settings.height;
  const fps = job.fpsMode === 'seq' ? P.settings.fps : +job.fpsMode;
  const outW = job.width || W, outH = job.height || H;
  const dur = Math.max(0.04, range.end - range.start);
  const args = ['-y', '-hide_banner'];
  const filters = [];
  let inputIdx = 0;
  const pieces = hasVideo ? opt.pieces : null;
  let fastChain = '';
  if (pieces) {
    const hw = (typeof CFG !== 'undefined' && CFG.get('hwDecode') === 'off') ? [] : ['-hwaccel', 'auto'];
    const labels = [];
    pieces.forEach((pc, i) => {
      if (pc.gap) args.push('-f', 'lavfi', '-t', pc.gap.toFixed(4), '-i', `color=c=black:s=${W}x${H}:r=${fps}`);
      else args.push(...hw, '-ss', pc.src.toFixed(4), '-t', (pc.dur + 0.1).toFixed(4), '-i', pc.path);
      filters.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=bicubic,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps},format=yuv420p,trim=duration=${pc.gap ? pc.gap.toFixed(4) : pc.dur.toFixed(4)},setpts=PTS-STARTPTS[p${i}]`);
      labels.push(`[p${i}]`);
    });
    fastChain = labels.length > 1 ? `${labels.join('')}concat=n=${labels.length}:v=1:a=0` : `${labels[0]}null`;
    inputIdx = pieces.length;
  } else if (hasVideo) {
    args.push('-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', 'pipe:0');
    inputIdx = 1;
  }
  // ----- áudio -----
  const audioIn = [];
  if (hasAudio) {
    const layout = job.layout || 'stereo';
    const sr = job.srate || 48000;
    args.push('-f', 'lavfi', '-t', dur.toFixed(4), '-i', `anullsrc=r=${sr}:cl=${EXP.FFLAYOUT[layout]}`);
    const baseIdx = inputIdx++;
    const anySolo = P.tracks.some((t) => t.kind === 'audio' && t.solo);
    let k = 0;
    for (const c of P.clips) {
      if (c.type !== 'audio') continue;
      const tr = P.tracks.find((t) => t.id === c.trackId);
      if (!tr || tr.muted || c.muted || (anySolo && !tr.solo)) continue;
      const m = P.media.find((x) => x.id === c.mediaId);
      if (!m) continue;
      const cs = Math.max(c.start, range.start), ce = Math.min(c.start + c.dur, range.end);
      if (ce <= cs + 0.001) continue;
      const speed = c.speed || 1;
      const srcStart = c.freeze != null ? c.freeze : c.in + (cs - c.start) * speed;
      const srcLen = (ce - cs) * speed;
      args.push('-ss', srcStart.toFixed(4), '-t', (srcLen + 0.05).toFixed(4), '-i', m.path);
      const idx = inputIdx++;
      const ch = [];
      ch.push(`aresample=${sr}`, 'aformat=channel_layouts=stereo');
      ch.push(...atempoChain(speed));
      ch.push(`atrim=0:${(ce - cs).toFixed(4)}`, 'asetpts=PTS-STARTPTS');
      const vol = (c.volume / 100) * Math.pow(10, (tr.volume || 0) / 20);
      ch.push(`volume=${vol.toFixed(4)}`);
      // quadros-chave de volume
      if (c.keys && c.keys.volume && c.keys.volume.length) {
        const ks = c.keys.volume;
        let expr = `${ks[ks.length - 1][1] / 100}`;
        for (let i = ks.length - 2; i >= 0; i--) {
          const a = ks[i], b = ks[i + 1];
          const ta = a[0] - (cs - c.start), tb = b[0] - (cs - c.start);
          expr = `if(lt(t,${tb.toFixed(3)}),${(a[1] / 100).toFixed(4)}+(${((b[1] - a[1]) / 100).toFixed(4)})*clip((t-${ta.toFixed(3)})/${Math.max(0.001, tb - ta).toFixed(3)},0,1),${expr})`;
        }
        expr = `if(lt(t,${(ks[0][0] - (cs - c.start)).toFixed(3)}),${(ks[0][1] / 100).toFixed(4)},${expr})`;
        ch.push(`volume='${expr}':eval=frame`);
        ch[ch.length - 2] = `volume=${(Math.pow(10, (tr.volume || 0) / 20)).toFixed(4)}`;
      }
      ch.push(...EXP.afxFilters(c.afx));
      const offIn = cs - c.start;
      if (c.fadeIn > 0 && offIn < c.fadeIn) ch.push(`afade=t=in:st=${(-offIn).toFixed(4)}:d=${c.fadeIn.toFixed(4)}`);
      if (c.fadeOut > 0) { const st = (c.start + c.dur - c.fadeOut) - cs; if (st < ce - cs) ch.push(`afade=t=out:st=${st.toFixed(4)}:d=${c.fadeOut.toFixed(4)}`); }
      // posicionamento nos canais
      const pan = tr.pan || { x: 0, y: 1, width: 1 };
      const gl = EXP.panGains(pan, layout, -1), gr = EXP.panGains(pan, layout, 1);
      const sp = EXP.SPEAKERS[layout];
      const terms = sp.map(([name], i) => `c${i}=${gl[i].toFixed(4)}*c0+${gr[i].toFixed(4)}*c1`);
      ch.push(`pan=${EXP.FFLAYOUT[layout]}|${terms.join('|')}`);
      const delay = Math.round((cs - range.start) * 1000);
      if (delay > 0) ch.push(`adelay=${delay}:all=1`);
      filters.push(`[${idx}:a]${ch.join(',')}[a${k}]`);
      audioIn.push(`[a${k}]`);
      k++;
    }
    const mv = Math.pow(10, (P.master && P.master.volume || 0) / 20);
    let mixed = `[${baseIdx}:a]${audioIn.join('')}amix=inputs=${audioIn.length + 1}:duration=first:normalize=0:dropout_transition=0,volume=${mv.toFixed(4)}`;
    if (job.loudnorm) mixed += `,loudnorm=I=${job.loudnorm}:TP=-1.0:LRA=11`;
    mixed += `,aresample=${sr},atrim=0:${dur.toFixed(4)}[aout]`;
    filters.push(mixed);
  }
  // ----- vídeo -----
  const vspec = hasVideo ? EXP.VCODECS[job.vcodec] : null;
  let encInfo = { enc: null, kind: 'sw' };
  if (hasVideo) {
    let vf = pieces ? fastChain : '[0:v]vflip';
    if (outW !== W || outH !== H) {
      if (job.fitMode === 'fill') vf += `,scale=${outW}:${outH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${outW}:${outH}`;
      else if (job.fitMode === 'stretch') vf += `,scale=${outW}:${outH}:flags=lanczos`;
      else vf += `,scale=${outW}:${outH}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2:color=${job.transparent ? 'black@0' : 'black'}`;
    }
    vf += `,setsar=${job.par && job.par !== 1 ? job.par : 1}`;
    if (job.colorSpace === 'pq' || job.colorSpace === 'hlg') vf += `,format=gbrpf32le,zscale=tin=bt709:pin=bt709:min=gbr:rin=full:npl=${job.colorSpace === 'pq' ? 203 : 100}:p=2020:t=${job.colorSpace === 'pq' ? 'smpte2084' : 'arib-std-b67'}:m=2020_ncl:r=tv,format=yuv444p10le`;
    else if (job.colorSpace === 'rec2020') vf += ',format=gbrpf32le,zscale=tin=bt709:pin=bt709:min=gbr:rin=full:p=2020:t=2020_10:m=2020_ncl:r=tv,format=yuv444p10le';
    if (job.vcodec === 'gif') {
      vf += ',split[g1][g2];[g1]palettegen=stats_mode=diff[pal];[g2][pal]paletteuse=dither=sierra2_4a[vout]';
    } else {
      encInfo = opt.inter ? { enc: 'libx264', kind: 'sw' } : EXP.pickEncoder(job.vcodec, EXP.tenBit(job) && job.vcodec === 'h264' ? 'cpu' : (job.hw || 'auto'), avail);
      let pix = (job.transparent && vspec.alpha) ? vspec.alpha : vspec.pix;
      const ten = EXP.tenBit(job);
      if (ten && pix === 'yuv420p') pix = encInfo.kind === 'sw' ? 'yuv420p10le' : 'p010le';
      if (encInfo.kind === 'qsv' && !ten) pix = 'nv12';
      if ((encInfo.kind === 'nvenc' || encInfo.kind === 'amf') && pix === 'yuv420p10le') pix = 'p010le';
      if (['h264', 'hevc', 'mpeg2', 'xvid', 'wmv2', 'av1'].includes(job.vcodec)) { // tamanhos pares
        vf += ',pad=ceil(iw/2)*2:ceil(ih/2)*2';
      }
      vf += `,format=${pix}[vout]`;
    }
    filters.push(vf);
  }
  if (filters.length) args.push('-filter_complex', filters.join(';'));
  if (hasVideo) args.push('-map', '[vout]');
  if (hasAudio) args.push('-map', '[aout]');
  if (hasVideo && job.vcodec !== 'gif') args.push(...(opt.inter ? EXP.interOpts(job, fps) : EXP.encodeOpts(job, encInfo, fps, dur)));
  if (hasAudio && opt.inter) args.push('-c:a', 'pcm_s24le');
  else if (hasAudio) args.push(...EXP.audioOpts(job));
  if (opt.captionsFile && !opt.inter && ['mp4', 'mov', 'mkv'].includes(job.format)) {
    // legenda dentro do arquivo
    const ci = args.indexOf('-filter_complex');
    args.splice(ci, 0, '-i', opt.captionsFile);
    const sIdx = args.filter((x) => x === '-i').length - 1;
    args.push('-map', sIdx + ':s', '-c:s', job.format === 'mkv' ? 'srt' : 'mov_text', '-metadata:s:s:0', 'language=por');
  }
  if (fmt.extra && !opt.inter) args.push(...fmt.extra);
  if (job.format === 'mxf' && !opt.inter) args.push('-f', 'mxf');
  args.push('-t', dur.toFixed(4));
  let out = opt.inter || job.output;
  if (fmt.seq && !opt.inter) {
    const base = out.replace(/\.[^.\\/]+$/, '');
    out = base + '_%05d.' + fmt.ext;
  }
  args.push(out);
  return { args, fps, hasVideo, hasAudio, fast: !!pieces, frames: Math.max(1, Math.round(dur * fps)), encKind: encInfo.kind };
};

EXP.audioOpts = (job) => {
  const ac = EXP.ACODECS[job.acodec];
  const a = ['-c:a', ac.enc];
  if (ac.extra) a.push(...ac.extra);
  if (ac.br && job.abitrate) a.push('-b:a', job.abitrate + 'k');
  if (job.acodec === 'flac' && job.abits === 24) a.push('-sample_fmt', 's32');
  a.push('-ar', String(job.srate || 48000));
  return a;
};
// legendas no formato SRT
EXP.toSrt = (caps, from = 0, to = 1e9) => {
  const f = (t) => { t = Math.max(0, t); const ms = Math.round(t * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s2 = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  let n = 0;
  return caps.filter((c) => c.end > from && c.start < to).map((c) => `${++n}\r\n${f(c.start - from)} --> ${f(Math.min(c.end, to) - from)}\r\n${c.text}\r\n`).join('\r\n');
};
// efeitos de áudio do clipe (mesmos da prévia, com redução de ruído de verdade)
EXP.afxFilters = (a) => {
  if (!a) return [];
  const f = [];
  if (a.denoise > 0) f.push(`afftdn=nr=${(6 + a.denoise * 0.3).toFixed(1)}:nf=-${Math.round(50 - a.denoise * 0.15)}:tn=1`);
  if (a.gate > 0) f.push(`agate=threshold=${(0.002 + a.gate / 2000).toFixed(4)}:ratio=4:attack=5:release=120`);
  if (a.hp > 0) f.push(`highpass=f=${a.hp}`);
  if (a.low) f.push(`bass=g=${a.low}:f=120`);
  if (a.mid) f.push(`equalizer=f=2500:t=q:w=0.9:g=${a.mid}`);
  if (a.high) f.push(`treble=g=${a.high}:f=6000`);
  if (a.comp > 0) f.push(`acompressor=threshold=${Math.pow(10, (-10 - a.comp * 0.3) / 20).toFixed(4)}:ratio=${(1 + a.comp / 12).toFixed(2)}:attack=10:release=150:makeup=${(1 + a.comp / 60).toFixed(2)}`);
  if (a.reverb > 0) f.push(`aecho=0.85:0.8:60|97|131:${(a.reverb / 220).toFixed(3)}|${(a.reverb / 300).toFixed(3)}|${(a.reverb / 400).toFixed(3)}`);
  return f;
};
EXP.tenBit = (job) => job.bitDepth === 10 || job.colorSpace === 'pq' || job.colorSpace === 'hlg' || job.colorSpace === 'rec2020' || job.profile === 'high10' || job.profile === 'main10';

// taxa de bits quando o usuário pede um tamanho máximo de arquivo
EXP.bitrateFor = (job, dur) => {
  if (!(job.targetMB > 0)) return null;
  const audio = (job.abitrate || 0) / 1000;
  return Math.max(0.2, (job.targetMB * 8 / Math.max(0.5, dur)) * 0.96 - audio);
};

// Opções do codificador de vídeo (perfil, nível, qualidade, passagens, cor)
EXP.encodeOpts = (job, encInfo, fps, dur, pass, log) => {
  const vspec = EXP.VCODECS[job.vcodec];
  const a = ['-c:v', encInfo.enc];
  const k = encInfo.kind;
  if (vspec.args) a.push(...vspec.args);
  const vc = job.vcodec;
  if (vspec.rate) {
    const tb = EXP.bitrateFor(job, dur);
    if (tb || job.rateMode === 'bitrate' || job.rateMode === 'cbr' || vspec.noCrf || pass) {
      const b = tb || job.bitrate || 12;
      const mx = job.rateMode === 'cbr' ? b : (job.maxBitrate || b * 1.5);
      a.push('-b:v', b.toFixed(3) + 'M', '-maxrate', mx.toFixed(3) + 'M', '-bufsize', (b * 2).toFixed(3) + 'M');
      if (job.rateMode === 'cbr') {
        if (k === 'sw' && vc === 'h264') a.push('-x264-params', 'nal-hrd=cbr', '-minrate', b.toFixed(3) + 'M');
        if (k === 'nvenc') a.push('-rc', 'cbr');
        if (k === 'amf') a.push('-rc', 'cbr');
      } else if (k === 'nvenc') a.push('-rc', 'vbr');
    } else {
      const q = job.quality ?? 18;
      if (k === 'sw') {
        if (vc === 'vp9' || vc === 'vp8') a.push('-crf', String(q + 13), '-b:v', '0');
        else if (vc === 'av1') a.push('-crf', String(q + 12), '-b:v', '0');
        else a.push('-crf', String(q));
      } else if (k === 'nvenc') a.push('-rc', 'vbr', '-cq', String(q + 1), '-b:v', '0');
      else if (k === 'qsv') a.push('-global_quality', String(q + 2));
      else if (k === 'amf') a.push('-rc', 'cqp', '-qp_i', String(q), '-qp_p', String(q + 2));
    }
    if (vc === 'av1' && k === 'sw') a.push('-cpu-used', '6', '-row-mt', '1');
    if (k === 'sw' && (vc === 'h264' || vc === 'hevc')) a.push('-preset', job.speedPreset || 'medium');
    if (k === 'nvenc') a.push('-preset', 'p5');
    if (k === 'qsv') a.push('-preset', 'medium');
    if (vc === 'vp9') a.push('-row-mt', '1', '-deadline', 'good', '-cpu-used', '3');
    // perfil e nível
    let prof = job.profile;
    if (EXP.tenBit(job) && vc === 'h264') prof = 'high10';
    if (EXP.tenBit(job) && vc === 'hevc') prof = 'main10';
    if (prof && prof !== 'auto' && (vc === 'h264' || vc === 'hevc')) {
      if (k === 'sw' && vc === 'hevc') a.push('-profile:v', prof === 'main10' ? 'main10' : 'main');
      else if (k === 'sw') a.push('-profile:v', prof);
      else if (k === 'nvenc' || k === 'qsv') a.push('-profile:v', prof === 'high10' ? 'high' : prof);
      else if (k === 'amf' && vc === 'h264') a.push('-profile:v', prof === 'high10' ? 'high' : prof);
    }
    if (job.level && job.level !== 'auto' && (vc === 'h264' || vc === 'hevc')) a.push('-level:v', job.level);
    // quadro-chave
    if (job.keyint > 0) a.push('-g', String(Math.max(1, Math.round(job.keyint * fps))));
    // entrelaçado
    if (job.fieldOrder && job.fieldOrder !== 'progressive') {
      if (k === 'sw' && vc === 'h264') a.push('-x264-params', job.fieldOrder === 'tff' ? 'tff=1' : 'bff=1');
      else a.push('-flags', '+ilme+ildct', '-top', job.fieldOrder === 'tff' ? '1' : '0');
      a.push('-field_order', job.fieldOrder === 'tff' ? 'tt' : 'bb');
    }
    if (vc === 'hevc' && (job.format === 'mp4' || job.format === 'mov')) a.push('-tag:v', 'hvc1');
    // duas passagens
    if (pass) {
      if (vc === 'hevc' && k === 'sw') a.push('-x265-params', `pass=${pass}:stats=${log.replace(/\\/g, '/').replace(/:/g, '\\:')}`);
      else a.push('-pass', String(pass), '-passlogfile', log);
    }
  }
  // espaço de cor
  const cs = { rec709: ['bt709', 'bt709', 'bt709'], rec2020: ['bt2020', 'bt2020-10', 'bt2020nc'], pq: ['bt2020', 'smpte2084', 'bt2020nc'], hlg: ['bt2020', 'arib-std-b67', 'bt2020nc'] }[job.colorSpace || 'rec709'];
  if (cs && !['gif', 'png', 'tiff', 'qtrle'].includes(vc)) a.push('-color_primaries', cs[0], '-color_trc', cs[1], '-colorspace', cs[2]);
  a.push('-r', String(fps));
  return a;
};
// arquivo intermediário sem perda (para as duas passagens)
EXP.interOpts = (job, fps) => ['-c:v', 'libx264', '-qp', '0', '-preset', 'ultrafast', '-r', String(fps)];
EXP.twoPassOk = (job) => job.passes === 2 && ['h264', 'hevc', 'vp9', 'av1'].includes(job.vcodec) && !EXP.FORMATS[job.format].seq;

// Checa combinações não suportadas
EXP.validate = (job) => {
  const fmt = EXP.FORMATS[job.format];
  const msgs = [];
  if (fmt.a.length && job.acodec) {
    const ac = EXP.ACODECS[job.acodec];
    const ch = EXP.LAYOUTS[job.layout || 'stereo'].ch;
    if (ac && ch > ac.maxCh) msgs.push(`${ac.label} aceita no máximo ${ac.maxCh === 2 ? 'estéreo' : ac.maxCh === 6 ? '5.1' : ac.maxCh + ' canais'}. Escolha outro codec de áudio para ${EXP.LAYOUTS[job.layout].label}.`);
    if (ac && ac.rates && !ac.rates.includes(job.srate)) msgs.push(`${ac.label} não aceita ${job.srate / 1000} kHz. Use ${ac.rates.map((r) => r / 1000 + ' kHz').join(' ou ')}.`);
  }
  if ((job.colorSpace === 'pq' || job.colorSpace === 'hlg') && fmt.v.length && !['hevc', 'av1', 'vp9', 'prores', 'prores_hq', 'prores_4444', 'dnxhr_hqx', 'ffv1'].includes(job.vcodec)) msgs.push('HDR precisa de H.265, AV1, VP9, ProRes ou DNxHR HQX (10 bits).');
  if (job.passes === 2 && fmt.v.length && !EXP.twoPassOk(job)) msgs.push('Duas passagens funcionam com H.264, H.265, VP9 e AV1.');
  if (job.transparent && fmt.v.length && !(EXP.VCODECS[job.vcodec] || {}).alpha) msgs.push('Este codec não guarda transparência. Use ProRes 4444, Animação, PNG ou VP9.');
  return msgs;
};
