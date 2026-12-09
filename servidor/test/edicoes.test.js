import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';
import { _limparCache } from '../src/edicoes.js';

const MAPA = { periodos: [4, 5], publico: ['index.html'], pastas: { 'Micro/': 4, 'Cinco/': 5 } };
const ESTATICO = { 'Micro/m.html': { t: [{ id: 'velho', r: 'antigo' }], b: [] } };
const ENV = {
  ...env,
  ASSETS: {
    fetch: async (u) => {
      const p = new URL(typeof u === 'string' ? u : u.url).pathname;
      if (p === '/_tema/edicoes.json') return new Response(JSON.stringify(ESTATICO));
      return new Response(JSON.stringify(MAPA));
    },
  },
};
const ORIGEM = 'https://site.test';

async function chamar(caminho, { metodo = 'GET', corpo, cookie, bruto, tipo, origem = ORIGEM } = {}) {
  const h = { origin: origem };
  if (corpo !== undefined) h['content-type'] = 'application/json';
  if (tipo) h['content-type'] = tipo;
  if (cookie) h.cookie = cookie;
  const body = bruto !== undefined ? bruto : corpo === undefined ? undefined : JSON.stringify(corpo);
  return worker.fetch(new Request(ORIGEM + caminho, { method: metodo, headers: h, body }), ENV, { waitUntil() {} });
}
const sessaoDe = (res) => res.headers.getSetCookie().find((x) => x.startsWith('vg_sessao=')).split(';')[0];
async function cadastrar(nome, email) {
  return sessaoDe(await chamar('/api/cadastro', {
    metodo: 'POST', corpo: { nome, email, whatsapp: '31', senha: 'segredo123', periodos: [4] } }));
}

let adm, aluno;
beforeEach(async () => {
  _limparCache();
  for (const t of ['usuarios', 'sessoes', 'pedidos', 'tentativas', 'acessos', 'semestres', 'edicoes']) {
    await env.DB.prepare(`DELETE FROM ${t}`).run();
  }
  adm = await cadastrar('Admin', 'adm@x.com');
  await env.DB.prepare('UPDATE usuarios SET admin = 1 WHERE email = ?').bind('adm@x.com').run();
  aluno = await cadastrar('Ana', 'ana@x.com');
  const id = (await env.DB.prepare('SELECT id FROM usuarios WHERE email = ?').bind('ana@x.com').first()).id;
  await env.DB.prepare("INSERT INTO semestres (id, nome, inicio, fim) VALUES (1, 's', '2020-01-01', '2999-12-31')").run();
  await env.DB.prepare('INSERT INTO acessos (usuario_id, periodo, semestre_id) VALUES (?, 4, 1)').bind(id).run();
});

const gravar = (corpo, cookie = adm) => chamar('/api/admin/edicoes', { metodo: 'POST', corpo, cookie });
const ler = async (p, cookie = aluno) => chamar('/api/edicoes?p=' + encodeURIComponent(p), { cookie });
const op = (id, extra = {}) => ({ k: 't', item: { id, r: 'novo ' + id }, ...extra });

describe('edições da caneta', () => {
  it('sem linha no D1, lê o _tema/edicoes.json estático', async () => {
    const r = await ler('Micro/m.html');
    expect(r.status).toBe(200);
    expect((await r.json()).dados.t).toEqual([{ id: 'velho', r: 'antigo' }]);
  });

  it('admin grava: parte do estático, troca pelo id, apaga, e o aluno vê', async () => {
    expect((await gravar({ p: 'Micro/m.html', ops: [op('a')] })).status).toBe(200);
    let d = (await (await ler('Micro/m.html')).json()).dados;
    expect(d.t.map((x) => x.id)).toEqual(['velho', 'a']);
    await gravar({ p: 'Micro/m.html', ops: [op('a', { item: { id: 'a', r: 'trocado' } }), { k: 't', del: true, item: { id: 'velho' } }] });
    d = (await (await ler('Micro/m.html')).json()).dados;
    expect(d.t).toEqual([{ id: 'a', r: 'trocado' }]);
  });

  it('apagar tudo fica gravado e vence o estático', async () => {
    await gravar({ p: 'Micro/m.html', ops: [{ k: 't', del: true, item: { id: 'velho' } }] });
    expect((await (await ler('Micro/m.html')).json()).dados.t).toEqual([]);
  });

  it('aluno, visitante e cookie vg_admin falso não gravam', async () => {
    expect((await gravar({ p: 'Micro/m.html', ops: [op('x')] }, aluno)).status).toBe(403);
    expect((await gravar({ p: 'Micro/m.html', ops: [op('x')] }, 'vg_admin=1')).status).toBe(401);
    expect((await gravar({ p: 'Micro/m.html', ops: [op('x')] }, `${aluno}; vg_admin=1`)).status).toBe(403);
    const r = await env.DB.prepare('SELECT count(*) AS n FROM edicoes').first();
    expect(r.n).toBe(0);
  });

  it('gravação de outra origem é recusada', async () => {
    const r = await chamar('/api/admin/edicoes', { metodo: 'POST', corpo: { p: 'Micro/m.html', ops: [op('x')] }, cookie: adm, origem: 'https://mal.test' });
    expect(r.status).toBe(403);
  });

  it('leitura respeita o acesso da página', async () => {
    expect((await ler('Micro/m.html', null)).status).toBe(401);
    expect((await ler('Cinco/c.html')).status).toBe(403);
    expect((await ler('nao-mapeada/x.html')).status).toBe(403);
    expect((await ler('index.html', null)).status).toBe(200);
  });

  it('recusa página ou edições inválidas', async () => {
    expect((await gravar({ p: '../x.html', ops: [op('a')] })).status).toBe(400);
    expect((await gravar({ p: 'Micro/m.css', ops: [op('a')] })).status).toBe(400);
    expect((await gravar({ p: 'Micro/m.html', ops: [] })).status).toBe(400);
    expect((await gravar({ p: 'Micro/m.html', ops: [{ k: 'z', item: { id: 'a' } }] })).status).toBe(400);
    expect((await gravar({ p: 'Micro/m.html', ops: [{ k: 't', item: {} }] })).status).toBe(400);
  });

  it('imagem: admin sobe WebP no R2 e conta ativa lê', async () => {
    const webp = new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 32]);
    expect((await chamar('/api/admin/edicoes/img', { metodo: 'POST', bruto: webp, tipo: 'image/webp', cookie: aluno })).status).toBe(403);
    expect((await chamar('/api/admin/edicoes/img', { metodo: 'POST', bruto: new Uint8Array([1, 2, 3]), tipo: 'image/webp', cookie: adm })).status).toBe(415);
    const r = await chamar('/api/admin/edicoes/img', { metodo: 'POST', bruto: webp, tipo: 'image/webp', cookie: adm });
    expect(r.status).toBe(201);
    const { url } = await r.json();
    expect(url).toMatch(/^\/api\/edicoes\/img\/[a-f0-9]{24}\.webp$/);
    const g = await chamar(url, { cookie: aluno });
    expect(g.status).toBe(200);
    expect(new Uint8Array(await g.arrayBuffer())).toEqual(webp);
    expect((await chamar(url)).status).toBe(401);
    expect((await chamar('/api/edicoes/img/../x.webp', { cookie: aluno })).status).toBe(404);
  });
});
