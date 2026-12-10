const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../_tema/fsrs-motor.js');
const { criarDados } = require('../_tema/flash-dados.js');
const { ler } = require('./util.js');

test('[Review Focus] deveIrParaPontoFragil exige reps>=3, taxa<70% e (erros>=2 ou lapses>=1)', () => {
  assert.equal(M.deveIrParaPontoFragil({ reps: 3, erros: 1, lapses: 0 }).elegivel, false); // erro único no dia 1 não polui
  assert.equal(M.deveIrParaPontoFragil({ reps: 3, erros: 2, lapses: 0 }).elegivel, true);
  assert.equal(M.deveIrParaPontoFragil({ reps: 3, erros: 1, lapses: 1 }).elegivel, true);
  assert.equal(M.deveIrParaPontoFragil({ reps: 5, erros: 1, lapses: 1 }).elegivel, false); // 80% >= 70%
});

test('montarPontoFragilDeCard converte carta Cloze e normal em open.{p,r,chaves}', () => {
  const cl = M.montarPontoFragilDeCard({
    id: 'a4:abc~1', baralhoId: 'a4', baralhoTitulo: 'Aula 4 · Estrepto',
    f: 'O *S. pneumoniae* é {{c1::diplococo Gram-positivo::morfologia}} e {{c2::optoquina sensível}}.',
    v: 'Tratar com **amoxicilina**.', cloze: true, n: 1
  }, 0.60, 1765200000000);
  assert.equal(cl.origem, 'flashcard');
  assert.equal(cl.st, 'nao');
  assert.equal(cl.tag, 'Flashcard · Retenção 60%');
  assert.ok(cl.open.p.includes('[ morfologia ]'));
  assert.ok(cl.open.r.includes('diplococo Gram-positivo'));
  assert.ok(cl.open.chaves.includes('diplococo Gram-positivo'));
  assert.ok(cl.open.chaves.includes('amoxicilina'));
});

test('[Review Focus] sincronizarPontoFragil respeita recuperação manual, recupera >=70%, suporta Undo e ignora th4/dic', () => {
  const mem = new Map();
  const storage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)) };
  const D = criarDados({ storage, motor: M });
  const meta = { id: 'a1:x', baralhoId: 'a1', baralhoTitulo: 'Aula 1', f: 'Pergunta?', v: '**Resposta** certa', cloze: false };

  const r1 = D.sincronizarPontoFragil('micro', meta, { reps: 3, erros: 1, lapses: 1 }, 0, 1000);
  assert.equal(r1.mudou, true);
  let hab = JSON.parse(storage.getItem('vg-hab:micro'));
  assert.equal(hab.m['fc:a1:x'].rec, false);

  // Simula recuperação manual no verificar.js (Dominei 2x -> rec = true)
  hab.m['fc:a1:x'].rec = true; hab.m['fc:a1:x'].ok = 2;
  storage.setItem('vg-hab:micro', JSON.stringify(hab));
  // Acerto (nota=2) com taxa ainda 67% NÃO pode reabrir rec=false
  D.sincronizarPontoFragil('micro', meta, { reps: 6, erros: 2, lapses: 1 }, 2, 2000);
  assert.equal(JSON.parse(storage.getItem('vg-hab:micro')).m['fc:a1:x'].rec, true);
  // Novo erro (nota=0) com <70% reabre
  D.sincronizarPontoFragil('micro', meta, { reps: 7, erros: 3, lapses: 2 }, 0, 3000);
  assert.equal(JSON.parse(storage.getItem('vg-hab:micro')).m['fc:a1:x'].rec, false);
  // Taxa >= 70% recupera automaticamente
  D.sincronizarPontoFragil('micro', meta, { reps: 10, erros: 3, lapses: 2 }, 2, 4000);
  assert.equal(JSON.parse(storage.getItem('vg-hab:micro')).m['fc:a1:x'].rec, true);
  // Undo restaura snapshot anterior e th4/dic são ignorados
  D.restaurarPontoFragil('micro', r1.key, null);
  assert.equal(JSON.parse(storage.getItem('vg-hab:micro')).m['fc:a1:x'], undefined);
  assert.equal(D.sincronizarPontoFragil('th4', meta, { reps: 3, erros: 2, lapses: 1 }, 0, 5000).mudou, false);
  assert.ok(ler('_tema/verificar.js').includes('vg-hab-upd'));
});
