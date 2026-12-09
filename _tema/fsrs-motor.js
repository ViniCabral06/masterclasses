(function (raiz) {
  'use strict';
  const MIN = 60000, DIA = 86400000;
  const PASSOS_APR = Object.freeze([1, 10]), PASSOS_REAPR = Object.freeze([10]);
  const W_PADRAO = Object.freeze([0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194,
    0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729,
    0.5425, 0.0912, 0.0658, 0.1542]);
  const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
  function inicioDia(agora, dias = 0) {
    const d = new Date(agora);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias).getTime();
  }
  function normalizaPesos(p) {
    return Array.isArray(p) && p.length === 21 && Array.from(p).every(Number.isFinite) && p[20] > 0 ? p : W_PADRAO;
  }
  function fator(w) { return Math.expm1(Math.log(0.9) / -w[20]); }
  function retrievability(t, s, pesos) {
    const w = normalizaPesos(pesos);
    return (1 + fator(w) * Math.max(0, t) / Math.max(0.01, s)) ** -w[20];
  }
  function intervalo(s, r = 0.9, maxIvl = 365, pesos) {
    const w = normalizaPesos(pesos);
    const dias = s / fator(w) * Math.expm1(Math.log(limitar(r, 0.75, 0.97)) / -w[20]);
    return limitar(Math.round(dias), 1, Math.max(1, Math.floor(maxIvl)));
  }
  function faseCard(c, m) {
    if (c) return c.fase || (c.ivl > 0 ? 'rev' : c.due ? 'relearn' : 'new');
    return m === 1 ? 'rev' : m === 0 ? 'relearn' : 'new';
  }
  function migrarCardSm2(cur, m, agora = Date.now()) {
    const fase = faseCard(cur, m), c = cur || {};
    const card = { algo: 'fsrs6', fase, step: c.step || 0, s: 0, d: 0, ivl: c.ivl || 0,
      reps: c.reps || 0, lapses: c.lapses || 0, erros: c.erros || 0, last: 0, due: c.due || 0 };
    if (!cur && fase !== 'new') {
      return { ...card, s: m ? 1 : 0.4, d: m ? 5 : 6.5, ivl: 1, reps: 1,
        lapses: m ? 0 : 1, erros: m ? 0 : 1, last: agora - DIA };
    }
    if (fase === 'new') return card;
    card.d = limitar(10 - ((c.ease || 2.5) - 1.3) * 5, 2, 9);
    if (fase === 'rev') {
      card.s = Math.max(1, card.ivl);
      card.last = (card.due || agora) - card.s * DIA;
    } else {
      card.s = Math.max(0.4, card.ivl || W_PADRAO[card.erros || fase === 'relearn' ? 0 : 1]);
      card.last = card.due ? card.due - 10 * MIN : agora;
    }
    return card;
  }
  function normalizaCard(c, m, agora) {
    if (c && c.algo === 'fsrs6') return { step: 0, reps: 0, lapses: 0, erros: 0, due: 0, last: 0, ...c };
    return migrarCardSm2(c, m, agora);
  }
  function dificuldadeInicial(g, w) {
    return limitar(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);
  }
  function estabilidade(c, g, r, dias, w) {
    if (c.fase === 'new') return Math.max(0.1, w[g - 1]);
    const s = c.s, d = c.d;
    if (c.fase !== 'rev' || dias === 0) {
      const curta = s * Math.exp(w[17] * (g - 3 + w[18])) * Math.max(0.01, s) ** -w[19];
      return Math.max(g >= 3 ? s : 0.1, curta);
    }
    if (g === 1) return limitar(w[11] * d ** -w[12] * ((s + 1) ** w[13] - 1) * Math.exp((1 - r) * w[14]), 0.1, s);
    const mult = g === 2 ? w[15] : g === 4 ? w[16] : 1;
    return s * (1 + Math.exp(w[8]) * (11 - d) * s ** -w[9] * Math.expm1((1 - r) * w[10]) * mult);
  }
  function proxSrs(cur, nota, agora = Date.now(), opts = {}) {
    const c = normalizaCard(cur, opts.legadoM, agora), w = normalizaPesos(opts.pesos);
    const g = nota + 1, nova = c.fase === 'new';
    const dias = nova ? 0 : Math.max(0, Math.round((inicioDia(agora) - inicioDia(c.last)) / DIA));
    const r = nova ? 0 : retrievability(dias, c.s, w);
    const sPara = grau => estabilidade(c, grau, r, dias, w);
    const s = sPara(g), max = Math.max(1, Math.floor(opts.maxIvl || 365));
    const ivlPara = grau => intervalo(sPara(grau), opts.retencao, max, w);
    const dLin = c.d - w[6] * (g - 3) * (10 - c.d) / 9;
    const d = nova ? dificuldadeInicial(g, w) : limitar(w[7] * dificuldadeInicial(4, w) + (1 - w[7]) * dLin, 1, 10);
    let fase = 'rev', step = 0, mins = 0, ivl = 0;
    if (nova || c.fase === 'learn') {
      if (nota === 0) mins = PASSOS_APR[0];
      if (nota === 1) { step = c.step; mins = step ? 10 : 6; }
      if (nota === 2 && c.step === 0) { step = 1; mins = PASSOS_APR[1]; }
      if (mins) fase = 'learn';
    } else if (nota === 0 || (c.fase === 'relearn' && nota === 1)) {
      fase = 'relearn';
      mins = nota === 1 ? 15 : PASSOS_REAPR[0];
    }
    if (!mins) {
      ivl = intervalo(s, opts.retencao, max, w);
      if (c.fase === 'rev' && g >= 3) {
        const bom = Math.min(max, Math.max(ivlPara(3), ivlPara(2) + 1));
        ivl = g === 3 ? bom : Math.min(max, Math.max(ivl, bom + 1));
      } else if (!nova && g === 4) ivl = Math.min(max, Math.max(ivl, ivlPara(3) + 1));
    }
    const card = { algo: 'fsrs6', fase, step, s, d, ivl, reps: c.reps + 1,
      lapses: c.lapses + Number(c.fase === 'rev' && nota === 0), erros: c.erros + Number(nota === 0),
      last: agora, due: mins ? agora + mins * MIN : inicioDia(agora, ivl) };
    return { card, mins, ivl, elapsedDias: dias, rPrevista: r, stateAntes: c.fase, dueAntes: c.due };
  }
  function ehCardPendenteHoje(c, m, agora = Date.now()) {
    return faseCard(c, m) !== 'rev' || !c || (c.due || 0) < inicioDia(agora, 1);
  }
  function ehLeech(c) { return !!c && (c.lapses >= 3 || c.erros >= 4); }
  function rotIvl(dias) {
    if (dias <= 0) return 'agora';
    if (dias < 30) return dias + (dias === 1 ? ' dia' : ' dias');
    const ano = dias >= 365, n = +(dias / (ano ? 365 : 30)).toFixed(1);
    return String(n).replace('.', ',') + (ano ? (n === 1 ? ' ano' : ' anos') : (n === 1 ? ' mês' : ' meses'));
  }
  function rotProx(res) { return res.mins ? (res.mins === 1 ? '<1 min' : res.mins + ' min') : rotIvl(res.ivl); }

  const api = { W_PADRAO, MIN, DIA, PASSOS_APR, PASSOS_REAPR, inicioDia, normalizaPesos, retrievability,
    intervalo, migrarCardSm2, normalizaCard, proxSrs, faseCard, ehCardPendenteHoje, ehLeech, rotIvl, rotProx };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.VGFsrsMotor = api;
})(typeof window === 'undefined' ? globalThis : window);
