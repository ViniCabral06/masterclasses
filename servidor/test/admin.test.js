import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import worker from '../src/index.js';
import { relogio, semestreAlvo } from '../src/admin.js';

const MAPA = { periodos: [4, 5], publico: ['index.html'] };
const ENV = { ...env, ASSETS: { fetch: async () => new Response(JSON.stringify(MAPA)) } };
const ORIGEM = 'https://site.test';
const relogioReal = relogio.agora;

async function chamar(caminho, { metodo = 'GET', corpo, cookie } = {}) {
  const h = { origin: ORIGEM };
  if (corpo !== undefined) h['content-type'] = 'application/json';
  if (cookie) h.cookie = cookie;
  return worker.fetch(new Request(ORIGEM + caminho, {
    method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }), ENV, {});
}
const sessaoDe = (res) => res.headers.getSetCookie().find((x) => x.startsWith('vg_sessao=')).split(';')[0];

async function cadastrar(nome, email) {
  const r = await chamar('/api/cadastro', {
    metodo: 'POST', corpo: { nome, email, whatsapp: '31', senha: 'segredo123', periodos: [4] } });
  return sessaoDe(r);
}
const idDe = async (email) => (await env.DB.prepare('SELECT id FROM usuarios WHERE email = ?').bind(email).first()).id;

let adm, aluno, alunoId;
const j = async (caminho, op) => (await chamar(caminho, { cookie: adm, ...op }));

beforeEach(async () => {
  for (const t of ['usuarios', 'sessoes', 'pedidos', 'tentativas', 'acessos', 'config', 'semestres', 'uso']) {
    await env.DB.prepare(`DELETE FROM ${t}`).run();
  }
  relogio.agora = () => new Date('2027-01-15T15:00:00Z');
  adm = await cadastrar('Admin', 'adm@x.com');
  await env.DB.prepare('UPDATE usuarios SET admin = 1 WHERE email = ?').bind('adm@x.com').run();
  aluno = await cadastrar('Ana', 'ana@x.com');
  alunoId = await idDe('ana@x.com');
});
afterEach(() => { relogio.agora = relogioReal; });

const SEM = { nome: '2027/1', inicio: '2027-02-01', fim: '2027-07-10' };
const criarSem = async (s = SEM) => (await (await j('/api/admin/semestres', { metodo: 'POST', corpo: s })).json()).id;
const pedidoDoAluno = async () => (await env.DB.prepare('SELECT id FROM pedidos WHERE usuario_id = ?').bind(alunoId).first()).id;
const euAluno = async () => (await (await chamar('/api/eu', { cookie: aluno })).json());

describe('semestreAlvo', () => {
  const l = [{ id: 1, inicio: '2026-08-01', fim: '2026-12-20' }, { id: 2, inicio: '2027-02-01', fim: '2027-07-10' }];
  it('atual, próximo ou nulo', () => {
    expect(semestreAlvo(l, '2026-09-01').id).toBe(1);
    expect(semestreAlvo(l, '2027-01-15').id).toBe(2);
    expect(semestreAlvo(l, '2027-08-01')).toBeNull();
  });
});

describe('admin', () => {
  it('401 sem sessão e 403 para não admin', async () => {
    expect((await chamar('/api/admin/resumo')).status).toBe(401);
    expect((await chamar('/api/admin/resumo', { cookie: aluno })).status).toBe(403);
  });

  it('resumo', async () => {
    await env.DB.prepare('INSERT INTO uso VALUES (?, 42)').bind('2027-01-15').run();
    const r = await (await j('/api/admin/resumo')).json();
    expect(r).toEqual({ pendentes: 2, cartas: 0, usoHoje: 42, limiteDia: 100000 });
  });

  it('liberar sem semestre dá 409 e o pedido segue pendente', async () => {
    const r = await j(`/api/admin/pedidos/${await pedidoDoAluno()}/liberar`, { metodo: 'POST' });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toBe('Cadastre o semestre no Calendário antes de liberar.');
    const l = await (await j('/api/admin/pedidos?estado=pendente')).json();
    expect(l.find((p) => p.email === 'ana@x.com')).toMatchObject({ nome: 'Ana', whatsapp: '31', periodos: [4], tipo: 'compra' });
  });

  it('liberar no próximo semestre mostra o acesso no /api/eu; segunda vez 409; id inexistente 404', async () => {
    await criarSem();
    const id = await pedidoDoAluno();
    expect((await j(`/api/admin/pedidos/${id}/liberar`, { metodo: 'POST' })).status).toBe(200);
    expect((await euAluno()).periodos).toEqual([{ periodo: 4, ate: '2027-07-10' }]);
    const p = await env.DB.prepare('SELECT estado, decidido, decidido_por FROM pedidos WHERE id = ?').bind(id).first();
    expect(p.estado).toBe('liberado');
    expect(p.decidido).toBeTruthy();
    expect(p.decidido_por).toBe(await idDe('adm@x.com'));
    const r = await j(`/api/admin/pedidos/${id}/liberar`, { metodo: 'POST' });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toBe('Este pedido já foi decidido.');
    expect((await j('/api/admin/pedidos/9999/liberar', { metodo: 'POST' })).status).toBe(404);
  });

  it('recusar marca recusado', async () => {
    const id = await pedidoDoAluno();
    expect((await j(`/api/admin/pedidos/${id}/recusar`, { metodo: 'POST' })).status).toBe(200);
    expect((await euAluno()).pedidos[0].estado).toBe('recusado');
  });

  it('editar o fim do semestre muda o ate sem tocar no acesso', async () => {
    const sid = await criarSem();
    await j(`/api/admin/pedidos/${await pedidoDoAluno()}/liberar`, { metodo: 'POST' });
    const r = await j(`/api/admin/semestres/${sid}`, { metodo: 'PUT', corpo: { ...SEM, fim: '2027-07-20' } });
    expect(r.status).toBe(200);
    expect((await euAluno()).periodos).toEqual([{ periodo: 4, ate: '2027-07-20' }]);
    const n = await env.DB.prepare('SELECT count(*) AS n FROM acessos').first();
    expect(n.n).toBe(1);
  });

  it('ate_override vence o fim do semestre; PUT muda; DELETE tira', async () => {
    const sid = await criarSem();
    const base = `/api/admin/alunos/${alunoId}/acessos`;
    let r = await j(base, { metodo: 'POST', corpo: { periodo: 4, cortesia: true, ate_override: '2027-08-01' } });
    expect(r.status).toBe(201);
    expect((await euAluno()).periodos).toEqual([{ periodo: 4, ate: '2027-08-01' }]);
    r = await j(base, { metodo: 'PUT', corpo: { periodo: 4, semestre_id: sid, ate_override: '2027-09-01' } });
    expect(r.status).toBe(200);
    expect((await euAluno()).periodos).toEqual([{ periodo: 4, ate: '2027-09-01' }]);
    const lista = await (await j('/api/admin/alunos?busca=ana')).json();
    expect(lista).toHaveLength(1);
    expect(lista[0].periodos[0]).toMatchObject({ periodo: 4, ate: '2027-09-01', cortesia: true });
    r = await j(base, { metodo: 'DELETE', corpo: { periodo: 4, semestre_id: sid } });
    expect(r.status).toBe(200);
    expect((await euAluno()).periodos).toEqual([]);
  });

  it('valida entradas', async () => {
    await criarSem();
    const base = `/api/admin/alunos/${alunoId}/acessos`;
    expect((await j(base, { metodo: 'POST', corpo: { periodo: 9 } })).status).toBe(400);
    expect((await j(base, { metodo: 'POST', corpo: { periodo: 4, ate_override: '2027-02-30' } })).status).toBe(400);
    for (const s of [{ ...SEM, nome: 'x', inicio: '2027-7-1' }, { ...SEM, nome: 'y', inicio: '2027-08-01' },
      { ...SEM, nome: 'z', fim: '2027-13-01' }]) {
      expect((await j('/api/admin/semestres', { metodo: 'POST', corpo: s })).status).toBe(400);
    }
    expect((await j('/api/admin/semestres', { metodo: 'POST', corpo: SEM })).status).toBe(409);
  });

  it('senha gerada tem 10 caracteres do alfabeto, entra no login e derruba a sessão', async () => {
    const r = await j(`/api/admin/alunos/${alunoId}/senha`, { metodo: 'POST' });
    const { senha } = await r.json();
    expect(senha).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{10}$/);
    expect((await chamar('/api/eu', { cookie: aluno })).status).toBe(401);
    const e = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@x.com', senha } });
    expect(e.status).toBe(200);
  });

  it('bloquear derruba a sessão do aluno; desbloquear libera a entrada', async () => {
    expect((await chamar('/api/eu', { cookie: aluno })).status).toBe(200);
    expect((await j(`/api/admin/alunos/${alunoId}/bloquear`, { metodo: 'POST', corpo: { bloqueado: true } })).status).toBe(200);
    expect((await chamar('/api/eu', { cookie: aluno })).status).toBe(401);
    await j(`/api/admin/alunos/${alunoId}/bloquear`, { metodo: 'POST', corpo: { bloqueado: false } });
    const e = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@x.com', senha: 'segredo123' } });
    expect(e.status).toBe(200);
  });

  it('não bloqueia a si mesmo nem outro administrador', async () => {
    const admId = await idDe('adm@x.com');
    let r = await j(`/api/admin/alunos/${admId}/bloquear`, { metodo: 'POST', corpo: { bloqueado: true } });
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toBe('Não é possível bloquear um administrador.');
    await env.DB.prepare('UPDATE usuarios SET admin = 1 WHERE id = ?').bind(alunoId).run();
    r = await j(`/api/admin/alunos/${alunoId}/bloquear`, { metodo: 'POST', corpo: { bloqueado: true } });
    expect(r.status).toBe(400);
    const b = await env.DB.prepare('SELECT count(*) AS n FROM usuarios WHERE bloqueado = 1').first();
    expect(b.n).toBe(0);
  });

  it('POST de acesso que já existe só muda os campos enviados', async () => {
    const sid = await criarSem();
    const base = `/api/admin/alunos/${alunoId}/acessos`;
    await j(base, { metodo: 'POST', corpo: { periodo: 4, semestre_id: sid, cortesia: true, ate_override: '2027-08-01' } });
    const r = await j(base, { metodo: 'POST', corpo: { periodo: 4, semestre_id: sid } });
    expect(r.status).toBe(201);
    let a = await env.DB.prepare('SELECT ate_override, cortesia FROM acessos').first();
    expect(a).toEqual({ ate_override: '2027-08-01', cortesia: 1 });
    await j(base, { metodo: 'POST', corpo: { periodo: 4, semestre_id: sid, cortesia: false } });
    a = await env.DB.prepare('SELECT ate_override, cortesia FROM acessos').first();
    expect(a).toEqual({ ate_override: '2027-08-01', cortesia: 0 });
  });

  it('config: grava e lê', async () => {
    let r = await j('/api/admin/config', { metodo: 'PUT', corpo: { pix: 'chave', whatsapp: '319', precos: { 4: 50, 5: 60.5 } } });
    expect(r.status).toBe(200);
    expect(await (await j('/api/admin/config')).json()).toEqual({ pix: 'chave', whatsapp: '319', precos: { 4: 50, 5: 60.5 } });
    r = await j('/api/admin/config', { metodo: 'PUT', corpo: { precos: { 9: 10 } } });
    expect(r.status).toBe(400);
    r = await j('/api/admin/config', { metodo: 'PUT', corpo: { precos: { 4: -1 } } });
    expect(r.status).toBe(400);
  });
});
