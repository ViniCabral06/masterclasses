const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../_tema/fsrs-motor.js');

const DIA = M.DIA;
const T0 = new Date(2026, 8, 10, 10, 0, 0).getTime();

test('W_PADRAO tem 21 pesos oficiais FSRS-6 e intervalo(S, 0.9) ≈ S', () => {
  assert.equal(M.W_PADRAO.length, 21);
  assert.equal(M.W_PADRAO[0], 0.212);
  assert.equal(M.W_PADRAO[20], 0.1542);
  assert.equal(M.intervalo(10, 0.90, 365), 10);
  assert.ok(M.intervalo(10, 0.85, 365) > 15);
  assert.ok(M.intervalo(10, 0.95, 365) < 7);
});

test('card novo segue passos 1m/6m/10m e Fácil gradua direto para rev', () => {
  const r0 = M.proxSrs(null, 0, T0);
  const r1 = M.proxSrs(null, 1, T0);
  const r2 = M.proxSrs(null, 2, T0);
  const r3 = M.proxSrs(null, 3, T0);
  assert.equal(r0.card.fase, 'learn'); assert.equal(r0.mins, 1); assert.equal(r0.card.erros, 1);
  assert.equal(r1.card.fase, 'learn'); assert.equal(r1.mins, 6);
  assert.equal(r2.card.fase, 'learn'); assert.equal(r2.mins, 10); assert.equal(r2.card.step, 1);
  assert.equal(r3.card.fase, 'rev');   assert.equal(r3.mins, 0); assert.ok(r3.ivl >= 1);
  assert.equal(r3.card.algo, 'fsrs6');
});

test('revisão garante monotonicidade 1 <= Hard <= Good <= Easy e teto não trunca estabilidade s', () => {
  const base = { algo: 'fsrs6', fase: 'rev', step: 0, s: 10, d: 5, ivl: 10, reps: 3, lapses: 0, erros: 0, last: T0 - 10 * DIA, due: T0 };
  const h = M.proxSrs(base, 1, T0, { retencao: 0.90, maxIvl: 365 });
  const g = M.proxSrs(base, 2, T0, { retencao: 0.90, maxIvl: 365 });
  const e = M.proxSrs(base, 3, T0, { retencao: 0.90, maxIvl: 365 });
  assert.ok(h.ivl >= 1 && h.ivl < g.ivl && g.ivl < e.ivl);

  const cap = M.proxSrs(base, 2, T0, { retencao: 0.90, maxIvl: 5 });
  assert.equal(cap.ivl, 5);
  assert.equal(cap.card.s, g.card.s); // maxIvl limita due/ivl, nunca trunca s!
});

test('[Review Focus] virada de meia-noite 23h -> 08h conta elapsedDias = 1 (não same-day)', () => {
  const t23 = new Date(2026, 8, 10, 23, 0, 0).getTime();
  const t08 = new Date(2026, 8, 11, 8, 0, 0).getTime();
  const card = { algo: 'fsrs6', fase: 'rev', step: 0, s: 2, d: 5, ivl: 1, reps: 2, lapses: 0, erros: 0, last: t23, due: M.inicioDia(t08) };
  const r = M.proxSrs(card, 2, t08, { retencao: 0.90, maxIvl: 365 });
  assert.equal(r.elapsedDias, 1);
  assert.ok(r.card.s > card.s);
});

test('relearn aplica S_lapse na entrada e não reaplica S_lapse ao graduar', () => {
  const rev = { algo: 'fsrs6', fase: 'rev', step: 0, s: 20, d: 5, ivl: 20, reps: 5, lapses: 0, erros: 0, last: T0 - 20 * DIA, due: T0 };
  const erro = M.proxSrs(rev, 0, T0);
  assert.equal(erro.card.fase, 'relearn');
  assert.equal(erro.mins, 10);
  assert.equal(erro.card.lapses, 1);
  assert.ok(erro.card.s < rev.s && erro.card.s >= 0.1);
  const grad = M.proxSrs(erro.card, 2, T0 + 10 * M.MIN);
  assert.equal(grad.card.fase, 'rev');
  assert.ok(grad.card.s >= erro.card.s);
});

test('migrarCardSm2 preserva due/lapses/erros, sai do ease hell e trata legado S.m=1 e S.m=0', () => {
  const hell = { fase: 'rev', step: 0, ivl: 12, ease: 1.3, reps: 8, lapses: 4, erros: 5, due: T0 + 2 * DIA };
  const m1 = M.migrarCardSm2(hell, 1, T0);
  assert.equal(m1.algo, 'fsrs6');
  assert.equal(m1.s, 12);
  assert.equal(m1.d, 9);
  assert.equal(m1.due, hell.due);
  assert.equal(m1.lapses, 4);
  assert.equal(m1.erros, 5);

  const bom = M.migrarCardSm2({ fase: 'rev', ivl: 15, ease: 2.5, reps: 4, lapses: 0, erros: 0, due: T0 }, 1, T0);
  assert.equal(bom.d, 4);

  const leg1 = M.migrarCardSm2(null, 1, T0);
  assert.equal(leg1.fase, 'rev'); assert.equal(leg1.s, 1); assert.equal(leg1.due, 0);

  const leg0 = M.migrarCardSm2(null, 0, T0);
  assert.equal(leg0.fase, 'relearn'); assert.equal(leg0.lapses, 1); assert.equal(leg0.due, 0);
});
test('[Review Focus] diasAteData usa Date.UTC sem deslocamento em UTC-3 e pós-prova relaxa', () => {
  const agora = new Date(2026, 8, 22, 0, 30, 0).getTime(); // 2026-09-22 00:30 local
  assert.equal(M.diasAteData('2026-09-22', agora), 0);
  assert.equal(M.diasAteData('2026-09-23', agora), 1);
  assert.equal(M.diasAteData('2026-09-21', agora), -1);

  const blocos = [
    { id: 'b1', ciclo: 'parcial', rotulo: 'Parcial · Bloco 1', data: '2026-09-21', materias: ['farmaco', 'micro', 'lab'] },
    { id: 'b2', ciclo: 'parcial', rotulo: 'Parcial · Bloco 2', data: '2026-09-25', materias: ['pato', 'img'] },
    { id: 'b3', ciclo: 'somativa', rotulo: 'Somativa · Bloco 1', data: '2026-11-10', materias: ['farmaco', 'micro'] }
  ];
  const perfil = { retencaoBase: 0.90, maxIvl: 365, pilotoAuto: true, datasCustom: {} };
  const rFarm = M.resolverProvaMateria('farmaco', 'k', { agora, perfil, blocos });
  assert.equal(rFarm.urgencia, 0); // Bloco 1 passou ontem -> relaxa para 90% (próxima é Somativa >21d)
  assert.equal(rFarm.retencao, 0.90);

  const rPato = M.resolverProvaMateria('pato', 'aula1', { agora, perfil, blocos });
  assert.equal(rPato.urgencia, 2); // 3 dias -> semana da prova
  assert.equal(rPato.retencao, 0.95);
  assert.equal(rPato.maxIvl, 2);   // diasAte - 1 = 2
});

test('normalizarFocoProva casa farmaco (k0/p1 -> k/p), port (cons -> a1) e baralhos especiais', () => {
  const agora = new Date(2026, 8, 16, 10, 0, 0).getTime(); // 5 dias antes de 2026-09-21
  const blocos = [{ id: 'b1', ciclo: 'parcial', rotulo: 'Bloco 1', data: '2026-09-21', materias: ['farmaco', 'port', 'pato'] }];
  const perfil = { retencaoBase: 0.90, maxIvl: 365, pilotoAuto: true, datasCustom: {} };

  const focoFarm = { prova: { k0: 'p', p1: 's' } };
  assert.equal(M.resolverProvaMateria('farmaco', 'k', { agora, perfil, blocos, focoObj: focoFarm }).urgencia, 2);
  assert.equal(M.resolverProvaMateria('farmaco', 'p', { agora, perfil, blocos, focoObj: focoFarm }).urgencia, 0);
  assert.equal(M.resolverProvaMateria('farmaco', '_custom', { agora, perfil, blocos, focoObj: focoFarm }).urgencia, 2);

  const focoPort = { prova: { cons: 'p', obito: 's' } };
  assert.equal(M.resolverProvaMateria('port', 'a1', { agora, perfil, blocos, focoObj: focoPort }).urgencia, 2);
  assert.equal(M.resolverProvaMateria('port', 'a8', { agora, perfil, blocos, focoObj: focoPort }).urgencia, 0);
  assert.equal(M.resolverProvaMateria('port', 'doc', { agora, perfil, blocos, focoObj: focoPort }).urgencia, 2);
});

test('escolherProximaCarta prioriza bloco urgente e aplica anti-monotonia no modo misturado', () => {
  const agora = T0;
  const stRev = { algo: 'fsrs6', fase: 'rev', s: 5, d: 5, ivl: 5, last: agora - 6 * DIA, due: agora - DIA };
  const itens = [
    { id: 'f1', mat: 'farmaco', bid: 'k', st: stRev, m: 1, nv: 2, ordem: 0, urgencia: 2 },
    { id: 'm1', mat: 'micro',   bid: 'a1', st: stRev, m: 1, nv: 2, ordem: 1, urgencia: 2 },
    { id: 'h1', mat: 'huma',    bid: 'a02', st: stRev, m: 1, nv: 5, ordem: 2, urgencia: 0 }
  ];
  // Após 2 cartas seguidas de farmaco, deve escolher micro (mesma urgência 2), não huma (urgência 0)
  const prox = M.escolherProximaCarta(itens, { agora, misturar: true, ultimasMats: ['farmaco', 'farmaco'] });
  assert.equal(prox.id, 'm1');
  // Com misturar: false, continua em farmaco (bloco contínuo por matéria)
  const proxSeq = M.escolherProximaCarta(itens, { agora, misturar: false, ultimasMats: ['farmaco', 'farmaco'] });
  assert.equal(proxSeq.id, 'f1');
});

const aulasProva = [{id:'a1',aulas:['a1']},{id:'a2',aulas:['a2','extra']},{id:'pega',aulas:['pega']}];
const intervaloA1 = {data:'2027-01-15',ciclo:'parcial',escopo:'sel',aulas:['a1'],de:'a1',ate:'a1'};
const ctxProva = {agora:new Date(2027,0,10,12).getTime(),perfil:{datasCustom:{img:intervaloA1}}};
const urg = (b,c={},x=ctxProva) => M.resolverProvaCarta('img',b,c,aulasProva,x).urgencia;

test('só a aula que cai acelera, no site e nas cartas próprias e da turma', () => {
  assert.equal(urg(aulasProva[0]),2);
  assert.equal(urg(aulasProva[1]),0);
  for (const id of ['_custom','_turma']) {
    assert.equal(urg({id},{aula:'a1'}),2);
    assert.equal(urg({id},{aula:'a2'}),0);
    assert.equal(urg({id},{aula:'extra'}),0);
  }
});
test('sem aula, com aula que não existe mais ou fora de aula, continua acelerando', () => {
  assert.equal(urg({id:'_custom'}),2);
  assert.equal(urg({id:'_custom'},{aula:'a99'}),2);
  assert.equal(urg(aulasProva[2]),2);
});
test('o intervalo escolhido vale no lugar das marcas do Foco', () => {
  const x = {...ctxProva,focoObj:{prova:{a2:'p'}}};
  assert.equal(urg(aulasProva[0],{},x),2);
  assert.equal(urg(aulasProva[1],{},x),0);
});
