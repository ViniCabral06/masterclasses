// Admin: pedidos, alunos, acessos, calendário de semestres e configuração.
import { json, usuarioDaSessao, hashSenha } from './contas.js';
import { lerMapa } from './acesso.js';
import { gravarEdicoes, subirImagem } from './edicoes.js';
import { moderar } from './comunidade.js';

const LIMITE_DIA = 100000;
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
const MSG_CALENDARIO = 'Cadastre o semestre no Calendário antes de liberar.';

const erro = (msg, status) => json({ erro: msg }, status);

// Relógio injetável nos testes: troque `relogio.agora` por uma função que devolve Date.
export const relogio = { agora: () => new Date() };

// Data de hoje em Brasília (UTC−3) como 'AAAA-MM-DD'.
export function hojeBrasilia() {
  return new Date(relogio.agora().getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

// Semestre em que se libera: o atual (inicio <= hoje <= fim) ou, se não houver, o próximo a começar.
export function semestreAlvo(semestres, hojeISO) {
  const atual = semestres.filter((s) => s.inicio <= hojeISO && hojeISO <= s.fim)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  if (atual) return atual;
  return semestres.filter((s) => s.inicio > hojeISO)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null;
}

function dataValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Senha de 10 caracteres, sorteio sem viés de módulo (rejeição).
export function gerarSenha() {
  const limite = 256 - (256 % ALFABETO.length);
  let s = '';
  while (s.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < limite && s.length < 10) s += ALFABETO[b % ALFABETO.length];
    }
  }
  return s;
}

async function lerCorpo(req) {
  try { return await req.json(); } catch { return null; }
}

async function todosSemestres(env) {
  const { results } = await env.DB.prepare('SELECT id, nome, inicio, fim FROM semestres ORDER BY inicio').all();
  return results;
}

const idDe = (s) => (/^\d+$/.test(s) ? Number(s) : null);

async function resumo(env) {
  const p = await env.DB.prepare("SELECT count(*) AS n FROM pedidos WHERE estado = 'pendente'").first();
  const u = await env.DB.prepare('SELECT chamadas FROM uso WHERE dia = ?').bind(hojeBrasilia()).first();
  const c = await env.DB.prepare("SELECT count(*) AS n FROM comunidade WHERE estado = 'pendente'").first();
  return json({ pendentes: p.n, cartas: c.n, usoHoje: u ? u.chamadas : 0, limiteDia: LIMITE_DIA });
}

async function listarPedidos(env, url) {
  const estado = url.searchParams.get('estado');
  const base = `SELECT p.id, p.periodos, p.tipo, p.estado, p.criado, p.decidido, p.usuario_id,
      u.nome, u.email, u.whatsapp FROM pedidos p JOIN usuarios u ON u.id = p.usuario_id`;
  const q = estado
    ? env.DB.prepare(base + ' WHERE p.estado = ? ORDER BY p.id').bind(estado)
    : env.DB.prepare(base + ' ORDER BY p.id');
  const { results } = await q.all();
  return json(results.map((p) => ({ ...p, periodos: JSON.parse(p.periodos) })));
}

async function liberar(env, admin, id) {
  const ped = await env.DB.prepare('SELECT id, usuario_id, periodos, estado FROM pedidos WHERE id = ?').bind(id).first();
  if (!ped) return erro('Pedido não encontrado.', 404);
  if (ped.estado !== 'pendente') return erro('Este pedido já foi decidido.', 409);
  const alvo = semestreAlvo(await todosSemestres(env), hojeBrasilia());
  if (!alvo) return erro(MSG_CALENDARIO, 409);
  const stmts = JSON.parse(ped.periodos).map((per) =>
    env.DB.prepare('INSERT OR IGNORE INTO acessos (usuario_id, periodo, semestre_id) VALUES (?, ?, ?)')
      .bind(ped.usuario_id, per, alvo.id));
  stmts.push(env.DB.prepare(
    "UPDATE pedidos SET estado = 'liberado', decidido = ?, decidido_por = ? WHERE id = ? AND estado = 'pendente'")
    .bind(new Date().toISOString(), admin.id, id));
  await env.DB.batch(stmts);
  return json({ ok: true, semestre: alvo.nome });
}

async function recusar(env, admin, id) {
  const ped = await env.DB.prepare('SELECT estado FROM pedidos WHERE id = ?').bind(id).first();
  if (!ped) return erro('Pedido não encontrado.', 404);
  if (ped.estado !== 'pendente') return erro('Este pedido já foi decidido.', 409);
  await env.DB.prepare("UPDATE pedidos SET estado = 'recusado', decidido = ?, decidido_por = ? WHERE id = ? AND estado = 'pendente'")
    .bind(new Date().toISOString(), admin.id, id).run();
  return json({ ok: true });
}

async function listarAlunos(env, url) {
  const busca = (url.searchParams.get('busca') || '').trim();
  const like = `%${busca.replace(/[\\%_]/g, '\\$&')}%`;
  const { results: us } = await env.DB.prepare(
    `SELECT id, nome, email, whatsapp, admin, bloqueado, criado FROM usuarios
     WHERE nome LIKE ?1 ESCAPE '\\' OR email LIKE ?1 ESCAPE '\\' ORDER BY nome LIMIT 200`).bind(like).all();
  const { results: ac } = await env.DB.prepare(
    `SELECT a.usuario_id, a.periodo, a.semestre_id, a.ate_override, a.cortesia, s.nome AS semestre,
       coalesce(a.ate_override, s.fim) AS ate FROM acessos a JOIN semestres s ON s.id = a.semestre_id
     ORDER BY a.periodo`).all();
  return json(us.map((u) => ({
    ...u, admin: !!u.admin, bloqueado: !!u.bloqueado,
    periodos: ac.filter((a) => a.usuario_id === u.id).map(({ usuario_id, ...r }) => ({ ...r, cortesia: !!r.cortesia })),
  })));
}

async function alunoExiste(env, id) {
  return !!(await env.DB.prepare('SELECT 1 FROM usuarios WHERE id = ?').bind(id).first());
}

async function validarPeriodo(env, periodo) {
  const mapa = await lerMapa(env);
  return Number.isInteger(periodo) && (mapa.periodos || []).includes(periodo);
}

async function acessos(req, env, id) {
  const c = await lerCorpo(req);
  if (!c) return erro('Pedido inválido.', 400);
  if (!(await alunoExiste(env, id))) return erro('Aluno não encontrado.', 404);
  if (!(await validarPeriodo(env, c.periodo))) return erro('Período inválido.', 400);
  const temOverride = c.ate_override !== undefined && c.ate_override !== null;
  if (temOverride && !dataValida(c.ate_override)) return erro('Data inválida. Use AAAA-MM-DD.', 400);
  let semId = c.semestre_id;
  if (req.method === 'POST' && (semId === undefined || semId === null)) {
    const alvo = semestreAlvo(await todosSemestres(env), hojeBrasilia());
    if (!alvo) return erro(MSG_CALENDARIO, 409);
    semId = alvo.id;
  }
  if (!Number.isInteger(semId)) return erro('Semestre inválido.', 400);
  const sem = await env.DB.prepare('SELECT 1 FROM semestres WHERE id = ?').bind(semId).first();
  if (!sem) return erro('Semestre não encontrado.', 404);

  if (req.method === 'POST') {
    await env.DB.prepare(
      `INSERT INTO acessos (usuario_id, periodo, semestre_id, ate_override, cortesia) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(usuario_id, periodo, semestre_id) DO UPDATE SET
         ate_override = CASE WHEN ? THEN excluded.ate_override ELSE ate_override END,
         cortesia = CASE WHEN ? THEN excluded.cortesia ELSE cortesia END`)
      // Num acesso que já existe, só muda o campo que veio no corpo; o que faltou fica como estava.
      .bind(id, c.periodo, semId, temOverride ? c.ate_override : null, c.cortesia ? 1 : 0,
        'ate_override' in c ? 1 : 0, 'cortesia' in c ? 1 : 0).run();
    return json({ ok: true, semestre_id: semId }, 201);
  }
  if (req.method === 'PUT') {
    const r = await env.DB.prepare('UPDATE acessos SET ate_override = ? WHERE usuario_id = ? AND periodo = ? AND semestre_id = ?')
      .bind(temOverride ? c.ate_override : null, id, c.periodo, semId).run();
    if (!r.meta.changes) return erro('Acesso não encontrado.', 404);
    return json({ ok: true });
  }
  await env.DB.prepare('DELETE FROM acessos WHERE usuario_id = ? AND periodo = ? AND semestre_id = ?')
    .bind(id, c.periodo, semId).run();
  return json({ ok: true });
}

async function bloquear(req, env, admin, id) {
  const c = await lerCorpo(req);
  if (!c || typeof c.bloqueado !== 'boolean') return erro('Informe bloqueado: true ou false.', 400);
  const alvo = await env.DB.prepare('SELECT admin FROM usuarios WHERE id = ?').bind(id).first();
  if (!alvo) return erro('Aluno não encontrado.', 404);
  // Nunca bloquear a si mesmo nem outro administrador (o painel ficaria sem dono).
  if (c.bloqueado && (id === admin.id || alvo.admin)) return erro('Não é possível bloquear um administrador.', 400);
  const stmts = [env.DB.prepare('UPDATE usuarios SET bloqueado = ? WHERE id = ?').bind(c.bloqueado ? 1 : 0, id)];
  if (c.bloqueado) stmts.push(env.DB.prepare('DELETE FROM sessoes WHERE usuario_id = ?').bind(id));
  await env.DB.batch(stmts);
  return json({ ok: true });
}

async function novaSenha(env, id) {
  if (!(await alunoExiste(env, id))) return erro('Aluno não encontrado.', 404);
  const senha = gerarSenha();
  const { hash, sal } = await hashSenha(senha);
  await env.DB.batch([
    env.DB.prepare('UPDATE usuarios SET senha_hash = ?, senha_sal = ? WHERE id = ?').bind(hash, sal, id),
    env.DB.prepare('DELETE FROM sessoes WHERE usuario_id = ?').bind(id),
  ]);
  return json({ senha });
}

function validarSemestre(c) {
  const nome = String((c && c.nome) || '').trim();
  if (!nome) return 'Informe o nome do semestre.';
  if (!dataValida(c.inicio) || !dataValida(c.fim)) return 'Datas inválidas. Use AAAA-MM-DD.';
  if (!(c.inicio < c.fim)) return 'O início precisa ser antes do fim.';
  return null;
}

async function semestres(req, env, id) {
  if (req.method === 'GET') return json(await todosSemestres(env));
  const c = await lerCorpo(req);
  const m = validarSemestre(c);
  if (m) return erro(m, 400);
  const nome = c.nome.trim();
  try {
    if (req.method === 'POST') {
      const r = await env.DB.prepare('INSERT INTO semestres (nome, inicio, fim) VALUES (?, ?, ?) RETURNING id')
        .bind(nome, c.inicio, c.fim).first();
      return json({ ok: true, id: r.id }, 201);
    }
    const r = await env.DB.prepare('UPDATE semestres SET nome = ?, inicio = ?, fim = ? WHERE id = ?')
      .bind(nome, c.inicio, c.fim, id).run();
    if (!r.meta.changes) return erro('Semestre não encontrado.', 404);
    return json({ ok: true });
  } catch (e) {
    if (/UNIQUE/.test(String(e))) return erro('Já existe um semestre com esse nome.', 409);
    throw e;
  }
}

async function config(req, env) {
  if (req.method === 'PUT') {
    const c = await lerCorpo(req);
    if (!c || typeof c !== 'object') return erro('Pedido inválido.', 400);
    const mapa = await lerMapa(env);
    const stmts = [];
    const up = (k, v) => stmts.push(env.DB.prepare(
      'INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').bind(k, v));
    for (const k of ['pix', 'whatsapp']) {
      if (c[k] === undefined) continue;
      if (typeof c[k] !== 'string') return erro(`${k} precisa ser texto.`, 400);
      up(k, c[k]);
    }
    if (c.precos !== undefined) {
      if (!c.precos || typeof c.precos !== 'object') return erro('Preços inválidos.', 400);
      for (const [n, v] of Object.entries(c.precos)) {
        if (!(mapa.periodos || []).includes(Number(n))) return erro('Período inválido.', 400);
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return erro('Preço inválido.', 400);
        up(`preco:${Number(n)}`, String(v));
      }
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true });
  }
  const { results } = await env.DB.prepare(
    "SELECT chave, valor FROM config WHERE chave IN ('pix','whatsapp') OR chave LIKE 'preco:%'").all();
  const out = { pix: '', whatsapp: '', precos: {} };
  for (const { chave, valor } of results) {
    if (chave.startsWith('preco:')) out.precos[chave.slice(6)] = Number(valor);
    else out[chave] = valor;
  }
  return json(out);
}

export async function admin(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return erro('Entre na sua conta.', 401);
  if (!u.admin) return erro('Acesso restrito.', 403);
  const url = new URL(req.url);
  const partes = url.pathname.replace(/^\/api\/admin\//, '').split('/');
  const m = req.method;
  const [r, a, b] = partes;
  const id = a === undefined ? null : idDe(a);

  if (r === 'resumo' && partes.length === 1 && m === 'GET') return resumo(env);
  if (r === 'pedidos') {
    if (partes.length === 1 && m === 'GET') return listarPedidos(env, url);
    if (partes.length === 3 && m === 'POST' && id !== null) {
      if (b === 'liberar') return liberar(env, u, id);
      if (b === 'recusar') return recusar(env, u, id);
    }
  }
  if (r === 'alunos') {
    if (partes.length === 1 && m === 'GET') return listarAlunos(env, url);
    if (partes.length === 3 && id !== null) {
      if (b === 'acessos' && ['POST', 'PUT', 'DELETE'].includes(m)) return acessos(req, env, id);
      if (b === 'bloquear' && m === 'POST') return bloquear(req, env, u, id);
      if (b === 'senha' && m === 'POST') return novaSenha(env, id);
    }
  }
  if (r === 'semestres') {
    if (partes.length === 1 && ['GET', 'POST'].includes(m)) return semestres(req, env, null);
    if (partes.length === 2 && m === 'PUT' && id !== null) return semestres(req, env, id);
  }
  if (r === 'edicoes' && m === 'POST') {
    if (partes.length === 1) return gravarEdicoes(req, env, u);
    if (partes.length === 2 && a === 'img') return subirImagem(req, env);
  }
  if (r === 'config' && partes.length === 1 && ['GET', 'PUT'].includes(m)) return config(req, env);
  if (r === 'cartas' && partes.length === 1 && ['GET', 'POST'].includes(m)) return moderar(req, env);
  return new Response('Não encontrado', { status: 404 });
}
