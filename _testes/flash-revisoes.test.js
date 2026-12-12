const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../_tema/fsrs-motor.js');
const T0 = new Date(2026, 8, 20, 14, 0, 0).getTime();
const ev = (d, extra) => ({ ts: T0 - d * M.DIA, mat: 'micro', stateAntes: 'rev', elapsedDias: 3, ...extra });

test('serieRevisoes separa por fase, soma o tempo com teto e calcula os dias estudados', () => {
  const s = M.serieRevisoes({ agora: T0, dias: 30, eventos: [
    ev(0, { ms: 5000 }), ev(0, { elapsedDias: 40, ms: 900000 }), ev(1, { stateAntes: 'new' }),
    ev(1, { stateAntes: 'relearn' }), ev(45), ev(2, { apagado: 1 }) ] });
  assert.equal(s.barras.length, 30);
  assert.equal(s.total, 4);
  assert.equal(s.diasEstudados, 2);
  assert.equal(s.ms, 5000 + M.TETO_MS);
  assert.equal(s.comTempo, 2);
  const hoje = s.barras[29], ontem = s.barras[28];
  assert.deepEqual([hoje.jovens.n, hoje.maduras.n, ontem.aprendendo.n, ontem.reaprendendo.n], [1, 1, 1, 1]);
});

test('serieRevisoes agrupa por semana e filtra por matéria', () => {
  const eventos = [ev(0), ev(8), ev(8, { mat: 'pato' })];
  const s = M.serieRevisoes({ agora: T0, dias: 90, eventos, mat: 'micro' });
  assert.equal(s.barras.length, 13);
  assert.equal(s.total, 2);
  assert.equal(s.barras[12].n, 1);
  assert.equal(s.barras[11].n, 1);
});
