// Utilidades dos testes: lê variáveis CSS de um bloco e calcula contraste (WCAG).
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

/* variáveis declaradas no bloco cujo seletor é exatamente `sel` (vários blocos iguais se somam) */
function vars(css, sel) {
  const out = {};
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(limpo))) {
    if (m[1].trim() !== sel) continue;
    m[2].replace(/(--[\w-]+)\s*:\s*([^;]+)/g, (_, k, v) => { out[k] = v.trim(); });
  }
  return out;
}

/* troca var(--x) e var(--x, padrão) pelo valor do próprio mapa (a base guarda os valores em --vb-*) */
function resolver(map) {
  const out = {};
  const r = (v, n = 0) => n > 8 ? v : v.replace(/var\((--[\w-]+)(?:\s*,\s*([^()]+))?\)/g, (_, k, pad) => map[k] !== undefined ? r(map[k], n + 1) : (pad !== undefined ? pad.trim() : _));
  for (const k in map) out[k] = r(map[k]);
  return out;
}

function hex(c) {
  const m = String(c).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) throw new Error('cor não é hex: ' + c);
  let h = m[1];
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
function lum(c) {
  return hex(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); })
    .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
}
function razao(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

module.exports = { RAIZ, ler, vars, resolver, razao };
