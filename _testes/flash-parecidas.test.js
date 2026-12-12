const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { comparador } = require('../_tema/flash-parecidas.js');
const { lerTextoBaralho } = require('../_tema/fsrs-motor.js');

const baralho = lerTextoBaralho(`
# a1 | Vacinas
Qual a temperatura da rede de frio das vacinas? :: Entre +2 °C e +8 °C.
No tratamento de anafilaxia pós-vacina, a droga de escolha é {{adrenalina}} IM.
# a2 | Valvas
Qual anticoagulante na estenose mitral com fibrilação atrial? :: Varfarina, alvo RNI 2 a 3.
`);
const achar = comparador(baralho);

test('mesma pergunta com outras palavras é coberta', () => {
  const r = achar({ f: 'Na estenose mitral com FA, que anticoagulante usar?', v: 'Varfarina' });
  assert.strictEqual(r.aula, 'Valvas');
});

test('carta em frase com lacuna bate com pergunta e resposta', () => {
  assert.strictEqual(achar({ f: 'A droga de escolha na anafilaxia pós-vacina é a {{c1::adrenalina}}' }).aula, 'Vacinas');
});

test('mesmo assunto com outra resposta não é coberto', () => {
  assert.strictEqual(achar({ f: 'Qual anticoagulante é contraindicado na estenose mitral com fibrilação atrial?', v: 'Rivaroxabana e dabigatrana (DOACs)' }), null);
});

test('conteúdo novo não é marcado', () => {
  assert.strictEqual(achar({ f: 'Qual o agente da febre reumática?', v: 'Streptococcus pyogenes' }), null);
});

test('cada carta do baralho oficial é coberta por ela mesma', () => {
  const real = lerTextoBaralho(fs.readFileSync(path.join(__dirname, '../_tema/flash/dic.txt'), 'utf8'));
  const f = comparador(real);
  const cartas = real.baralhos.flatMap(b => b.cards);
  assert.ok(cartas.length > 10);
  for (const c of cartas) assert.ok(f(c), c.f);
});
