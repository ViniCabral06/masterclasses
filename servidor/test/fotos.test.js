import { env } from 'cloudflare:test';
import { it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

const MAPA = { periodos: [4], publico: ['index.html'] };
const ENV = { ...env, ASSETS: { fetch: async () => new Response(JSON.stringify(MAPA)) } };
const ORIGEM = 'https://site.test';

async function chamar(caminho, { metodo = 'GET', corpo, tipo, cookie, origem = ORIGEM, ambiente = ENV } = {}) {
  const h = { origin: origem };
  if (tipo) h['content-type'] = tipo;
  if (cookie) h.cookie = cookie;
  return worker.fetch(new Request(ORIGEM + caminho, { method: metodo, headers: h, body: corpo }), ambiente, { waitUntil() {} });
}
async function conta(email) {
  const r = await chamar('/api/cadastro', { metodo: 'POST', tipo: 'application/json',
    corpo: JSON.stringify({ nome: 'Aluno', email, whatsapp: '31', senha: 'segredo123', periodos: [4] }) });
  return r.headers.getSetCookie().find((x) => x.startsWith('vg_sessao=')).split(';')[0];
}
const webp = (n = 1) => new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP'), n]);
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const png = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5]);
const subir = (cookie, corpo = webp(), tipo = 'image/webp') => chamar('/api/fotos', { metodo: 'POST', corpo, tipo, cookie });

let ana, bia;
beforeEach(async () => {
  for (const t of ['fotos', 'usuarios', 'sessoes', 'pedidos', 'tentativas']) await env.DB.prepare(`DELETE FROM ${t}`).run();
  ana = await conta('ana@x.com');
  bia = await conta('bia@x.com');
});

it('exige sessão para enviar, ver e apagar', async () => {
  expect((await subir(undefined)).status).toBe(401);
  expect((await chamar('/api/fotos/' + 'a'.repeat(32))).status).toBe(401);
  expect((await chamar('/api/fotos/' + 'a'.repeat(32), { metodo: 'DELETE' })).status).toBe(401);
});

it('recusa envio vindo de outro site', async () => {
  const r = await chamar('/api/fotos', { metodo: 'POST', corpo: webp(), tipo: 'image/webp', cookie: ana, origem: 'https://outro.test' });
  expect(r.status).toBe(403);
});

it('guarda a foto e devolve os mesmos bytes só para quem enviou', async () => {
  const r = await subir(ana);
  expect(r.status).toBe(201);
  const { url } = await r.json();
  expect(url).toMatch(/^\/api\/fotos\/[a-f0-9]{32}$/);
  const minha = await chamar(url, { cookie: ana });
  expect(minha.status).toBe(200);
  expect(minha.headers.get('content-type')).toBe('image/webp');
  expect(minha.headers.get('cache-control')).toContain('private');
  expect(minha.headers.get('x-content-type-options')).toBe('nosniff');
  expect(new Uint8Array(await minha.arrayBuffer())).toEqual(webp());
  expect((await chamar(url, { cookie: bia })).status).toBe(404);
});

it('aceita JPEG e PNG e recusa o que não é imagem', async () => {
  expect((await subir(ana, jpeg(), 'image/jpeg')).status).toBe(201);
  expect((await subir(ana, png(), 'image/png')).status).toBe(201);
  expect((await subir(ana, new TextEncoder().encode('<script>alert(1)</script>'), 'image/png')).status).toBe(415);
  expect((await subir(ana, webp(), 'image/svg+xml')).status).toBe(415);
  expect((await subir(ana, new Uint8Array(0))).status).toBe(415);
});

it('a mesma foto enviada duas vezes ocupa uma vaga só', async () => {
  const a = await (await subir(ana)).json(), b = await (await subir(ana)).json();
  expect(b.url).toBe(a.url);
  expect((await env.DB.prepare('SELECT count(*) AS n FROM fotos').first()).n).toBe(1);
});

it('limita o tamanho de cada foto e o total da conta', async () => {
  const grande = new Uint8Array(2_000_001); grande.set(webp());
  expect((await subir(ana, grande)).status).toBe(413);
  const { id } = await env.DB.prepare("SELECT id FROM usuarios WHERE email = 'ana@x.com'").first();
  await env.DB.prepare('INSERT INTO fotos (usuario_id, id, chave, tipo, bytes) VALUES (?, ?, ?, ?, ?)')
    .bind(id, 'f'.repeat(32), 'fotos/x', 'image/webp', 100_000_000).run();
  const r = await subir(ana);
  expect(r.status).toBe(413);
  expect((await r.json()).erro).toContain('100 MB');
  expect((await subir(bia)).status).toBe(201);
});

it('apagar tira a foto só da própria conta', async () => {
  const { url } = await (await subir(ana)).json();
  await subir(bia);
  expect((await chamar(url, { metodo: 'DELETE', cookie: ana })).status).toBe(200);
  expect((await chamar(url, { cookie: ana })).status).toBe(404);
  expect((await chamar(url, { cookie: bia })).status).toBe(200);
});

it('conta bloqueada não envia nem vê', async () => {
  const { url } = await (await subir(ana)).json();
  await env.DB.prepare("UPDATE usuarios SET bloqueado = 1 WHERE email = 'ana@x.com'").run();
  expect((await subir(ana)).status).toBe(403);
  expect((await chamar(url, { cookie: ana })).status).toBe(403);
});

it('sem armazenamento ligado, avisa em vez de quebrar', async () => {
  const r = await chamar('/api/fotos', { metodo: 'POST', corpo: webp(), tipo: 'image/webp', cookie: ana, ambiente: { ...ENV, MIDIA: undefined } });
  expect(r.status).toBe(503);
});
