const test = require('node:test');
const assert = require('node:assert/strict');
const { criarDados } = require('../_tema/flash-dados');
function ambiente(op = {}) {
  const mem = new Map();
  const storage = { getItem:k => mem.get(k), setItem:(k,v) => mem.set(k,v) };
  return { D:criarDados({storage, indexedDB:null, ...op}), storage };
}
const evento = { id:'teste', per:4, mat:'micro', cid:'a1:x', rating:3, ts:123, stateAntes:'new' };
test('migração eager e contagem de novas liberadas pelo catálogo', () => {
  const {D,storage} = ambiente();
  storage.setItem('vg-flash:micro',JSON.stringify({ v:2, so:'errei', lib:['a1'], m:{'a1:x':1} }));
  const s = D.lerEstado('micro');
  assert.equal(s.s['a1:x'].algo,'fsrs6'); assert.equal(s.so,'errei');
  assert.equal(JSON.parse(storage.getItem('vg-flash:micro')).v,3);
  const cat = { materias:[{k:'micro',cartasPorAula:{a1:4,a2:3}}] };
  assert.equal(D.contarHojePeriodo(cat,D.lerPerfil()).total,4);
  D.gravaEstado('micro',{...s,tudo:true}); assert.equal(D.contarHojePeriodo(cat,D.lerPerfil()).total,7);
});
test('Ctrl+Z imediato e fallback em memória quando IndexedDB é ausente ou rejeita', async () => {
  for (const indexedDB of [null,{open(){throw Error('privado')}}]) {
    const {D} = ambiente({indexedDB});
    const a = D.registrarRevlog(evento), b = D.removerRevlogPorId(evento.id);
    assert.equal((await a).gravadoIdb,false); await b;
    assert.deepEqual(await D.listarRevlog(),[]);
  }
});
test('puxa por páginas, aplica tombstone e empurra somente pendências', async () => {
  const posts = [];
  const {D,storage} = ambiente({fetchFn:async (url,opts) => {
    if (opts.method === 'POST') { posts.push(JSON.parse(opts.body)); return {ok:true}; }
    const primeira = url.endsWith('=0');
    return {ok:true,json:async()=>({mais:primeira,agora:primeira?1:2,itens:[{...evento,id:'remoto',apagado:primeira?0:1}]})};
  }});
  await D.registrarRevlog(evento); await D.removerRevlogPorId('antigo');
  assert.equal((await D.sincronizarRevlog()).parado,false);
  assert.deepEqual((await D.listarRevlog()).map(e=>e.id),['teste']);
  assert.deepEqual(posts[0].apagar,['antigo']);
  assert.equal(posts[0].itens[0].id,'teste');
  assert.equal(JSON.parse(storage.getItem('vg-revlog-sinc')).desde,2);
});
test('catálogo autenticado e degradação offline, 401, 403 e 404', async () => {
  for (const status of [0,401,403,404]) {
    const {D} = ambiente({fetchFn:async (url,o) => {
      assert.equal(o.credentials,'same-origin');
      if (url.includes('p4.json')) assert.equal(o.cache,'no-cache');
      if (!status) throw Error('offline'); return {ok:false,status};
    }});
    assert.deepEqual(await D.buscarCatalogoPeriodo(4),{ok:false,status,dados:null});
    assert.equal((await D.sincronizarRevlog()).parado,true);
  }
});
test('backup v2 valida período e v3 deduplica o histórico',async () => {
  const {D} = ambiente();
  await assert.rejects(D.importarBackup({v:2,chave:'to',estado:{m:{a:1}}},['micro']));
  await D.importarBackup({v:2,chave:'micro',estado:{m:{a:1}}},['micro']);
  await D.registrarRevlog(evento);
  const b = await D.exportarBackupV3(4,['micro']);
  assert.equal((await D.importarBackup(b,['micro'])).revlogAdicionados,0);
});
test('iframe de indexação não abre storage, IndexedDB ou rede', async () => {
  const vm = require('node:vm'), fs = require('node:fs');
  const window = {__vgIndex:1,VGFsrsMotor:require('../_tema/fsrs-motor')};
  for (const key of ['indexedDB','localStorage']) Object.defineProperty(window,key,{get(){assert.fail(key)}});
  window.fetch = () => assert.fail('rede');
  vm.runInNewContext(fs.readFileSync(require.resolve('../_tema/flash-dados'),'utf8'),{window});
  const D = window.VGFlashDados;
  D.gravaPerfil({}); D.iniciarSyncRevlog();
  assert.equal((await D.registrarRevlog(evento)).gravadoIdb,false);
  assert.equal((await D.buscarCatalogoPeriodo(4)).ok,false);
});
test('cursor local do IndexedDB não trafega no progresso da conta', async () => {
  const {ambiente} = await import('../servidor/test/cliente/falsos.js');
  const a = ambiente({local:{'vg-flash:micro':'{}','vg-revlog-sinc':'{}'}});
  await require('../_tema/sincronizar').criar(a.env).empurrar();
  assert.deepEqual(Object.keys(a.pedidos[0].corpo.itens),['vg-flash:micro']);
});
test('restaura preferências e progresso diário do backup de matéria em aparelho novo', async () => {
  const {D} = ambiente(), agora=new Date(2026,8,12,10).getTime();
  const estado={v:2,m:{a:1},so:'errei',b:'a1',lib:['a1'],semAula:true,dia:{d:'2026-09-12',ok:{a:1},nov:{a:1},extraNov:10}};
  await D.importarBackup({v:2,chave:'micro',estado},['micro'],agora);
  const S=D.lerEstado('micro',agora);
  assert.equal(S.so,'errei'); assert.equal(S.b,'a1'); assert.equal(S.semAula,true);
  assert.deepEqual(S.dia,estado.dia);
});
