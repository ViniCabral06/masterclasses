const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../_tema/fsrs-motor.js');

const DIA = M.DIA;
const T0 = new Date(2026, 8, 20, 14, 0, 0).getTime();

test('lerTextoBaralho gera cartas irmãs Cloze {{c1::...}} {{c2::...}} com idCarta único', () => {
  const txt = '@titulo Micro\n# a1 | Aula 1\n{{c1::MRSA}} usa o gene {{c2::mecA::gene}} :: PBP2a :: Caiu em 4 provas\nPergunta :: Resposta\n';
  const d = M.lerTextoBaralho(txt);
  assert.equal(d.baralhos.length, 1);
  assert.equal(d.baralhos[0].cards.length, 3);
  const ids = d.baralhos[0].cards.map(c => M.idCarta(d.baralhos[0], c));
  assert.equal(new Set(ids).size, 3);
  assert.ok(ids[0].endsWith('~1') && ids[1].endsWith('~2'));
});

test('calcularEstatisticasPeriodo calcula True Retention (rating>=2, vencidas), separada por matéria, maturidade, previsão e heatmap', () => {
  const revlog = [
    // 5 revisões vencidas em micro: 4 acertos (rating 2,3,3,4) + 1 erro (1) -> 80%
    { ts: T0 - 1 * DIA, per: 4, mat: 'micro', rating: 2, stateAntes: 'rev', dueAntes: T0 - 2 * DIA, rPrevista: 0.9 },
    { ts: T0 - 1 * DIA, per: 4, mat: 'micro', rating: 3, stateAntes: 'rev', dueAntes: T0 - 2 * DIA, rPrevista: 0.9 },
    { ts: T0 - 2 * DIA, per: 4, mat: 'micro', rating: 3, stateAntes: 'rev', dueAntes: T0 - 3 * DIA, rPrevista: 0.9 },
    { ts: T0 - 2 * DIA, per: 4, mat: 'micro', rating: 4, stateAntes: 'rev', dueAntes: T0 - 3 * DIA, rPrevista: 0.9 },
    { ts: T0 - 3 * DIA, per: 4, mat: 'micro', rating: 1, stateAntes: 'rev', dueAntes: T0 - 4 * DIA, rPrevista: 0.9 },
    // antecipada (dueAntes > ts) NÃO deve entrar no True Retention
    { ts: T0 - 1 * DIA, per: 4, mat: 'micro', rating: 1, stateAntes: 'rev', dueAntes: T0 + 5 * DIA, rPrevista: 0.99 },
    // farmaco tem só 3 revisões (< 5) -> retencao30d null
    { ts: T0, per: 4, mat: 'farmaco', rating: 3, stateAntes: 'rev', dueAntes: T0 - DIA, rPrevista: 0.9 },
    { ts: T0, per: 4, mat: 'farmaco', rating: 3, stateAntes: 'rev', dueAntes: T0 - DIA, rPrevista: 0.9 },
    { ts: T0, per: 4, mat: 'farmaco', rating: 3, stateAntes: 'rev', dueAntes: T0 - DIA, rPrevista: 0.9 }
  ];
  const estados = {
    micro: {
      lib: ['a1'], tudo: false, histDias: { [M.dataStr(T0)]: 2 },
      s: {
        'a1:1': { algo: 'fsrs6', fase: 'rev', s: 30, d: 4, ivl: 30, due: M.inicioDia(T0, 5) },
        'a1:2': { algo: 'fsrs6', fase: 'rev', s: 10, d: 6, ivl: 10, due: M.inicioDia(T0, -2) }, // atrasada -> barra Hoje (d=0)
        'a1:3': { algo: 'fsrs6', fase: 'learn', s: 1, d: 5, ivl: 0, due: T0 }
      }, m: {}
    },
    farmaco: { lib: [], tudo: false, histDias: {}, s: {}, m: {} }
  };
  const cartas = {
    micro: [{ id: 'a1:1', bid: 'a1' }, { id: 'a1:2', bid: 'a1' }, { id: 'a1:3', bid: 'a1' }, { id: 'a1:4', bid: 'a1' }],
    farmaco: []
  };
  const st = M.calcularEstatisticasPeriodo({
    agora: T0, periodo: 4,
    materias: [{ k: 'micro', nome: 'Microbiologia' }, { k: 'farmaco', nome: 'Farmacologia' }],
    estadosPorMat: estados, cartasPorMat: cartas, revlogPeriodo: revlog, totalRevlogGlobal: 420
  });
  assert.equal(st.retencao30d, 87.5); // 7/8 vencidas
  assert.equal(st.porMateria.find(x => x.k === 'micro').retencao30d, 80);
  assert.equal(st.porMateria.find(x => x.k === 'farmaco').retencao30d, null);
  assert.equal(st.estabilidadeMedia, 20);
  assert.deepEqual(st.maturidade, { novas: 1, aprendendo: 1, jovens: 1, maduras: 1, total: 4 });
  assert.equal(st.previsao30d.length, 30);
  assert.equal(st.previsao30d[0].n, 1); // atrasada cai em Hoje
  assert.equal(st.previsao30d[5].n, 1);
  assert.equal(st.heatmap.length, 84);
  assert.equal(st.streak, 4); // hoje (T0) + -1 + -2 + -3
  assert.equal(st.totalRevlogGlobal, 420);
});

test('mesclarEstadoBackup mantém revisão mais recente, une lib/custom e migra SM-2', () => {
  const atual = { v: 3, lib: ['a1'], custom: [{ id: 'u1', f: 'A', v: 'B' }], s: { 'a1:x': { algo: 'fsrs6', fase: 'rev', s: 12, d: 4, ivl: 12, last: T0, due: T0 + 12 * DIA } }, m: { 'a1:x': 1 }, histDias: { '2026-09-20': 5 } };
  const antigoV2 = { v: 2, lib: ['a2'], custom: [{ id: 'u2', f: 'C', v: 'D' }], s: { 'a1:x': { fase: 'rev', ivl: 3, ease: 2.5, due: T0 - 5 * DIA }, 'a2:y': { fase: 'rev', ivl: 7, ease: 1.5, due: T0 + 7 * DIA } }, m: { 'a2:y': 1 }, histDias: { '2026-09-20': 2, '2026-09-19': 4 } };
  const res = M.mesclarEstadoBackup(atual, antigoV2, T0);
  assert.equal(res.s['a1:x'].s, 12); // manteve o mais recente
  assert.equal(res.s['a2:y'].algo, 'fsrs6'); assert.equal(res.s['a2:y'].s, 7);
  assert.deepEqual(res.lib.sort(), ['a1', 'a2']);
  assert.equal(res.custom.length, 2);
  assert.equal(res.histDias['2026-09-20'], 5);
  assert.equal(res.histDias['2026-09-19'], 4);
});
