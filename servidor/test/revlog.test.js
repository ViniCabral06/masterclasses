import { env } from 'cloudflare:test';
import { it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

const MAPA = { periodos: [4, 5], publico: ['index.html'] };
const ENV = { ...env, ASSETS: { fetch: async () => new Response(JSON.stringify(MAPA)) } };
const ORIGEM = 'https://site.test';

async function chamar(caminho, { metodo = 'GET', corpo, cookie, bruto } = {}) {
  const h = { origin: ORIGEM };
  if (corpo !== undefined || bruto !== undefined) h['content-type'] = 'application/json';
  if (cookie) h.cookie = cookie;
  const body = bruto !== undefined ? bruto : corpo === undefined ? undefined : JSON.stringify(corpo);
  return worker.fetch(new Request(ORIGEM + caminho, { method: metodo, headers: h, body }), ENV, { waitUntil() {} });
}
const sessaoDe = (res) => res.headers.getSetCookie().find((x) => x.startsWith('vg_sessao=')).split(';')[0];

let ana;
beforeEach(async () => {
  for (const t of ['usuarios', 'sessoes', 'pedidos', 'tentativas', 'revlog']) await env.DB.prepare(`DELETE FROM ${t}`).run();
  const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { nome: 'Ana', email: 'ana@x.com', whatsapp: '31', senha: 'segredo123', periodos: [4] } });
  ana = sessaoDe(r);
});

const caminho = '/api/revlog';
const post = (corpo,cookie = ana) => chamar(caminho,{metodo:'POST',corpo,cookie});
const get = async (desde = 0, cookie = ana) => (await chamar(caminho+'?limite=2&desde='+desde,{cookie})).json();
const evento = {id:'e1',ts:42,per:4,mat:'micro',cid:'a1:abc',rating:3,stateAntes:'rev',dueAntes:40,
  elapsedDias:2,schedDias:3,rPrevista:0.9,retAlvo:0.92};
it('exige sessão, bloqueado recebe 403 mesmo no GET',async () => {
  expect((await chamar(caminho)).status).toBe(401);
  expect((await chamar(caminho,{metodo:'POST',corpo:{itens:[]}})).status).toBe(401);
  await env.DB.prepare('UPDATE usuarios SET bloqueado=1').run();
  expect((await chamar(caminho,{cookie:ana})).status).toBe(403);
  expect((await post({itens:[evento]})).status).toBe(403);
});
it('aluno comum sem período vigente, idempotência, paginação e desfazer entre aparelhos',async () => {
  const itens = [evento,{...evento,id:'e2'},{...evento,id:'e3'}];
  expect((await post({itens})).status).toBe(200);
  expect((await post({itens})).status).toBe(200);
  const a = await get(); expect(a.mais).toBe(true); expect(a.itens).toHaveLength(2);
  expect(a.itens[0]).toMatchObject({...evento,apagado:0});
  const b = await get(a.agora); expect(b.itens.map(e=>e.id)).toEqual(['e3']); expect(b.mais).toBe(false);
  const bruno = sessaoDe(await chamar('/api/cadastro',{metodo:'POST',corpo:{nome:'Bruno',email:'b@x.com',whatsapp:'31',senha:'segredo123',periodos:[4]}}));
  expect((await get(0,bruno)).itens).toEqual([]);
  await post({apagar:['e1']},bruno); expect((await get(b.agora)).itens).toEqual([]);
  await post({apagar:['e1']}); const c = await get(b.agora);
  expect(c.itens).toHaveLength(1); expect(c.itens[0]).toMatchObject({id:'e1',apagado:1});
  expect(c.agora).toBeGreaterThan(b.agora);
  await post({apagar:['e1']}); expect((await get(c.agora)).itens).toEqual([]);
});
it('valida tamanho e conteúdo antes da gravação',async () => {
  for (const corpo of [{itens:[{...evento,rating:5}]},{itens:Array(1001).fill(evento)},
    {apagar:Array(201).fill('id')},{itens:[{...evento,mat:'s'.repeat(41)}]}]) {
    expect((await post(corpo)).status).toBe(400);
  }
  expect((await chamar(caminho,{metodo:'POST',bruto:'{',cookie:ana})).status).toBe(400);
  expect((await chamar(caminho,{metodo:'POST',bruto:'a'.repeat(1500001),cookie:ana})).status).toBe(413);
});
