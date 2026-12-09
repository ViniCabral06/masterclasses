// Checagens estáticas das telas de entrar, conta e admin (não há navegador de teste).
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'paginas');
const PAGINAS = ['entrar.html', 'conta.html', 'admin.html'];
const ler = (n) => fs.readFileSync(path.join(PASTA, n), 'utf8');

for (const p of PAGINAS) {
  test(`${p} carrega o tema do site`, () => {
    const s = ler(p);
    for (const a of ['_tema/base.css', '_tema/vidro.css', '_tema/tema-inicial.js', '_tema/icones.js', '_tema/liquido.js']) {
      assert.ok(s.includes(a), `${p} não referencia ${a}`);
    }
  });

  test(`${p} não tem emoji`, () => {
    const m = ler(p).match(/\p{Extended_Pictographic}/gu);
    assert.deepStrictEqual(m, null);
  });

  test(`${p} não deixa texto da API virar HTML`, () => {
    const s = ler(p);
    // innerHTML só recebe vazio ou ícone estático; nada concatenado com dados.
    const linhas = s.split('\n').filter((l) => /innerHTML/.test(l));
    for (const l of linhas) {
      assert.match(l, /innerHTML\s*=\s*(''|VGIcone\('[a-z-]+'\));/, `innerHTML suspeito: ${l.trim()}`);
    }
    assert.ok(!/insertAdjacentHTML|document\.write|outerHTML/.test(s), 'API de HTML cru proibida');
  });

  test(`${p} não usa backdrop-filter fora da barra fixa`, () => {
    const s = ler(p);
    const regras = s.match(/[^{}]+\{[^{}]*backdrop-filter[^{}]*\}/g) || [];
    for (const r of regras) assert.match(r, /\.barra\b/, `backdrop-filter em: ${r.slice(0, 60)}`);
  });
}

test('páginas dinâmicas montam o DOM com textContent (helper h)', () => {
  for (const p of ['conta.html', 'admin.html']) {
    const s = ler(p);
    assert.match(s, /function h\(tag, classe, texto\)/, `${p} sem helper h`);
    assert.match(s, /\.textContent = texto/, `${p} não usa textContent`);
  }
});

test('mensagens exigidas aparecem nas telas', () => {
  const e = ler('entrar.html'), a = ler('admin.html'), c = ler('conta.html');
  assert.ok(e.includes('Sua conta está bloqueada. Fale com a gente no WhatsApp.'));
  assert.ok(e.includes('Chame a gente no WhatsApp que geramos uma senha nova.'));
  assert.ok(e.includes('Não consegui carregar os períodos.'));
  assert.ok(a.includes('Só para admins.'));
  assert.ok(a.includes('Perto do limite grátis: considere o plano de US$ 5'));
  assert.ok(c.includes('Aguardando liberação (até 24h)'));
  assert.ok(c.includes('Vencido · Renovar para o próximo semestre'));
  assert.ok(c.includes("'Enviar comprovante'") && c.includes("' no WhatsApp'"));
});

function carregarVolta() {
  const m = ler('entrar.html').match(/<script id="vg-volta">([\s\S]*?)<\/script>/);
  assert.ok(m, 'bloco vg-volta não encontrado');
  const ctx = vm.createContext({});
  vm.runInContext(m[1], ctx);
  return (v) => vm.runInContext('voltaSegura', ctx)(v);
}

test('volta: só aceita caminho relativo do próprio site', () => {
  const volta = carregarVolta();
  for (const ok of ['/', '/conta.html', '/admin.html?x=1', '/fisio/aulas/a.html#s2']) {
    assert.strictEqual(volta(ok), ok);
  }
  for (const ruim of [
    null, undefined, '', 'conta.html', '//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)',
    'http://x', '/\t/evil.com', '/\n/evil.com', '/a\\b', '\\\\evil.com', ' /conta', 42,
  ]) {
    assert.strictEqual(volta(ruim), '/', `deveria barrar ${JSON.stringify(ruim)}`);
  }
});
