// Contas e sessões: senhas (PBKDF2), cookies de sessão e as rotas /api de conta.
import { fimDoAcesso, lerMapa } from './acesso.js';

const ITERACOES = 100000;
const DIAS_SESSAO = 30;
const MAX_IDADE = DIAS_SESSAO * 24 * 3600; // 2592000
const MAX_FALHAS = 10;
const BLOQUEIO_MS = 15 * 60 * 1000;
const enc = new TextEncoder();

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');

export function json(dados, status = 200, cabecalhos = {}) {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', ...cabecalhos });
  return new Response(JSON.stringify(dados), { status, headers: h });
}
const erro = (msg, status) => json({ erro: msg }, status);

export async function hashSenha(senha, salB64) {
  const sal = salB64 ? deB64(salB64) : crypto.getRandomValues(new Uint8Array(16));
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITERACOES }, chave, 256);
  return { hash: b64(bits), sal: b64(sal) };
}

// Comparação em tempo constante.
function iguais(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

export async function conferirSenha(senha, hash, sal) {
  const { hash: h } = await hashSenha(senha, sal);
  return iguais(h, hash);
}

const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const normEmail = (e) => String(e || '').trim().toLowerCase();

function lerCookie(req, nome) {
  for (const parte of (req.headers.get('cookie') || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return null;
}

// Escrita só com Origin igual à origem do pedido.
export function exigirOrigem(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return null;
  return req.headers.get('origin') === new URL(req.url).origin ? null : erro('Origem não permitida.', 403);
}

async function abrirSessao(env, usuario) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = hex(bytes);
  const expira = new Date(Date.now() + MAX_IDADE * 1000).toISOString();
  await env.DB.prepare('INSERT INTO sessoes (token_hash, usuario_id, expira) VALUES (?, ?, ?)')
    .bind(await sha256(token), usuario.id, expira).run();
  const h = new Headers();
  h.append('set-cookie', `vg_sessao=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MAX_IDADE}`);
  if (usuario.admin) h.append('set-cookie', `vg_admin=1; Secure; SameSite=Lax; Path=/; Max-Age=${MAX_IDADE}`);
  return h;
}

function comCookies(res, h) {
  for (const c of h.getSetCookie()) res.headers.append('set-cookie', c);
  return res;
}

export async function usuarioDaSessao(req, env) {
  const token = lerCookie(req, 'vg_sessao');
  if (!token) return null;
  const th = await sha256(token);
  const u = await env.DB.prepare(
    `SELECT u.id, u.nome, u.email, u.admin, u.bloqueado, s.expira FROM sessoes s
     JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ?`).bind(th).first();
  if (!u) return null;
  if (new Date(u.expira) <= new Date()) {
    await env.DB.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(th).run();
    return null;
  }
  const { results } = await env.DB.prepare(
    `SELECT a.periodo, coalesce(a.ate_override, s.fim) AS ate FROM acessos a
     JOIN semestres s ON s.id = a.semestre_id WHERE a.usuario_id = ?`).bind(u.id).all();
  const agora = new Date();
  const maior = new Map();
  for (const r of results) {
    if (!(agora < fimDoAcesso(r.ate))) continue;
    if (!maior.has(r.periodo) || r.ate > maior.get(r.periodo)) maior.set(r.periodo, r.ate);
  }
  const periodos = [...maior].sort((a, b) => a[0] - b[0]).map(([periodo, ate]) => ({ periodo, ate }));
  return { id: u.id, nome: u.nome, email: u.email, admin: !!u.admin, bloqueado: !!u.bloqueado, periodos };
}

async function lerCorpo(req) {
  try { return await req.json(); } catch { return null; }
}

function periodosValidos(lista, mapa) {
  return Array.isArray(lista) && lista.length > 0 &&
    lista.every((p) => Number.isInteger(p) && (mapa.periodos || []).includes(p));
}

async function criarPedido(env, usuarioId, periodos, tipo) {
  await env.DB.prepare('INSERT INTO pedidos (usuario_id, periodos, tipo, estado, criado) VALUES (?, ?, ?, ?, ?)')
    .bind(usuarioId, JSON.stringify(periodos), tipo, 'pendente', new Date().toISOString()).run();
}

// Limites de tamanho das entradas (evita gravar ou fazer hash de textos enormes).
const LIMITES = { nome: 200, email: 200, whatsapp: 40, senha: 1024 };
function grandeDemais(c) {
  return Object.entries(LIMITES).some(([k, n]) => c[k] !== undefined && c[k] !== null && String(c[k]).length > n);
}

export async function cadastro(req, env) {
  const c = await lerCorpo(req);
  if (!c) return erro('Pedido inválido.', 400);
  if (grandeDemais(c)) return erro('Algum campo está grande demais.', 400);
  const email = normEmail(c.email);
  const nome = String(c.nome || '').trim();
  if (!nome || !email.includes('@')) return erro('Preencha nome e e-mail.', 400);
  if (typeof c.senha !== 'string' || c.senha.length < 8) return erro('A senha precisa ter pelo menos 8 caracteres.', 400);
  const mapa = await lerMapa(env);
  if (!periodosValidos(c.periodos, mapa)) return erro('Período inválido.', 400);
  if (await env.DB.prepare('SELECT 1 FROM usuarios WHERE email = ?').bind(email).first()) {
    return erro('Este e-mail já tem conta. Entre com ele.', 409);
  }
  const { hash, sal } = await hashSenha(c.senha);
  let id;
  try {
    const r = await env.DB.prepare(
      'INSERT INTO usuarios (email, nome, whatsapp, senha_hash, senha_sal, criado) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(email, nome, String(c.whatsapp || '').trim(), hash, sal, new Date().toISOString()).first();
    id = r.id;
  } catch (e) {
    if (/UNIQUE/.test(String(e))) return erro('Este e-mail já tem conta. Entre com ele.', 409);
    throw e;
  }
  await criarPedido(env, id, c.periodos, 'compra');
  return comCookies(json({ ok: true }, 201), await abrirSessao(env, { id, admin: false }));
}

export async function entrar(req, env) {
  const c = await lerCorpo(req);
  if (!c) return erro('Pedido inválido.', 400);
  if (grandeDemais(c)) return erro('Algum campo está grande demais.', 400);
  const email = normEmail(c.email);
  const agora = Date.now();
  const t = await env.DB.prepare('SELECT n, ate FROM tentativas WHERE email = ?').bind(email).first();
  if (t && t.ate && new Date(t.ate).getTime() > agora) {
    return erro('Muitas tentativas. Tente de novo em 15 minutos.', 429);
  }
  const u = await env.DB.prepare('SELECT id, admin, bloqueado, senha_hash, senha_sal FROM usuarios WHERE email = ?')
    .bind(email).first();
  const ok = u && typeof c.senha === 'string' && (await conferirSenha(c.senha, u.senha_hash, u.senha_sal));
  if (!ok) {
    // Incremento atômico (pedidos paralelos não leem o mesmo n). Bloqueio vencido recomeça a contagem.
    const agoraISO = new Date(agora).toISOString();
    const limite = new Date(agora + BLOQUEIO_MS).toISOString();
    await env.DB.prepare(
      `INSERT INTO tentativas (email, n, ate) VALUES (?1, 1, NULL)
       ON CONFLICT(email) DO UPDATE SET
         n = CASE WHEN ate IS NOT NULL AND ate <= ?2 THEN 1 ELSE n + 1 END,
         ate = CASE WHEN ate IS NOT NULL AND ate <= ?2 THEN NULL
                    WHEN n + 1 >= ?4 THEN coalesce(ate, ?3) ELSE ate END`)
      .bind(email, agoraISO, limite, MAX_FALHAS).run();
    return erro('E-mail ou senha incorretos.', 401);
  }
  await env.DB.prepare('DELETE FROM tentativas WHERE email = ?').bind(email).run();
  if (u.bloqueado) return erro('Sua conta está bloqueada. Fale com a gente no WhatsApp.', 403);
  return comCookies(json({ ok: true }), await abrirSessao(env, { id: u.id, admin: !!u.admin }));
}

export async function sair(req, env) {
  const token = lerCookie(req, 'vg_sessao');
  if (token) await env.DB.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha256(token)).run();
  const res = json({ ok: true });
  res.headers.append('set-cookie', 'vg_sessao=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');
  res.headers.append('set-cookie', 'vg_admin=; Secure; SameSite=Lax; Path=/; Max-Age=0');
  return res;
}

export async function eu(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return erro('Entre na sua conta.', 401);
  const { results: peds } = await env.DB.prepare(
    'SELECT id, periodos, estado, tipo, criado FROM pedidos WHERE usuario_id = ? ORDER BY id').bind(u.id).all();
  const { results: cfg } = await env.DB.prepare(
    "SELECT chave, valor FROM config WHERE chave IN ('pix','whatsapp') OR chave LIKE 'preco:%'").all();
  const config = { pix: '', whatsapp: '', precos: {} };
  for (const { chave, valor } of cfg) {
    if (chave.startsWith('preco:')) config.precos[chave.slice(6)] = Number(valor);
    else config[chave] = valor;
  }
  const mapa = await lerMapa(env);
  return json({
    nome: u.nome, email: u.email, admin: u.admin, periodos: u.periodos,
    pedidos: peds.map((p) => ({ ...p, periodos: JSON.parse(p.periodos) })),
    config, periodosDisponiveis: mapa.periodos || [],
  });
}

export async function pedidos(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return erro('Entre na sua conta.', 401);
  const c = await lerCorpo(req);
  const mapa = await lerMapa(env);
  if (!c || !periodosValidos(c.periodos, mapa)) return erro('Período inválido.', 400);
  const tipo = c.tipo === 'renovacao' ? 'renovacao' : 'compra';
  await criarPedido(env, u.id, c.periodos, tipo);
  return json({ ok: true }, 201);
}
