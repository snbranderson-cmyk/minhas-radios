// Furax Studio - preferências (placa de vídeo, IA, codificador)
'use strict';
const CFG = {};
window.CFG = CFG;
const CFG_FILE = U.path.join(U.USER_DATA, 'config.json');
let data = { gpuPower: 'high-performance', encoder: 'auto', hwDecode: 'auto', aiDevice: 'GPU', previewQuality: 0.5 };
try { Object.assign(data, JSON.parse(U.fs.readFileSync(CFG_FILE, 'utf8'))); } catch (e) {}
CFG.get = (k) => data[k];
CFG.set = (k, v) => { data[k] = v; try { U.fs.writeFileSync(CFG_FILE, JSON.stringify(data, null, 1)); } catch (e) {} };
CFG.all = () => Object.assign({}, data);
