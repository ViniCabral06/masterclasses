/* Acha no baralho oficial da matéria a carta que já cobre o conteúdo de uma carta da turma.
   Compara palavras (sem acento), com mais peso para as raras no baralho. Usado pelo admin. */
(function (raiz) {
  'use strict';
  const VAZIAS = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem sob sobre ' +
    'e ou mas que qual quais quando como onde quem cujo se sua seu suas seus ao aos pelo pela pelos pelas ' +
    'eh sao ser foi esta este essa esse isso isto ha tem mais menos muito entre ate apos ja nao sim ' +
    'usar usado usada indicado indicada cite descreva explique defina principal principais exemplo caso paciente').split(' '));

  // Sigla e nome por extenso contam como a mesma coisa.
  const SIGLAS = { fa: 'fibrilacao atrial', icc: 'insuficiencia cardiaca', iam: 'infarto agudo miocardio', avc: 'acidente vascular cerebral',
    dpoc: 'doenca pulmonar obstrutiva cronica', pac: 'pneumonia adquirida comunidade', itu: 'infeccao trato urinario', tvp: 'trombose venosa profunda' };
  // Lacuna vira o termo (sem o "c1::" e sem a dica); fotos e marcação saem.
  const texto = s => String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\{\{(?:c\d+::)?([\s\S]*?)(?:::[^{}]*)?\}\}/gi, ' $1 ');
  const lacunas = f => (String(f || '').match(/\{\{[^}]+\}\}/g) || []).join(' ');
  function palavras(s) {
    const limpo = texto(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[a-z]+/g, p => SIGLAS.hasOwnProperty(p) ? SIGLAS[p] : p);
    return new Set((limpo.match(/[a-z0-9]+/g) || [])
      .filter(p => (p.length > 1 || /\d/.test(p)) && !VAZIAS.has(p))
      .map(p => p.length > 3 ? p.replace(/s$/, '') : p));
  }

  // baralho = saída de lerTextoBaralho. Devolve uma função (carta {f, v}) → {carta, aula, nota} ou null.
  function comparador(baralho) {
    const itens = [], vistas = new Set();
    for (const b of baralho.baralhos) for (const c of b.cards) {
      if (vistas.has(b.id + c.f)) continue;   // cartas irmãs do cloze repetem a frase
      vistas.add(b.id + c.f);
      itens.push({ carta: c, aula: b.t, p: palavras(c.f + ' ' + c.v) });
    }
    const quantas = new Map();
    for (const i of itens) for (const p of i.p) quantas.set(p, (quantas.get(p) || 0) + 1);
    const peso = p => Math.log(1 + itens.length / (quantas.get(p) || 0.5));
    const coberto = (parte, tudo) => {
      let soma = 0, achado = 0;
      for (const p of parte) { soma += peso(p); if (tudo.has(p)) achado += peso(p); }
      return soma ? achado / soma : 0;
    };
    return function (nova) {
      const tudo = palavras(nova.f + ' ' + (nova.v || ''));
      // A resposta: o verso, ou o que está nas lacunas. Sem ela coberta, é só o mesmo assunto.
      const resposta = palavras(lacunas(nova.f) || nova.v);
      if (tudo.size < 2) return null;
      let melhor = null;
      for (const i of itens) {
        const nota = coberto(tudo, i.p);
        if (nota < 0.6 || (melhor && nota <= melhor.nota)) continue;
        if (resposta.size && coberto(resposta, i.p) < 0.5) continue;
        if ([...tudo].filter(p => i.p.has(p)).length < Math.min(3, tudo.size)) continue;
        melhor = { carta: i.carta, aula: i.aula, nota };
      }
      return melhor;
    };
  }

  const api = { palavras, comparador };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.VGFlashParecidas = api;
})(typeof window === 'undefined' ? globalThis : window);
