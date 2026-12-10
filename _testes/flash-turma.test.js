const test = require('node:test'), assert = require('node:assert/strict');
const {criarDados} = require('../_tema/flash-dados');

function ambiente(responder) {
  const mem = new Map(), pedidos = [];
  const storage = {getItem:k => mem.get(k), setItem:(k,v) => mem.set(k,v)};
  const D = criarDados({storage,indexedDB:null,fetchFn:async (url,o={}) => {
    pedidos.push([o.method || 'GET',url,o.body && JSON.parse(o.body)]);
    const [status,corpo={}] = await responder(url,o);
    return {ok:status < 300,status,json:async () => corpo};
  }});
  const gravar = (k,custom,extra={}) => D.gravaEstado(k,{...D.lerEstado(k),custom,...extra});
  const marcas = k => D.lerEstado(k).custom.map(c => c.turma);
  return {D,pedidos,gravar,marcas};
}
const carta = (id,turma) => ({id,f:'P '+id,v:'R',cloze:false,ts:1,...(turma === undefined ? {} : {turma})});

test('manda para a turma só as cartas marcadas e não manda duas vezes', async () => {
  const {D,pedidos,gravar,marcas} = ambiente(() => [201]);
  gravar('img',[carta('a',1),carta('b',0),carta('anki-c')]);
  await D.enviarTurma(['img']);
  await D.enviarTurma(['img']);
  assert.deepEqual(pedidos,[['POST','/api/comunidade',{id:'a',mat:'img',f:'P a',v:'R',cloze:false}]]);
  assert.deepEqual(marcas('img'),[2,0,undefined]);
});
test('sem conexão ou sem sessão, a carta fica para a próxima vez', async () => {
  for (const status of [0,401,429,500]) {
    const {D,gravar,marcas} = ambiente(() => {if (!status) throw TypeError('offline'); return [status];});
    gravar('img',[carta('a',1)]);
    await D.enviarTurma(['img']);
    assert.deepEqual(marcas('img'),[1],'status '+status);
  }
});
test('carta que o servidor não aceita deixa de ser compartilhada e diz o motivo', async () => {
  const {D,gravar,marcas} = ambiente(() => [400,{erro:'Carta inválida.'}]);
  gravar('img',[carta('a',1)]);
  assert.equal((await D.enviarTurma(['img'])).recusa,'Carta inválida.');
  assert.deepEqual(marcas('img'),[0]);
});
test('tirar da fila avisa o servidor com o código da carta', async () => {
  const {D,pedidos} = ambiente(() => [200]);
  await D.retirarTurma('a b');
  assert.deepEqual(pedidos,[['DELETE','/api/comunidade/a%20b',undefined]]);
});
test('lê as cartas da turma e não quebra sem servidor', async () => {
  const cartas = [{id:'t1',mat:'img',f:'P',v:'R'}];
  assert.deepEqual(await ambiente(() => [200,{cartas}]).D.lerTurma(4),cartas);
  for (const r of [[404],[401]]) assert.deepEqual(await ambiente(() => r).D.lerTurma(4),[]);
  assert.deepEqual(await ambiente(() => {throw TypeError('offline');}).D.lerTurma(4),[]);
});
test('as cartas da turma só contam para quem pôs o baralho na lista', () => {
  const {D,gravar} = ambiente(() => [200]);
  const cat = {materias:[{k:'img',cartasPorAula:{a1:4},turma:3}]};
  gravar('img',[],{lib:['a1'],tudo:false});
  assert.equal(D.contarHojePeriodo(cat,D.lerPerfil()).total,4);
  gravar('img',[],{lib:['a1','_turma']});
  const c = D.contarHojePeriodo(cat,D.lerPerfil());
  assert.equal(c.total,7); assert.equal(c.aulasLiberadas,1);
  gravar('img',[],{lib:[],tudo:true});
  assert.equal(D.contarHojePeriodo(cat,D.lerPerfil()).total,4);
});
test('o baralho Da turma não repete a carta que a pessoa ainda tem', () => {
  const {cartasDaTurma} = require('../_tema/flash-central');
  const turma = [{id:'t1',mat:'img',f:'A'},{id:'t2',mat:'img',f:'B',meu:'minha'},{id:'t3',mat:'lab',f:'C'},{id:'t4',mat:'img',f:'D',meu:'excluida'}];
  assert.deepEqual(cartasDaTurma(turma,'img',[{id:'minha'}]).map(c => c.id),['t1','t4']);
});
test('a aula vai junto com a carta compartilhada', async () => {
  const {D,pedidos,gravar} = ambiente(() => [201]);
  gravar('img',[{...carta('a',1),aula:'a02'}]);
  await D.enviarTurma(['img']);
  assert.equal(pedidos[0][2].aula,'a02');
});
test('excluir sem conexão: o aviso é repetido na próxima vez, até o servidor receber', async () => {
  let online = false;
  const {D,pedidos} = ambiente(() => {if (!online) throw TypeError('offline'); return [200];});
  await D.retirarTurma('a');
  await D.enviarTurma(['img']);
  online = true;
  await D.enviarTurma(['img']);
  await D.enviarTurma(['img']);
  assert.deepEqual(pedidos.map(p => p.slice(0,2)),Array(3).fill(['DELETE','/api/comunidade/a']));
});
