// Testes do _tema/hub-conta.js com um DOM falso mínimo (sem navegador).
import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { aplicarConta, iniciar } = require('../../../_tema/hub-conta.js');

class El {
  constructor(o = {}) { this.dataset = o.dataset || {}; this.cls = new Set(o.cls || []); this.attrs = {}; this.hidden = !!o.hidden; this.st = { innerHTML: o.st || '' }; this.href = o.href || ''; }
  get classList() { const s = this.cls; return { add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  querySelector() { return this.st; }
}
function montar() {
  const periodos = [4, 5, 6].map((n) => new El({ dataset: { p: String(n) }, cls: n < 6 ? ['live'] : ['soon'], st: 'orig' + n }));
  const botoes = ['entrar', 'cadastrar', 'minha', 'admin'].map((c) => new El({ dataset: { conta: c }, hidden: true }));
  const doc = {
    body: new El(),
    querySelectorAll: (s) => (s === '.period' ? periodos : s === '[data-conta]' ? botoes : []),
  };
  return { doc, periodos, botoes };
}
const icone = (n) => `<svg data-i="${n}"></svg>`;
const visiveis = (botoes) => botoes.filter((b) => !b.hidden).map((b) => b.dataset.conta);

test('404 não muda nada', () => {
  const { doc, periodos, botoes } = montar();
  aplicarConta(null, 404, doc, icone);
  assert.ok(periodos.every((p) => !p.dataset.ir && !p.cls.has('trancado')));
  assert.strictEqual(periodos[0].st.innerHTML, 'orig4');
  assert.deepStrictEqual(visiveis(botoes), []);
});

test('401: períodos no ar trancados, levam a entrar.html, botões Entrar e Criar conta', () => {
  const { doc, periodos, botoes } = montar();
  aplicarConta(null, 401, doc, icone);
  for (const p of periodos.slice(0, 2)) {
    assert.ok(p.cls.has('trancado'));
    assert.ok(!p.cls.has('live'));
    assert.strictEqual(p.dataset.ir, 'entrar.html');
    assert.ok(p.st.innerHTML.includes('data-i="fecha"'));
  }
  assert.ok(!periodos[2].cls.has('trancado'), 'Em breve não tranca');
  assert.deepStrictEqual(visiveis(botoes), ['entrar', 'cadastrar']);
});

test('logado com o 4º: 4 aberto, 5 trancado com conta.html?periodo=5', () => {
  const { doc, periodos, botoes } = montar();
  aplicarConta({ nome: 'A', admin: false, periodos: [{ periodo: 4, ate: null }] }, 200, doc, icone);
  assert.ok(!periodos[0].cls.has('trancado'));
  assert.ok(periodos[0].cls.has('live'));
  assert.ok(!periodos[0].dataset.ir);
  assert.ok(periodos[1].cls.has('trancado'));
  assert.strictEqual(periodos[1].dataset.ir, 'conta.html?periodo=5');
  assert.ok(periodos[1].st.innerHTML.includes('Comprar acesso'));
  assert.deepStrictEqual(visiveis(botoes), ['minha']);
});

test('admin vê o botão Admin', () => {
  const { doc, botoes } = montar();
  aplicarConta({ admin: true, periodos: [] }, 200, doc, icone);
  assert.deepStrictEqual(visiveis(botoes), ['minha', 'admin']);
});

test('admin vê todos os períodos abertos, mesmo sem acesso comprado', () => {
  const { doc, periodos } = montar();
  aplicarConta({ admin: true, periodos: [] }, 200, doc, icone);
  assert.ok(!periodos[0].cls.has('trancado'));
  assert.ok(!periodos[1].cls.has('trancado'));
});

test('iniciar: fetch falso 404, 401, erro de rede e 200', async () => {
  const rodar = async (resp) => {
    const { doc, periodos } = montar();
    const f = async () => { if (resp === 'falha') throw new TypeError('rede'); return { status: resp[0], json: async () => resp[1] }; };
    await iniciar(f, doc, icone);
    return periodos;
  };
  assert.ok((await rodar([404, {}])).every((p) => !p.cls.has('trancado')));
  assert.ok((await rodar('falha')).every((p) => !p.cls.has('trancado')));
  assert.ok((await rodar([401, {}]))[0].cls.has('trancado'));
  assert.ok((await rodar([200, { periodos: [{ periodo: 5 }] }]))[0].cls.has('trancado'));
});
