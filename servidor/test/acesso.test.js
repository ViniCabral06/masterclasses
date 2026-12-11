import { test, expect, describe } from 'vitest';
import { normalizar, periodoDe, fimDoAcesso, decidir } from '../src/acesso.js';

const mapa = {
  publico: ['index.html', 'entrar.html'],
  logado: ['conta.html'],
  admin: ['_tema/editor-chave.json', 'admin.html'],
  tema: ['_tema/'],
  pastas: { 'Patologia médica/': 4, 'Técnicas operatórias/': 5 },
  arquivos: { '_tema/questoes/pato.json': 4, '_tema/busca/p5.json': 5 },
  periodos: [4, 5],
};
const PAT = 'Patologia médica/x.html';
const aluno = (...p) => ({ admin: false, bloqueado: false, periodos: p });
const p4 = aluno({ periodo: 4, ate: '2027-07-10' });

describe('normalizar', () => {
  test('decodifica e normaliza NFC', () => {
    expect(normalizar('/Patologia%20m%C3%A9dica/_img/a.webp')).toBe('Patologia médica/_img/a.webp');
    expect(normalizar('/Patologia me\u0301dica/_img/a.webp')).toBe('Patologia médica/_img/a.webp');
  });
  test('index e nulos', () => {
    expect(normalizar('/')).toBe('index.html');
    expect(normalizar('/a/')).toBe('a/index.html');
    expect(normalizar('/a/../publicar.py')).toBeNull();
    expect(normalizar('/%E0')).toBeNull();
    expect(normalizar('/%2e%2e/x')).toBeNull();
    expect(normalizar('/_tema/./editor-chave.json')).toBeNull();
    expect(normalizar('/_tema//editor-chave.json')).toBeNull();
    expect(normalizar('/a//b')).toBeNull();
    expect(normalizar('//a')).toBeNull();
    expect(normalizar('/Técnicas operatórias/./x')).toBeNull();
    expect(normalizar('/a%5Cb')).toBeNull();
    expect(normalizar('/a' + String.fromCharCode(92) + 'b')).toBeNull();
  });
});

test('fimDoAcesso trata virada de mês e ano', () => {
  expect(fimDoAcesso('2027-07-10').toISOString()).toBe('2027-07-11T03:00:00.000Z');
  expect(fimDoAcesso('2027-12-31').toISOString()).toBe('2028-01-01T03:00:00.000Z');
  expect(fimDoAcesso('2028-02-29').toISOString()).toBe('2028-03-01T03:00:00.000Z');
});

test('periodoDe', () => {
  expect(periodoDe('index.html', mapa)).toBe('publico');
  expect(periodoDe('_tema/editor-chave.json', mapa)).toBe('admin');
  expect(periodoDe('_tema/busca/p5.json', mapa)).toBe(5);
  expect(periodoDe('_tema/vidro.js', mapa)).toBe('tema');
  expect(periodoDe(PAT, mapa)).toBe(4);
  expect(periodoDe('publicar.py', mapa)).toBeNull();
});

test('pasta irmã com prefixo parecido não casa', () => {
  expect(periodoDe('Patologia médica2/x', mapa)).toBeNull();
  const u = aluno({ periodo: 4, ate: '2027-07-10' });
  expect(decidir('Patologia médica2/x', mapa, u, new Date('2027-01-01T00:00:00Z')).motivo).toBe('proibido');
});

test('prefixo mais longo vence', () => {
  const m = { ...mapa, pastas: { 'A/': 4, 'A/B/': 5 } };
  expect(periodoDe('A/B/x', m)).toBe(5);
  expect(periodoDe('A/x', m)).toBe(4);
});

describe('decidir', () => {
  const agora = new Date('2027-07-11T02:59:59Z');
  test('sem usuário', () => {
    expect(decidir('index.html', mapa, null, agora)).toEqual({ ok: true, motivo: 'publico' });
    expect(decidir(PAT, mapa, null, agora)).toEqual({ ok: false, motivo: 'login' });
    expect(decidir(null, mapa, null, agora).motivo).toBe('proibido');
  });
  test('aluno do 4', () => {
    expect(decidir(PAT, mapa, p4, agora).ok).toBe(true);
    expect(decidir(PAT, mapa, p4, new Date('2027-07-11T03:00:00Z')).motivo).toBe('periodo');
    expect(decidir('Técnicas operatórias/x.html', mapa, p4, agora).motivo).toBe('periodo');
    expect(decidir('_tema/questoes/pato.json', mapa, p4, agora).ok).toBe(true);
    expect(decidir('_tema/busca/p5.json', mapa, p4, agora).motivo).toBe('periodo');
    expect(decidir('_tema/vidro.js', mapa, p4, agora).ok).toBe(true);
    expect(decidir('_tema/editor-chave.json', mapa, p4, agora).motivo).toBe('proibido');
    expect(decidir('publicar.py', mapa, p4, agora).motivo).toBe('proibido');
    expect(decidir('CLAUDE.md', mapa, p4, agora).motivo).toBe('proibido');
  });
  test('4 vencido e 5 válido', () => {
    const u = aluno({ periodo: 4, ate: '2027-01-01' }, { periodo: 5, ate: '2027-12-31' });
    expect(decidir('_tema/vidro.js', mapa, u, agora).ok).toBe(true);
    expect(decidir(PAT, mapa, u, agora).motivo).toBe('periodo');
  });
  test('conta nova sem período', () => {
    const u = aluno();
    expect(decidir('conta.html', mapa, u, agora).ok).toBe(true);
    expect(decidir('admin.html', mapa, u, agora).motivo).toBe('proibido');
    expect(decidir('_tema/vidro.js', mapa, u, agora).motivo).toBe('periodo');
  });
  test('admin e bloqueado', () => {
    const adm = { admin: true, bloqueado: false, periodos: [] };
    expect(decidir('_tema/editor-chave.json', mapa, adm, agora).ok).toBe(true);
    expect(decidir(PAT, mapa, adm, agora).ok).toBe(true);
    expect(decidir('publicar.py', mapa, adm, agora).motivo).toBe('proibido');
    const bl = { admin: false, bloqueado: true, periodos: [] };
    expect(decidir(PAT, mapa, bl, agora).motivo).toBe('bloqueado');
    expect(decidir('conta.html', mapa, bl, agora).motivo).toBe('bloqueado');
  });
});
test('Central e catálogos aplicam as regras ao aluno comum', () => {
  const m = {...mapa, admin:[...mapa.admin,'_tema/calendario-provas.json'], arquivos:{...mapa.arquivos,
    'flashcards.html':'tema','_tema/flash/p4.json':4,'_tema/flash/p5.json':5,'_tema/flash/micro.txt':4,'_tema/flash/to.txt':5}};
  const decide = (p,u) => decidir(p,m,u,new Date('2027-01-01'));
  expect(decide('flashcards.html',null).motivo).toBe('login');
  expect(decide('flashcards.html',{...p4,bloqueado:true}).motivo).toBe('bloqueado');
  expect(decide('flashcards.html',aluno()).motivo).toBe('periodo');
  for (const p of ['flashcards.html','_tema/flash/p4.json','_tema/flash/micro.txt']) expect(decide(p,p4).ok).toBe(true);
  for (const p of ['_tema/flash/p5.json','_tema/flash/to.txt']) expect(decide(p,p4).motivo).toBe('periodo');
  expect(decide('_tema/calendario-provas.json',p4).motivo).toBe('proibido');
  for (const p of [...Object.keys(m.arquivos),...m.admin]) expect(decide(p,{admin:true}).ok).toBe(true);
});
