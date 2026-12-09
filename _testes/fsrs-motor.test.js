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
