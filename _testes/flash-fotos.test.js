const test = require('node:test'), assert = require('node:assert/strict');
const {ler} = require('./util');
const {criarFotos, medidas} = require('../_tema/flash-fotos');

test('reduz a foto pelo lado maior sem distorcer e sem aumentar', () => {
  assert.deepEqual(medidas(4000,3000),{w:2000,h:1500});
  assert.deepEqual(medidas(1000,5000),{w:400,h:2000});
  assert.deepEqual(medidas(640,480),{w:640,h:480});
});
test('envia a foto para a conta e devolve o endereço dela', async () => {
  const pedidos=[];
  const F=criarFotos({fetchFn:async (url,o) => {pedidos.push([url,o]); return {ok:true,status:201,json:async () => ({url:'/api/fotos/abc'})};}});
  assert.equal(await F.enviar(new Blob(['x'],{type:'image/webp'})),'/api/fotos/abc');
  assert.equal(pedidos[0][0],'/api/fotos'); assert.equal(pedidos[0][1].method,'POST');
  assert.equal(pedidos[0][1].headers['content-type'],'image/webp');
});
test('falha no envio vira mensagem que a pessoa entende', async () => {
  const resposta=(status,corpo) => criarFotos({fetchFn:async () => ({ok:false,status,json:async () => {if (!corpo) throw Error(); return corpo;}})});
  const blob=new Blob(['x'],{type:'image/webp'});
  await assert.rejects(resposta(401,{erro:'Entre na sua conta.'}).enviar(blob),/Entre na sua conta/);
  await assert.rejects(resposta(413,{erro:'Suas fotos chegaram a 100 MB.'}).enviar(blob),/100 MB/);
  await assert.rejects(resposta(404,null).enviar(blob),/Não foi possível enviar a foto/);
  await assert.rejects(criarFotos({fetchFn:async () => {throw TypeError('offline');}}).enviar(blob),/Sem conexão/);
});
test('apagar não quebra a tela quando a rede falha', async () => {
  const F=criarFotos({fetchFn:async () => {throw TypeError('offline');}});
  assert.equal(await F.apagar('a'.repeat(32)),false);
});
test('a Central carrega o módulo de fotos antes de si', () => {
  const html=ler('flashcards.html');
  assert.ok(html.indexOf('_tema/flash-fotos.js')>0);
  assert.ok(html.indexOf('_tema/flash-fotos.js')<html.indexOf('_tema/flash-central.js'));
});
