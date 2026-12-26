// Furax Studio - fala para texto (Whisper) rodando fora da tela principal
import { pipeline, env } from '../vendor/stt/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('../vendor/stt/', import.meta.url).href;
let asr = null, cur = '';

async function load(model, gpu) {
  const progress_callback = (p) => postMessage({ type: 'progress', p });
  if (gpu && self.navigator && navigator.gpu) {
    try { return await pipeline('automatic-speech-recognition', model, { device: 'webgpu', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, progress_callback }); } catch (e) { postMessage({ type: 'log', msg: 'placa de vídeo recusou, usando processador: ' + e.message }); }
  }
  return pipeline('automatic-speech-recognition', model, { device: 'wasm', dtype: 'q8', progress_callback });
}

self.onmessage = async (e) => {
  const { cmd, model, audio, lang, gpu } = e.data;
  if (cmd !== 'run') return;
  try {
    if (!asr || cur !== model) { asr = await load(model, gpu); cur = model; }
    postMessage({ type: 'stage', stage: 'transcrevendo' });
    const opts = { task: 'transcribe', return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 };
    if (lang && lang !== 'auto') opts.language = lang;
    let out;
    try { out = await asr(audio, opts); } catch (err) { opts.return_timestamps = true; out = await asr(audio, opts); }
    postMessage({ type: 'done', out });
  } catch (err) {
    postMessage({ type: 'error', msg: String(err && err.message || err) });
  }
};
