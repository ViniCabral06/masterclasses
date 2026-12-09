// Entrega dos arquivos do site: confere o acesso e só então serve (assets estáticos ou R2).
import { decidir, normalizar, lerMapa, periodoDe } from './acesso.js';
import { usuarioDaSessao } from './contas.js';

const EXT_R2 = new Set(['webp', 'jpg', 'jpeg', 'png', 'gif', 'mp3', 'm4a', 'mp4']);
const EXT_FONTE = new Set(['woff2', 'woff', 'ttf', 'otf']);
const TIPOS = {
  webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4',
};

function extensao(caminho) {
  const nome = caminho.slice(caminho.lastIndexOf('/') + 1);
  const i = nome.lastIndexOf('.');
  return i < 0 ? '' : nome.slice(i + 1).toLowerCase();
}

function cacheControl(caminho, temVersao) {
  if (temVersao) return 'private, max-age=2592000, immutable';
  const ext = extensao(caminho);
  if ((EXT_R2.has(ext) && !caminho.startsWith('_tema/')) || EXT_FONTE.has(ext)) {
    return 'private, max-age=604800';
  }
  return 'private, no-cache';
}

// Dia em Brasília (UTC−3 fixo), AAAA-MM-DD.
function diaDeBrasilia() {
  return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function contarUso(env, ctx) {
  if (Math.random() >= 1 / 50) return;
  // Cada amostra vale 50 chamadas. Contar uso nunca pode derrubar a entrega (nem erro síncrono).
  try {
    ctx.waitUntil(
      env.DB.prepare(
        'INSERT INTO uso (dia, chamadas) VALUES (?, 50) ON CONFLICT(dia) DO UPDATE SET chamadas = chamadas + 50')
        .bind(diaDeBrasilia()).run().catch(() => {}));
  } catch {}
}

function ehHtml(req, caminho) {
  return (req.headers.get('accept') || '').includes('text/html') || caminho.endsWith('.html');
}

function redirecionar(para) {
  return new Response(null, { status: 302, headers: { location: para, 'cache-control': 'no-store' } });
}

// Recusa nunca fica em cache (nem no navegador, nem em proxy).
function texto(msg, status) {
  return new Response(msg, { status, headers: { 'cache-control': 'no-store' } });
}

async function recusar(req, url, caminho, motivo, mapa) {
  const html = ehHtml(req, caminho);
  if (motivo === 'login') {
    if (html) return redirecionar('/entrar.html?volta=' + encodeURIComponent(url.pathname + url.search));
    return texto('Entre na sua conta.', 401);
  }
  if (motivo === 'bloqueado') {
    return html ? redirecionar('/entrar.html?bloqueado=1') : texto('Conta bloqueada.', 403);
  }
  if (motivo === 'periodo') {
    if (html) {
      const per = periodoDe(caminho, mapa);
      return redirecionar('/conta.html?periodo=' + (typeof per === 'number' ? per : ''));
    }
    return texto('Sem acesso a este período.', 403);
  }
  return texto('Não encontrado', 404);
}

async function daMidia(req, env, caminho, cc) {
  const ext = extensao(caminho);
  const tipo = TIPOS[ext];
  const base = {
    'content-type': tipo, 'cache-control': cc, 'x-content-type-options': 'nosniff',
  };
  const querRange = (ext === 'mp3' || ext === 'mp4' || ext === 'm4a') && req.headers.has('range');
  let obj;
  try {
    obj = await env.MIDIA.get(caminho, querRange ? { range: req.headers } : undefined);
  } catch {
    return new Response('Intervalo inválido', { status: 416 });
  }
  if (!obj) return new Response('Não encontrado', { status: 404 });
  if (['mp3', 'mp4', 'm4a'].includes(ext)) base['accept-ranges'] = 'bytes';
  if (querRange && obj.range) {
    // R2 pode informar offset/length ou só o sufixo (bytes=-N).
    const suf = obj.range.suffix === undefined ? undefined : Math.min(obj.range.suffix, obj.size);
    const ini = obj.range.offset ?? (suf !== undefined ? obj.size - suf : 0);
    const len = obj.range.length ?? suf ?? obj.size - ini;
    return new Response(obj.body, {
      status: 206,
      headers: { ...base, 'content-range': `bytes ${ini}-${ini + len - 1}/${obj.size}`, 'content-length': String(len) },
    });
  }
  return new Response(obj.body, { status: 200, headers: { ...base, 'content-length': String(obj.size) } });
}

export async function entregar(req, env, ctx) {
  const url = new URL(req.url);
  const caminho = normalizar(url.pathname);
  const mapa = await lerMapa(env);
  const usuario = caminho === null ? null : await usuarioDaSessao(req, env);
  const dec = decidir(caminho, mapa, usuario, new Date());
  if (!dec.ok) return recusar(req, url, caminho, dec.motivo, mapa);

  contarUso(env, ctx);
  const cc = cacheControl(caminho, url.searchParams.has('v'));

  // Sem R2 configurado (plano sem cartão), a mídia vem dos assets como o resto.
  if (env.MIDIA && EXT_R2.has(extensao(caminho)) && !caminho.startsWith('_tema/')) {
    return daMidia(req, env, caminho, cc);
  }

  // Monta a URL dos assets a partir do caminho já normalizado, sem a consulta.
  const alvo = 'https://x/' + caminho.split('/').map(encodeURIComponent).join('/');
  const r = await env.ASSETS.fetch(alvo);
  const h = new Headers(r.headers);
  // Só respostas boas ganham o cache pedido; erro nunca fica guardado.
  h.set('cache-control', r.ok ? cc : 'no-store');
  // Redirecionamento dos assets aponta para o host de mentira: reescreve para caminho relativo.
  const loc = h.get('location');
  if (loc) {
    try { const u = new URL(loc, 'https://x/'); if (u.host === 'x') h.set('location', (u.pathname.replace(/^\/+/, '/') + u.search + u.hash)); } catch {}
  }
  h.set('x-content-type-options', 'nosniff');
  return new Response(r.body, { status: r.status, headers: h });
}
