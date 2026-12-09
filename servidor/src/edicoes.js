// Caneta (editor ao vivo): edições por página no D1 e imagens no R2.
// Quem lê: quem pode abrir a página. Quem grava: só conta admin (conferido na sessão, não no cookie vg_admin).
// Página ainda sem linha no D1 usa o _tema/edicoes.json estático (edições antigas, do tempo do GitHub).
import { json, usuarioDaSessao } from './contas.js';
import { decidir, normalizar, lerMapa } from './acesso.js';

const MAX_CORPO = 1_000_000;
const MAX_DADOS = 1_500_000;
const MAX_OPS = 200;
const MAX_IMG = 3_000_000;
const LISTAS = ['t', 'b', 'i'];
const erro = (msg, status) => json({ erro: msg }, status);
const enc = new TextEncoder();

// _tema/edicoes.json dos assets, lido uma vez por isolate (cada deploy começa isolates novos).
let estaticoCache = null;
async function estatico(env) {
  if (!estaticoCache) {
    try {
      const r = await env.ASSETS.fetch('https://x/_tema/edicoes.json');
      const j = r.ok ? await r.json() : {};
      estaticoCache = j && typeof j === 'object' && !Array.isArray(j) ? j : {};
    } catch { estaticoCache = {}; }
  }
  return estaticoCache;
}
export function _limparCache() { estaticoCache = null; }

const vazio = () => ({ t: [], b: [], i: [] });
function limpo(p) {
  const o = vazio();
  if (p && typeof p === 'object') for (const k of LISTAS) if (Array.isArray(p[k])) o[k] = p[k];
  return o;
}

async function atual(env, pagina) {
  const r = await env.DB.prepare('SELECT dados FROM edicoes WHERE pagina = ?').bind(pagina).first();
  if (r) { try { return limpo(JSON.parse(r.dados)); } catch { return vazio(); } }
  return limpo((await estatico(env))[pagina]);
}

// Mesma regra do editor.js (aplicarOps): troca pelo id, acrescenta ou apaga.
export function aplicarOps(p, ops) {
  for (const o of ops) {
    const l = p[o.k], i = l.findIndex((x) => x && x.id === o.item.id);
    if (o.del) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = o.item; else l.push(o.item);
  }
  return p;
}

function opsValidas(ops) {
  if (!Array.isArray(ops) || !ops.length || ops.length > MAX_OPS) return false;
  return ops.every((o) => o && typeof o === 'object' && LISTAS.includes(o.k) &&
    (o.del === undefined || typeof o.del === 'boolean') &&
    o.item && typeof o.item === 'object' && !Array.isArray(o.item) &&
    typeof o.item.id === 'string' && o.item.id.length > 0 && o.item.id.length <= 100);
}

// Página do site que a pessoa pode abrir: devolve o caminho normalizado ou uma resposta de erro.
async function paginaPermitida(env, p, usuario) {
  if (typeof p !== 'string' || !p || p.length > 300) return [null, erro('Página inválida.', 400)];
  const caminho = normalizar('/' + p);
  if (!caminho || !caminho.endsWith('.html')) return [null, erro('Página inválida.', 400)];
  const dec = decidir(caminho, await lerMapa(env), usuario, new Date());
  if (!dec.ok) return [null, erro(dec.motivo === 'login' ? 'Entre na sua conta.' : 'Sem acesso.', dec.motivo === 'login' ? 401 : 403)];
  return [caminho, null];
}

// GET /api/edicoes?p=<página>
export async function lerEdicoes(req, env) {
  const usuario = await usuarioDaSessao(req, env);
  const [pagina, falha] = await paginaPermitida(env, new URL(req.url).searchParams.get('p'), usuario);
  if (falha) return falha;
  return json({ dados: await atual(env, pagina) }, 200, { 'cache-control': 'no-store' });
}

// POST /api/admin/edicoes  {p, ops}  (admin.js já conferiu que a sessão é de admin)
export async function gravarEdicoes(req, env, admin) {
  if (Number(req.headers.get('content-length')) > MAX_CORPO) return erro('Grande demais.', 413);
  const texto = await req.text();
  if (enc.encode(texto).length > MAX_CORPO) return erro('Grande demais.', 413);
  let corpo;
  try { corpo = JSON.parse(texto); } catch { return erro('JSON inválido.', 400); }
  const [pagina, falha] = await paginaPermitida(env, corpo && corpo.p, admin);
  if (falha) return falha;
  if (!opsValidas(corpo.ops)) return erro('Edições inválidas.', 400);
  const dados = aplicarOps(await atual(env, pagina), corpo.ops);
  const out = JSON.stringify(dados);
  if (enc.encode(out).length > MAX_DADOS) return erro('Edições demais nesta página.', 413);
  await env.DB.prepare(
    `INSERT INTO edicoes (pagina, dados, atualizado, por) VALUES (?, ?, ?, ?)
     ON CONFLICT(pagina) DO UPDATE SET dados = excluded.dados, atualizado = excluded.atualizado, por = excluded.por`)
    .bind(pagina, out, new Date().toISOString(), admin.id).run();
  return json({ ok: true, dados });
}

const ID_IMG = /^[a-f0-9]{24}$/;

// POST /api/admin/edicoes/img  (corpo = a imagem em WebP, já reduzida pelo editor)
export async function subirImagem(req, env) {
  if (!env.MIDIA) return erro('Imagens da caneta precisam do R2 ligado.', 503);
  if ((req.headers.get('content-type') || '') !== 'image/webp') return erro('Envie WebP.', 415);
  if (Number(req.headers.get('content-length')) > MAX_IMG) return erro('Imagem grande demais.', 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_IMG) return erro('Imagem grande demais.', 413);
  // RIFF....WEBP
  const ok = bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!ok) return erro('Não é uma imagem WebP.', 415);
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await env.MIDIA.put('edicoes-img/' + id + '.webp', bytes, { httpMetadata: { contentType: 'image/webp' } });
  return json({ ok: true, url: '/api/edicoes/img/' + id + '.webp' }, 201);
}

// GET /api/edicoes/img/<id>.webp  (qualquer conta ativa: as imagens aparecem nas páginas das matérias)
export async function lerImagem(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return erro('Entre na sua conta.', 401);
  if (u.bloqueado) return erro('Conta bloqueada.', 403);
  const m = new URL(req.url).pathname.match(/^\/api\/edicoes\/img\/([a-f0-9]+)\.webp$/);
  if (!m || !ID_IMG.test(m[1]) || !env.MIDIA) return new Response('Não encontrado', { status: 404 });
  const obj = await env.MIDIA.get('edicoes-img/' + m[1] + '.webp');
  if (!obj) return new Response('Não encontrado', { status: 404 });
  return new Response(obj.body, {
    headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
}
