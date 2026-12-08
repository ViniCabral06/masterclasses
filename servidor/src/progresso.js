// Progresso na conta: cópia do localStorage de cada pessoa, chave por chave, vence o ts maior.
// O batch do D1 é uma transação: o seq (max+1) cresce sem repetir mesmo com lotes simultâneos.
import { json, usuarioDaSessao } from './contas.js';

const MAX_CORPO = 1_800_000;
const MAX_CHAVES = 2000;
const erro = (msg, status) => json({ erro: msg }, status);

async function quem(req, env) {
  const u = await usuarioDaSessao(req, env);
  if (!u) return [null, erro('Entre na sua conta.', 401)];
  if (u.bloqueado) return [null, erro('Conta bloqueada.', 403)];
  return [u, null];
}

export async function lerProgresso(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  const desde = Number(new URL(req.url).searchParams.get('desde')) || 0;
  const { results } = await env.DB.prepare(
    'SELECT chave, valor, ts, seq FROM progresso WHERE usuario_id = ? AND seq > ? ORDER BY seq').bind(u.id, desde).all();
  // agora = cursor (seq do servidor), não o relógio: escrita com ts antigo também chega.
  const itens = {};
  let agora = desde;
  for (const r of results) { itens[r.chave] = [r.valor, r.ts]; if (r.seq > agora) agora = r.seq; }
  return json({ agora, itens });
}

function itensValidos(itens) {
  if (!itens || typeof itens !== 'object' || Array.isArray(itens)) return null;
  const lista = Object.entries(itens);
  if (lista.length > MAX_CHAVES) return null;
  for (const [k, v] of lista) {
    if (k.length > 200 || !Array.isArray(v) || v.length !== 2) return null;
    if (!(typeof v[0] === 'string' || v[0] === null) || !Number.isSafeInteger(v[1])) return null;
  }
  return lista;
}

export async function gravarProgresso(req, env) {
  const [u, falha] = await quem(req, env);
  if (falha) return falha;
  // Tamanho conferido antes de ler o JSON: pelo cabeçalho e pelo texto de fato.
  if (Number(req.headers.get('content-length')) > MAX_CORPO) return erro('Grande demais.', 413);
  const texto = await req.text();
  if (new TextEncoder().encode(texto).length > MAX_CORPO) return erro('Grande demais.', 413);
  let corpo;
  try { corpo = JSON.parse(texto); } catch { return erro('JSON inválido.', 400); }
  const lista = itensValidos(corpo && corpo.itens);
  if (!lista) return erro('Itens inválidos.', 400);
  if (lista.length) {
    const sql = env.DB.prepare(
      `INSERT INTO progresso (usuario_id, chave, valor, ts, seq)
       VALUES (?, ?, ?, ?, (SELECT coalesce(max(seq), 0) + 1 FROM progresso))
       ON CONFLICT(usuario_id, chave) DO UPDATE SET valor = excluded.valor, ts = excluded.ts, seq = excluded.seq
       WHERE excluded.ts > progresso.ts`);
    await env.DB.batch(lista.map(([k, [v, ts]]) => sql.bind(u.id, k, v, ts)));
  }
  return json({ ok: true });
}
