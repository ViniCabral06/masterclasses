// Cartas da turma: o aluno compartilha, o admin aprova, o período inteiro vê.
import { json, usuarioDaSessao } from './contas.js';
import { lerMapa } from './acesso.js';

const MAX_TEXTO = 4000;
const MAX_PENDENTES = 300;
const MAX_LOTE = 100;
const MAX_FOTOS = 6;
// O plano grátis corta o pedido em 50 consultas ao banco: cada um modera um pedaço e devolve o resto.
// Uma carta gasta até 2 + 4 por foto; começando a última com 15, o pior caso fica abaixo de 50.
const ORCAMENTO = 15;
const erro = (msg, status) => json({ erro: msg }, status);

async function quem(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return [null, erro('Entre na sua conta.', 401)];
  if (u.bloqueado) return [null, erro('Conta bloqueada.', 403)];
  return [u, null];
}
export const temPeriodo = (u, per) => u.admin || u.periodos.some((p) => p.periodo === per);

const imagens = (texto) => [...texto.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((m) => m[1]);
const idDaFoto = (url) => /^\/api\/fotos\/([a-f0-9]{32})$/.exec(url)?.[1];
const fotosDaCarta = (c) => [...new Set(imagens(c.f + '\n' + c.v).map(idDaFoto))];

const fotoDaPessoa = (env, usuarioId, id) =>
  env.DB.prepare('SELECT chave, tipo FROM fotos WHERE usuario_id = ? AND id = ?').bind(usuarioId, id).first();
const fotoDoSite = (env, id) => env.DB.prepare('SELECT chave, tipo FROM comunidade_fotos WHERE id = ? LIMIT 1').bind(id).first();

// POST /api/comunidade  {id, mat, f, v, cloze, aula?}
export async function compartilhar(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  let c;
  try { c = await req.json(); } catch { return erro('JSON inválido.', 400); }
  const { id, mat, f, v = '', cloze } = c || {};
  if (typeof id !== 'string' || !id || id.length > 80 || typeof mat !== 'string' || !/^[a-z0-9]+$/.test(mat)
    || typeof f !== 'string' || !f.trim() || typeof v !== 'string' || f.length > MAX_TEXTO || v.length > MAX_TEXTO) {
    return erro('Carta inválida.', 400);
  }
  // Aula estranha não derruba a carta: ela só fica sem aula.
  const aula = typeof c.aula === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(c.aula) ? c.aula : '';
  const per = (await lerMapa(env)).arquivos?.[`_tema/flash/${mat}.txt`];
  if (!Number.isInteger(per)) return erro('Matéria desconhecida.', 400);
  if (!temPeriodo(u, per)) return erro('Sem acesso a este período.', 403);
  const urls = [...new Set(imagens(f + '\n' + v))];
  if (urls.length > MAX_FOTOS) return erro(`Cada carta compartilhada leva até ${MAX_FOTOS} fotos.`, 400);
  // Só fotos enviadas por aqui: nada de imagem de outro site na tela da turma.
  for (const url of urls) {
    const foto = idDaFoto(url);
    if (!foto || !(await fotoDaPessoa(env, u.id, foto) || await fotoDoSite(env, foto))) {
      return erro('Só dá para compartilhar fotos enviadas por você.', 400);
    }
  }
  const { n } = await env.DB.prepare("SELECT count(*) AS n FROM comunidade WHERE autor_id = ? AND estado = 'pendente'").bind(u.id).first();
  if (n >= MAX_PENDENTES) return erro('Você tem muitas cartas esperando aprovação.', 429);
  await env.DB.prepare(
    'INSERT OR IGNORE INTO comunidade (autor_id, carta_id, per, mat, f, v, cloze, aula) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(u.id, id, per, mat, f, v, cloze ? 1 : 0, aula).run();
  return json({ ok: true }, 201);
}

// DELETE /api/comunidade/<id da carta>: quem excluiu a carta antes da aprovação sai da fila.
export async function retirar(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  const carta = decodeURIComponent(new URL(req.url).pathname.slice('/api/comunidade/'.length));
  await env.DB.prepare("DELETE FROM comunidade WHERE autor_id = ? AND carta_id = ? AND estado != 'aprovada'").bind(u.id, carta).run();
  return json({ ok: true });
}

// GET /api/comunidade?per=4: as cartas aprovadas do período, sem dizer de quem são.
export async function lerComunidade(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  const per = Number(new URL(req.url).searchParams.get('per'));
  if (!temPeriodo(u, per)) return erro('Sem acesso a este período.', 403);
  const { results } = await env.DB.prepare(
    "SELECT id, autor_id, carta_id, mat, f, v, cloze, aula FROM comunidade WHERE estado = 'aprovada' AND per = ? ORDER BY id").bind(per).all();
  return json({
    cartas: results.map((c) => ({
      id: 't' + c.id, mat: c.mat, f: c.f, v: c.v, cloze: !!c.cloze,
      ...(c.aula ? { aula: c.aula } : {}),
      ...(c.autor_id === u.id ? { meu: c.carta_id } : {}),
    })),
  });
}

// Aprovar passa as fotos da conta do autor para o site. Devolve false se alguma não existe mais.
async function aprovar(env, c) {
  const stmts = [];
  for (const id of fotosDaCarta(c)) {
    const minha = await fotoDaPessoa(env, c.autor_id, id);
    const foto = minha || await fotoDoSite(env, id);
    if (!foto) return false;
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO comunidade_fotos (id, per, chave, tipo) VALUES (?, ?, ?, ?)')
      .bind(id, c.per, foto.chave, foto.tipo));
    if (minha) stmts.push(env.DB.prepare('DELETE FROM fotos WHERE usuario_id = ? AND id = ?').bind(c.autor_id, id));
  }
  stmts.push(env.DB.prepare("UPDATE comunidade SET estado = 'aprovada' WHERE id = ?").bind(c.id));
  await env.DB.batch(stmts);
  return true;
}

// Tirar da turma devolve as fotos ao autor, e os outros deixam de ver. A que outra carta aprovada
// ainda usa continua no site.
async function tirar(env, c) {
  const stmts = [];
  for (const id of fotosDaCarta(c)) {
    const emUso = await env.DB.prepare(
      "SELECT 1 FROM comunidade WHERE estado = 'aprovada' AND per = ? AND id != ? AND instr(f || v, ?) > 0 LIMIT 1")
      .bind(c.per, c.id, id).first();
    const foto = !emUso && await env.DB.prepare('SELECT chave, tipo FROM comunidade_fotos WHERE id = ? AND per = ?')
      .bind(id, c.per).first();
    if (!foto) continue;
    if (c.autor_id) {
      const bytes = (await env.MIDIA?.head(foto.chave))?.size || 0;
      stmts.push(env.DB.prepare('INSERT OR IGNORE INTO fotos (usuario_id, id, chave, tipo, bytes) VALUES (?, ?, ?, ?, ?)')
        .bind(c.autor_id, id, foto.chave, foto.tipo, bytes));
    }
    stmts.push(env.DB.prepare('DELETE FROM comunidade_fotos WHERE id = ? AND per = ?').bind(id, c.per));
  }
  stmts.push(env.DB.prepare("UPDATE comunidade SET estado = 'recusada' WHERE id = ?").bind(c.id));
  await env.DB.batch(stmts);
}

// GET /api/admin/cartas?estado=pendente|aprovada  e  POST {acao: 'aprovar'|'recusar', ids}
export async function moderar(req, env) {
  if (req.method === 'GET') {
    const estado = new URL(req.url).searchParams.get('estado') === 'aprovada' ? 'aprovada' : 'pendente';
    const { results } = await env.DB.prepare(
      `SELECT c.id, c.per, c.mat, c.f, c.v, c.cloze, u.nome AS autor FROM comunidade c
       LEFT JOIN usuarios u ON u.id = c.autor_id WHERE c.estado = ?
       ORDER BY c.id ${estado === 'aprovada' ? 'DESC' : 'ASC'} LIMIT ${MAX_LOTE}`).bind(estado).all();
    const { n } = await env.DB.prepare('SELECT count(*) AS n FROM comunidade WHERE estado = ?').bind(estado).first();
    return json({ cartas: results.map((c) => ({ ...c, cloze: !!c.cloze })), total: n });
  }
  let corpo;
  try { corpo = await req.json(); } catch { return erro('JSON inválido.', 400); }
  const { acao, ids } = corpo || {};
  if (!['aprovar', 'recusar'].includes(acao) || !Array.isArray(ids) || !ids.length || ids.length > MAX_LOTE
    || !ids.every(Number.isInteger)) return erro('Pedido inválido.', 400);
  let aprovadas = 0, recusadas = 0, semFoto = 0, gasto = 0, feitas = 0;
  for (const id of ids) {
    if (gasto > ORCAMENTO) break;
    feitas++;
    const c = await env.DB.prepare('SELECT id, autor_id, per, f, v, estado FROM comunidade WHERE id = ?').bind(id).first();
    gasto += 2;
    if (!c) continue;
    gasto += 4 * fotosDaCarta(c).length;
    if (acao === 'aprovar') {
      if (c.estado !== 'pendente') continue;
      if (await aprovar(env, c)) { aprovadas++; continue; }
      semFoto++;
    }
    if (c.estado === 'aprovada') await tirar(env, c);
    else await env.DB.prepare("UPDATE comunidade SET estado = 'recusada' WHERE id = ?").bind(id).run();
    if (acao === 'recusar') recusadas++;
  }
  return json({ ok: true, aprovadas, recusadas, semFoto, faltam: ids.slice(feitas) });
}
