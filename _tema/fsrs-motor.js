(function (raiz) {
  'use strict';
  const MIN = 60000, DIA = 86400000;
  // Aprendizagem só volta à fila quando faltam até 20 minutos (como o "learn ahead" do Anki).
  const ADIANTE = 20 * MIN;
  // FSRS-7, pesos padrão do ts-fsrs 6.0.1 (MIT, open-spaced-repetition).
  const W_PADRAO = Object.freeze([0.1104, 2.2395, 3.9221, 11.7841, 6.1686, 0.6457, 3.6807, 1.9795, 0,
    1.3826, 0.7024, 0.5999, 0.8146, 0.6398, 1, 1.3207, 0.6707, 3.8668, 0.4416, 0.0934, 1.8631,
    0.6162, 1.0869, 0.1567, 0.0801, 0.2421, 0.9464, 0.1433, 0.7145, 0, 0.5667, 0.3734, 0.5333, 0.3048]);
  const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
  function inicioDia(agora, dias = 0) {
    const d = new Date(agora);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias).getTime();
  }
  function normalizaPesos(p) {
    return Array.isArray(p) && p.length === 34 && Array.from(p).every(Number.isFinite) ? p : W_PADRAO;
  }
  // Curva do FSRS-7: mistura um traço rápido (sf) e um lento (s). Tempo em dias, com fração.
  const S_MIN = 1e-4, S_MAX = 36500, T_MIN = 1 / 86400;
  const arred = n => Math.round(n * 1e8) / 1e8;
  function tracoRapido(w, sf) {
    const decai = -limitar(w[23] * sf ** (w[33] - 0.3), 0.01, 0.95);
    return { decai, escala: (Math.exp(Math.min(Math.log(w[25]) / decai, 60)) - 1) / sf };
  }
  function curva(w, e) {
    const s = limitar(e.s, S_MIN, S_MAX), sf = limitar(e.sf, S_MIN, S_MAX), d = limitar(e.d, 1, 10);
    const rap = tracoRapido(w, sf), decai = -limitar(w[24], 0.01, 0.95);
    const escala = (w[26] ** (1 / decai) - 1) * Math.exp((d - 5) * (w[32] - 0.3)) / s;
    const p1 = w[27] * sf ** -w[29], p2 = w[28] * s ** w[30] * Math.exp((d - 5) * (w[31] - 0.5));
    return t => {
      const dias = Math.max(t, 0), br = 1 + rap.escala * dias, bl = 1 + escala * dias;
      return { r: (p1 * br ** rap.decai + p2 * bl ** decai) / (p1 + p2) * 0.99998 + 1e-5,
        dr: (p1 * rap.decai * br ** (rap.decai - 1) * rap.escala + p2 * decai * bl ** (decai - 1) * escala) / (p1 + p2) * 0.99998 };
    };
  }
  function retrievability(t, estado, pesos) {
    return curva(normalizaPesos(pesos), estado)(t).r;
  }
  // Dias (com fração) até a chance de lembrar cair para r.
  function intervaloBruto(estado, r = 0.9, pesos) {
    const f = curva(normalizaPesos(pesos), estado), alvo = limitar(r, 0.75, 0.97);
    const maior = Math.max(limitar(estado.s, S_MIN, S_MAX), limitar(estado.sf, S_MIN, S_MAX));
    let logT = Math.log(maior);
    for (let i = 0; i < 7; i++) {
      logT = limitar(logT, Math.log(T_MIN), Math.log(S_MAX));
      const t = limitar(Math.exp(logT), T_MIN, S_MAX), v = f(t);
      logT -= limitar((v.r - alvo) / Math.min(v.dr * t, -1e-12), -4, 4);
      if (!Number.isFinite(logT)) break;
    }
    const t = limitar(Math.exp(logT), 0, S_MAX);
    if (Math.abs(f(t).r - alvo) <= 0.001) return t;
    let baixo = 0, alto = Math.min(Math.max(maior, 1), S_MAX);
    while (f(alto).r > alvo && alto < S_MAX) alto = Math.min(alto * 2, S_MAX);
    for (let i = 0; i < 50; i++) {
      const meio = (baixo + alto) / 2;
      if (f(meio).r > alvo) baixo = meio; else alto = meio;
    }
    return (baixo + alto) / 2;
  }
  // Intervalo em dias inteiros, para mostrar a estimativa nos Ajustes.
  function intervalo(s, r = 0.9, maxIvl = 365, pesos) {
    return limitar(Math.round(intervaloBruto({ s, sf: 0.8 * s, d: 5 }, r, pesos)), 1, Math.max(1, Math.floor(maxIvl)));
  }
  function faseCard(c, m) {
    if (c) return c.fase || (c.ivl > 0 ? 'rev' : c.due ? 'relearn' : 'new');
    return m === 1 ? 'rev' : m === 0 ? 'relearn' : 'new';
  }
  function migrarCardSm2(cur, m, agora = Date.now()) {
    const fase = faseCard(cur, m), c = cur || {};
    const card = { algo: 'fsrs7', fase, step: c.step || 0, s: 0, sf: 0, d: 0, ivl: c.ivl || 0,
      reps: c.reps || 0, lapses: c.lapses || 0, erros: c.erros || 0, last: 0, due: c.due || 0 };
    if (!cur && fase !== 'new') {
      return { ...card, s: m ? 1 : 0.4, sf: m ? 0.8 : 0.32, d: m ? 5 : 6.5, ivl: 1, reps: 1,
        lapses: m ? 0 : 1, erros: m ? 0 : 1, last: agora - DIA };
    }
    if (fase === 'new') return card;
    card.d = limitar(10 - ((c.ease || 2.5) - 1.3) * 5, 2, 9);
    if (fase === 'rev') {
      card.s = Math.max(1, card.ivl);
      card.last = (card.due || agora) - card.s * DIA;
    } else {
      card.s = Math.max(0.4, card.ivl);
      card.last = card.due ? card.due - 10 * MIN : agora;
    }
    card.sf = 0.8 * card.s;
    return card;
  }
  function normalizaCard(c, m, agora) {
    const base = { step: 0, reps: 0, lapses: 0, erros: 0, due: 0, last: 0 };
    if (c && c.algo === 'fsrs7') return { ...base, ...c };
    // FSRS-6 guardava uma estabilidade só; o traço rápido começa como na biblioteca (80% dela).
    if (c && c.algo === 'fsrs6') return { ...base, ...c, algo: 'fsrs7', sf: 0.8 * c.s };
    return migrarCardSm2(c, m, agora);
  }
  const dificuldadeInicial = (g, w) => w[4] - Math.exp(w[5] * (g - 1)) + 1;
  function novaEstabilidade(w, s, d, r, g, i) {
    const erro = Math.min(s, w[i + 3] * ((s + 1) ** w[i + 4] - 1) * Math.exp((1 - r) * w[i + 5]));
    if (g === 1) return erro;
    const mult = g === 2 ? w[i + 6] : g === 4 ? w[i + 7] : 1;
    const ganho = Math.exp(w[i] - 1.5) * (11 - d) * s ** -w[i + 1] * (Math.exp((1 - r) * w[i + 2]) - 1) * mult + 1;
    return Math.max(erro, s * ganho);
  }
  // Estado de memória depois de uma resposta (g de 1 a 4), t dias após a anterior. Sem estado: carta nova.
  function proximoEstado(e, t, g, pesos) {
    const w = normalizaPesos(pesos), lim = n => limitar(arred(n), S_MIN, S_MAX);
    if (!e) {
      const s = limitar(w[g - 1], S_MIN, S_MAX);
      return { s: lim(s), sf: lim(s * 0.8), d: limitar(arred(dificuldadeInicial(g, w)), 1, 10) };
    }
    const s = limitar(e.s, S_MIN, S_MAX), sf = limitar(e.sf, S_MIN, S_MAX), d = limitar(e.d, 1, 10);
    const r = curva(w, e)(t).r, rap = tracoRapido(w, sf);
    const novoS = novaEstabilidade(w, s, d, r, g, 7);
    let novoSf = novaEstabilidade(w, sf, d, (1 + rap.escala * Math.max(t, 0)) ** rap.decai, g, 15);
    if (g === 1) novoSf = Math.min(novoSf, novoS * 0.8);
    const delta = -w[6] * (g - 3) * (g === 1 ? r + 0.1 : 1);
    const novoD = 0.01 * dificuldadeInicial(4, w) + 0.99 * (d + (10 - d) * delta / 9);
    return { s: lim(novoS), sf: lim(novoSf), d: limitar(arred(novoD), 1, 10) };
  }
  function proxSrs(cur, nota, agora = Date.now(), opts = {}) {
    const c = normalizaCard(cur, opts.legadoM, agora), w = normalizaPesos(opts.pesos);
    const g = nota + 1, nova = c.fase === 'new';
    const dias = nova ? 0 : Math.max(0, Math.round((inicioDia(agora) - inicioDia(c.last)) / DIA));
    const t = nova ? 0 : Math.max(0, (agora - c.last) / DIA);
    const r = nova ? 0 : retrievability(t, c, w);
    const estado = grau => proximoEstado(nova ? null : c, t, grau, w);
    const e = estado(g), max = Math.max(1, Math.floor(opts.maxIvl || 365));
    const bruto = grau => intervaloBruto(grau === g ? e : estado(grau), opts.retencao, w);
    const emDias = x => limitar(Math.round(x), 1, max);
    const x = bruto(g);
    let fase = 'rev', mins = 0, ivl = 0;
    if (x < 1) {
      // Menos de um dia: volta hoje (ou amanhã), em minutos ou horas.
      fase = c.fase === 'relearn' || (c.fase === 'rev' && nota === 0) ? 'relearn' : 'learn';
      mins = Math.max(1, Math.round(x * 1440));
    } else {
      ivl = emDias(x);
      if (c.fase === 'rev' && g >= 3) {
        // Difícil < Bom < Fácil, como antes.
        const bom = Math.min(max, Math.max(emDias(bruto(3)), emDias(bruto(2)) + 1));
        ivl = g === 3 ? bom : Math.min(max, Math.max(ivl, bom + 1));
      }
    }
    const card = { algo: 'fsrs7', fase, step: 0, s: e.s, sf: e.sf, d: e.d, ivl, reps: c.reps + 1,
      lapses: c.lapses + Number(c.fase === 'rev' && nota === 0), erros: c.erros + Number(nota === 0),
      last: agora, due: mins ? agora + mins * MIN : inicioDia(agora, ivl) };
    return { card, mins, ivl, elapsedDias: dias, rPrevista: r, stateAntes: c.fase, dueAntes: c.due };
  }
  function ehCardPendenteHoje(c, m, agora = Date.now()) {
    const fase = faseCard(c, m);
    if (!c || fase === 'new') return true;
    return (c.due || 0) < (fase === 'rev' ? inicioDia(agora, 1) : agora + ADIANTE + 1);
  }
  function ehLeech(c) { return !!c && (c.lapses >= 3 || c.erros >= 4); }
  function rotIvl(dias) {
    if (dias <= 0) return 'agora';
    if (dias < 30) return dias + (dias === 1 ? ' dia' : ' dias');
    const ano = dias >= 365, n = +(dias / (ano ? 365 : 30)).toFixed(1);
    return String(n).replace('.', ',') + (ano ? (n === 1 ? ' ano' : ' anos') : (n === 1 ? ' mês' : ' meses'));
  }
  function rotProx(res) {
    if (!res.mins) return rotIvl(res.ivl);
    if (res.mins >= 60) return Math.round(res.mins / 60) + ' h';
    return res.mins === 1 ? '<1 min' : res.mins + ' min';
  }

  function diasAteData(iso, agora) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number), alvo = new Date(Date.UTC(y, m - 1, d));
    if (alvo.getUTCDate() !== d || alvo.getUTCMonth() !== m - 1) return null;
    const hj = new Date(agora);
    return (alvo.getTime() - Date.UTC(hj.getFullYear(), hj.getMonth(), hj.getDate())) / DIA;
  }
  const modPort = { cons:'a1', anam:'a2', pront:'a3', atest:'a4', laudo:'a5', presc:'a6', sum:'a7', obito:'a8' };
  function idFoco(k, id) {
    id = String(id).toLowerCase();
    if (k === 'farmaco' && /^[a-z]\d+$/.test(id)) return id[0];
    return k === 'port' && modPort[id] || id;
  }
  function normalizarFocoProva(k, obj) {
    const mapa = {};
    for (const [id, marca] of Object.entries(obj?.prova || {})) {
      if (['p','s','ps'].includes(marca)) mapa[idFoco(k, id)] = marca;
    }
    const profIds = k === 'lab' && obj?.modo === 'prof' && !Object.keys(mapa).length ?
      ['a08','a09','a10','a11','a12','a13','a14'] : [];
    return { mapa, profIds };
  }
  function faixa(dias, perfil) {
    const base = perfil.retencaoBase ?? 0.9, teto = perfil.maxIvl ?? 365;
    const urgencia = dias === null || dias > 21 ? 0 : dias === 0 ? 3 : dias <= 7 ? 2 : 1;
    return { urgencia, retencao: urgencia === 3 ? 0.95 : Math.max(base, [0,0.92,0.95][urgencia]),
      maxIvl: urgencia ? Math.max(1, Math.min(teto, dias - 1)) : teto };
  }
  function proximasProvas(k, blocos, custom, agora) {
    const futuros = lista => lista.map(b => ({ ...b, diasAte: diasAteData(b.data, agora) }))
      .filter(b => b.diasAte !== null && b.diasAte >= 0).sort((a,b) => a.diasAte - b.diasAte);
    if (custom[k]) {
      const manual = futuros([{ rotulo:'Prova', ...custom[k] }]);
      if (manual.length) return manual;
    }
    return futuros(blocos.filter(b => b.materias.includes(k)).map(b => ({ ...b, ...custom[b.id] })));
  }
  // Pegadinhas, documentos e cartas pessoais não são uma aula.
  function ehAula(bid) { return !['pega','doc','vir','_custom','_turma'].includes(bid); }
  // Carta própria ou da turma que tem aula segue a regra da aula dela.
  function resolverProvaCarta(k, baralho, carta, baralhos, ctx) {
    const aula = ['_custom','_turma'].includes(baralho.id) && String(carta?.aula || '').toLowerCase();
    const dela = aula && (baralhos || []).find(b => b.id.toLowerCase() === aula || b.aulas?.includes(aula));
    const alvo = dela || baralho;
    return resolverProvaMateria(k, alvo.id, { ...ctx, aulas: alvo.aulas });
  }
  function resolverProvaMateria(k, bid, ctx) {
    const {agora, perfil = {}, blocos = [], retaObj} = ctx;
    const base = { ...faixa(null, perfil), diasAte:null, ciclo:null, rotulo:null, ativo:false };
    if (perfil.pilotoAuto === false) return base;
    const provas = proximasProvas(k, blocos, perfil.datasCustom || {}, agora);
    const {mapa, profIds} = normalizarFocoProva(k, ctx.focoObj);
    const marcas = Object.values(mapa), ids = [bid, ...(ctx.aulas || [])].map(id => idFoco(k,id));
    const especial = !ehAula(bid);
    if (!provas.length && retaObj?.data) {
      const diasAte = diasAteData(retaObj.data, agora);
      if (diasAte !== null && diasAte >= 0) provas.push({ ...retaObj, diasAte, rotulo:'Reta final' });
    }
    for (const prova of provas) {
      if (!especial && prova.escopo === 'sel' && !prova.aulas?.some(a => ids.includes(idFoco(k,a)))) continue;
      // Intervalo escolhido junto da data (de/até) vale no lugar das marcas do Foco.
      if (!especial && !(prova.escopo === 'sel' && prova.ate)) {
        if (['p','s','ps'].includes(prova.escopo) && !ids.some(id => mapa[id] === prova.escopo)) continue;
        if (profIds.length && !ids.some(id => profIds.includes(id))) continue;
        if (prova.ciclo === 'parcial' && marcas.includes('p') && !ids.some(id => mapa[id] === 'p')) continue;
        if (prova.ciclo === 'somativa' && marcas.includes('s') && !ids.some(id => mapa[id] === 's')) continue;
        const liberadas = ctx.liberadas || [];
        const todasParciais = liberadas.length > 0 && liberadas.every(id => mapa[idFoco(k,id)] === 'p');
        if (prova.ciclo === 'somativa' && !marcas.includes('s') && marcas.includes('p') &&
            ids.every(id => mapa[id] === 'p') && !todasParciais) continue;
      }
      const f = faixa(prova.diasAte, perfil);
      return { ...f, diasAte:prova.diasAte, ciclo:prova.ciclo || null, rotulo:prova.rotulo || 'Prova', ativo:f.urgencia > 0 };
    }
    return base;
  }
  function resumirBlocosProximos(blocos = [], custom = {}, agora, auto = true) {
    if (!auto) return [];
    const blocosIds = new Set(blocos.map(b => b.id));
    const mats = new Set([...blocos.flatMap(b => b.materias), ...Object.keys(custom).filter(k => !blocosIds.has(k))]);
    const porData = new Map();
    for (const k of mats) for (const b of proximasProvas(k, blocos, custom, agora)) {
      if (!porData.has(b.data)) porData.set(b.data, { ...b, rotulo:b.rotulo || 'Prova', materias:[], ...faixa(b.diasAte,{}) });
      const lista = porData.get(b.data).materias;
      if (!lista.includes(k)) lista.push(k);
    }
    return [...porData.values()].sort((a,b) => a.diasAte - b.diasAte);
  }
  function escolherProximaCarta(itens, opts) {
    const { agora, misturar = true, ultimasMats = [], restNov = Infinity, restRev = Infinity } = opts;
    const fila = [];
    for (const x of itens) {
      const c = normalizaCard(x.st, x.m, agora);
      const curta = c.fase === 'learn' || c.fase === 'relearn';
      if ((c.fase === 'rev' && (c.due > agora || restRev <= 0)) || (c.fase === 'new' && restNov <= 0)) continue;
      if (curta && c.due > agora + ADIANTE) continue;
      const camada = curta ? (c.due <= agora ? 0 : 3) : c.fase === 'rev' ? 1 : 2;
      const r = camada === 1 ? retrievability((agora - c.last) / DIA, c, opts.pesos) : 0;
      fila.push({ x, camada, r, due: c.due });
    }
    if (!fila.length) return null;
    const camada = fila.reduce((v,a) => Math.min(v,a.camada), 3);
    let candidatos = fila.filter(a => a.camada === camada);
    const outros = candidatos.filter(a => a.x.id !== opts.evitarId);
    if (outros.length) candidatos = outros;
    const urg = Math.max(...candidatos.map(a => a.x.urgencia || 0));
    candidatos = candidatos.filter(a => (a.x.urgencia || 0) === urg);
    const ultima = ultimasMats[ultimasMats.length - 1];
    if (!misturar) {
      const cont = new Map();
      for (const {x} of candidatos) cont.set(x.mat,(cont.get(x.mat) || 0) + 1);
      const mat = cont.has(ultima) ? ultima : [...cont.keys()].sort((a,b) => cont.get(b)-cont.get(a))[0];
      candidatos = candidatos.filter(a => a.x.mat === mat);
    } else if (ultima && ultimasMats[ultimasMats.length - 2] === ultima) {
      const alternativas = candidatos.filter(a => a.x.mat !== ultima);
      if (alternativas.length) candidatos = alternativas;
    }
    return candidatos.sort((a,b) => (camada === 0 || camada === 3 ? a.due-b.due : a.r-b.r)
      || b.x.nv-a.x.nv || a.x.ordem-b.x.ordem)[0].x;
  }
  var semEmoji = function (t) { return String(t || '').replace(/^(?:[\u2190-\u2bff\u2600-\u27bf\ufe0f\u200d]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDC00-\uDFFF]|\s)+/, '').trim(); };
  var hash = function (s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  function nivelProva(c) {
    if (!c) return 0;
    var s = String(c);
    var m = s.match(/(\d+)\s*\/\s*(\d+)/);
    if (m) { var n = +m[1]; return Math.max(1, Math.min(5, n)); }
    var m2 = s.match(/(\d+)\s*(?:provas?|somativas?|parciais?|vezes|quest|na\s+s\d+)/i);
    if (m2) return Math.max(1, Math.min(5, +m2[1]));
    if (/parcial|somativa|prova|recorrente|sempre/i.test(s)) return 1;
    return 0;
  }

  function lacuna(inner) {
    var m = inner.match(/^c(\d+)::([\s\S]*)$/i), n = 0, resto = inner;
    if (m) { n = +m[1]; resto = m[2]; }
    var p = resto.split('::');
    return { n: n, t: p[0], d: p.slice(1).join('::') };
  }
  function nsLacunas(f) {
    var ns = [];
    String(f).replace(/\{\{([^}]+)\}\}/g, function (_, i) { var n = lacuna(i).n; if (n && ns.indexOf(n) < 0) ns.push(n); return _; });
    return ns.sort(function (a, b) { return a - b; });
  }
  function idCarta(b, c) { return b.id + ':' + hash(c.f) + (c.n ? '~' + c.n : ''); }
  function dataStr(ts) {
    var d = ts != null ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function lerTextoBaralho(t) {
    var d = { titulo: '', sub: '', baralhos: [] }, b = null;
    t.split(/\r?\n/).forEach(function (l) {
      l = l.trim(); if (!l || l.indexOf('//') === 0) return;
      if (/^@titulo\s/.test(l)) { d.titulo = l.slice(8).trim(); return; }
      if (/^@sub\s/.test(l)) { d.sub = l.slice(5).trim(); return; }
      if (l[0] === '#') {
        var p = l.slice(1).split('|');
        var bid = p[0].trim();
        var aulas = [bid.toLowerCase()];
        if (p[2]) p[2].split(',').forEach(function (a) { a = a.trim().toLowerCase(); if (a && aulas.indexOf(a) < 0) aulas.push(a); });
        b = { id: bid, t: semEmoji(p[1] || bid) || bid, aulas: aulas, cards: [] };
        d.baralhos.push(b);
        return;
      }
      if (!b) return;
      var n = function (s) { return s ? s.replace(/\\n/g, '\n') : ''; };
      var c = l.split(/\s+::\s+/);
      var ehCloze = /\{\{[^}]+\}\}/.test(c[0]);
      if (ehCloze) {
        var extra = '', caiu = '';
        if (c.length >= 3) { extra = n(c[1]); caiu = c[2]; }
        else if (c.length === 2) {
          if (/^(caiu|parcial|somativa|prova|recorrente)/i.test(c[1])) caiu = c[1];
          else extra = n(c[1]);
        }
        var ns = nsLacunas(c[0]);
        if (!ns.length) b.cards.push({ f: n(c[0]), v: extra, c: caiu, cloze: true });
        else ns.forEach(function (k) { b.cards.push({ f: n(c[0]), v: extra, c: caiu, cloze: true, n: k }); });
      } else if (c.length >= 2) {
        b.cards.push({ f: n(c[0]), v: n(c[1]), c: c[2] || '', cloze: false });
      }
    });
    d.baralhos = d.baralhos.filter(function (x) { return x.cards.length; });
    return d;
  }


  function mesclarEstadoBackup(atual, recebido, agora) {
    const out = { ...recebido, ...atual, v:3, lib:[...new Set([...(atual.lib || []), ...(recebido.lib || [])])],
      custom:[...new Map([...(recebido.custom || []), ...(atual.custom || [])].map(c => [c.id,c])).values()],
      tudo:!!(atual.tudo || recebido.tudo), s:{}, m:{}, histDias:{...atual.histDias} };
    for (const estado of [atual, recebido]) {
      for (const id of new Set([...Object.keys(estado.m || {}), ...Object.keys(estado.s || {})])) {
        const c = normalizaCard(estado.s?.[id],estado.m?.[id],agora);
        if (out.s[id] && out.s[id].last >= c.last) continue;
        out.s[id] = c;
        if (estado.m?.[id] !== undefined) out.m[id] = estado.m[id];
      }
      for (const [dia, n] of Object.entries(estado.histDias || {})) out.histDias[dia] = Math.max(n,out.histDias[dia] || 0);
    }
    return out;
  }
  const media = ns => ns.length ? ns.reduce((a,b) => a+b,0) / ns.length : null;
  function calcularEstatisticasPeriodo({ agora, periodo, materias, estadosPorMat, cartasPorMat, revlogPeriodo, totalRevlogGlobal }) {
    const eventos = revlogPeriodo.filter(e => e.per === periodo && !e.apagado && e.ts <= agora);
    const vencidas = eventos.filter(e => e.stateAntes === 'rev' && e.dueAntes <= e.ts && e.ts >= inicioDia(agora,-29));
    const acerto = e => Number(e.rating >= 2);
    const retencao = evs => evs.length >= 5 ? 100 * media(evs.map(acerto)) : null;
    const previsao30d = Array.from({length:30}, (_,d) => ({ d, data:dataStr(inicioDia(agora,d)), n:0, porMat:{} }));
    const maturidade = { novas:0, aprendendo:0, jovens:0, maduras:0, total:0 };
    const estabilidade = [], hist = {}, contLog = {};
    for (const ev of eventos) { const dia = dataStr(ev.ts); contLog[dia] = (contLog[dia] || 0) + 1; }
    const porMateria = materias.map(({k,nome}) => {
      const S = estadosPorMat[k] || {}, es = [], ds = [];
      for (const [dia, n] of Object.entries(S.histDias || {})) hist[dia] = (hist[dia] || 0) + n;
      for (const {id,bid} of cartasPorMat[k] || []) {
        if (!(bid === '_custom' || S.tudo || S.lib?.includes(bid))) continue;
        const c = normalizaCard(S.s?.[id], S.m?.[id], agora);
        maturidade.total++;
        if (c.fase === 'new') maturidade.novas++;
        else if (c.fase !== 'rev') maturidade.aprendendo++;
        else {
          maturidade[c.ivl >= 21 ? 'maduras' : 'jovens']++;
          es.push(c.s); ds.push(c.d); estabilidade.push(c.s);
          const d = Math.max(0, diasAteData(dataStr(c.due), agora));
          if (d < 30) {
            previsao30d[d].n++;
            previsao30d[d].porMat[k] = (previsao30d[d].porMat[k] || 0) + 1;
          }
        }
      }
      const evs = vencidas.filter(e => e.mat === k);
      return { k,nome, retencao30d:retencao(evs), amostra30d:evs.length, estabilidadeMedia:media(es), dificuldadeMedia:media(ds) };
    });
    for (const [dia, n] of Object.entries(contLog)) hist[dia] = Math.max(hist[dia] || 0,n);
    const heatmap = Array.from({length:84}, (_,i) => {
      const data = dataStr(inicioDia(agora,i-83)); return {data, n:hist[data] || 0};
    });
    let recordeStreak = 0, streak = 0, anterior;
    for (const dia of Object.keys(hist).filter(d => hist[d] > 0 && d <= dataStr(agora)).sort()) {
      streak = Date.parse(dia) - Date.parse(anterior) === DIA ? streak + 1 : 1;
      recordeStreak = Math.max(recordeStreak,streak);
      anterior = dia;
    }
    if (!anterior || diasAteData(anterior,agora) < -1) streak = 0;
    const calibracao = { amostra:vencidas.length, previstaMedia:null, realMedia:null, mae:null };
    if (vencidas.length >= 20) Object.assign(calibracao, {previstaMedia:media(vencidas.map(e => e.rPrevista)),
      realMedia:media(vencidas.map(acerto)), mae:media(vencidas.map(e => Math.abs(e.rPrevista-acerto(e))))});
    return { retencao30d:retencao(vencidas), amostra30d:vencidas.length, estabilidadeMedia:media(estabilidade),
      streak, recordeStreak, totalRevlogGlobal, heatmap, maturidade, previsao30d, porMateria, calibracao };
  }
  // Painel "Revisões": por dia (30) ou por semana (90 e 365), separadas por fase da carta.
  const TETO_MS = 60000;
  function serieRevisoes({ agora, eventos, dias = 30, mat = '' }) {
    const passo = dias > 30 ? 7 : 1;
    const zero = () => ({ n:0, ms:0 });
    const barras = Array.from({length:Math.ceil(dias/passo)}, (_,i) => {
      const ate = (Math.ceil(dias/passo)-1-i)*passo, de = Math.min(dias-1,ate+passo-1);
      return { de:dataStr(inicioDia(agora,-de)), ate:dataStr(inicioDia(agora,-ate)),
        aprendendo:zero(), reaprendendo:zero(), jovens:zero(), maduras:zero(), ...zero() };
    });
    const estudados = new Set();
    let total = 0, ms = 0, comTempo = 0;
    for (const e of eventos) {
      if (e.apagado || e.ts > agora || (mat && e.mat !== mat)) continue;
      const idade = -diasAteData(dataStr(e.ts),agora);
      if (idade >= dias) continue;
      const b = barras[barras.length-1-Math.floor(idade/passo)];
      const tipo = e.stateAntes === 'relearn' ? 'reaprendendo' : e.stateAntes !== 'rev' ? 'aprendendo'
        : e.elapsedDias >= 21 ? 'maduras' : 'jovens';
      const t = Math.min(TETO_MS,Math.max(0,e.ms || 0));
      b.n++; b.ms += t; b[tipo].n++; b[tipo].ms += t;
      estudados.add(idade); total++; ms += t; if (t) comTempo++;
    }
    return { barras, passo, dias, total, ms, comTempo, diasEstudados:estudados.size };
  }
  function deveIrParaPontoFragil(c) {
    const taxa = c?.reps ? (c.reps - (c.erros || 0)) / c.reps : null;
    return { elegivel:c?.reps >= 3 && taxa < 0.7 && (c.erros >= 2 || c.lapses >= 1), taxa };
  }
  function montarPontoFragilDeCard(c,taxa,agora) {
    const limpa = s => String(s || '').replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/[*\x60]/g,'').trim();
    const palavras = [];
    function termo(s) { s = limpa(s); if (s.length >= 3 && s.length <= 45 && !palavras.includes(s)) palavras.push(s); }
    function substituir(esconder) {
      return limpa(c.f.replace(/\{\{([^}]+)\}\}/g, (_,inner) => {
        const l = lacuna(inner);
        if (esconder && (!l.n || !c.n || c.n === l.n)) { termo(l.t); return '[ '+(l.d || '…')+' ]'; }
        return l.t;
      }));
    }
    let p = substituir(true);
    if (c.cloze && !p.endsWith('?')) p = 'Complete: '+p;
    const r = [c.cloze && substituir(false),limpa(c.v)].filter(Boolean).join('\n');
    for (const m of String(c.v).matchAll(/\*\*(.+?)\*\*/g)) termo(m[1]);
    return { origem:'flashcard',fcId:c.id,st:'nao',seg:'fc:'+c.baralhoId,segTit:c.baralhoTitulo,
      qid:'fc:'+c.id,t:p.slice(0,140),tag:'Flashcard · Retenção '+Math.round(taxa*100)+'%',
      open:{p,r,chaves:palavras.slice(0,6)},ok:0,desN:0,rec:false,ts:agora };
  }
  const api = { W_PADRAO, MIN, DIA, inicioDia, proximoEstado, intervaloBruto, normalizaPesos, retrievability,
    intervalo, migrarCardSm2, normalizaCard, proxSrs, faseCard, ehCardPendenteHoje, ehLeech, rotIvl, rotProx };
  Object.assign(api, { ehAula, resolverProvaCarta, diasAteData, normalizarFocoProva, resolverProvaMateria, resumirBlocosProximos, escolherProximaCarta });
  Object.assign(api, { hash, nivelProva, lacuna, nsLacunas, idCarta, dataStr, lerTextoBaralho, mesclarEstadoBackup, calcularEstatisticasPeriodo,
    serieRevisoes, TETO_MS });
  Object.assign(api, { deveIrParaPontoFragil, montarPontoFragilDeCard });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.VGFsrsMotor = api;
})(typeof window === 'undefined' ? globalThis : window);
