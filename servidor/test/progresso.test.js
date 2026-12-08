import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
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
  for (const t of ['usuarios', 'sessoes', 'pedidos', 'tentativas', 'progresso']) await env.DB.prepare(`DELETE FROM ${t}`).run();
  const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { nome: 'Ana', email: 'ana@x.com', whatsapp: '31', senha: 'segredo123', periodos: [4] } });
  ana = sessaoDe(r);
});
const enviar = (itens, cookie = ana) => chamar('/api/progresso', { metodo: 'POST', corpo: { itens }, cookie });
const ler = async (desde = 0) => (await chamar(`/api/progresso?desde=${desde}`, { cookie: ana })).json();

describe('progresso', () => {
  it('401 sem sessão', async () => {
    expect((await chamar('/api/progresso')).status).toBe(401);
    expect((await chamar('/api/progresso', { metodo: 'POST', corpo: { itens: { a: ['1', 1] } } })).status).toBe(401);
  });
  it('403 para bloqueado', async () => {
    await env.DB.prepare('UPDATE usuarios SET bloqueado = 1').run();
    expect((await chamar('/api/progresso', { cookie: ana })).status).toBe(403);
    expect((await enviar({ a: ['1', 1] })).status).toBe(403);
  });
  it('fica o ts maior', async () => {
    expect((await enviar({ k: ['dez', 10] })).status).toBe(200);
    expect((await enviar({ k: ['cinco', 5] })).status).toBe(200);
    expect((await ler()).itens.k).toEqual(['dez', 10]);
    await enviar({ k: ['onze', 11] });
    expect((await ler()).itens.k).toEqual(['onze', 11]);
  });
  it('null apaga e aparece como [null, ts]; desde filtra', async () => {
    await enviar({ k: ['x', 10], j: ['y', 3] });
    const c = (await ler(0)).agora;
    await enviar({ k: [null, 20] });
    const r = await ler(0);
    expect(r.itens.k).toEqual([null, 20]);
    expect(typeof r.agora).toBe('number');
    expect(Object.keys((await ler(c)).itens)).toEqual(['k']);
  });
  it('escrita com ts antigo depois de um pull aparece no próximo pull (cursor do servidor)', async () => {
    await enviar({ a: ['x', 100] });
    const r1 = await ler(0);
    await enviar({ b: ['y', 5] });
    const r2 = await ler(r1.agora);
    expect(r2.itens).toEqual({ b: ['y', 5] });
    expect(r2.agora).toBeGreaterThan(r1.agora);
    expect((await ler(r2.agora)).itens).toEqual({});
  });
  it('corpo grande → 413; inválido → 400', async () => {
    const grande = JSON.stringify({ itens: { k: ['x'.repeat(1_900_000), 1] } });
    expect((await chamar('/api/progresso', { metodo: 'POST', bruto: grande, cookie: ana })).status).toBe(413);
    expect((await chamar('/api/progresso', { metodo: 'POST', bruto: '{x', cookie: ana })).status).toBe(400);
    expect((await enviar({ k: [1, 1] })).status).toBe(400);
    expect((await enviar({ k: ['a', 1.5] })).status).toBe(400);
    expect((await enviar({ ['x'.repeat(201)]: ['a', 1] })).status).toBe(400);
    const muitos = {}; for (let i = 0; i < 2001; i++) muitos['k' + i] = ['a', 1];
    expect((await enviar(muitos)).status).toBe(400);
    expect((await enviar([])).status).toBe(400);
  });
});
