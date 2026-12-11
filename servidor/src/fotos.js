// Fotos dos flashcards: cada conta envia e apaga só as suas. Ver: as próprias e as que viraram
// do site numa carta da turma aprovada (ver comunidade.js).
import { json, usuarioDaSessao } from './contas.js';
import { temPeriodo } from './comunidade.js';

const MAX_FOTO = 2_000_000;
const MAX_CONTA = 100_000_000;
const erro = (msg, status) => json({ erro: msg }, status);
const naoAchou = () => new Response('Não encontrado', { status: 404 });

async function quem(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return [null, erro('Entre na sua conta.', 401)];
  if (u.bloqueado) return [null, erro('Conta bloqueada.', 403)];
  return [u, null];
}

// O tipo vem dos primeiros bytes, não do que o navegador declarou: SVG e HTML ficam de fora.
function tipoDe(b) {
  const em = (i, ...v) => v.every((x, j) => b[i + j] === x);
  if (em(0, 0x52, 0x49, 0x46, 0x46) && em(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (em(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (em(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  return null;
}

const idDaUrl = (req) => /^\/api\/fotos\/([a-f0-9]{32})$/.exec(new URL(req.url).pathname)?.[1];
const buscar = (env, u, id) => env.DB.prepare('SELECT chave, tipo FROM fotos WHERE usuario_id = ? AND id = ?').bind(u.id, id).first();

// POST /api/fotos  (corpo = a imagem, já reduzida pelo navegador)
export async function subirFoto(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  if (!env.MIDIA) return erro('O envio de fotos está desligado.', 503);
  if (!/^image\/(webp|jpeg|png)$/.test(req.headers.get('content-type') || '')) return erro('Envie uma imagem WebP, JPEG ou PNG.', 415);
  if (Number(req.headers.get('content-length')) > MAX_FOTO) return erro('Foto grande demais (máximo 2 MB).', 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_FOTO) return erro('Foto grande demais (máximo 2 MB).', 413);
  const tipo = tipoDe(bytes);
  if (!tipo) return erro('Esse arquivo não é uma imagem WebP, JPEG ou PNG.', 415);
  const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = [...resumo.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const url = '/api/fotos/' + id;
  if (await buscar(env, u, id)) return json({ ok: true, url }, 201);
  const { total } = await env.DB.prepare('SELECT coalesce(sum(bytes), 0) AS total FROM fotos WHERE usuario_id = ?').bind(u.id).first();
  if (total + bytes.length > MAX_CONTA) return erro('Suas fotos chegaram a 100 MB. Exclua cartas com foto para enviar novas.', 413);
  const chave = 'fotos/' + crypto.randomUUID();
  await env.MIDIA.put(chave, bytes, { httpMetadata: { contentType: tipo } });
  await env.DB.prepare('INSERT OR IGNORE INTO fotos (usuario_id, id, chave, tipo, bytes) VALUES (?, ?, ?, ?, ?)')
    .bind(u.id, id, chave, tipo, bytes.length).run();
  return json({ ok: true, url }, 201);
}

// Foto que não é da pessoa: do site, se ela tem o período; o admin também vê as que esperam aprovação.
async function deOutros(env, u, id) {
  const { results } = await env.DB.prepare('SELECT per, chave, tipo FROM comunidade_fotos WHERE id = ?').bind(id).all();
  const doSite = results.find((r) => temPeriodo(u, r.per));
  if (doSite || !u.admin) return doSite;
  return env.DB.prepare(
    `SELECT f.chave, f.tipo FROM fotos f JOIN comunidade c ON c.autor_id = f.usuario_id
     WHERE f.id = ? AND c.estado = 'pendente' AND instr(c.f || c.v, f.id) > 0 LIMIT 1`).bind(id).first();
}

// GET /api/fotos/<id>
export async function lerFoto(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  const id = idDaUrl(req);
  const minha = id && env.MIDIA && await buscar(env, u, id);
  const linha = minha || (id && env.MIDIA && await deOutros(env, u, id));
  if (!linha) return naoAchou();
  const obj = await env.MIDIA.get(linha.chave);
  if (!obj) return naoAchou();
  return new Response(obj.body, {
    headers: {
      'content-type': linha.tipo, 'x-content-type-options': 'nosniff',
      // A foto dos outros pode ser tirada da turma: o navegador não guarda por muito tempo.
      'cache-control': minha ? 'private, max-age=31536000, immutable' : 'private, max-age=3600',
    },
  });
}

// DELETE /api/fotos/<id>
export async function apagarFoto(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  const id = idDaUrl(req);
  const linha = id && await buscar(env, u, id);
  if (!linha) return naoAchou();
  await env.DB.prepare('DELETE FROM fotos WHERE usuario_id = ? AND id = ?').bind(u.id, id).run();
  if (env.MIDIA) await env.MIDIA.delete(linha.chave);
  return json({ ok: true });
}
