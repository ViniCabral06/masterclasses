const test = require('node:test'), assert = require('node:assert/strict');
const {ler} = require('./util');
const C = require('../_tema/flash-central');
test('Central usa a base visual e os módulos compartilhados', () => {
  const html = ler('flashcards.html');
  for (const src of ['tema-inicial.js','icones.js','fontes/fontes.css','base.css','liquido.js','valores.js','sincronizar.js','flash-central.js','fsrs-motor.js','flash-dados.js']) assert.ok(html.includes('_tema/'+src),src);
  assert.match(html,/data-vg-central="1"/); assert.match(html,/--vg-display:\s*var\(--vb-fonte\)/);
  assert.doesNotMatch(html,/Instrument Serif/);
});
test('links para a aula por arquitetura e imagens relativas', () => {
  for (const [k,b,suf] of [['lab','a03','#a03'],['micro','a3','#a3/s1'],['semio','a3','#a3/s1'],['farmaco','k','#k0'],['farmaco','p','#p1'],['pato','aula3','?aula=aula3'],['port','a1','']]) {
    assert.equal(C.urlAulaMaster(k,b,'P/x.html'),'P/x.html'+suf);
  }
  assert.equal(C.resolverImgCarta('_img/i.webp','https://site.test/P/x.html'),'https://site.test/P/_img/i.webp');
});
test('período por hash/query, redirecionamento e faixa do Hub', () => {
  assert.equal(C.resolverPeriodoUrl('#p5',''),5); assert.equal(C.resolverPeriodoUrl('','?p=5'),5);
  assert.equal(C.resolverPeriodoUrl('',''),null);
  assert.equal(C.resolverRedirecionamentoAcesso(401,4,'/flashcards.html'),'/entrar.html?volta=%2Fflashcards.html%3Fp%3D4');
  assert.equal(C.resolverRedirecionamentoAcesso(403,5,'/flashcards.html'),'/conta.html?periodo=5');
  assert.equal(C.resolverRedirecionamentoAcesso(200,5,'/flashcards.html'),null);
  const hub = ler('index.html');
  assert.match(hub,/id="p-flash"[^>]*hidden/); assert.match(hub,/flashcards\.html#p/);
  assert.match(hub,/!res\.ok/);
});
test('somativa com apenas parciais acelera tudo quando todas as aulas liberadas são parciais', () => {
  const M=require('../_tema/fsrs-motor'), agora=new Date(2026,8,10,10).getTime();
  const ctx={agora,perfil:{pilotoAuto:true},blocos:[{data:'2026-09-14',ciclo:'somativa',materias:['micro']}],
    focoObj:{prova:{a1:'p'}},liberadas:['a1']};
  assert.equal(M.resolverProvaMateria('micro','a1',ctx).urgencia,2);
  ctx.liberadas.push('a2');
  assert.equal(M.resolverProvaMateria('micro','a1',ctx).urgencia,0);
  assert.equal(M.resolverProvaMateria('micro','a2',ctx).urgencia,2);
});
test('aba própria Criar flashcards, ao lado de Revisar', () => {
  assert.deepEqual(C.ABAS,['Baralhos','Revisar','Criar flashcards','Estatísticas','Ajustes FSRS']);
});
test('carta com foto: junta o texto e a foto, e acha as fotos usadas', () => {
  const url='/api/fotos/'+'a'.repeat(32);
  assert.equal(C.comFotos('Que achado é este?',[url]),'Que achado é este?\n![foto]('+url+')');
  assert.equal(C.comFotos('  ',[url]),'![foto]('+url+')');
  assert.equal(C.comFotos('Só texto',[]),'Só texto');
  assert.deepEqual(C.separarFotos('Que achado?\n![foto]('+url+')'),{texto:'Que achado?',fotos:[url]});
});
test('excluir carta libera só as fotos que nenhuma outra usa', () => {
  const a='a'.repeat(32), b='b'.repeat(32);
  const carta={f:'![foto](/api/fotos/'+a+')',v:'![foto](/api/fotos/'+b+')'};
  const outras=[{f:'x',v:'![x](/api/fotos/'+b+')'}];
  assert.deepEqual(C.fotosOrfas(carta,outras),[a]);
});
test('sem botões de backup: o progresso já fica salvo na conta', () => {
  assert.doesNotMatch(ler('_tema/flash-central.js'),/Salvar backup|Importar backup|Backup e Anki/);
  assert.doesNotMatch(ler('_tema/flashcards.js'),/exp-prog|imp-prog|Backup e Anki/);
});

const idsProva = ['a1','a2','a3','a4'], dataProva = {data:'2027-01-15',ciclo:'parcial'};
const comIntervalo = {...dataProva,escopo:'sel',aulas:['a1','a2'],de:'a1',ate:'a2'};
test('intervalo de aulas da prova', () => {
  assert.deepEqual(C.montarDataProva(dataProva,{ate:'a2'},idsProva),comIntervalo);
  assert.deepEqual(C.montarDataProva(dataProva,{de:'a3',ate:'a1'},idsProva).aulas,['a1','a2','a3']);
  assert.deepEqual(C.montarDataProva(comIntervalo,{de:'a1',ate:'a4'},idsProva),dataProva);
  assert.equal(C.montarDataProva(comIntervalo,{data:''},idsProva),null);
});
test('mudar a data não apaga o intervalo, nem sem a lista de aulas', () => {
  for (const lista of [idsProva,[]]) {
    assert.deepEqual(C.montarDataProva(comIntervalo,{data:'2027-02-01'},lista),{...comIntervalo,data:'2027-02-01'});
  }
});
test('carrega o baralho quando alguma carta própria ou da turma tem aula', () => {
  const S = {tudo:false,lib:[],custom:[{id:'x'}]};
  assert.equal(C.precisaDoBaralho(S,[],undefined),false);
  assert.equal(C.precisaDoBaralho({...S,custom:[{id:'x',aula:'a8'}]},[],undefined),true);
  assert.equal(C.precisaDoBaralho(S,[{id:'t1',aula:'a1'}],'_turma'),true);
  assert.equal(C.precisaDoBaralho(S,[],'a1'),true);
});
test('sem conseguir baixar o baralho, as cartas próprias entram assim mesmo', async () => {
  const falha = async () => { throw new Error('sem conexão'); };
  const S = {tudo:false,lib:[],custom:[{id:'x',aula:'a8'}]};
  assert.deepEqual(await C.baralhoParaRevisar(S,[],undefined,falha),{baralhos:[]});
  assert.deepEqual(await C.baralhoParaRevisar({...S,lib:['_turma']},[],'_turma',falha),{baralhos:[]});
  // Quando as cartas a revisar são as do próprio baralho, o erro continua aparecendo.
  await assert.rejects(C.baralhoParaRevisar({...S,lib:['a1']},[],undefined,falha));
  await assert.rejects(C.baralhoParaRevisar(S,[],'a1',falha));
});
