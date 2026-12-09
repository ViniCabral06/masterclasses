const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../_tema/fsrs-motor.js');
const { RAIZ, ler } = require('./util.js');

test('[Review Focus] p4.json e p5.json respeitam isolamento por período e contagem Cloze exata', () => {
  const p4 = JSON.parse(ler('_tema/flash/p4.json'));
  const p5 = JSON.parse(ler('_tema/flash/p5.json'));
  assert.equal(p4.periodo, 4);
  assert.equal(p5.periodo, 5);
  const ks4 = p4.materias.map(m => m.k);
  const ks5 = p5.materias.map(m => m.k);
  assert.ok(!ks4.includes('to') && !ks4.includes('th4') && !ks4.includes('dic'));
  assert.ok(ks5.includes('to') && !ks5.includes('micro'));

  for (const cat of [p4, p5]) {
    for (const m of cat.materias) {
      assert.match(m.corClaro, /^#[0-9a-f]{6}$/i);
      assert.match(m.corEscuro, /^#[0-9a-f]{6}$/i);
      const parsed = M.lerTextoBaralho(ler(`_tema/flash/${m.k}.txt`));
      const esperadoTotal = parsed.baralhos.reduce((acc, b) => acc + b.cards.length, 0);
      assert.equal(m.cartas, esperadoTotal, `Total divergente em ${m.k}`);
      for (const b of parsed.baralhos) {
        assert.equal(m.cartasPorAula[b.id], b.cards.length, `Aula ${b.id} divergente em ${m.k}`);
      }
    }
  }
});
