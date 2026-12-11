import { env } from 'cloudflare:test';
import { it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

const MAPA = { periodos: [4, 5], publico: ['index.html'], arquivos: { '_tema/flash/img.txt': 4, '_tema/flash/to.txt': 5 } };
const ENV = { ...env, ASSETS: { fetch: async () => new Response(JSON.stringify(MAPA)) } };
const ORIGEM = 'https://site.test';

async function chamar(caminho, { metodo = 'GET', corpo, bytes, cookie, origem = ORIGEM, db } = {}) {
  const h = { origin: origem };
  if (corpo !== undefined) h['content-type'] = 'application/json';
  if (bytes) h['content-type'] = 'image/webp';
  if (cookie) h.cookie = cookie;
  const body = bytes || (corpo === undefined ? undefined : JSON.stringify(corpo));
  return worker.fetch(new Request(ORIGEM + caminho, { method: metodo, headers: h, body }), db ? { ...ENV, DB: db } : ENV, { waitUntil() {} });
}
async function conta(email, periodo, admin = false) {
  const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { nome: email.split('@')[0], email, whatsapp: '31', senha: 'segredo123', periodos: [4] } });
  const { id } = await env.DB.prepare('SELECT id FROM usuarios WHERE email = ?').bind(email).first();
  if (periodo) await env.DB.prepare('INSERT INTO acessos (usuario_id, periodo, semestre_id) VALUES (?, ?, 1)').bind(id, periodo).run();
  if (admin) await env.DB.prepare('UPDATE usuarios SET admin = 1 WHERE id = ?').bind(id).run();
  return r.headers.getSetCookie().find((x) => x.startsWith('vg_sessao=')).split(';')[0];
}
const webp = (n = 1) => new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP'), n]);
const subirFoto = async (cookie, n = 1) => (await (await chamar('/api/fotos', { metodo: 'POST', bytes: webp(n), cookie })).json()).url;
const carta = (extra = {}) => ({ id: 'c1', mat: 'img', f: 'Que achado?', v: 'Pneumotórax', cloze: false, ...extra });
const compartilhar = (cookie, extra) => chamar('/api/comunidade', { metodo: 'POST', corpo: carta(extra), cookie });
const daTurma = async (cookie, per = 4) => (await (await chamar('/api/comunidade?per=' + per, { cookie })).json()).cartas;
const fila = async (estado = 'pendente') => (await (await chamar('/api/admin/cartas?estado=' + estado, { cookie: adm })).json()).cartas;
const moderar = (acao, ids, cookie = adm) => chamar('/api/admin/cartas', { metodo: 'POST', corpo: { acao, ids }, cookie });

let ana, bia, outro, adm;
beforeEach(async () => {
  for (const t of ['comunidade', 'comunidade_fotos', 'fotos', 'acessos', 'semestres', 'usuarios', 'sessoes', 'pedidos', 'tentativas']) {
    await env.DB.prepare(`DELETE FROM ${t}`).run();
  }
  await env.DB.prepare("INSERT INTO semestres (id, nome, inicio, fim) VALUES (1, 's', '2026-01-01', '2099-12-31')").run();
  ana = await conta('ana@x.com', 4);
  bia = await conta('bia@x.com', 4);
  outro = await conta('outro@x.com', 5);
  adm = await conta('adm@x.com', null, true);
});

it('exige conta com o período da matéria', async () => {
  expect((await compartilhar(undefined)).status).toBe(401);
  expect((await compartilhar(outro)).status).toBe(403);
  expect((await chamar('/api/comunidade?per=4', { cookie: outro })).status).toBe(403);
  expect((await chamar('/api/comunidade?per=4')).status).toBe(401);
  expect((await chamar('/api/comunidade', { metodo: 'POST', corpo: carta(), cookie: ana, origem: 'https://mal.test' })).status).toBe(403);
});

it('recusa carta inválida, imagem de fora e foto que não é da pessoa', async () => {
  expect((await compartilhar(ana, { mat: 'nada' })).status).toBe(400);
  expect((await compartilhar(ana, { f: '  ' })).status).toBe(400);
  expect((await compartilhar(ana, { v: 'x'.repeat(4001) })).status).toBe(400);
  expect((await compartilhar(ana, { f: '![x](https://outro.site/rastreio.png)' })).status).toBe(400);
  const daBia = await subirFoto(bia, 7);
  expect((await compartilhar(ana, { f: `![foto](${daBia})` })).status).toBe(400);
});

it('só aparece para a turma depois que o admin aprova', async () => {
  expect((await compartilhar(ana)).status).toBe(201);
  expect(await daTurma(bia)).toEqual([]);
  const [p] = await fila();
  expect(p).toMatchObject({ mat: 'img', f: 'Que achado?', v: 'Pneumotórax', autor: 'ana' });
  expect((await moderar('aprovar', [p.id])).status).toBe(200);
  const [c] = await daTurma(bia);
  expect(c).toMatchObject({ mat: 'img', f: 'Que achado?', v: 'Pneumotórax', cloze: false });
  expect(c.autor).toBeUndefined();
  expect(c.meu).toBeUndefined();
  expect((await daTurma(ana))[0].meu).toBe('c1');
  expect(await fila()).toEqual([]);
});

it('só admin vê a fila e aprova', async () => {
  await compartilhar(ana);
  const [p] = await fila();
  expect((await chamar('/api/admin/cartas', { cookie: ana })).status).toBe(403);
  expect((await moderar('aprovar', [p.id], ana)).status).toBe(403);
});

it('a foto continua privada até aprovar e depois passa a ser do site', async () => {
  const url = await subirFoto(ana);
  await compartilhar(ana, { f: `Que achado?\n![foto](${url})` });
  expect((await chamar(url, { cookie: bia })).status).toBe(404);
  expect((await chamar(url, { cookie: adm })).status).toBe(200);
  await moderar('aprovar', [(await fila())[0].id]);
  expect((await chamar(url, { cookie: bia })).status).toBe(200);
  expect((await chamar(url, { cookie: ana })).status).toBe(200);
  expect((await chamar(url, { cookie: outro })).status).toBe(404);
  // deixa de contar na conta da autora, e ela não consegue mais apagar
  expect((await env.DB.prepare('SELECT count(*) AS n FROM fotos').first()).n).toBe(0);
  await chamar(url, { metodo: 'DELETE', cookie: ana });
  expect((await chamar(url, { cookie: bia })).status).toBe(200);
});

it('recusada não aparece e a foto continua só da pessoa', async () => {
  const url = await subirFoto(ana);
  await compartilhar(ana, { f: `![foto](${url})` });
  await moderar('recusar', [(await fila())[0].id]);
  expect(await daTurma(bia)).toEqual([]);
  expect(await fila()).toEqual([]);
  expect((await chamar(url, { cookie: bia })).status).toBe(404);
  expect((await chamar(url, { cookie: ana })).status).toBe(200);
});

it('o admin pode tirar uma carta que já tinha aprovado', async () => {
  await compartilhar(ana);
  const { id } = (await fila())[0];
  await moderar('aprovar', [id]);
  expect((await fila('aprovada')).map((c) => c.id)).toEqual([id]);
  await moderar('recusar', [id]);
  expect(await daTurma(bia)).toEqual([]);
});

it('quem excluiu a carta antes da aprovação tira ela da fila; aprovada fica', async () => {
  await compartilhar(ana);
  await compartilhar(ana, { id: 'c2', f: 'Outra' });
  const [primeira] = await fila();
  await moderar('aprovar', [primeira.id]);
  for (const id of ['c1', 'c2']) expect((await chamar('/api/comunidade/' + id, { metodo: 'DELETE', cookie: ana })).status).toBe(200);
  expect(await fila()).toEqual([]);
  expect(await daTurma(bia)).toHaveLength(1);
});

it('mandar a mesma carta de novo não duplica', async () => {
  await compartilhar(ana);
  expect((await compartilhar(ana)).status).toBe(201);
  expect(await fila()).toHaveLength(1);
});

it('não aprova carta cuja foto sumiu', async () => {
  const url = await subirFoto(ana);
  await compartilhar(ana, { f: `![foto](${url})` });
  await chamar(url, { metodo: 'DELETE', cookie: ana });
  const r = await moderar('aprovar', [(await fila())[0].id]);
  expect(await r.json()).toMatchObject({ aprovadas: 0, semFoto: 1 });
  expect(await daTurma(bia)).toEqual([]);
});

it('o resumo do admin conta as cartas esperando', async () => {
  await compartilhar(ana);
  expect((await (await chamar('/api/admin/resumo', { cookie: adm })).json()).cartas).toBe(1);
});

it('a aula do autor vai junto; valor estranho é ignorado', async () => {
  await compartilhar(ana, { aula: 'a02' });
  await compartilhar(ana, { id: 'c2', f: 'Outra', aula: '<b>' });
  await moderar('aprovar', (await fila()).map((c) => c.id));
  const [um, dois] = await daTurma(bia);
  expect(um.aula).toBe('a02');
  expect(dois.aula).toBeUndefined();
});

// Conta as consultas de um pedido: o plano grátis da Cloudflare corta em 50.
function bancoContado() {
  const banco = { consultas: 0 };
  const embrulhar = (s) => ({
    real: s,
    bind: (...a) => embrulhar(s.bind(...a)),
    first: (...a) => (banco.consultas++, s.first(...a)),
    all: () => (banco.consultas++, s.all()),
    run: () => (banco.consultas++, s.run()),
  });
  banco.DB = {
    prepare: (sql) => embrulhar(env.DB.prepare(sql)),
    batch: (lista) => (banco.consultas += lista.length, env.DB.batch(lista.map((s) => s.real))),
  };
  return banco;
}
const comFotos = (urls) => urls.map((u) => `![f](${u})`).join(' ');
const seisFotos = async () => {
  const urls = [];
  for (let n = 1; n <= 6; n++) urls.push(await subirFoto(ana, n));
  return urls;
};

it('aprovar muitas de uma vez não passa de 50 consultas por pedido', async () => {
  const urls = await seisFotos();
  for (let i = 0; i < 8; i++) await compartilhar(ana, { id: 'c' + i, f: i + ' ' + comFotos(urls) });
  let ids = (await fila()).map((c) => c.id), aprovadas = 0;
  while (ids.length) {
    const banco = bancoContado();
    const r = await (await chamar('/api/admin/cartas', { metodo: 'POST', corpo: { acao: 'aprovar', ids }, cookie: adm, db: banco.DB })).json();
    expect(banco.consultas).toBeLessThanOrEqual(50);
    expect(r.faltam.length).toBeLessThan(ids.length);
    aprovadas += r.aprovadas;
    ids = r.faltam;
  }
  expect(aprovadas).toBe(8);
});

it('carta com mais de 6 fotos não é compartilhada', async () => {
  const urls = await seisFotos();
  expect((await compartilhar(ana, { f: comFotos([...urls, await subirFoto(ana, 7)]) })).status).toBe(400);
  expect((await compartilhar(ana, { f: comFotos(urls) })).status).toBe(201);
});

it('tirar da turma uma carta com foto esconde a foto de novo e devolve à autora', async () => {
  const url = await subirFoto(ana);
  await compartilhar(ana, { f: `![foto](${url})` });
  const { id } = (await fila())[0];
  await moderar('aprovar', [id]);
  // quem não é dono não guarda a foto para sempre no navegador
  expect((await chamar(url, { cookie: bia })).headers.get('cache-control')).not.toContain('immutable');
  await moderar('recusar', [id]);
  expect((await chamar(url, { cookie: bia })).status).toBe(404);
  expect((await chamar(url, { cookie: ana })).status).toBe(200);
});

it('a foto que outra carta aprovada ainda usa continua na turma', async () => {
  const url = await subirFoto(ana);
  await compartilhar(ana, { f: `![foto](${url})` });
  await compartilhar(ana, { id: 'c2', f: `Outra ![foto](${url})` });
  const [um, dois] = (await fila()).map((c) => c.id);
  await moderar('aprovar', [um, dois]);
  await moderar('recusar', [um]);
  expect((await chamar(url, { cookie: bia })).status).toBe(200);
  await moderar('recusar', [dois]);
  expect((await chamar(url, { cookie: bia })).status).toBe(404);
});

it('no que já está na turma, as mais novas vêm primeiro', async () => {
  await compartilhar(ana);
  await compartilhar(ana, { id: 'c2', f: 'Outra' });
  await moderar('aprovar', (await fila()).map((c) => c.id));
  expect((await fila('aprovada')).map((c) => c.f)).toEqual(['Outra', 'Que achado?']);
});
