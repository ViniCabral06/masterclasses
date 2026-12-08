import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ambiente } from './falsos.js';

const require = createRequire(import.meta.url);
const { criar } = require('../../../_tema/sincronizar.js');

test('chave nova vai no envio; vg-ed-tok e as de fora nunca vão', async () => {
  const a = ambiente({ local: { 'vg-flash:mic': '{"x":1}', 'vg-ed-tok': 'segredo', 'vidro-lento': '1', 'vidro-leve': '1', 'vidro-semgpu': '1' } });
  const s = criar(a.env);
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
  const itens = a.pedidos[0].corpo.itens;
  assert.deepEqual(Object.keys(itens), ['vg-flash:mic']);
  assert.equal(itens['vg-flash:mic'][0], '{"x":1}');
  // sem mudança: não envia de novo
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
  // chave apagada vai como null
  a.env.localStorage.removeItem('vg-flash:mic');
  await s.empurrar();
  assert.equal(a.pedidos[1].corpo.itens['vg-flash:mic'][0], null);
});

test('404 no primeiro puxar desliga o script', async () => {
  const a = ambiente({ local: { k: 'v' }, respostas: [[404, null]] });
  const s = criar(a.env);
  assert.equal(await s.puxar(), 0);
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
});

test('falha de rede também desliga', async () => {
  const a = ambiente({ local: { k: 'v' }, respostas: ['falha'] });
  const s = criar(a.env);
  assert.equal(await s.puxar(), 0);
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
});

test('item remoto mais novo é gravado e recarrega uma vez só', async () => {
  const remoto = { agora: 5000, itens: { 'vg-sim:x': ['novo', 4000], 'apagar': [null, 4000] } };
  const a = ambiente({ local: { 'vg-sim:x': 'velho', apagar: 'z' }, respostas: [[200, { ok: true }], [200, remoto], [200, remoto]] });
  const s = criar(a.env);
  await s.empurrar(); // local já sincronizado
  await s.iniciar();
  assert.equal(a.env.localStorage.getItem('vg-sim:x'), 'novo');
  assert.equal(a.env.localStorage.getItem('apagar'), null);
  assert.equal(a.recargas(), 1);
  assert.ok(a.pedidos[1].url.includes('desde=0'));
  // segunda carga (mesmo sessionStorage): não recarrega de novo
  const meta = JSON.parse(a.env.localStorage.getItem('vg-sinc'));
  meta.ts['vg-sim:x'] = 1; meta.desde = 0; meta.hash['vg-sim:x'] = 'outro';
  a.env.localStorage.setItem('vg-sinc', JSON.stringify(meta));
  a.env.localStorage.setItem('vg-sim:x', 'mexi');
  const s2 = criar(a.env);
  await s2.iniciar();
  assert.equal(a.recargas(), 1);
});

test('mudança local ainda não enviada não é sobrescrita pelo remoto', async () => {
  const remoto = { agora: 5000, itens: { k: ['remoto', 999999] } };
  const a = ambiente({ local: { k: 'v1' }, respostas: [[200, { ok: true }], [200, remoto]] });
  const s = criar(a.env);
  await s.empurrar();
  a.env.localStorage.setItem('k', 'v2');
  assert.equal(await s.puxar(), 0);
  assert.equal(a.env.localStorage.getItem('k'), 'v2');
});

test('primeira sincronização: progresso local existente não é sobrescrito', async () => {
  const remoto = { agora: 5000, itens: { k: ['remoto', 4000], novo: ['n', 4000] } };
  const a = ambiente({ local: { k: 'meu' }, respostas: [[200, remoto]] });
  const s = criar(a.env);
  assert.equal(await s.puxar(), 1);
  assert.equal(a.env.localStorage.getItem('k'), 'meu');
  assert.equal(a.env.localStorage.getItem('novo'), 'n');
});

test('sendBeacon não marca como enviado: o próximo empurrar reenvia', async () => {
  const a = ambiente({ local: { k: 'v' } });
  const s = criar(a.env);
  await s.empurrar(true);
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
  assert.equal(a.pedidos[0].corpo.itens.k[0], 'v');
});

test('dentro de iframe não faz nada', async () => {
  const a = ambiente({ local: { k: 'v' } });
  const s = criar({ ...a.env, emFrame: true });
  await s.iniciar();
  await s.empurrar();
  await s.empurrar(true);
  assert.equal(a.pedidos.length + a.beacons.length, 0);
});

test('remoto mais velho que o local não sobrescreve; desde avança', async () => {
  const a = ambiente({ local: { k: 'local' }, respostas: [[200, { ok: true }], [200, { agora: 9000, itens: { k: ['antigo', 1] } }]] });
  const s = criar(a.env);
  await s.empurrar();
  assert.equal(await s.puxar(), 0);
  assert.equal(a.env.localStorage.getItem('k'), 'local');
  assert.equal(JSON.parse(a.env.localStorage.getItem('vg-sinc')).desde, 9000);
});

test('413 descarta o lote sem repetir e sem apagar o local', async () => {
  const a = ambiente({ local: { k: 'v' }, respostas: [[413, null]] });
  const s = criar(a.env);
  await s.empurrar();
  await s.empurrar();
  assert.equal(a.pedidos.length, 1);
  assert.equal(a.env.localStorage.getItem('k'), 'v');
});

test('pagehide usa sendBeacon com Blob JSON', async () => {
  const a = ambiente({ local: { k: 'v' } });
  const s = criar(a.env);
  await s.empurrar(true);
  assert.equal(a.pedidos.length, 0);
  assert.equal(a.beacons.length, 1);
  assert.equal(a.beacons[0].url, '/api/progresso');
  assert.equal(a.beacons[0].blob.type, 'application/json');
  assert.deepEqual(JSON.parse(await a.beacons[0].blob.text()).itens.k[0], 'v');
});

test('não roda em ?vgindice', async () => {
  const a = ambiente({ local: { k: 'v' } });
  const s = criar({ ...a.env, busca: '?vgindice=1' });
  await s.iniciar();
  assert.equal(a.pedidos.length, 0);
});
