// Regra de acesso: funções puras, sem I/O. Decide quem lê qual arquivo do site.

// Tira a "/" inicial, decodifica, normaliza em NFC. Devolve null se o caminho for suspeito.
export function normalizar(pathname) {
  let p;
  try {
    p = decodeURIComponent(String(pathname).replace(/^\//, ''));
  } catch {
    return null;
  }
  p = p.normalize('NFC');
  if (p.includes(String.fromCharCode(92)) || p.includes(String.fromCharCode(0))) return null;
  // Rejeita '.', '..' e segmentos vazios (menos o último, que vira index.html).
  const segs = p.split('/');
  if (segs.some((s, i) => s === '.' || s === '..' || (s === '' && i < segs.length - 1))) return null;
  if (p === '' || p.endsWith('/')) p += 'index.html';
  return p;
}

// Qual regra cobre o caminho: 'publico' | 'logado' | 'admin' | 'tema' | número do período | null.
export function periodoDe(caminho, mapa) {
  if ((mapa.publico || []).includes(caminho)) return 'publico';
  if ((mapa.logado || []).includes(caminho)) return 'logado';
  if ((mapa.admin || []).includes(caminho)) return 'admin';
  const arq = mapa.arquivos || {};
  if (Object.prototype.hasOwnProperty.call(arq, caminho)) return arq[caminho];
  let melhor = null;
  for (const pre of Object.keys(mapa.pastas || {})) {
    if (caminho.startsWith(pre) && (melhor === null || pre.length > melhor.length)) melhor = pre;
  }
  if (melhor !== null) return mapa.pastas[melhor];
  if ((mapa.tema || []).some((pre) => caminho.startsWith(pre))) return 'tema';
  return null;
}

// O acesso vale até as 03:00 UTC (meia-noite de Brasília) do dia seguinte ao fim.
export function fimDoAcesso(fimISO) {
  const [a, m, d] = fimISO.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1, 3, 0, 0));
}

export function decidir(caminho, mapa, usuario, agora) {
  if (caminho === null || caminho === undefined) return { ok: false, motivo: 'proibido' };
  const per = periodoDe(caminho, mapa);
  if (per === 'publico') return { ok: true, motivo: 'publico' };
  if (!usuario) return { ok: false, motivo: 'login' };
  if (usuario.bloqueado) return { ok: false, motivo: 'bloqueado' };
  if (per === 'logado') return { ok: true, motivo: 'liberado' };
  if (per === null) return { ok: false, motivo: 'proibido' }; // não mapeado: nem admin
  if (usuario.admin) return { ok: true, motivo: 'liberado' };
  if (per === 'admin') return { ok: false, motivo: 'proibido' };
  const vigentes = (usuario.periodos || []).filter((p) => agora < fimDoAcesso(p.ate));
  if (per === 'tema') {
    return vigentes.length ? { ok: true, motivo: 'liberado' } : { ok: false, motivo: 'periodo' };
  }
  return vigentes.some((p) => p.periodo === per)
    ? { ok: true, motivo: 'liberado' }
    : { ok: false, motivo: 'periodo' };
}

// Mapa de acesso (acesso.json dos assets), lido uma vez por isolate.
let mapaCache = null;
export async function lerMapa(env) {
  if (!mapaCache) {
    const r = await env.ASSETS.fetch('https://x/acesso.json');
    if (!r.ok) throw new Error('acesso.json indisponível');
    mapaCache = await r.json();
  }
  return mapaCache;
}
