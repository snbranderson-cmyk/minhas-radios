// Furax Studio - temas claro, escuro e noturno
'use strict';
const THEME = {};
window.THEME = THEME;
THEME.LIST = [['dark', 'Escuro (padrão)'], ['light', 'Claro'], ['night', 'Noturno (mais escuro, menos luz azul)']];
THEME.apply = (t) => {
  t = t || CFG.get('theme') || 'dark';
  THEME.cur = t;
  document.body.classList.remove('theme-light', 'theme-night');
  if (t !== 'dark') document.body.classList.add('theme-' + t);
  const dark = t !== 'light';
  U.icons.logo = `<img src="img/${dark ? 'mark' : 'mark-dark'}.png" alt="" style="height:22px;display:block">`;
  const lg = document.getElementById('logo'); if (lg) lg.innerHTML = U.icons.logo;
  document.querySelectorAll('.wel-hero img, img[data-logo]').forEach((im) => { im.src = `img/${dark ? 'logo-stack' : 'logo-stack-dark'}.png`; });
  if (window.TL && TL.drawRuler) TL.drawRuler();
  if (window.APP) APP.dirtyFrame = true;
};
THEME.css = (name, def) => getComputedStyle(document.body).getPropertyValue(name).trim() || def;
THEME.apply();
