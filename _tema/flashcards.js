/* Flashcards padrão do site v3 — com desbloqueio progressivo por aula (Vinícius e Matheus).
   - Repetição espaçada leve (SRS): Errei (volta na sessão), Difícil (1d), Bom (3d→7d→15d→30d), Fácil (5d→14d→30d).
   - Suporte a Cloze ({{lacuna}} e {{c1::termo::dica}} com cartas irmãs), imagens (![legenda](caminho)), negrito/itálico/código e grifos de frequência nas 5 cores reais de prova.
   - Desbloqueio progressivo por aula:
     · Dentro de cada aula: faixa automática com "🃏 Praticar esta aula" + "+ Adicionar flashcards à lista da disciplina".
     · Na lista da disciplina: estuda só as aulas adicionadas (sem spoiler), com opção visível logo na frente para "🔓 Liberar todos os flashcards da disciplina agora".
   - Uso inline: <div data-vg-flash="pato"></div>; cartas em _tema/flash/<chave>.txt.
   - Salvo por matéria em localStorage "vg-flash:<chave>" ({ m, s, lib, tudo, b, so }). */
(function () {
  'use strict';
  if (window.VGFlash) return;
  var D = document, html = D.documentElement, K = html.dataset.vidro || '';
  var BASE = (function () { var s = D.currentScript && D.currentScript.src; return s ? s.replace(/[^/]*$/, '') : '../_tema/'; })();
  var REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MIN = 60e3, DIA = 86400e3;
  var ANKI = {
    passosApr: [1, 10],   // minutos (padrão Anki: 1m, 10m)
    passosReapr: [10],    // minutos após erro em revisão (padrão Anki: 10m)
    ivlGrad: 1,           // 1 dia ao graduar de aprendizagem
    ivlFacil: 4,          // 4 dias ao marcar Fácil em nova/aprendizagem
    easeIni: 2.5,         // facilidade inicial padrão Anki (250%)
    easeMin: 1.3,         // facilidade mínima padrão Anki (130%)
    multDif: 1.2,         // multiplicador Difícil em revisão
    bonusFac: 1.3         // bônus Fácil em revisão
  };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  /* ícones de traço: conjunto único do site (_tema/icones.js) */
  var ico = function (n) { return window.VGIcone ? window.VGIcone(n, 'vgfc-i') : ''; };
  /* tira o emoji do começo do nome da aula ("🔬 Aula 1 · …" → "Aula 1 · …") */
  var semEmoji = function (t) { return String(t || '').replace(/^(?:[←-⯿☀-➿️‍]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDC00-\uDFFF]|\s)+/, '').trim(); };
  var hash = function (s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  var NOMES_MAT = {
    farmaco: 'Farmacologia',
    micro: 'Microbiologia',
    pato: 'Patologia Médica',
    semio: 'Semiologia',
    prev: 'Medicina Preventiva',
    huma: 'Humanização',
    img: 'Propedêutica de Imagem',
    lab: 'Propedêutica Laboratorial',
    port: 'Língua Portuguesa',
    to: 'Técnicas Operatórias',
    dic: 'DIC IV'
  };
  function nomeMateria(chave, titulo) {
    if (NOMES_MAT[chave]) return NOMES_MAT[chave];
    var t = String(titulo || '')
      .replace(/^flashcards\s*[·—–-]\s*/i, '')
      .replace(/\s*[—–-]\s*\d+º\s*per[ií]odo$/i, '')
      .trim();
    return t || 'Matéria';
  }

  /* nível de grifo de prova (1 a 5, igual aos grifos de frequência do site: verde → amarelo → laranja → vermelho → preto/dourado) */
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

  /* formata texto: **negrito**, *itálico*, `código`, \n, imagens ![alt](src), e cloze {{...}} */
  function fmtBase(s) {
    var out = esc(s).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, alt, src) {
      return '<figure class="vgfc-fig"><img src="' + src + '" alt="' + alt + '" loading="lazy" decoding="async">' + (alt ? '<figcaption>' + alt + '</figcaption>' : '') + '</figure>';
    });
    return out
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/`([^`\n]+?)`/g, '<code style="font-size:.9em;padding:1px 5px;border-radius:5px;background:var(--fc-bg)">$1</code>')
      .replace(/\\n|\n/g, '<br>');
  }
  /* lacuna: {{termo}} (sem número: some em todas as cartas), {{c1::termo}} ou {{c1::termo::dica}}.
     Lacunas com o mesmo número somem juntas (cadeia/mecanismo); números diferentes viram cartas irmãs (c.n). */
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
  function some(l, c) { return !l.n || !c.n || l.n === c.n; }
  function fmtFrente(c) {
    if (c.cloze) return fmtBase(c.f).replace(/\{\{([^}]+)\}\}/g, function (_, i) {
      var l = lacuna(i);
      return some(l, c) ? '<span class="vgfc-cloze">[ ' + (l.d || '…') + ' ]</span>' : l.t;
    });
    return fmtBase(c.f);
  }
  function fmtVerso(c) {
    if (c.cloze) {
      var rev = fmtBase(c.f).replace(/\{\{([^}]+)\}\}/g, function (_, i) {
        var l = lacuna(i);
        return some(l, c) ? '<mark class="vgfc-cloze-ok">' + l.t + '</mark>' : l.t;
      });
      return rev + (c.v ? '<div class="vgfc-extra">' + fmtBase(c.v) + '</div>' : '');
    }
    return fmtBase(c.v);
  }
  function idCarta(b, c) { return b.id + ':' + hash(c.f) + (c.n ? '~' + c.n : ''); }

  /* ---------- Motor SRS estilo Anki (SM-2 v3: aprendizagem em minutos + revisão em dias) ---------- */
  function inicioDia(agora, addDias) {
    var d = new Date(agora);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (addDias || 0)).getTime();
  }
  function normalizaCard(cur) {
    if (!cur || typeof cur !== 'object') {
      return { fase: 'new', step: 0, ivl: 0, ease: ANKI.easeIni, reps: 0, lapses: 0, due: 0 };
    }
    var fase = cur.fase;
    if (!fase) {
      if (cur.ivl > 0) fase = 'rev';
      else if (cur.due) fase = 'relearn';
      else fase = 'new';
    }
    return {
      fase: fase,
      step: cur.step || 0,
      ivl: cur.ivl || 0,
      ease: typeof cur.ease === 'number' ? Math.max(ANKI.easeMin, cur.ease) : ANKI.easeIni,
      reps: cur.reps || 0,
      lapses: cur.lapses || 0,
      erros: cur.erros || 0,
      due: cur.due || 0
    };
  }
  function ehLeech(st) {
    return !!(st && ((st.lapses || 0) >= 3 || (st.erros || 0) >= 4));
  }
  function proxSrs(cur, nota, agora) {
    var c = normalizaCard(cur);
    var ease = c.ease, reps = c.reps, lapses = c.lapses;
    /* 1) Nova ou em Aprendizagem (passos padrão Anki: 1 min → 10 min → 1 dia; Fácil: 4 dias) */
    if (c.fase === 'new' || c.fase === 'learn') {
      var step = c.fase === 'new' ? 0 : c.step;
      var passos = ANKI.passosApr;
      if (nota === 0) {
        var m0 = passos[0];
        return { fase: 'learn', step: 0, ivl: 0, mins: m0, ease: ease, reps: reps, lapses: lapses, due: agora + m0 * MIN };
      }
      if (nota === 1) {
        var m1 = step === 0 && passos.length >= 2 ? Math.round((passos[0] + passos[1]) / 2) : (passos[step] || passos[passos.length - 1]);
        return { fase: 'learn', step: step, ivl: 0, mins: m1, ease: ease, reps: reps, lapses: lapses, due: agora + m1 * MIN };
      }
      if (nota === 2) {
        var proxStep = step + 1;
        if (proxStep < passos.length) {
          var m2 = passos[proxStep];
          return { fase: 'learn', step: proxStep, ivl: 0, mins: m2, ease: ease, reps: reps, lapses: lapses, due: agora + m2 * MIN };
        }
        return { fase: 'rev', step: 0, ivl: ANKI.ivlGrad, mins: 0, ease: ease, reps: reps + 1, lapses: lapses, due: inicioDia(agora, ANKI.ivlGrad) };
      }
      return { fase: 'rev', step: 0, ivl: ANKI.ivlFacil, mins: 0, ease: ease, reps: reps + 1, lapses: lapses, due: inicioDia(agora, ANKI.ivlFacil) };
    }
    /* 2) Reaprendizagem após erro em revisão (passo padrão Anki: 10 min; Difícil: 15 min; Bom: 1 dia; Fácil: 4 dias) */
    if (c.fase === 'relearn') {
      var rPassos = ANKI.passosReapr;
      var rStep = c.step || 0;
      var ivlPos = Math.max(1, c.ivl || 1);
      if (nota === 0) {
        var rm0 = rPassos[0];
        return { fase: 'relearn', step: 0, ivl: ivlPos, mins: rm0, ease: ease, reps: reps, lapses: lapses, due: agora + rm0 * MIN };
      }
      if (nota === 1) {
        var rm1 = rPassos.length === 1 ? Math.round(rPassos[0] * 1.5) : (rPassos[rStep] || rPassos[0]);
        return { fase: 'relearn', step: rStep, ivl: ivlPos, mins: rm1, ease: ease, reps: reps, lapses: lapses, due: agora + rm1 * MIN };
      }
      if (nota === 2) {
        var nStep = rStep + 1;
        if (nStep < rPassos.length) {
          var rm2 = rPassos[nStep];
          return { fase: 'relearn', step: nStep, ivl: ivlPos, mins: rm2, ease: ease, reps: reps, lapses: lapses, due: agora + rm2 * MIN };
        }
        return { fase: 'rev', step: 0, ivl: ivlPos, mins: 0, ease: ease, reps: reps + 1, lapses: lapses, due: inicioDia(agora, ivlPos) };
      }
      var ivlFac = Math.max(ivlPos + 1, ANKI.ivlFacil);
      return { fase: 'rev', step: 0, ivl: ivlFac, mins: 0, ease: ease, reps: reps + 1, lapses: lapses, due: inicioDia(agora, ivlFac) };
    }
    /* 3) Revisão (SM-2 oficial do Anki) */
    var ivl = Math.max(1, c.ivl || 1);
    if (nota === 0) {
      var e0 = Math.max(ANKI.easeMin, +(ease - 0.2).toFixed(2));
      var rm = ANKI.passosReapr[0];
      return { fase: 'relearn', step: 0, ivl: 1, mins: rm, ease: e0, reps: reps, lapses: lapses + 1, due: agora + rm * MIN };
    }
    var nBom = Math.max(ivl + 1, Math.round(ivl * ease));
    if (nota === 1) {
      var e1 = Math.max(ANKI.easeMin, +(ease - 0.15).toFixed(2));
      var nDif = Math.max(1, Math.round(ivl * ANKI.multDif));
      if (ivl > 1 && nDif <= ivl) nDif = ivl + 1;
      if (nDif >= nBom) nDif = Math.max(1, nBom - 1);
      return { fase: 'rev', step: 0, ivl: nDif, mins: 0, ease: e1, reps: reps + 1, lapses: lapses, due: inicioDia(agora, nDif) };
    }
    if (nota === 2) {
      return { fase: 'rev', step: 0, ivl: nBom, mins: 0, ease: ease, reps: reps + 1, lapses: lapses, due: inicioDia(agora, nBom) };
    }
    var e3 = +(ease + 0.15).toFixed(2);
    var nFac = Math.max(nBom + 1, Math.round(ivl * ease * ANKI.bonusFac));
    return { fase: 'rev', step: 0, ivl: nFac, mins: 0, ease: e3, reps: reps + 1, lapses: lapses, due: inicioDia(agora, nFac) };
  }
  function rotIvl(dias) {
    if (dias <= 0) return 'agora';
    if (dias === 1) return '1 dia';
    if (dias < 30) return dias + ' dias';
    if (dias < 365) {
      var ms = +(dias / 30).toFixed(1);
      return String(ms).replace('.', ',') + (ms === 1 ? ' mês' : ' meses');
    }
    var an = +(dias / 365).toFixed(1);
    return String(an).replace('.', ',') + (an === 1 ? ' ano' : ' anos');
  }
  function rotProx(res) {
    if (res.mins > 0) return res.mins <= 1 ? '<1 min' : res.mins + ' min';
    return rotIvl(res.ivl);
  }
  function faseCard(st, m) {
    if (st) return st.fase || (st.ivl > 0 ? 'rev' : 'relearn');
    if (m === 0) return 'relearn';
    return m === 1 ? 'rev' : 'new';
  }
  function ehCardPendenteHoje(st, m, ag) {
    if (st) {
      var f = faseCard(st, m);
      if (f === 'learn' || f === 'relearn') return true;
      return st.due <= ag;
    }
    return m !== 1;
  }

  /* ---------- estado e lista progressiva da disciplina ---------- */
  function dataStr(ts) {
    var d = ts != null ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hojeStr() { return dataStr(); }
  function calcStreak(histDias, agora) {
    if (!histDias || typeof histDias !== 'object') return 0;
    var base = agora != null ? agora : Date.now();
    var hj = dataStr(base);
    var offset = (histDias[hj] && histDias[hj] > 0) ? 0 : 1;
    var n = 0;
    for (var i = offset; i < 365; i++) {
      var k = dataStr(inicioDia(base, -i));
      if (histDias[k] && histDias[k] > 0) n++;
      else break;
    }
    return n;
  }
  function limparHistDias(histDias, agora) {
    if (!histDias || typeof histDias !== 'object') return {};
    var corte = dataStr(inicioDia(agora != null ? agora : Date.now(), -95));
    var out = {};
    Object.keys(histDias).forEach(function (k) {
      if (k >= corte && histDias[k] > 0) out[k] = histDias[k];
    });
    return out;
  }
  function ler(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function grava(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function normalizaEstado(chave) {
    var S = ler('vg-flash:' + chave);
    var mudou = false;
    S.m = S.m || {};
    S.s = S.s || {};
    if (S.tudo === undefined) {
      /* preserva comportamento para quem já tinha revisões antes do modo progressivo; novos usuários começam no progressivo */
      var temProg = Object.keys(S.m).length > 0 || Object.keys(S.s).length > 0;
      S.tudo = temProg && !Array.isArray(S.lib);
    }
    if (!Array.isArray(S.lib)) S.lib = [];
    if (!Array.isArray(S.custom)) S.custom = [];
    if (!S.histDias || typeof S.histDias !== 'object') S.histDias = {};
    if (typeof S.semAula !== 'boolean') S.semAula = false;
    if (typeof S.limNov !== 'number' || S.limNov < 0) S.limNov = 0;
    if (!S.b) S.b = S.tudo ? 'todos' : 'lista';
    /* padrão passa a priorizar as cartas do dia + novas adicionadas */
    if (S.so === undefined || (S.v !== 2 && S.so === '')) {
      S.so = 'hoje';
      S.v = 2;
      mudou = true;
    } else if (S.v !== 2) {
      S.v = 2;
      mudou = true;
    }
    var hj = hojeStr();
    if (!S.dia || S.dia.d !== hj || !S.dia.ok || typeof S.dia.ok !== 'object') {
      S.dia = { d: hj, ok: {}, nov: {}, extraNov: 0 };
    } else {
      if (!S.dia.nov || typeof S.dia.nov !== 'object') S.dia.nov = {};
      if (typeof S.dia.extraNov !== 'number') S.dia.extraNov = 0;
    }
    if (mudou) grava('vg-flash:' + chave, S);
    return S;
  }
  function addCartaPessoal(chave, frente, verso) {
    frente = String(frente || '').trim();
    verso = String(verso || '').trim();
    if (!frente) return null;
    var ehCloze = /\{\{[^}]+\}\}/.test(frente);
    if (!ehCloze && !verso) return null;
    var S = normalizaEstado(chave);
    var item = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), f: frente, v: verso, cloze: ehCloze, ts: Date.now() };
    S.custom.push(item);
    grava('vg-flash:' + chave, S);
    notificaAtualizacao(chave);
    return item;
  }
  function rmCartaPessoal(chave, cid) {
    var S = normalizaEstado(chave);
    var fullId = '_custom:' + cid;
    S.custom = S.custom.filter(function (x) { return x.id !== cid; });
    delete S.s[fullId];
    delete S.m[fullId];
    if (S.dia && S.dia.ok) delete S.dia.ok[fullId];
    if (S.dia && S.dia.nov) delete S.dia.nov[fullId];
    grava('vg-flash:' + chave, S);
    notificaAtualizacao(chave);
  }
  function baixarArquivo(nome, conteudo, mime) {
    var blob = new Blob([conteudo], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = D.createElement('a');
    a.href = url; a.download = nome;
    D.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function tagAnki(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'geral';
  }
  function gerarTxtAnki(chave, titulo, baralhos) {
    var matTag = tagAnki(nomeMateria(chave, titulo));
    var linhas = ['#separator:tab', '#html:true', '#tags column:3'];
    var limpa = function (h) { return String(h || '').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>'); };
    baralhos.forEach(function (b) {
      var bTag = tagAnki(b.t);
      b.cards.forEach(function (c) {
        var fr = limpa(fmtFrente(c));
        var vs = limpa(fmtVerso(c)) + (c.c ? '<br><small>[' + esc(c.c) + ']</small>' : '');
        linhas.push(fr + '\t' + vs + '\t' + matTag + ' ' + bTag);
      });
    });
    return linhas.join('\n') + '\n';
  }
  function mostrarToast(msg) {
    var old = D.querySelector('.vgfc-toast'); if (old) old.remove();
    var el = D.createElement('div');
    el.className = 'vgfc-toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    D.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    setTimeout(function () { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 220); }, 2100);
  }
  var PORT_MOD_TO_A = { cons: 'a1', anam: 'a2', pront: 'a3', atest: 'a4', laudo: 'a5', presc: 'a6', sum: 'a7', obito: 'a8' };
  var PORT_A_TO_MOD = { a1: 'cons', a2: 'anam', a3: 'pront', a4: 'atest', a5: 'laudo', a6: 'presc', a7: 'sum', a8: 'obito' };
  function irParaAula(baralho) {
    if (!baralho || baralho.id === '_custom') return false;
    var aids = (baralho.aulas && baralho.aulas.length) ? baralho.aulas : [baralho.id];
    var abrirGrupo = function (el) {
      var g = el && el.closest && el.closest('.grp, details');
      if (g) {
        if (g.tagName === 'DETAILS') g.open = true;
        else g.classList.add('open');
      }
    };
    var alvo = null;
    for (var i = 0; i < aids.length && !alvo; i++) {
      var a = String(aids[i] || '').toLowerCase();
      if (!a) continue;
      if (K === 'pato') {
        alvo = D.querySelector('.it[data-key="' + a + '"]') || D.querySelector('.grp[data-key="' + a + '"] .it') || D.querySelector('.it[data-src*="aulas/' + a + '.html"]');
      } else if (K === 'micro' || K === 'semio') {
        alvo = D.querySelector('.it[data-go^="' + a + '/"]') || D.querySelector('.it[data-go="' + a + '"]');
      } else if (K === 'farmaco') {
        alvo = D.querySelector('.it[data-id="' + a + '1"]') || D.querySelector('.it[data-id^="' + a + '"]');
      } else if (K === 'port') {
        var modId = PORT_A_TO_MOD[a] || a;
        alvo = D.querySelector('#nav .nv[data-v="mod"][data-id="' + modId + '"]');
      } else {
        alvo = D.querySelector('#nav .it[href*="' + a + '"], #nav .it[data-id^="' + a + '"], #nav .it[data-go^="' + a + '"], .it[data-go^="' + a + '/"], .it[data-id^="' + a + '"]');
      }
    }
    if (alvo) {
      abrirGrupo(alvo);
      alvo.click();
      return true;
    }
    return false;
  }
  function estaNaLista(S, baralhoId) { return S.lib.indexOf(baralhoId) >= 0; }
  function alternaAulaNaLista(chave, baralhoId, forcarAdd) {
    var S = normalizaEstado(chave);
    var i = S.lib.indexOf(baralhoId);
    var adicionado;
    if (forcarAdd === true) { if (i < 0) S.lib.push(baralhoId); adicionado = true; }
    else if (forcarAdd === false) { if (i >= 0) S.lib.splice(i, 1); adicionado = false; }
    else { if (i >= 0) { S.lib.splice(i, 1); adicionado = false; } else { S.lib.push(baralhoId); adicionado = true; } }
    grava('vg-flash:' + chave, S);
    notificaAtualizacao(chave);
    return adicionado;
  }
  function definirTudo(chave, ativo) {
    var S = normalizaEstado(chave);
    S.tudo = !!ativo;
    S.b = S.tudo ? 'todos' : 'lista';
    grava('vg-flash:' + chave, S);
    notificaAtualizacao(chave);
  }
  function notificaAtualizacao(chave) {
    try { D.dispatchEvent(new CustomEvent('vg-flash-upd', { detail: { chave: chave } })); } catch (_) {}
    try { if (window.parent && window.parent !== window) window.parent.postMessage({ vgFlashUpd: chave }, '*'); } catch (_) {}
  }

  /* ---------- detecção automática da aula atual em qualquer master ---------- */
  /* na Farmacologia (100 mil elementos) procurar o painel aberto com querySelector varre a página
     inteira a cada clique; a lista por classe o navegador já mantém pronta */
  var listaPanes = D.getElementsByClassName('pane');
  function paneAberto() {
    for (var i = 0; i < listaPanes.length; i++) {
      var c = listaPanes[i].classList;
      if (c.contains('active') || c.contains('on')) return listaPanes[i];
    }
    return D.querySelector('section.on,section.active');
  }
  function aulaAtual() {
    /* 1) Patologia dentro de iframe de aula (aulas/aula1.html, tgi2.html, pratica2.html) */
    if (K === 'pato') {
      if (html.classList.contains('vidro-aula')) {
        var mp = location.pathname.match(/\/(aula\d+|tgi\d+|pratica\d+)\.html$/i);
        return mp ? mp[1].toLowerCase() : '';
      }
      var pit = D.querySelector('.it.active[data-key],.it.on[data-key],.grp.on[data-key]');
      if (pit) {
        var pk = (pit.getAttribute('data-key') || '').match(/^(aula\d+|tgi\d+|pratica\d+)$/i);
        if (pk) return pk[1].toLowerCase();
      }
      var ifr = D.querySelector('iframe.show[src*="aulas/"]') || Array.prototype.slice.call(D.querySelectorAll('iframe[src*="aulas/"]')).find(function (f) { return f.offsetParent !== null; }) || D.querySelector('iframe[src*="aulas/"]');
      if (ifr) {
        var mi = (ifr.getAttribute('src') || '').match(/aulas\/(aula\d+|tgi\d+|pratica\d+)\.html/i);
        if (mi) return mi[1].toLowerCase();
      }
      var pitS = D.querySelector('.it.active[data-src],.it.on[data-src]');
      if (pitS) {
        var ms = (pitS.getAttribute('data-src') || '').match(/(aula\d+|tgi\d+|pratica\d+)/i);
        if (ms) return ms[1].toLowerCase();
      }
      return '';
    }
    /* 2) Cadernos (huma, prev, img, lab): section.section visível ou hash #a01/... */
    if (K === 'huma' || K === 'prev' || K === 'img' || K === 'lab' || K === 'to') {
      var sec = D.querySelector('main section.section:not([hidden])');
      if (sec && sec.id) {
        var m0 = sec.id.match(/^(a\d+)/i);
        if (m0) return m0[1].toLowerCase();
      }
      var mh = location.hash.match(/#?(a\d+)/i);
      if (mh) return mh[1].toLowerCase();
      var ah = D.querySelector('#nav .it.active,#nav .it.on');
      if (ah) {
        var dh = (ah.getAttribute('href') || ah.dataset.id || ah.dataset.go || '').match(/(a\d+)/i);
        if (dh) return dh[1].toLowerCase();
      }
      return '';
    }
    /* 3) Microbiologia e Semiologia: .it.active[data-go="a3/s1"] ou hash */
    if (K === 'micro' || K === 'semio') {
      var it = D.querySelector('.it.active[data-go],.it.on[data-go]');
      var g = (it && it.dataset.go) || location.hash.replace(/^#/, '');
      var mm = g.match(/^(a\d+|vir)\b/i);
      return mm ? mm[1].toLowerCase() : '';
    }
    /* 4) Farmacologia: .pane.active (id="pane-k1") ou .it.active[data-id="k1"] */
    if (K === 'farmaco') {
      var fit = D.querySelector('.it.active[data-id],.it.on[data-id]');
      var fp = fit ? null : paneAberto();
      var fid = (fit && fit.getAttribute('data-id')) || (fp && fp.id) || location.hash.replace(/^#/, '');
      fid = String(fid || '').replace(/^pane-/, '');
      var mf = fid.match(/^(?:arena-)?([kmnprsvdugl])(?:\d|quiz|-cob|$)/i);
      if (mf) return mf[1].toLowerCase();
      if (fit) {
        var fgrp = fit.closest('.grp');
        var fprim = fgrp && fgrp.querySelector('.it[data-id]');
        var mfp = fprim && String(fprim.getAttribute('data-id') || '').match(/^([kmnprsvdugl])\d/i);
        if (mfp) return mfp[1].toLowerCase();
      }
      return '';
    }
    /* 5) DIC IV: caso01..caso10 */
    if (K === 'dic') {
      var dh2 = location.hash.match(/(caso\d+)/i);
      if (dh2) return dh2[1].toLowerCase();
      var dit = D.querySelector('.it.active,.it.on,[data-case].active');
      if (dit) {
        var dc = (dit.dataset.case || dit.dataset.id || dit.dataset.go || dit.getAttribute('href') || '').match(/(caso\d+)/i);
        if (dc) return dc[1].toLowerCase();
      }
      var dsec = D.querySelector('main [id*="caso"]:not([hidden])');
      if (dsec) {
        var dm = dsec.id.match(/(caso\d+)/i);
        if (dm) return dm[1].toLowerCase();
      }
      return '';
    }
    /* 6) Português: a1..a8 (MODS usa cons, anam, pront, atest, laudo, presc, sum, obito) */
    if (K === 'port') {
      var pMod = D.querySelector('#nav .nv.on[data-v="mod"][data-id]');
      if (pMod) {
        var pid = String(pMod.getAttribute('data-id') || '').toLowerCase();
        if (PORT_MOD_TO_A[pid]) return PORT_MOD_TO_A[pid];
      }
      var p1 = D.querySelector('.sb.on,.it.active,.it.on');
      var src = (p1 && (p1.dataset.id || p1.dataset.go || p1.getAttribute('href') || p1.textContent)) || location.hash;
      var mp2 = String(src || '').match(/\b(?:a|aula\s*)(\d+)\b/i);
      return mp2 ? 'a' + mp2[1] : '';
    }
    /* 7) Fallback automático para qualquer matéria nova (padrão Microbiologia ou Caderno) */
    var itGo = D.querySelector('.it.active[data-go],.it.on[data-go]');
    if (itGo && itGo.dataset.go) {
      var mg = itGo.dataset.go.match(/^(a\d+)\b/i);
      if (mg) return mg[1].toLowerCase();
    }
    var secGen = D.querySelector('main section.section:not([hidden])');
    if (secGen && secGen.id) {
      var msGen = secGen.id.match(/^(a\d+)/i);
      if (msGen) return msGen[1].toLowerCase();
    }
    var mhGen = location.hash.match(/#?(a\d+)\b/i);
    if (mhGen) return mhGen[1].toLowerCase();
    return '';
  }

  function baralhoDaAula(dados, aid) {
    if (!dados || !aid) return null;
    aid = String(aid).toLowerCase();
    for (var i = 0; i < dados.baralhos.length; i++) {
      var b = dados.baralhos[i];
      if (b.id.toLowerCase() === aid) return b;
      if (b.aulas && b.aulas.indexOf(aid) >= 0) return b;
    }
    return null;
  }

  var CSS = '' +
    '.vgfc{--fc-acc:var(--vg-acc,var(--accent,#5fc4ae));--fc-ln:color-mix(in srgb,currentColor 14%,transparent);--fc-bg:color-mix(in srgb,currentColor 5%,transparent);max-width:760px;margin:0 auto;padding:8px 0 40px;font-size:16px;line-height:1.5}' +
    '.vgfc *{box-sizing:border-box}' +
    '.vgfc-top h2{font-family:var(--vg-display,"Instrument Serif",Georgia,serif);font-weight:400;font-size:clamp(30px,5vw,40px);line-height:1.1;margin:0 0 18px}' +
    '.vgfc-top p{margin:0 0 14px;opacity:.78}' +
    '.vgfc-modo{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;margin:0 0 14px;border-radius:14px;border:1px solid var(--fc-ln);background:var(--fc-bg);font-size:13.5px}' +
    '.vgfc-modo b{font-weight:600}' +
    '.vgfc-modo-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.vgfc-mbtn{font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:999px;border:1px solid var(--vg-pill-bd,var(--fc-ln));background:var(--vg-pill-bg,var(--vb-surface,transparent));color:inherit;cursor:pointer;touch-action:manipulation;box-shadow:var(--vg-pill-sh,none);transition:transform .15s cubic-bezier(.22,.61,.36,1),box-shadow .18s,filter .15s,background .18s}' +
    '.vgfc-mbtn:hover{background:var(--vg-pill-bgh,var(--vb-bg-soft,transparent));box-shadow:var(--vg-pill-shh,var(--vg-pill-sh,none));transform:translateY(-1px)}.vgfc-mbtn:active{transform:scale(.97)}' +
    '.vgfc-mbtn.pri{background:var(--vg-pill-pri,var(--fc-acc));border-color:transparent;color:var(--vb-on-brand,var(--vg-on-acc,#fff));box-shadow:var(--vg-pill-pri-sh,none)}' +
    '.vgfc-mbtn.pri:hover{background:var(--vg-pill-pri,var(--fc-acc));filter:brightness(1.06)}' +
    ':root[data-theme="dark"] .vgfc-mbtn.pri{color:var(--vb-on-brand,var(--vg-on-acc,#101211))}' +
    '.vgfc-mbtn.ok{background:var(--vg-pill-ok,rgba(48,164,108,.18));border-color:var(--vg-pill-ok-bd,rgba(48,164,108,.5));color:var(--vg-pill-ok-ink,#30a46c);box-shadow:var(--vg-pill-ok-sh,none)}' +
    '.vgfc-vazio{border:1px solid var(--fc-ln);border-radius:20px;padding:24px 22px;background:var(--fc-surf,var(--surface,var(--fc-bg)));display:flex;flex-direction:column;gap:14px}' +
    '.vgfc-vazio h3{font-family:var(--vg-display,"Instrument Serif",Georgia,serif);font-weight:400;font-size:28px;line-height:1.15;margin:0}' +
    '.vgfc-vazio p{margin:0;opacity:.82;font-size:15px}' +
    '.vgfc-vazio-cta{display:flex;gap:10px;flex-wrap:wrap}' +
    '.vgfc-pick-h{font-size:13px;font-weight:600;opacity:.75;margin:6px 0 0}' +
    '.vgfc-pick{display:flex;flex-wrap:wrap;gap:7px}' +
    '.vgfc-lock{font:inherit;font-size:13px;padding:6px 11px;border-radius:999px;border:1px dashed var(--fc-ln);background:transparent;color:inherit;opacity:.82;cursor:pointer;display:inline-flex;align-items:center;gap:6px}' +
    '.vgfc-lock:hover{opacity:1;border-style:solid;border-color:var(--fc-acc)}' +
    '.vgfc-addbox{margin:0 0 12px;font-size:13.5px}' +
    '.vgfc-addbox summary{cursor:pointer;opacity:.75;padding:4px 0;font-weight:600}' +
    '.vgfc-addbox .vgfc-pick{margin-top:8px}' +
    '.vgfc-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}' +
    '.vgfc-chip{font:inherit;font-size:14px;border:1px solid var(--fc-ln);background:transparent;color:inherit;border-radius:999px;padding:7px 13px;cursor:pointer;touch-action:manipulation;display:inline-flex;gap:7px;align-items:center}' +
    '.vgfc-chip small{opacity:.65;font-size:12.5px}' +
    '.vgfc-chip[aria-pressed="true"]{background:var(--fc-acc);border-color:var(--fc-acc);color:var(--vg-on-acc,#fff)}' +
    ':root[data-theme="dark"] .vgfc-chip[aria-pressed="true"]{color:var(--vg-on-acc,#101211)}' +
    '.vgfc-chip[aria-pressed="true"] small{opacity:.85}' +
    '.vgfc-opts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}' +
    '.vgfc-opts .vgfc-chip{font-size:13.5px;padding:6px 12px}' +
    '.vgfc-bar{height:4px;border-radius:4px;background:var(--fc-ln);overflow:hidden;margin:0 0 8px}' +
    '.vgfc-bar i{display:block;height:100%;background:var(--fc-acc);transition:width .25s}' +
    '.vgfc-hoje{margin:0 0 14px}' +
    '.vgfc-hoje-top{display:flex;justify-content:space-between;align-items:baseline;gap:6px 12px;flex-wrap:wrap;font-size:13px;margin:0 0 7px;color:var(--fc-mut,color-mix(in srgb,currentColor 72%,transparent));font-variant-numeric:tabular-nums}' +
    '.vgfc-hoje-top b{color:var(--fc-ink,currentColor);font-weight:600}' +
    '.vgfc-hoje-ok{color:#30a46c;font-weight:600}' +
    '.vgfc-hoje-bar{height:6px;border-radius:999px;background:var(--fc-ln);overflow:hidden}' +
    '.vgfc-hoje-bar i{display:block;height:100%;border-radius:999px;background:var(--fc-acc);transition:width .3s cubic-bezier(.23,1,.32,1)}' +
    '.vgfc-hoje-bar.done i{background:#30a46c}' +
    '.vgfc-cont{display:flex;justify-content:space-between;font-size:13.5px;opacity:.75;margin:0 0 10px;gap:4px 12px;flex-wrap:wrap}.vgfc-cont span:first-child{white-space:nowrap}' +
    '.vgfc-stage{perspective:1400px}' +
    '.vgfc-card{position:relative;width:100%;min-height:300px;border:0;padding:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;touch-action:manipulation;transform-style:preserve-3d;transition:transform .45s cubic-bezier(.23,1,.32,1);display:grid}' +
    '.vgfc-card.vira{transform:rotateY(180deg)}' +
    '.vgfc-face{grid-area:1/1;backface-visibility:hidden;-webkit-backface-visibility:hidden;border:1px solid var(--fc-ln);background:var(--fc-surf,var(--surface,var(--fc-bg)));border-radius:20px;padding:26px 26px 22px;display:flex;flex-direction:column;gap:14px;min-height:300px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.06)}' +
    '.vgfc-back{transform:rotateY(180deg)}' +
    '.vgfc-card.fq1 .vgfc-face{box-shadow:inset 5px 0 0 #3fb950,0 8px 24px rgba(0,0,0,.06)}' +
    '.vgfc-card.fq2 .vgfc-face{box-shadow:inset 5px 0 0 var(--vgf2),0 8px 24px rgba(0,0,0,.06)}' +
    '.vgfc-card.fq3 .vgfc-face{box-shadow:inset 5px 0 0 #f0883e,0 8px 24px rgba(0,0,0,.06)}' +
    '.vgfc-card.fq4 .vgfc-face{box-shadow:inset 5px 0 0 #f85149,0 8px 24px rgba(0,0,0,.06)}' +
    '.vgfc-card.fq5 .vgfc-face{box-shadow:inset 5px 0 0 var(--vgf5-borda),0 8px 24px rgba(0,0,0,.08)}' +
    ':root[data-theme="dark"] .vgfc-card.fq5 .vgfc-face{box-shadow:inset 5px 0 0 #ffe3a3,0 0 0 1px rgba(255,214,107,.45),0 8px 24px rgba(0,0,0,.22)}' +
    '.vgfc-tag{font-size:12.5px;letter-spacing:.02em;opacity:.85;display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
    '.vgfc-num{margin-left:auto;font-size:12px;opacity:.65;font-variant-numeric:tabular-nums}' +
    '.vgfc-caiu{border-radius:999px;padding:3px 10px;font-weight:600;opacity:1;font-size:12px}' +
    '.vgfc-caiu.fq1{background:rgba(63,185,80,.2);box-shadow:inset 0 0 0 1px rgba(63,185,80,.55)}' +
    '.vgfc-caiu.fq2{background:rgba(227,179,65,.22);box-shadow:inset 0 0 0 1px rgba(227,179,65,.55)}' +
    '.vgfc-caiu.fq3{background:rgba(240,136,62,.24);box-shadow:inset 0 0 0 1px rgba(240,136,62,.6)}' +
    '.vgfc-caiu.fq4{background:rgba(248,81,73,.24);box-shadow:inset 0 0 0 1px rgba(248,81,73,.6)}' +
    '.vgfc-caiu.fq5{background:var(--vgf5);color:#fff;box-shadow:inset 0 0 0 1.5px var(--vgf5-borda)}' +
    '.vgfc-badge-cl{border-radius:999px;padding:2px 8px;font-size:11.5px;background:color-mix(in srgb,var(--fc-acc) 16%,transparent);font-weight:600}' +
    '.vgfc-q{font-family:var(--vg-display,"Instrument Serif",Georgia,serif);font-size:clamp(22px,3.4vw,29px);line-height:1.26;margin:auto 0}' +
    '.vgfc-a{font-size:17px;line-height:1.55;margin:auto 0}' +
    '.vgfc-a b,.vgfc-q b{color:var(--fc-acc)}' +
    '.vgfc-cloze{display:inline-block;padding:0 10px;margin:0 2px;border-radius:8px;border:1.5px dashed var(--fc-acc);background:color-mix(in srgb,var(--fc-acc) 12%,transparent);font-family:var(--sans,var(--vg-text,system-ui));font-size:.78em;font-weight:700;vertical-align:baseline}' +
    '.vgfc-cloze-ok{background:color-mix(in srgb,var(--fc-acc) 26%,transparent);color:inherit;padding:1px 6px;border-radius:6px;font-weight:700;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fc-acc) 55%,transparent)}' +
    '.vgfc-extra{margin-top:12px;padding-top:10px;border-top:1px solid var(--fc-ln);font-size:15px;opacity:.9}' +
    '.vgfc-fig{margin:10px 0 4px;text-align:center}.vgfc-fig img{max-width:100%;max-height:240px;border-radius:12px;object-fit:contain;background:#0d0f0e}.vgfc-fig figcaption{font-size:12.5px;opacity:.7;margin-top:4px}' +
    '.vgfc-hint{font-size:13px;opacity:.55}' +
    '.vgfc-acts{display:flex;gap:8px;margin:14px 0 0;flex-wrap:wrap}' +
    '.vgfc-acts.vgfc-acts-f{flex-wrap:nowrap}' +
    '.vgfc-btn{font:inherit;font-size:14.5px;font-weight:600;flex:1 1 110px;min-height:52px;padding:6px 12px;border-radius:16px;border:1px solid var(--vg-pill-bd,var(--fc-ln));background:var(--vg-pill-bg,var(--vb-surface,transparent));color:inherit;cursor:pointer;touch-action:manipulation;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:var(--vg-pill-sh,inset 0 1px 0 rgba(255,255,255,.7),0 1px 2px rgba(15,20,25,.05));transition:transform .15s cubic-bezier(.22,.61,.36,1),border-color .15s,background .15s,box-shadow .18s,filter .15s}' +
    '.vgfc-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:var(--vg-pill-shh,var(--vg-pill-sh))}' +
    '.vgfc-btn:active:not(:disabled){transform:scale(.97)}' +
    '.vgfc-btn small{font-size:11.5px;font-weight:500;opacity:.75;font-variant-numeric:tabular-nums}' +
    '.vgfc-bt-l{display:inline-flex;align-items:center;gap:5px}' +
    '.vgfc-k{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border-radius:5px;border:1px solid currentColor;opacity:.55;font:700 10.5px/1 var(--sans,var(--vg-text,system-ui));vertical-align:middle}' +
    '@media (hover:none),(pointer:coarse){.vgfc-k{display:none}}' +
    '.vgfc-btn:disabled{opacity:.35;cursor:default}' +
    '.vgfc-btn.no{border-color:color-mix(in srgb,#e5484d 55%,transparent);color:#e5484d}' +
    '.vgfc-btn.dif{border-color:color-mix(in srgb,#f0883e 55%,transparent);color:#f0883e}' +
    '.vgfc-btn.ok{background:var(--vg-pill-pri,var(--fc-acc));border-color:transparent;color:var(--vb-on-brand,var(--vg-on-acc,#fff));box-shadow:var(--vg-pill-pri-sh,none)}' +
    '.vgfc-btn.ok:hover:not(:disabled){background:var(--vg-pill-pri,var(--fc-acc));filter:brightness(1.06)}' +
    '.vgfc-btn.fac{border-color:color-mix(in srgb,#3fb950 55%,transparent);color:#3fb950}' +
    '.vgfc-btn.sm{flex:0 0 auto;min-height:44px;padding:0 18px;border-radius:999px;font-weight:600;flex-direction:row;gap:7px;white-space:nowrap}' +
    '.vgfc-acts-f .vgfc-btn.ok{flex:1 1 auto;min-width:0}' +
    '.vgfc-shuf{background:var(--fc-surf,var(--surface,var(--fc-bg)));font-size:14px;font-weight:600}' +
    '.vgfc-shuf:hover{border-color:var(--fc-acc)}' +
    '.vgfc-fim{text-align:center;border:1px solid var(--fc-ln);border-radius:20px;padding:30px 22px;background:var(--fc-surf,var(--surface,var(--fc-bg)))}' +
    '.vgfc-fim h3{font-family:var(--vg-display,"Instrument Serif",Georgia,serif);font-weight:400;font-size:34px;margin:0 0 6px}' +
    '.vgfc-fim .vgfc-acts{justify-content:center}' +
    '.vgfc-ajustes{margin:22px 0 0}' +
    '.vgfc-ajustes>summary{cursor:pointer;font-weight:600;font-size:14.5px;padding:8px 0;opacity:.85;user-select:none}' +
    '.vgfc-ajustes>summary:hover{opacity:1}' +
    '.vgfc-aj-in{margin-top:10px;padding:16px 18px;border-radius:18px;border:1px solid var(--fc-ln);background:var(--fc-surf,var(--surface,var(--fc-bg)))}' +
    '.vgfc-aj-sub{margin:0 0 12px;font-size:13.5px;opacity:.75;line-height:1.45}' +
    '.vgfc-aj-h{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.6;margin:12px 0 8px}' +
    '.vgfc-aj-in .vgfc-opts{margin-bottom:14px}' +
    '.vgfc-aj-in .vgfc-lista{margin-top:14px;padding-top:10px;border-top:1px solid var(--fc-ln)}' +
    '.vgfc-lista{margin:26px 0 0}' +
    '.vgfc-lista summary{cursor:pointer;font-weight:600;padding:8px 0}' +
    '.vgfc-lista h4{margin:22px 0 8px;font-size:15px}' +
    '.vgfc-lista dl{margin:0;display:grid;gap:0}' +
    '.vgfc-lista dt{font-weight:600;padding:12px 0 2px;border-top:1px solid var(--fc-ln)}' +
    '.vgfc-lista dd{margin:0 0 4px;opacity:.85}' +
    '.vgfc-lista dd b{color:var(--fc-acc)}' +
    '.vgfc-st{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:middle;background:var(--fc-ln)}' +
    '.vgfc-st.s1{background:#30a46c}.vgfc-st.s0{background:#e5484d}' +
    /* Overlay em tela cheia (mesmo padrão do verificar.js) */
    '.vgfc-ov{--fc-acc:var(--vg-acc,var(--accent,#5fc4ae));--fc-ground:var(--vg-ground,var(--ground,#111417));--fc-surf:var(--surface,#181c20);--fc-ink:var(--ink,var(--vg-ink,#eef2f5));--fc-mut:var(--muted,var(--vg-muted,#8f99a3));--fc-ln:color-mix(in srgb,var(--fc-ink) 14%,transparent);--fc-bg:color-mix(in srgb,var(--fc-ink) 5%,transparent);--fc-bg2:color-mix(in srgb,var(--fc-ink) 10%,transparent);position:fixed;inset:0;z-index:2147482600;display:flex;flex-direction:column;background:var(--fc-ground);color:var(--fc-ink);font-family:var(--vg-text,"Instrument Sans",-apple-system,BlinkMacSystemFont,sans-serif);opacity:0;transform:translateY(28px);transition:opacity .22s cubic-bezier(.23,1,.32,1),transform .28s cubic-bezier(.23,1,.32,1);outline:none}' +
    ':root[data-theme="light"] .vgfc-ov{--fc-ground:#f7f8f7;--fc-surf:#ffffff;--fc-ink:#191b1c;--fc-mut:#5d646b}' +
    '.vgfc-ov.on{opacity:1;transform:none}' +
    '.vgfc-ov *{box-sizing:border-box}' +
    '.vgfc-ov-top{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px clamp(12px,3vw,24px);border-bottom:1px solid var(--fc-ln);background:color-mix(in srgb,var(--vb-surface,var(--fc-ground)) 72%,transparent);-webkit-backdrop-filter:var(--vg-blur,blur(22px) saturate(185%));backdrop-filter:var(--vg-blur,blur(22px) saturate(185%));box-shadow:inset 0 -1px 0 rgba(255,255,255,.35)}' +
    ':root[data-theme="dark"] .vgfc-ov-top{box-shadow:inset 0 -1px 0 rgba(255,255,255,.08)}' +
    'html.vidro-leve .vgfc-ov-top{background:var(--vb-surface,var(--fc-ground))!important}' +
    '.vgfc-ov-back{appearance:none;border:1px solid var(--fc-ln);background:var(--fc-bg);color:inherit;border-radius:999px;padding:7px 13px;font:600 13.5px/1.1 inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px;touch-action:manipulation;transition:background-color .14s,transform .14s}' +
    '.vgfc-ov-back:hover{background:var(--fc-bg2)}.vgfc-ov-back:active{transform:scale(.97)}' +
    '.vgfc-ov-t{font-size:14.5px;font-weight:650;letter-spacing:-.015em;opacity:.92;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:52vw}' +
    '.vgfc-ov-r{margin-left:auto;display:flex;align-items:center;gap:7px}' +
    '.vgfc-ov-val{appearance:none;border:1px solid var(--fc-ln);background:var(--fc-bg);color:inherit;border-radius:999px;padding:6px 12px;font:600 12.5px/1.1 inherit;cursor:pointer;touch-action:manipulation;transition:background-color .14s,transform .14s}' +
    '.vgfc-ov-val:hover{background:var(--fc-bg2)}.vgfc-ov-val:active{transform:scale(.97)}' +
    '.vgfc-i{width:1.15em;height:1.15em;flex:0 0 auto;vertical-align:-.2em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.vgfc-ov-val,.vgfc-shuf,.vgfc-cdel{display:inline-flex;align-items:center;gap:6px}' +
    '.vgfc-ov-t{font-family:var(--vb-fonte,var(--vg-text,"Instrument Sans",system-ui,sans-serif))}' +
    '.vgfc-ov-undo[hidden]{display:none}' +
    '.vgfc-ov-body{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:20px clamp(14px,4vw,28px) calc(40px + env(safe-area-inset-bottom,0px))}' +
    '.vgfc-ov .vgfc{max-width:780px;padding-top:4px}' +
    'html.vgfc-open #vidro-lamp,html.vgfc-open #vidro-flash{display:none!important}' +
    /* Swipe touch wrapper + feedback de direção */
    '.vgfc-swipe{position:relative;transition:transform .22s cubic-bezier(.23,1,.32,1);will-change:transform}' +
    '.vgfc-swipe.drag{transition:none}' +
    '.vgfc-sw-ind{position:absolute;top:14px;z-index:4;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;opacity:0;pointer-events:none;transition:opacity .12s}' +
    '.vgfc-sw-ind.no{right:14px;background:rgba(229,72,77,.18);color:#e5484d;border:1px solid rgba(229,72,77,.5)}' +
    '.vgfc-sw-ind.ok{left:14px;background:rgba(48,164,108,.18);color:#30a46c;border:1px solid rgba(48,164,108,.5)}' +
    '.vgfc-swipe.sw-no .vgfc-sw-ind.no,.vgfc-swipe.sw-ok .vgfc-sw-ind.ok{opacity:1}' +
    /* Leech (carta travada) */
    '.vgfc-leech{border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:600;background:rgba(229,72,77,.14);color:#e5484d;box-shadow:inset 0 0 0 1px rgba(229,72,77,.4)}' +
    '.vgfc-leech-bar{margin:10px 0 0;padding:9px 13px;border-radius:13px;border:1px solid rgba(229,72,77,.35);background:rgba(229,72,77,.07);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:13px}' +
    '.vgfc-back-aula{opacity:.72;font-weight:500}' +
    /* Preferências, cartas pessoais, estatísticas e backup dentro dos Ajustes */
    '.vgfc-pref{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--fc-ln);font-size:13.5px}' +
    '.vgfc-pref:first-of-type{border-top:0}' +
    '.vgfc-pref-pills{display:flex;flex-wrap:wrap;gap:6px}' +
    '.vgfc-pref-pills .vgfc-chip{font-size:12.5px;padding:4px 10px}' +
    '.vgfc-form{margin:10px 0 12px;padding:12px;border-radius:14px;border:1px solid var(--fc-ln);background:var(--fc-bg);display:flex;flex-direction:column;gap:8px}' +
    '.vgfc-form textarea{width:100%;min-height:66px;padding:9px 11px;border-radius:10px;border:1px solid var(--fc-ln);background:var(--fc-surf,var(--surface,transparent));color:inherit;font:inherit;font-size:14px;resize:vertical}' +
    '.vgfc-form textarea:focus{outline:none;border-color:var(--fc-acc)}' +
    '.vgfc-form-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}' +
    '.vgfc-form-dica{font-size:12px;opacity:.68}' +
    '.vgfc-clist{display:flex;flex-direction:column;gap:6px;margin:8px 0 4px}' +
    '.vgfc-citem{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--fc-ln);background:var(--fc-bg);font-size:13px}' +
    '.vgfc-citem span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}' +
    '.vgfc-cdel{appearance:none;border:0;background:transparent;color:#e5484d;cursor:pointer;font-size:13px;padding:2px 6px;border-radius:6px}' +
    '.vgfc-cdel:hover{background:rgba(229,72,77,.14)}' +
    /* Previsão 7 dias + Streak */
    '.vgfc-stats{margin:12px 0 4px;padding:12px 14px;border-radius:14px;border:1px solid var(--fc-ln);background:var(--fc-bg)}' +
    '.vgfc-stats-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;margin:0 0 10px}' +
    '.vgfc-prev7{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:78px;padding-top:16px}' +
    '.vgfc-pcol{display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}' +
    '.vgfc-pnum{font-size:11px;opacity:.75;font-variant-numeric:tabular-nums;line-height:1}' +
    '.vgfc-pbar{width:100%;max-width:28px;min-height:4px;border-radius:6px 6px 2px 2px;background:var(--fc-acc);opacity:.85;transition:height .25s}' +
    '.vgfc-pbar.z{background:var(--fc-ln);opacity:.6}' +
    '.vgfc-pdia{font-size:11px;opacity:.65;line-height:1}' +
    /* Backup e Anki */
    '.vgfc-bk-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}' +
    /* Toast discreto (cápsula de liquid glass) */
    '.vgfc-toast{position:fixed;left:50%;bottom:24px;z-index:2147483200;transform:translateX(-50%) translateY(14px);opacity:0;padding:10px 18px;border-radius:999px;background:var(--vg-btn,rgba(255,255,255,.72));-webkit-backdrop-filter:var(--vg-blur,blur(22px) saturate(185%));backdrop-filter:var(--vg-blur,blur(22px) saturate(185%));color:var(--vb-ink,#1d1d1f);box-shadow:var(--vg-flut-sh,0 12px 32px rgba(0,0,0,.22));font:600 13.5px/1.2 var(--vb-fonte,var(--vg-text,system-ui,sans-serif));pointer-events:none;transition:opacity .18s,transform .22s cubic-bezier(.22,.61,.36,1)}' +
    '.vgfc-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}' +
    /* Mini modal rápido criarDeTexto (a partir do texto selecionado) */
    '.vgfc-qmod-bg{position:fixed;inset:0;z-index:2147482800;background:rgba(4,6,10,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.vgfc-qmod{--fc-acc:var(--vg-acc,var(--accent,#5fc4ae));--fc-ln:color-mix(in srgb,currentColor 16%,transparent);--fc-bg:color-mix(in srgb,currentColor 6%,transparent);width:min(520px,100%);max-height:90dvh;overflow:auto;border-radius:20px;border:1px solid var(--fc-ln);background:var(--vg-ground,#121413);color:var(--vg-ink,#eef2f5);padding:18px 20px;font-family:var(--vg-text,"Instrument Sans",system-ui,sans-serif);box-shadow:0 24px 64px rgba(0,0,0,.45)}' +
    ':root[data-theme="light"] .vgfc-qmod{background:#ffffff;color:#191b1c}' +
    '.vgfc-qmod h3{margin:0 0 10px;font-family:var(--vg-display,"Instrument Serif",Georgia,serif);font-weight:400;font-size:26px;line-height:1.15}' +
    '.vgfc-qmod-tabs{display:flex;gap:6px;margin:0 0 12px;flex-wrap:wrap}' +
    '.vgfc-qmod label{display:block;font-size:12.5px;font-weight:600;opacity:.75;margin:8px 0 4px}' +
    '.vgfc-qmod textarea{width:100%;min-height:76px;padding:10px 12px;border-radius:12px;border:1px solid var(--fc-ln);background:var(--fc-bg);color:inherit;font:inherit;font-size:14.5px;resize:vertical;box-sizing:border-box}' +
    '.vgfc-qmod textarea:focus{outline:none;border-color:var(--fc-acc)}' +
    '.vgfc-qmod-acts{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}' +
    '.vgfc-foco-bt{display:flex;align-items:center;justify-content:space-between;width:calc(100% - 16px);margin:4px 8px 2px;padding:7px 10px;border-radius:11px;border:1px solid var(--vg-edge,rgba(127,127,127,.25));background:var(--vg-glass,rgba(127,127,127,.08));color:inherit;font:600 13px/1.2 var(--vg-text,system-ui,sans-serif);cursor:pointer;text-align:left}' +
    '.vgfc-foco-bt:hover{border-color:var(--vg-acc)}.vgfc-foco-bt small{font-weight:600;opacity:.8}' +
    '.vgfc-foco-aula{display:flex;gap:4px;width:calc(100% - 16px);margin:2px 8px 4px}' +
    '.vgfc-foco-aula button{font:600 12px/1.2 var(--vg-text,system-ui,sans-serif);border-radius:9px;padding:6px 8px;border:1px solid var(--vg-edge,rgba(127,127,127,.25));background:transparent;color:inherit;cursor:pointer}' +
    '.vgfc-foco-aula .vgfc-fa-open{flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.vgfc-foco-aula .vgfc-fa-add{flex:0 0 auto;background:var(--vg-acc,var(--accent,#5fc4ae));border-color:transparent;color:var(--vg-on-acc,#fff)}' +
    ':root[data-theme="dark"] .vgfc-foco-aula .vgfc-fa-add{color:var(--vg-on-acc,#101211)}' +
    '.vgfc-foco-aula .vgfc-fa-add.on{background:rgba(48,164,108,.18);border-color:rgba(48,164,108,.5);color:#30a46c}' +
    /* faixa discreta esculpida no rodapé da aula atual */
    '.vgfc-aula-bar{margin:28px auto 12px;max-width:780px;padding:16px 18px;border-radius:18px;border:1px solid var(--vb-line,color-mix(in srgb,currentColor 16%,transparent));background:var(--vb-surface,color-mix(in srgb,currentColor 4%,transparent));box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 1px 2px rgba(15,20,25,.05);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-family:var(--vb-fonte,var(--vg-text,system-ui,sans-serif))}' +
    ':root[data-theme="dark"] .vgfc-aula-bar{box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 1px 2px rgba(0,0,0,.3)}' +
    '.vgfc-aula-bar .t{display:flex;flex-direction:column;gap:2px;min-width:200px;flex:1}' +
    '.vgfc-aula-bar .t b{font-size:15px;font-weight:650;letter-spacing:-.01em}.vgfc-aula-bar .t small{font-size:12.5px;color:var(--vb-ink-2,inherit);opacity:.85;font-variant-numeric:tabular-nums}' +
    '.vgfc-aula-bar .bs{display:flex;gap:8px;flex-wrap:wrap}' +
    '.vgfc-aula-bar button{font:600 13.5px/1.2 inherit;padding:10px 16px;border-radius:999px;border:1px solid var(--vg-pill-bd,var(--vb-line,color-mix(in srgb,currentColor 20%,transparent)));background:var(--vg-pill-bg,var(--vb-bg-soft,transparent));color:inherit;cursor:pointer;touch-action:manipulation;box-shadow:var(--vg-pill-sh,none);transition:transform .15s cubic-bezier(.22,.61,.36,1),filter .15s,border-color .15s,box-shadow .18s,background .18s}' +
    '.vgfc-aula-bar button:hover{background:var(--vg-pill-bgh,var(--vb-bg-soft,transparent));box-shadow:var(--vg-pill-shh,var(--vg-pill-sh,none));transform:translateY(-1px)}' +
    '.vgfc-aula-bar button:active{transform:scale(.97)}' +
    '.vgfc-aula-bar button.pri{background:var(--vg-pill-pri,var(--vb-brand,var(--vg-acc,#5f7c4c)));border-color:transparent;color:var(--vb-on-brand,var(--vg-on-acc,#fff));box-shadow:var(--vg-pill-pri-sh,none)}' +
    '.vgfc-aula-bar button.pri:hover{background:var(--vg-pill-pri,var(--vb-brand));filter:brightness(1.06)}' +
    ':root[data-theme="dark"] .vgfc-aula-bar button.pri{color:var(--vb-on-brand,var(--vg-on-acc,#101211))}' +
    '.vgfc-aula-bar button.ok{background:var(--vg-pill-ok,rgba(48,164,108,.18));border-color:var(--vg-pill-ok-bd,rgba(48,164,108,.5));color:var(--vg-pill-ok-ink,#30a46c);box-shadow:var(--vg-pill-ok-sh,none)}' +
    '.vgfc-aula-bar button.ok:hover{background:var(--vg-pill-ok,rgba(48,164,108,.22));filter:brightness(1.04)}' +
    '@media (max-width:600px){.vgfc-chips,.vgfc-opts{flex-wrap:nowrap;overflow-x:auto;margin-left:-16px;margin-right:-16px;padding:0 16px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.vgfc-ov .vgfc-chips,.vgfc-ov .vgfc-opts{margin-left:-14px;margin-right:-14px;padding:0 14px 4px}.vgfc-aj-in .vgfc-chips,.vgfc-aj-in .vgfc-opts{margin-left:0;margin-right:0;padding:0 0 4px}.vgfc-chips::-webkit-scrollbar,.vgfc-opts::-webkit-scrollbar{display:none}.vgfc-chip{flex:0 0 auto;white-space:nowrap}.vgfc-top p{font-size:15px}.vgfc-face{padding:20px 18px 18px;min-height:260px;border-radius:16px}.vgfc-card{min-height:260px}.vgfc-a{font-size:16px}.vgfc-btn{flex:1 1 42%;min-height:48px}.vgfc-acts-f .vgfc-btn.sm{padding:0 12px;font-size:13.5px}.vgfc-aj-in{padding:14px}.vgfc-ov-top{flex-wrap:nowrap}.vgfc-ov-t{flex:1 1 0;min-width:0;max-width:none;font-size:15px}.vgfc-ov-r .vgfc-lb{display:none}.vgfc-ov-r .vgfc-ov-val{padding:8px 10px}.vgfc-ov-body{padding:14px 14px calc(32px + env(safe-area-inset-bottom,0px))}.vgfc-aula-bar{padding:12px 13px}}' +
    '@media (max-width:700px){.vgfc-ov .vgfc-acts{position:sticky;bottom:0;z-index:4;background:var(--vb-bg,var(--fc-ground,#f7f8f7));margin:16px -14px -12px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--vb-line,var(--fc-ln))}.vgfc-ov .vgfc-btn{min-height:50px}}' +
    '@media (prefers-reduced-motion:reduce){.vgfc-card,.vgfc-ov{transition:none;transform:none}}';

  function estilo() {
    if (D.getElementById('vgfc-css')) return;
    var st = D.createElement('style'); st.id = 'vgfc-css'; st.textContent = CSS; D.head.appendChild(st);
  }

  function montar(host, chave, dados, opts) {
    opts = opts || {};
    var KEY = 'vg-flash:' + chave;
    var soAula = opts.soAula || host.dataset.vgFlashAula || '';
    var S = normalizaEstado(chave);
    var todos = [], customBaralho = null;
    function reconstruirTodos() {
      todos = [];
      dados.baralhos.forEach(function (b) {
        b.cards.forEach(function (c) {
          todos.push({ id: idCarta(b, c), b: b, f: c.f, v: c.v, c: c.c, cloze: !!c.cloze, n: c.n || 0, nv: nivelProva(c.c) });
        });
      });
      if (S.custom && S.custom.length) {
        customBaralho = {
          id: '_custom',
          t: 'Meus flashcards',
          aulas: [],
          cards: S.custom.map(function (c) { return { id: c.id, f: c.f, v: c.v, c: '', cloze: !!c.cloze }; })
        };
        S.custom.forEach(function (c) {
          todos.push({ id: '_custom:' + c.id, cid: c.id, b: customBaralho, f: c.f, v: c.v, c: '', cloze: !!c.cloze, nv: 0, custom: true });
        });
      } else {
        customBaralho = null;
      }
    }
    reconstruirTodos();

    var fila = [], pos = 0, atual = null, hist = [], undoStack = [], ordemMap = {}, virado = false, sessao = { ok: 0, no: 0 };
    var formAberto = false, swipedUntil = 0;

    function avisaUndo() {
      if (opts.onUndo) opts.onUndo(undoStack.length);
    }
    function baralhosVisiveis() {
      if (soAula) return dados.baralhos.filter(function (b) { return b.id === soAula; });
      var base = S.tudo ? dados.baralhos.slice() : dados.baralhos.filter(function (b) { return estaNaLista(S, b.id); });
      if (customBaralho) base.push(customBaralho);
      return base;
    }
    function cartasLiberadas() {
      if (soAula) return todos.filter(function (x) { return x.b.id === soAula; });
      if (S.tudo) return todos;
      return todos.filter(function (x) { return x.b.id === '_custom' || estaNaLista(S, x.b.id); });
    }
    function doBaralho() {
      if (soAula) return todos.filter(function (x) { return x.b.id === soAula; });
      if (S.b === 'todos' && S.tudo) return todos;
      if (S.b === 'lista' || S.b === 'todos') return cartasLiberadas();
      return todos.filter(function (x) { return x.b.id === S.b; });
    }
    function limiteNovasRestante() {
      if (!S.limNov || S.limNov <= 0) return Infinity;
      var iniciadas = (S.dia && S.dia.d === hojeStr() && S.dia.nov) ? Object.keys(S.dia.nov).length : 0;
      var extra = (S.dia && S.dia.d === hojeStr() && S.dia.extraNov) ? S.dia.extraNov : 0;
      return Math.max(0, S.limNov + extra - iniciadas);
    }
    function ehPendenteHoje(x, ag) {
      return ehCardPendenteHoje(S.s[x.id], S.m[x.id], ag);
    }
    /* prioridade: 0 = aprendendo/reaprendendo vencida; 1 = revisão do dia vencida; 2 = nova adicionada; 3 = aprendendo aguardando min; 4 = futura */
    function prioCarta(x, ag) {
      var st = S.s[x.id], m = S.m[x.id], f = faseCard(st, m);
      if (f === 'learn' || f === 'relearn') return (!st || st.due <= ag) ? 0 : 3;
      if (f === 'rev') return (!st || st.due <= ag) ? 1 : 4;
      return 2;
    }
    function paraHoje(l) {
      var ag = Date.now(), restNov = limiteNovasRestante(), out = [], novs = [];
      l.forEach(function (x) {
        var st = S.s[x.id], m = S.m[x.id];
        if (!ehCardPendenteHoje(st, m, ag)) return;
        if (faseCard(st, m) === 'new') novs.push(x);
        else out.push(x);
      });
      if (restNov < novs.length) {
        novs.sort(function (a, b) {
          var oa = ordemMap[a.id], ob = ordemMap[b.id];
          if (oa !== undefined && ob !== undefined && oa !== ob) return oa - ob;
          return b.nv - a.nv;
        });
        novs = novs.slice(0, restNov);
      }
      return out.concat(novs);
    }
    function embaralharArr(arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = arr[i];
        arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
    /* Fila dinâmica Anki para o modo 'hoje':
       1) learn/relearn com tempo vencido (due <= ag)
       2) revisões do dia vencidas (rev com due <= ag)
       3) cartas novas das aulas adicionadas (respeitando limite diário)
       4) learn/relearn aguardando minutos (Learn Ahead do Anki, menor due primeiro) */
    function escolherProxAnki(evitarId) {
      var l = doBaralho(), ag = Date.now(), restNov = limiteNovasRestante();
      var learnDue = [], revDue = [], novas = [], learnSoon = [];
      l.forEach(function (x) {
        var st = S.s[x.id], m = S.m[x.id];
        if (!ehCardPendenteHoje(st, m, ag)) return;
        var f = faseCard(st, m);
        if (f === 'learn' || f === 'relearn') {
          if (!st || st.due <= ag) learnDue.push(x);
          else learnSoon.push(x);
        } else if (f === 'rev') {
          revDue.push(x);
        } else if (restNov > 0) {
          novas.push(x);
        }
      });
      var porDue = function (a, b) {
        var da = (S.s[a.id] && S.s[a.id].due) || 0, db = (S.s[b.id] && S.s[b.id].due) || 0;
        return da - db || (ordemMap[a.id] || 0) - (ordemMap[b.id] || 0);
      };
      var porOrd = function (a, b) { return (ordemMap[a.id] || 0) - (ordemMap[b.id] || 0); };
      learnDue.sort(porDue);
      revDue.sort(porOrd);
      novas.sort(porOrd);
      learnSoon.sort(porDue);
      if (learnDue.length) {
        if (evitarId && learnDue.length > 1 && learnDue[0].id === evitarId) return learnDue[1];
        return learnDue[0];
      }
      if (revDue.length) return revDue[0];
      if (novas.length) return novas[0];
      if (learnSoon.length) {
        if (evitarId && learnSoon.length > 1 && learnSoon[0].id === evitarId) return learnSoon[1];
        return learnSoon[0];
      }
      return null;
    }
    function monta(embaralha) {
      var l = doBaralho(), ag = Date.now();
      if (S.so === 'hoje') l = paraHoje(l);
      else if (S.so === 'errei') l = l.filter(function (x) { return S.m[x.id] === 0; });
      else if (S.so === 'novas') l = l.filter(function (x) { return S.m[x.id] === undefined && !S.s[x.id]; });
      else if (S.so === 'provas') l = l.filter(function (x) { return x.nv > 0; });
      l = l.slice();
      if (embaralha) {
        /* mesmo embaralhando, mantém cartas do dia e novas pendentes sempre antes das futuras */
        var pend = [], fut = [];
        l.forEach(function (x) { if (ehPendenteHoje(x, ag)) pend.push(x); else fut.push(x); });
        l = embaralharArr(pend).concat(embaralharArr(fut));
      } else {
        l.sort(function (a, b) {
          var pa = prioCarta(a, ag), pb = prioCarta(b, ag);
          if (pa !== pb) return pa - pb;
          if (pa === 0 || pa === 1 || pa === 3) {
            var da = (S.s[a.id] && S.s[a.id].due) || 0, db = (S.s[b.id] && S.s[b.id].due) || 0;
            if (da !== db) return da - db;
          }
          if (pa === 4) {
            var fa = (S.s[a.id] && S.s[a.id].due) || Infinity, fb = (S.s[b.id] && S.s[b.id].due) || Infinity;
            if (fa !== fb) return fa - fb;
          }
          return b.nv - a.nv;
        });
      }
      ordemMap = {};
      l.forEach(function (x, i) { ordemMap[x.id] = i; });
      fila = l; pos = 0; hist = []; undoStack = []; virado = false; sessao = { ok: 0, no: 0 };
      atual = S.so === 'hoje' ? escolherProxAnki() : (fila[0] || null);
      avisaUndo();
    }
    function cartaAtual() {
      if (S.so === 'hoje') return atual;
      return pos < fila.length ? fila[pos] : null;
    }
    function resumoHoje(l) {
      var ag = Date.now(), rev = 0, apr = 0, novTot = 0, feitas = 0;
      var okDia = (S.dia && S.dia.d === hojeStr() && S.dia.ok) ? S.dia.ok : {};
      l.forEach(function (x) {
        var st = S.s[x.id], m = S.m[x.id], f = faseCard(st, m);
        if (ehCardPendenteHoje(st, m, ag)) {
          if (f === 'learn' || f === 'relearn') apr++;
          else if (f === 'rev') rev++;
          else novTot++;
        } else if (okDia[x.id]) {
          feitas++;
        }
      });
      var restNov = limiteNovasRestante();
      var nov = Math.min(novTot, restNov);
      var novBloq = Math.max(0, novTot - nov);
      var faltam = rev + apr + nov;
      var meta = feitas + faltam;
      var pct = meta ? Math.round((feitas / meta) * 100) : 100;
      return { rev: rev, apr: apr, nov: nov, novBloq: novBloq, faltam: faltam, feitas: feitas, meta: meta, pct: pct };
    }
    function barraHojeHtml(l) {
      var h = resumoHoje(l);
      var esq = h.meta ? '<span><b>Hoje: ' + h.feitas + ' de ' + h.meta + '</b></span>' : '<span><b>Hoje: tudo em dia</b></span>';
      var dir;
      if (!h.faltam) {
        dir = '<span class="vgfc-hoje-ok">✓ Meta de hoje concluída</span>';
      } else {
        var partes = [];
        if (h.rev) partes.push(h.rev + ' revisar');
        if (h.apr) partes.push(h.apr + ' aprendendo');
        if (h.nov) partes.push(h.nov + (h.nov === 1 ? ' nova' : ' novas'));
        var det = partes.length > 1 ? ' (' + partes.join(' · ') + ')' : (partes.length === 1 ? ' · ' + partes[0] : '');
        dir = '<span>Falta' + (h.faltam === 1 ? '' : 'm') + ' <b>' + h.faltam + '</b>' + det + '</span>';
      }
      return '<div class="vgfc-hoje" aria-label="Progresso de hoje">' +
        '<div class="vgfc-hoje-top">' + esq + dir + '</div>' +
        '<div class="vgfc-hoje-bar' + (!h.faltam ? ' done' : '') + '"><i style="width:' + h.pct + '%"></i></div>' +
      '</div>';
    }
    function conta(l) {
      var o = 0, n = 0, pv = 0, nov = 0;
      var h = resumoHoje(l);
      l.forEach(function (x) {
        if (S.m[x.id] === 1) o++; else if (S.m[x.id] === 0) n++;
        if (S.m[x.id] === undefined && !S.s[x.id]) nov++;
        if (x.nv > 0) pv++;
      });
      return { o: o, n: n, t: l.length, hj: h.faltam, pv: pv, nov: nov };
    }

    function barraModo() {
      if (soAula) {
        var ba = baralhoDaAula(dados, soAula);
        if (!ba) return '';
        var na = estaNaLista(S, ba.id);
        return '<div class="vgfc-modo">' +
          '<div><b>' + esc(ba.t) + '</b> · ' + ba.cards.length + ' cartas</div>' +
          '<div class="vgfc-modo-acts">' +
            '<button type="button" class="vgfc-mbtn ' + (na ? 'ok' : 'pri') + '" data-acao="toggle-aula" data-aid="' + esc(ba.id) + '">' + (na ? '✓ Na lista da disciplina' : '+ Adicionar à lista da disciplina') + '</button>' +
            '<button type="button" class="vgfc-mbtn" data-acao="ver-disc">Ver lista da disciplina</button>' +
          '</div></div>';
      }
      if (S.tudo) {
        return '<div class="vgfc-modo">' +
          '<div><b>Todas as aulas liberadas</b> (' + dados.baralhos.length + ' baralhos · ' + todos.length + ' cartas)</div>' +
          '<div class="vgfc-modo-acts"><button type="button" class="vgfc-mbtn" data-acao="modo-prog">Usar lista por aula</button></div></div>';
      }
      var visAulas = dados.baralhos.filter(function (b) { return estaNaLista(S, b.id); });
      return '<div class="vgfc-modo">' +
        '<div><b>Sua lista da disciplina:</b> ' + visAulas.length + ' de ' + dados.baralhos.length + ' aulas adicionadas</div>' +
        '<div class="vgfc-modo-acts"><button type="button" class="vgfc-mbtn pri" data-acao="liberar-tudo">' + ico('abre') + ' Liberar tudo (' + todos.length + ')</button></div></div>';
    }

    function chips() {
      if (soAula) return '';
      var vis = baralhosVisiveis();
      var libCartas = cartasLiberadas();
      var rootId = S.tudo ? 'todos' : 'lista';
      var rootLbl = S.tudo ? 'Todos' : 'Minha lista';
      var h = '<button type="button" class="vgfc-chip" data-b="' + rootId + '" aria-pressed="' + (S.b === rootId || (rootId === 'lista' && S.b === 'todos')) + '">' + rootLbl + ' <small>' + libCartas.length + '</small></button>';
      vis.forEach(function (b) {
        h += '<button type="button" class="vgfc-chip" data-b="' + esc(b.id) + '" aria-pressed="' + (S.b === b.id) + '">' + esc(b.t) + ' <small>' + b.cards.length + '</small></button>';
      });
      return h;
    }

    function caixaAdicionarMais() {
      if (soAula || S.tudo) return '';
      var faltam = dados.baralhos.filter(function (b) { return !estaNaLista(S, b.id); });
      if (!faltam.length) return '';
      var remover = (S.b !== 'lista' && S.b !== 'todos' && estaNaLista(S, S.b))
        ? '<button type="button" class="vgfc-mbtn" style="margin-left:8px" data-acao="toggle-aula" data-aid="' + esc(S.b) + '">Remover esta aula da lista</button>' : '';
      return '<details class="vgfc-addbox"><summary>Adicionar outras aulas à sua lista (' + faltam.length + ' disponíveis)</summary>' +
        '<div class="vgfc-pick">' + faltam.map(function (b) {
          return '<button type="button" class="vgfc-lock" data-acao="add-aula" data-aid="' + esc(b.id) + '">+ ' + esc(b.t) + ' <small>(' + b.cards.length + ')</small></button>';
        }).join('') + '</div>' + remover + '</details>';
    }

    function telaInicialProgressiva() {
      return '<div class="vgfc-vazio">' +
        '<h3>Monte seus flashcards aula por aula</h3>' +
        '<p>Para você não revisar assuntos que ainda não viu, a lista da disciplina começa vazia. Conforme terminar cada aula, clique em <b>+ Adicionar à lista da disciplina</b> — ou libere tudo agora se já quiser revisar o conteúdo completo.</p>' +
        '<div class="vgfc-vazio-cta">' +
          '<button type="button" class="vgfc-btn ok sm" data-acao="liberar-tudo">' + ico('abre') + ' Liberar todos os flashcards agora (' + todos.length + ' cartas)</button>' +
        '</div>' +
        '<div class="vgfc-pick-h">Ou marque abaixo as aulas que você já estudou:</div>' +
        '<div class="vgfc-pick">' + dados.baralhos.map(function (b) {
          return '<button type="button" class="vgfc-lock" data-acao="add-aula" data-aid="' + esc(b.id) + '">+ ' + esc(b.t) + ' <small>(' + b.cards.length + ')</small></button>';
        }).join('') + '</div></div>';
    }

    var titMateria = nomeMateria(chave, dados.titulo) + ' · Flashcards';
    var viraTm = 0;

    function optsHtml() {
      var c = conta(doBaralho());
      var o = function (v, t) { return '<button type="button" class="vgfc-chip" data-so="' + v + '" aria-pressed="' + (S.so === v) + '">' + t + '</button>'; };
      return o('hoje', 'Para hoje <small>' + c.hj + '</small>') +
        o('', 'Todas') +
        (c.pv ? o('provas', 'Já caiu em prova <small>' + c.pv + '</small>') : '') +
        o('errei', 'Só as que errei <small>' + c.n + '</small>') +
        o('novas', 'Não vistas <small>' + c.nov + '</small>');
    }

    function cartao() {
      var x = cartaAtual();
      if (!x) {
        if (S.so === 'hoje' || !fila.length) {
          var h = resumoHoje(doBaralho());
          var msg = S.so === 'hoje'
            ? (h.novBloq ? 'Você concluiu sua meta diária! Ainda há <b>' + h.novBloq + '</b> cartas novas guardadas para os próximos dias.' : 'Você zerou todas as cartas agendadas para hoje neste baralho.')
            : S.so === 'errei' ? 'Você não tem cartas erradas neste baralho.'
            : S.so === 'provas' ? 'Nenhuma carta marcada com prova neste baralho.'
            : 'Você já viu todas as cartas deste baralho.';
          return '<div class="vgfc-fim"><h3>Tudo em dia</h3><p>' + msg + '</p><div class="vgfc-acts">' +
            (S.so === 'hoje' && h.novBloq ? '<button type="button" class="vgfc-btn ok sm" data-acao="extra-novas">+10 novas hoje</button>' : '') +
            '<button type="button" class="vgfc-btn sm" data-so-volta="1">Ver todas as cartas</button></div></div>';
        }
        var tot = sessao.ok + sessao.no;
        return '<div class="vgfc-fim"><h3>Fim da rodada</h3><p>Você acertou <b>' + sessao.ok + '</b> de ' + tot + ' revisões.' + (sessao.no ? ' As erradas voltarão na revisão de hoje.' : ' Mandou muito bem!') + '</p><div class="vgfc-acts">' +
          (sessao.no ? '<button type="button" class="vgfc-btn ok" data-acao="refaz">Refazer as que errei</button>' : '') +
          '<button type="button" class="vgfc-btn sm" data-acao="recomeca">Recomeçar</button></div></div>';
      }
      var m = S.m[x.id], st = S.s[x.id], ag = Date.now(), f = faseCard(st, m), leech = ehLeech(st);
      var fqCls = x.nv ? ' fq' + x.nv : '';
      var pendN = S.so === 'hoje' ? paraHoje(doBaralho()).length : fila.length;
      var num = '<span class="vgfc-num">' + (S.so === 'hoje' ? (pendN === 1 ? 'última de hoje' : pendN + ' restantes') : ((pos + 1) + ' / ' + fila.length)) + '</span>';
      var lblFase = f === 'learn' ? '· aprendendo'
        : f === 'relearn' ? '· reaprendendo'
        : f === 'new' ? '· nova'
        : (st && st.due <= ag) ? '· revisão de hoje'
        : (st && st.ivl ? '· intervalo ' + rotIvl(st.ivl) : '');
      var errN = st ? Math.max(st.lapses || 0, st.erros || 0) : 0;
      var tag = (S.semAula ? '' : '<span>' + esc(x.b.t) + '</span>') +
        (x.cloze ? '<span class="vgfc-badge-cl">Lacuna</span>' : '') +
        (x.c ? '<span class="vgfc-caiu' + fqCls + '">' + esc(x.c) + '</span>' : '') +
        (leech ? '<span class="vgfc-leech">Carta difícil · ' + errN + '×</span>' : '') +
        (lblFase ? '<span>' + lblFase + '</span>' : '') +
        num;
      var tagBack = '<span>Resposta</span>' +
        (S.semAula ? '<span class="vgfc-back-aula">· ' + esc(x.b.t) + '</span>' : '') +
        (x.c ? '<span class="vgfc-caiu' + fqCls + '">' + esc(x.c) + '</span>' : '') +
        (leech ? '<span class="vgfc-leech">Carta difícil</span>' : '') +
        num;
      var d0 = rotProx(proxSrs(st, 0, ag)), d1 = rotProx(proxSrs(st, 1, ag)), d2 = rotProx(proxSrs(st, 2, ag)), d3 = rotProx(proxSrs(st, 3, ag));
      var podeVoltar = S.so === 'hoje' ? hist.length > 0 : pos > 0;
      var leechBar = (virado && leech && !x.custom)
        ? '<div class="vgfc-leech-bar"><span>Você travou nesta carta (' + errN + ' erros). Vale reler esse ponto na aula.</span><button type="button" class="vgfc-mbtn" data-acao="ir-aula" data-bid="' + esc(x.b.id) + '">' + ico('livro') + ' Abrir aula</button></div>'
        : '';
      return '<div class="vgfc-stage"><div class="vgfc-swipe">' +
        '<span class="vgfc-sw-ind no" aria-hidden="true">Errei</span><span class="vgfc-sw-ind ok" aria-hidden="true">Bom</span>' +
        '<button type="button" class="vgfc-card' + fqCls + (virado ? ' vira' : '') + '" data-acao="vira" aria-label="' + (virado ? 'Resposta. Toque para ver a pergunta' : 'Pergunta. Toque para ver a resposta') + '">' +
        '<span class="vgfc-face"><span class="vgfc-tag">' + tag + '</span><span class="vgfc-q">' + fmtFrente(x) + '</span><span class="vgfc-hint">Toque ou aperte Espaço para ver a resposta</span></span>' +
        '<span class="vgfc-face vgfc-back"><span class="vgfc-tag">' + tagBack + '</span><span class="vgfc-a">' + fmtVerso(x) + '</span><span class="vgfc-hint">Como foi lembrar? Aperte 1, 2, 3 ou 4</span></span>' +
        '</button></div></div>' +
        leechBar +
        '<div class="vgfc-acts' + (virado ? '' : ' vgfc-acts-f') + '">' + (virado
          ? '<button type="button" class="vgfc-btn no" data-acao="srs" data-n="0"><span class="vgfc-bt-l"><kbd class="vgfc-k">1</kbd> Errei</span><small>' + esc(d0) + '</small></button>' +
            '<button type="button" class="vgfc-btn dif" data-acao="srs" data-n="1"><span class="vgfc-bt-l"><kbd class="vgfc-k">2</kbd> Difícil</span><small>' + esc(d1) + '</small></button>' +
            '<button type="button" class="vgfc-btn ok" data-acao="srs" data-n="2"><span class="vgfc-bt-l"><kbd class="vgfc-k">3</kbd> Bom</span><small>' + esc(d2) + '</small></button>' +
            '<button type="button" class="vgfc-btn fac" data-acao="srs" data-n="3"><span class="vgfc-bt-l"><kbd class="vgfc-k">4</kbd> Fácil</span><small>' + esc(d3) + '</small></button>'
          : '<button type="button" class="vgfc-btn sm" data-acao="volta"' + (podeVoltar ? '' : ' disabled') + ' aria-label="Carta anterior">←</button>' +
            '<button type="button" class="vgfc-btn ok" data-acao="vira">Ver resposta</button>' +
            '<button type="button" class="vgfc-btn sm vgfc-shuf" data-acao="embaralha" title="Embaralhar cartas">' + ico('embaralha') + 'Embaralhar</button>') +
        '</div>';
    }

    function lista() {
      var vis = baralhosVisiveis();
      if (!vis.length) return '';
      return '<details class="vgfc-lista"><summary>Ver cartas liberadas em lista (' + cartasLiberadas().length + ')</summary>' + vis.map(function (b) {
        return '<h4>' + esc(b.t) + '</h4><dl>' + b.cards.map(function (c) {
          var id = b.id === '_custom' ? '_custom:' + c.id : idCarta(b, c), m = S.m[id], nv = nivelProva(c.c);
          return '<dt><span class="vgfc-st' + (m === 1 ? ' s1' : m === 0 ? ' s0' : '') + '"></span>' + fmtFrente(c) + (c.c ? ' <span class="vgfc-caiu' + (nv ? ' fq' + nv : '') + '">' + esc(c.c) + '</span>' : '') + '</dt><dd>' + fmtVerso(c) + '</dd>';
        }).join('') + '</dl>';
      }).join('') + '</details>';
    }

    function statsHtml(l) {
      var ag = Date.now(), streak = calcStreak(S.histDias, ag), revHoje = (S.histDias && S.histDias[hojeStr()]) || 0;
      var diasSem = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      var cols = [], maxN = 1;
      for (var d = 1; d <= 7; d++) {
        var ini = inicioDia(ag, d), fim = inicioDia(ag, d + 1), n = 0;
        l.forEach(function (x) {
          var st = S.s[x.id];
          if (st && faseCard(st, S.m[x.id]) === 'rev' && st.due >= ini && st.due < fim) n++;
        });
        if (n > maxN) maxN = n;
        var dt = new Date(ini);
        cols.push({ lbl: d === 1 ? 'Amanhã' : diasSem[dt.getDay()], n: n });
      }
      return '<div class="vgfc-stats">' +
        '<div class="vgfc-stats-h"><span>Sequência: <b>' + streak + (streak === 1 ? ' dia' : ' dias') + '</b></span><span>Hoje: <b>' + revHoje + '</b> ' + (revHoje === 1 ? 'revisão' : 'revisões') + ' · previsão dos próximos 7 dias</span></div>' +
        '<div class="vgfc-prev7">' + cols.map(function (col) {
          var hPx = col.n ? Math.max(8, Math.round((col.n / maxN) * 44)) : 4;
          return '<div class="vgfc-pcol"><span class="vgfc-pnum">' + (col.n || '0') + '</span><span class="vgfc-pbar' + (col.n ? '' : ' z') + '" style="height:' + hPx + 'px"></span><span class="vgfc-pdia">' + col.lbl + '</span></div>';
        }).join('') + '</div></div>';
    }

    function prefsHtml() {
      var lims = [0, 10, 15, 20, 30];
      return '<div class="vgfc-aj-h">Preferências de estudo</div>' +
        '<div class="vgfc-pref">' +
          '<span>Ocultar nome da aula na pergunta (modo prova)</span>' +
          '<button type="button" class="vgfc-mbtn ' + (S.semAula ? 'pri' : '') + '" data-acao="toggle-sem-aula" aria-pressed="' + S.semAula + '">' + (S.semAula ? 'Ligado' : 'Desligado') + '</button>' +
        '</div>' +
        '<div class="vgfc-pref">' +
          '<span>Limite de cartas novas por dia</span>' +
          '<div class="vgfc-pref-pills">' + lims.map(function (v) {
            return '<button type="button" class="vgfc-chip" data-lim="' + v + '" aria-pressed="' + (S.limNov === v) + '">' + (v ? v + '/dia' : 'Sem limite') + '</button>';
          }).join('') + '</div>' +
        '</div>';
    }

    function customHtml() {
      var cs = S.custom || [];
      var form = formAberto
        ? '<div class="vgfc-form">' +
            '<textarea data-cf="f" placeholder="Pergunta — ou frase com {{lacuna}} para Cloze…"></textarea>' +
            '<textarea data-cf="v" placeholder="Resposta (opcional se você usou {{lacuna}})…"></textarea>' +
            '<div class="vgfc-form-acts"><span class="vgfc-form-dica">Dica: use {{termo}} para criar lacuna automática.</span><div style="display:flex;gap:8px"><button type="button" class="vgfc-mbtn" data-acao="cancela-custom">Cancelar</button><button type="button" class="vgfc-mbtn pri" data-acao="salva-custom">Salvar carta</button></div></div>' +
          '</div>'
        : '';
      var itens = cs.length
        ? '<div class="vgfc-clist">' + cs.map(function (c) {
            return '<div class="vgfc-citem"><span><b>' + esc(c.f.slice(0, 90)) + (c.f.length > 90 ? '…' : '') + '</b>' + (c.v ? ' · ' + esc(c.v.slice(0, 70)) : '') + '</span><button type="button" class="vgfc-cdel" data-acao="del-custom" data-cid="' + esc(c.id) + '" title="Excluir flashcard" aria-label="Excluir flashcard">' + ico('lixo') + '</button></div>';
          }).join('') + '</div>'
        : '';
      return '<div class="vgfc-aj-h">Meus flashcards (' + cs.length + ')</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
          '<button type="button" class="vgfc-mbtn pri" data-acao="novo-custom">' + (formAberto ? '✕ Fechar editor' : '+ Criar flashcard') + '</button>' +
          '<span class="vgfc-form-dica">Você também pode selecionar qualquer trecho nas aulas e clicar em <b>' + ico('cartas') + ' Card</b>.</span>' +
        '</div>' + form + itens;
    }

    function backupHtml() {
      return '<div class="vgfc-aj-h">Backup e Anki</div>' +
        '<div class="vgfc-bk-row">' +
          '<button type="button" class="vgfc-mbtn" data-acao="exp-prog">' + ico('baixa') + ' Exportar progresso (.json)</button>' +
          '<button type="button" class="vgfc-mbtn" data-acao="imp-prog">' + ico('sobe') + ' Importar progresso (.json)</button>' +
          '<button type="button" class="vgfc-mbtn" data-acao="exp-anki">' + ico('baixa') + ' Exportar para o Anki (.txt)</button>' +
          '<input type="file" class="vgfc-imp-in" accept=".json,application/json" hidden>' +
        '</div>';
    }

    function ajustesHtml(l, c) {
      var ch = chips();
      return '<details class="vgfc-ajustes"><summary>Ajustes dos flashcards</summary>' +
        '<div class="vgfc-aj-in">' +
          (dados.sub ? '<p class="vgfc-aj-sub">' + esc(dados.sub) + '</p>' : '') +
          barraModo() +
          (ch ? '<div class="vgfc-aj-h">Baralhos</div><div class="vgfc-chips" role="group" aria-label="Baralho">' + ch + '</div>' : '') +
          caixaAdicionarMais() +
          '<div class="vgfc-aj-h">Quais cartas estudar</div>' +
          '<div class="vgfc-opts" role="group" aria-label="Quais cartas">' + optsHtml() + '</div>' +
          prefsHtml() +
          customHtml() +
          statsHtml(l) +
          backupHtml() +
          '<div class="vgfc-cont" style="margin-top:12px"><span>Neste baralho: ' + c.hj + ' para hoje · ' + c.o + ' dominadas · ' + c.n + ' erradas</span></div>' +
          lista() +
        '</div></details>';
    }

    function pinta() {
      var ajAb = host.querySelector('.vgfc-ajustes[open]');
      var aberto = host.querySelector('.vgfc-lista[open]');
      var addAb = host.querySelector('.vgfc-addbox[open]');
      var vazio = !soAula && !S.tudo && !baralhosVisiveis().length;
      if (vazio) {
        host.innerHTML = '<div class="vgfc">' +
          (host.dataset.topo === 'nao' ? '' : '<div class="vgfc-top"><h2>' + esc(titMateria) + '</h2></div>') +
          telaInicialProgressiva() + '</div>';
        avisaUndo();
        return;
      }
      var l = doBaralho(), c = conta(l);
      host.innerHTML = '<div class="vgfc">' +
        (host.dataset.topo === 'nao' ? '' : '<div class="vgfc-top"><h2>' + esc(titMateria) + '</h2></div>') +
        barraHojeHtml(l) +
        cartao() + ajustesHtml(l, c) + '</div>';
      if (ajAb && host.querySelector('.vgfc-ajustes')) host.querySelector('.vgfc-ajustes').open = true;
      if (aberto && host.querySelector('.vgfc-lista')) host.querySelector('.vgfc-lista').open = true;
      if (addAb && host.querySelector('.vgfc-addbox')) host.querySelector('.vgfc-addbox').open = true;
      avisaUndo();
    }

    function vira() {
      clearTimeout(viraTm);
      virado = !virado;
      var cd = host.querySelector('.vgfc-card');
      if (cd && !REDUZ) { cd.classList.toggle('vira', virado); viraTm = setTimeout(pinta, 230); }
      else pinta();
    }
    function avaliar(nota) {
      clearTimeout(viraTm);
      var x = cartaAtual(); if (!x) return;
      var ag = Date.now(), hj = hojeStr();
      if (!S.dia || S.dia.d !== hj || !S.dia.ok) S.dia = { d: hj, ok: {}, nov: {}, extraNov: 0 };
      if (!S.dia.nov) S.dia.nov = {};
      if (!S.histDias || typeof S.histDias !== 'object') S.histDias = {};
      var prevS = S.s[x.id] ? Object.assign({}, S.s[x.id]) : null;
      var prevFase = faseCard(S.s[x.id], S.m[x.id]);
      var undoRec = {
        id: x.id,
        card: x,
        prevS: prevS,
        prevM: S.m[x.id],
        prevOk: !!S.dia.ok[x.id],
        prevNov: !!S.dia.nov[x.id],
        prevDia: hj,
        prevHistCount: S.histDias[hj] || 0,
        prevSessao: { ok: sessao.ok, no: sessao.no },
        prevPos: pos,
        prevHist: hist.slice(),
        prevAtual: atual,
        reInserted: null
      };
      undoStack.push(undoRec);
      if (undoStack.length > 15) undoStack.shift();

      var curSrs = S.s[x.id] || (S.m[x.id] === 1 ? { fase: 'rev', step: 0, ivl: 1, ease: ANKI.easeIni, reps: 1, lapses: 0, erros: 0, due: 0 } : null);
      var novo = proxSrs(curSrs, nota, ag);
      var prevErros = (prevS && prevS.erros) || 0;
      S.s[x.id] = {
        fase: novo.fase, step: novo.step, ivl: novo.ivl, ease: novo.ease,
        reps: novo.reps, lapses: novo.lapses, erros: nota === 0 ? prevErros + 1 : prevErros,
        due: novo.due
      };
      if (prevFase === 'new') S.dia.nov[x.id] = 1;
      if (novo.fase === 'rev') {
        S.m[x.id] = 1;
        S.dia.ok[x.id] = 1;
      } else if (nota === 0) {
        S.m[x.id] = 0;
        delete S.dia.ok[x.id];
      } else {
        delete S.dia.ok[x.id];
      }
      S.histDias[hj] = (S.histDias[hj] || 0) + 1;
      S.histDias = limparHistDias(S.histDias, ag);
      grava(KEY, S);
      if (nota === 0) sessao.no++;
      else sessao.ok++;
      if (S.so === 'hoje') {
        hist.push(x);
        if (hist.length > 40) hist.shift();
        atual = escolherProxAnki(x.id);
      } else {
        if (nota === 0 && !x._re) {
          var cp = Object.assign({}, x, { _re: 1 });
          fila.splice(Math.min(fila.length, pos + 4), 0, cp);
          undoRec.reInserted = cp;
        }
        pos++;
      }
      virado = false; pinta();
      notificaAtualizacao(chave);
    }
    function desfazer() {
      if (!undoStack.length) return false;
      clearTimeout(viraTm);
      var u = undoStack.pop();
      if (u.reInserted) {
        var rIdx = fila.indexOf(u.reInserted);
        if (rIdx >= 0) fila.splice(rIdx, 1);
      }
      if (u.prevS) S.s[u.id] = u.prevS; else delete S.s[u.id];
      if (u.prevM !== undefined) S.m[u.id] = u.prevM; else delete S.m[u.id];
      if (S.dia && S.dia.d === u.prevDia) {
        if (u.prevOk) S.dia.ok[u.id] = 1; else delete S.dia.ok[u.id];
        if (u.prevNov) S.dia.nov[u.id] = 1; else delete S.dia.nov[u.id];
      }
      if (S.histDias) {
        if (u.prevHistCount > 0) S.histDias[u.prevDia] = u.prevHistCount;
        else delete S.histDias[u.prevDia];
      }
      grava(KEY, S);
      sessao = u.prevSessao;
      pos = u.prevPos;
      hist = u.prevHist;
      atual = u.card;
      virado = false;
      pinta();
      notificaAtualizacao(chave);
      mostrarToast('Última marcação desfeita');
      return true;
    }

    /* Swipe touch no celular/iPad quando a carta está virada (esquerda = Errei, direita = Bom) */
    var sw = null;
    host.addEventListener('pointerdown', function (e) {
      if (!virado || (e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
      var box = e.target.closest && e.target.closest('.vgfc-swipe');
      if (!box || !host.contains(box)) return;
      sw = { id: e.pointerId, box: box, x0: e.clientX, y0: e.clientY, dx: 0, ativo: false };
    }, { passive: true });
    host.addEventListener('pointermove', function (e) {
      if (!sw || e.pointerId !== sw.id) return;
      var dx = e.clientX - sw.x0, dy = e.clientY - sw.y0;
      if (!sw.ativo) {
        if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          sw.ativo = true;
          sw.box.classList.add('drag');
        } else if (Math.abs(dy) > 18) {
          sw = null;
          return;
        }
      }
      if (sw && sw.ativo) {
        sw.dx = dx;
        sw.box.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx * 0.035).toFixed(2) + 'deg)';
        sw.box.classList.toggle('sw-no', dx <= -45);
        sw.box.classList.toggle('sw-ok', dx >= 45);
      }
    }, { passive: true });
    function fimSwipe(e) {
      if (!sw || e.pointerId !== sw.id) return;
      var cur = sw; sw = null;
      cur.box.classList.remove('drag', 'sw-no', 'sw-ok');
      if (!cur.ativo) return;
      swipedUntil = Date.now() + 260;
      if (cur.dx <= -85) { avaliar(0); return; }
      if (cur.dx >= 85) { avaliar(2); return; }
      cur.box.style.transform = '';
    }
    host.addEventListener('pointerup', fimSwipe, { passive: true });
    host.addEventListener('pointercancel', fimSwipe, { passive: true });

    host.addEventListener('change', function (e) {
      var inp = e.target.closest && e.target.closest('.vgfc-imp-in');
      if (!inp || !inp.files || !inp.files[0]) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var parsed = JSON.parse(String(fr.result || ''));
          var est = parsed && parsed.estado ? parsed.estado : parsed;
          if (!est || typeof est !== 'object' || (!est.s && !est.m && !est.lib && !est.custom)) throw new Error('inv');
          grava(KEY, est);
          S = normalizaEstado(chave);
          reconstruirTodos();
          undoStack = [];
          monta(false); pinta();
          notificaAtualizacao(chave);
          mostrarToast('Progresso importado');
        } catch (_) {
          mostrarToast('Arquivo de backup inválido');
        }
      };
      fr.readAsText(inp.files[0]);
      inp.value = '';
    });

    host.addEventListener('click', function (e) {
      if (Date.now() < swipedUntil) return;
      var b = e.target.closest('button'); if (!b || !host.contains(b)) return;
      if (b.dataset.b) { S.b = b.dataset.b; grava(KEY, S); monta(false); pinta(); return; }
      if (b.dataset.so !== undefined) { S.so = b.dataset.so; grava(KEY, S); monta(false); pinta(); return; }
      if (b.dataset.soVolta) { S.so = ''; grava(KEY, S); monta(false); pinta(); return; }
      if (b.dataset.lim !== undefined) {
        S.limNov = +b.dataset.lim || 0;
        grava(KEY, S);
        monta(false); pinta();
        notificaAtualizacao(chave);
        return;
      }
      var a = b.dataset.acao;
      if (a === 'vira') vira();
      else if (a === 'srs') avaliar(+b.dataset.n);
      else if (a === 'volta') {
        clearTimeout(viraTm);
        if (S.so === 'hoje') { if (hist.length) { atual = hist.pop(); virado = false; pinta(); } }
        else if (pos) { pos--; virado = false; pinta(); }
      }
      else if (a === 'embaralha') { clearTimeout(viraTm); monta(true); pinta(); }
      else if (a === 'recomeca') { clearTimeout(viraTm); monta(false); pinta(); }
      else if (a === 'refaz') { S.so = 'errei'; grava(KEY, S); monta(true); pinta(); }
      else if (a === 'extra-novas') {
        var hj = hojeStr();
        if (!S.dia || S.dia.d !== hj) S.dia = { d: hj, ok: {}, nov: {}, extraNov: 0 };
        S.dia.extraNov = (S.dia.extraNov || 0) + 10;
        grava(KEY, S);
        monta(false); pinta();
        notificaAtualizacao(chave);
      }
      else if (a === 'toggle-sem-aula') {
        S.semAula = !S.semAula;
        grava(KEY, S);
        pinta();
      }
      else if (a === 'novo-custom') {
        formAberto = !formAberto;
        pinta();
        if (formAberto) { var tf = host.querySelector('[data-cf="f"]'); if (tf) tf.focus(); }
      }
      else if (a === 'cancela-custom') { formAberto = false; pinta(); }
      else if (a === 'salva-custom') {
        var tf2 = host.querySelector('[data-cf="f"]'), tv2 = host.querySelector('[data-cf="v"]');
        var fr = tf2 ? tf2.value.trim() : '', vs = tv2 ? tv2.value.trim() : '';
        var item = addCartaPessoal(chave, fr, vs);
        if (!item) { mostrarToast('Preencha pergunta e resposta (ou use {{lacuna}})'); return; }
        S = normalizaEstado(chave);
        reconstruirTodos();
        formAberto = false;
        monta(false); pinta();
        mostrarToast('Flashcard salvo em Meus flashcards');
      }
      else if (a === 'del-custom') {
        rmCartaPessoal(chave, b.dataset.cid);
        S = normalizaEstado(chave);
        reconstruirTodos();
        if (S.b === '_custom' && !customBaralho) S.b = S.tudo ? 'todos' : 'lista';
        monta(false); pinta();
        mostrarToast('Flashcard excluído');
      }
      else if (a === 'ir-aula') {
        var bid = b.dataset.bid;
        var br = dados.baralhos.filter(function (x) { return x.id === bid; })[0];
        if (opts.onFechar) opts.onFechar(true);
        if (!irParaAula(br)) mostrarToast('Abra a aula na barra lateral para revisar');
      }
      else if (a === 'exp-prog') {
        var nome = 'flashcards-' + chave + '-' + hojeStr() + '.json';
        baixarArquivo(nome, JSON.stringify({ app: 'masterclasses-flashcards', v: 2, chave: chave, exportadoEm: new Date().toISOString(), estado: S }, null, 2), 'application/json;charset=utf-8');
        mostrarToast('Backup do progresso baixado');
      }
      else if (a === 'imp-prog') {
        var imp = host.querySelector('.vgfc-imp-in');
        if (imp) imp.click();
      }
      else if (a === 'exp-anki') {
        var barExp = baralhosVisiveis();
        if (!barExp.length) { mostrarToast('Adicione pelo menos uma aula primeiro'); return; }
        var txt = gerarTxtAnki(chave, dados.titulo, barExp);
        baixarArquivo('anki-' + chave + '-' + hojeStr() + '.txt', txt, 'text/plain;charset=utf-8');
        mostrarToast('Arquivo .txt para o Anki baixado');
      }
      else if (a === 'liberar-tudo') { definirTudo(chave, true); S = normalizaEstado(chave); monta(false); pinta(); }
      else if (a === 'modo-prog') { definirTudo(chave, false); S = normalizaEstado(chave); monta(false); pinta(); }
      else if (a === 'add-aula') {
        alternaAulaNaLista(chave, b.dataset.aid, true);
        S = normalizaEstado(chave);
        if (S.b !== 'lista' && S.b !== b.dataset.aid) S.b = 'lista';
        grava(KEY, S);
        monta(false); pinta();
      } else if (a === 'toggle-aula') {
        alternaAulaNaLista(chave, b.dataset.aid);
        S = normalizaEstado(chave);
        if (!soAula && !estaNaLista(S, S.b)) S.b = 'lista';
        grava(KEY, S);
        monta(false); pinta();
      } else if (a === 'ver-disc') {
        soAula = '';
        delete host.dataset.vgFlashAula;
        S = normalizaEstado(chave);
        if (opts.onTitulo) opts.onTitulo(titMateria);
        monta(false); pinta();
      }
    });
    function notaDaTecla(e) {
      var k = e.key, c = e.code;
      if (k === '1' || c === 'Digit1' || c === 'Numpad1') return 0;
      if (k === '2' || c === 'Digit2' || c === 'Numpad2') return 1;
      if (k === '3' || c === 'Digit3' || c === 'Numpad3') return 2;
      if (k === '4' || c === 'Digit4' || c === 'Numpad4') return 3;
      return -1;
    }
    function onKey(e) {
      if (e._vgfcHandled) return;
      var t = e.target;
      var emCampo = !!(t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]'));
      if (!emCampo && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key && e.key.toLowerCase() === 'z') {
        if (undoStack.length) {
          e._vgfcHandled = true;
          e.preventDefault();
          e.stopPropagation();
          desfazer();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (emCampo || (t && t.closest && t.closest('summary'))) return;
      if (!cartaAtual()) return;
      if (e.code === 'Space' || e.key === ' ') {
        e._vgfcHandled = true;
        e.preventDefault();
        e.stopPropagation();
        vira();
        return;
      }
      if (e.key === 'Enter') {
        if ((t && t.closest && t.closest('.vgfc-card')) || !(t && t.closest && t.closest('button'))) {
          e._vgfcHandled = true;
          e.preventDefault();
          vira();
        }
        return;
      }
      if (virado) {
        var nota = notaDaTecla(e);
        if (nota >= 0) {
          e._vgfcHandled = true;
          e.preventDefault();
          e.stopPropagation();
          avaliar(nota);
          return;
        }
        if (e.key === 'ArrowRight') { e._vgfcHandled = true; e.preventDefault(); e.stopPropagation(); avaliar(2); return; }
        if (e.key === 'ArrowLeft') { e._vgfcHandled = true; e.preventDefault(); e.stopPropagation(); avaliar(0); return; }
      } else if (e.key === 'ArrowLeft') {
        if (S.so === 'hoje' && hist.length) { e._vgfcHandled = true; e.preventDefault(); atual = hist.pop(); pinta(); }
        else if (S.so !== 'hoje' && pos) { e._vgfcHandled = true; e.preventDefault(); pos--; pinta(); }
      }
    }
    host._vgfcKey = onKey;
    host._vgfcUndo = desfazer;
    host.addEventListener('keydown', onKey);
    if (!soAula && S.b !== 'todos' && S.b !== 'lista' && !baralhosVisiveis().some(function (x) { return x.id === S.b; })) {
      S.b = S.tudo ? 'todos' : 'lista';
    }
    monta(false); pinta();
  }

  /* _tema/flash/<chave>.txt:
     @titulo … / @sub … / # id | Nome do baralho [| aula1,aula2,…]
     Formato clássico: frente :: verso [:: caiu em…]
     Formato Cloze:    Frase com {{lacuna}} ou {{c1::termo::dica}} [:: nota extra] [:: caiu em…]
                       (mesmo cN = somem juntas, até 3; cN diferentes = cartas irmãs) */
  function lerTexto(t) {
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

  var cacheTxt = {};
  function buscarDados(chave) {
    if (!cacheTxt[chave]) {
      cacheTxt[chave] = fetch(BASE + 'flash/' + encodeURIComponent(chave) + '.txt', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(lerTexto);
    }
    return cacheTxt[chave];
  }

  function montaEl(el, opts) {
    if (el.dataset.vgfOk) return; el.dataset.vgfOk = '1';
    var chave = el.getAttribute('data-vg-flash');
    estilo();
    el.innerHTML = '<p style="opacity:.6;padding:20px 0">Carregando os flashcards…</p>';
    buscarDados(chave)
      .then(function (d) {
        if (opts && opts.onDados) opts.onDados(d);
        montar(el, chave, d, opts);
      })
      .catch(function () { el.innerHTML = '<p style="padding:20px 0">Não consegui carregar os flashcards. Recarregue a página.</p>'; delete el.dataset.vgfOk; });
  }
  function montarTudo() { D.querySelectorAll('[data-vg-flash]').forEach(function (el) { montaEl(el); }); }

  /* ---------- overlay em tela cheia (disciplina inteira ou focado em 1 aula) ---------- */
  var ovAtivo = null;
  function abrirModal(chave, opts) {
    chave = chave || K; if (!chave) return;
    opts = opts || {};
    /* se aberto de dentro de um iframe de aula (ex.: Patologia), delega ao master pai para cobrir a tela inteira */
    try {
      if (window.parent && window.parent !== window && window.parent.VGFlash && window.parent.VGFlash.abrir) {
        window.parent.VGFlash.abrir(chave, opts);
        return;
      }
    } catch (_) {}
    estilo();
    if (ovAtivo) ovAtivo.fechar(true);
    var prevOverflow = D.body.style.overflow;
    D.body.style.overflow = 'hidden';
    html.classList.add('vgfc-open');
    var ov = D.createElement('div');
    ov.className = 'vgfc-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Flashcards');
    ov.tabIndex = -1;
    ov.innerHTML =
      '<div class="vgfc-ov-top">' +
        '<button type="button" class="vgfc-ov-back" data-ov="close">Voltar ao texto</button>' +
        '<span class="vgfc-ov-t">Flashcards</span>' +
        '<div class="vgfc-ov-r">' +
          '<button type="button" class="vgfc-ov-val vgfc-ov-undo" data-ov="undo" hidden aria-label="Desfazer" title="Desfazer última marcação (Ctrl+Z)">' + ico('desfaz') + '<span class="vgfc-lb">Desfazer</span></button>' +
          (window.VGValores ? '<button type="button" class="vgfc-ov-val" data-ov="val" aria-label="Valores de referência" title="Valores de referência (Alt+V)">' + ico('frasco') + '<span class="vgfc-lb">Valores</span></button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="vgfc-ov-body"><div data-vg-flash="' + esc(chave) + '"></div></div>';
    var titEl = ov.querySelector('.vgfc-ov-t');
    var undoBtn = ov.querySelector('.vgfc-ov-undo');
    var hostEl = ov.querySelector('[data-vg-flash]');
    var fechado = false;
    var setTitulo = function (txt) {
      if (!titEl) return;
      var t = txt || 'Flashcards';
      titEl.textContent = t;
      titEl.title = txt || 'Flashcards';
    };
    var setUndo = function (n) {
      if (undoBtn) undoBtn.hidden = !n;
    };
    var fechar = function (imediato) {
      if (fechado) return;
      fechado = true;
      if (ovAtivo && ovAtivo.el === ov) ovAtivo = null;
      D.removeEventListener('keydown', onK, true);
      D.body.style.overflow = prevOverflow || '';
      html.classList.remove('vgfc-open');
      ov.classList.remove('on');
      if (imediato || REDUZ) ov.remove();
      else setTimeout(function () { ov.remove(); }, 220);
    };
    var onK = function (e) {
      if (D.querySelector('.vgv-bg, .vg-zoom, .vgfc-qmod-bg')) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); return; }
      if (hostEl && hostEl._vgfcKey) hostEl._vgfcKey(e);
    };
    ov.addEventListener('click', function (e) {
      var bt = e.target.closest('[data-ov]');
      if (!bt) return;
      if (bt.dataset.ov === 'close') fechar();
      else if (bt.dataset.ov === 'undo' && hostEl && hostEl._vgfcUndo) hostEl._vgfcUndo();
      else if (bt.dataset.ov === 'val' && window.VGValores && window.VGValores.abrir) window.VGValores.abrir();
    });
    D.body.appendChild(ov);
    D.addEventListener('keydown', onK, true);
    ovAtivo = { el: ov, fechar: fechar };
    requestAnimationFrame(function () {
      if (!fechado) {
        ov.classList.add('on');
        try { ov.focus({ preventScroll: true }); } catch (_) {}
      }
    });
    var mOpts = Object.assign({}, opts, {
      onTitulo: setTitulo,
      onUndo: setUndo,
      onFechar: fechar,
      onDados: function (d) {
        var ba = opts.soAula ? baralhoDaAula(d, opts.soAula) : null;
        setTitulo(ba ? ba.t : (nomeMateria(chave, d.titulo) + ' · Flashcards'));
      }
    });
    montaEl(hostEl, mOpts);
  }

  /* ---------- criação rápida de flashcard a partir de texto selecionado na aula ---------- */
  function criarDeTexto(texto, chave) {
    chave = chave || K;
    if (!chave || chave === 'th4' || chave === 'dic') return;
    try {
      if (window.parent && window.parent !== window && window.parent.VGFlash && window.parent.VGFlash.criarDeTexto) {
        window.parent.VGFlash.criarDeTexto(texto, chave);
        return;
      }
    } catch (_) {}
    estilo();
    var old = D.querySelector('.vgfc-qmod-bg'); if (old) old.remove();
    var limpo = String(texto || '').replace(/\s+/g, ' ').trim();
    var bg = D.createElement('div');
    bg.className = 'vgfc-qmod-bg';
    var box = D.createElement('div');
    box.className = 'vgfc-qmod';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Criar flashcard');
    box.innerHTML =
      '<h3>Novo flashcard pessoal</h3>' +
      '<div class="vgfc-qmod-tabs">' +
        '<button type="button" class="vgfc-mbtn pri" data-qm="pr">Pergunta / Resposta</button>' +
        '<button type="button" class="vgfc-mbtn" data-qm="cl">Lacuna {{…}}</button>' +
        '<button type="button" class="vgfc-mbtn" data-qm="wrap" hidden title="Transformar trecho selecionado na frente em {{lacuna}}">[…] Virar lacuna</button>' +
      '</div>' +
      '<label for="vgfc-qf">Frente (pergunta)</label>' +
      '<textarea id="vgfc-qf" placeholder="Escreva a pergunta para lembrar deste trecho…"></textarea>' +
      '<label for="vgfc-qv">Verso (resposta)</label>' +
      '<textarea id="vgfc-qv" placeholder="Resposta…"></textarea>' +
      '<div class="vgfc-qmod-acts">' +
        '<button type="button" class="vgfc-mbtn" data-qm="cancel">Cancelar</button>' +
        '<button type="button" class="vgfc-mbtn pri" data-qm="save">Salvar nos flashcards</button>' +
      '</div>';
    bg.appendChild(box); D.body.appendChild(bg);
    var tf = box.querySelector('#vgfc-qf'), tv = box.querySelector('#vgfc-qv');
    var lblF = box.querySelector('label[for="vgfc-qf"]'), lblV = box.querySelector('label[for="vgfc-qv"]');
    var btPr = box.querySelector('[data-qm="pr"]'), btCl = box.querySelector('[data-qm="cl"]'), btWrap = box.querySelector('[data-qm="wrap"]');
    var modo = 'pr';
    tv.value = limpo;
    tf.focus();
    function setModo(m) {
      modo = m;
      btPr.classList.toggle('pri', m === 'pr');
      btCl.classList.toggle('pri', m === 'cl');
      btWrap.hidden = m !== 'cl';
      if (m === 'cl') {
        if (!tf.value.trim() && tv.value.trim()) { tf.value = tv.value.trim(); tv.value = ''; }
        lblF.textContent = 'Frase com {{lacuna}} (selecione uma palavra e clique em […] Virar lacuna)';
        lblV.textContent = 'Nota extra (opcional)';
        tf.focus();
      } else {
        if (!tv.value.trim() && tf.value.trim()) { tv.value = tf.value.trim().replace(/\{\{([^}]+)\}\}/g, '$1'); tf.value = ''; }
        lblF.textContent = 'Frente (pergunta)';
        lblV.textContent = 'Verso (resposta)';
        tf.focus();
      }
    }
    function fechar() { bg.remove(); D.removeEventListener('keydown', onK, true); }
    function salvar() {
      var item = addCartaPessoal(chave, tf.value, tv.value);
      if (!item) { mostrarToast(modo === 'cl' ? 'Marque pelo menos uma {{lacuna}} na frase' : 'Escreva a pergunta e a resposta'); return; }
      fechar();
      mostrarToast('Flashcard salvo em Meus flashcards');
    }
    function onK(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); salvar(); }
    }
    D.addEventListener('keydown', onK, true);
    bg.addEventListener('click', function (e) {
      if (e.target === bg) { fechar(); return; }
      var bt = e.target.closest('[data-qm]'); if (!bt) return;
      var ac = bt.dataset.qm;
      if (ac === 'cancel') fechar();
      else if (ac === 'save') salvar();
      else if (ac === 'pr' || ac === 'cl') setModo(ac);
      else if (ac === 'wrap') {
        var s = tf.selectionStart, f = tf.selectionEnd;
        if (s === f) { mostrarToast('Selecione uma palavra na frase primeiro'); return; }
        var val = tf.value;
        tf.value = val.slice(0, s) + '{{' + val.slice(s, f) + '}}' + val.slice(f);
        tf.focus();
      }
    });
  }

  /* ---------- integração automática: painel de Foco + faixa dentro da aula ---------- */
  var dispChave = null;
  function contarHoje(chave, d) {
    var S = normalizaEstado(chave), ag = Date.now(), revApr = 0, novTot = 0, lib = 0;
    d.baralhos.forEach(function (b) {
      if (!S.tudo && !estaNaLista(S, b.id)) return;
      lib++;
      b.cards.forEach(function (c) {
        var id = idCarta(b, c);
        if (!ehCardPendenteHoje(S.s[id], S.m[id], ag)) return;
        if (faseCard(S.s[id], S.m[id]) === 'new') novTot++;
        else revApr++;
      });
    });
    if (S.custom && S.custom.length) {
      lib++;
      S.custom.forEach(function (c) {
        var id = '_custom:' + c.id;
        if (!ehCardPendenteHoje(S.s[id], S.m[id], ag)) return;
        if (faseCard(S.s[id], S.m[id]) === 'new') novTot++;
        else revApr++;
      });
    }
    var nov = novTot;
    if (S.limNov > 0) {
      var iniciadas = (S.dia && S.dia.d === hojeStr() && S.dia.nov) ? Object.keys(S.dia.nov).length : 0;
      var extra = (S.dia && S.dia.d === hojeStr() && S.dia.extraNov) ? S.dia.extraNov : 0;
      nov = Math.min(novTot, Math.max(0, S.limNov + extra - iniciadas));
    }
    return { hoje: revApr + nov, aulas: lib, tudo: S.tudo };
  }

  function alvoFaixaAula() {
    if (K === 'pato' && html.classList.contains('vidro-aula')) {
      return D.querySelector('section.pane.active,section.pane.on,section.pane:not([hidden])') || D.querySelector('#content') || D.querySelector('main');
    }
    if (K === 'huma' || K === 'prev' || K === 'img' || K === 'lab' || K === 'to') {
      return D.querySelector('main section.section:not([hidden])');
    }
    if (K === 'micro' || K === 'semio') return D.querySelector('#view .page');
    if (K === 'farmaco') return paneAberto();
    if (K === 'port') return D.querySelector('main section.on,main .pane.active,main .page,main');
    /* fallback automático para matérias novas (padrão Caderno ou Microbiologia) */
    return D.querySelector('main section.section:not([hidden])') || D.querySelector('#view .page') || D.querySelector('main .pane.active,main section.active,main .page');
  }

  function atualizaInterfaceAula(d) {
    if (!d) return;
    var aid = aulaAtual();
    var ba = baralhoDaAula(d, aid);
    var S = normalizaEstado(K);
    var st = contarHoje(K, d);

    /* 1) Painel de Foco (.vgf-panel) */
    D.querySelectorAll('.vgf-panel').forEach(function (p) {
      var cont = p.querySelector('.vgf-b') || p;
      var b = p.querySelector('.vgfc-foco-bt');
      if (!b) {
        b = D.createElement('button'); b.type = 'button'; b.className = 'vgfc-foco-bt';
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); abrirModal(K); });
        cont.appendChild(b);
      }
      var lbl = (!st.tudo && st.aulas === 0) ? 'montar lista' : (st.hoje ? st.hoje + ' hoje' : 'em dia');
      var h1 = '<span>Flashcards</span><small>' + lbl + '</small>';
      if (b.dataset.vgH !== h1) { b.innerHTML = h1; b.dataset.vgH = h1; }

      var row = p.querySelector('.vgfc-foco-aula');
      if (ba) {
        if (!row) {
          row = D.createElement('div'); row.className = 'vgfc-foco-aula';
          row.innerHTML = '<button type="button" class="vgfc-fa-open"></button><button type="button" class="vgfc-fa-add"></button>';
          row.querySelector('.vgfc-fa-open').addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            if (row.dataset.bid) abrirModal(K, { soAula: row.dataset.bid });
          });
          row.querySelector('.vgfc-fa-add').addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            if (row.dataset.bid) { alternaAulaNaLista(K, row.dataset.bid); atualizaInterfaceAula(d); }
          });
          cont.appendChild(row);
        }
        var na = estaNaLista(S, ba.id);
        if (row.dataset.bid !== ba.id) row.dataset.bid = ba.id;
        var bOpen = row.querySelector('.vgfc-fa-open');
        var bAdd = row.querySelector('.vgfc-fa-add');
        var tOpen = 'Esta aula (' + ba.cards.length + ')';
        if (bOpen.textContent !== tOpen) bOpen.textContent = tOpen;
        var tAdd = na ? '✓ Na lista' : '+ Lista';
        if (bAdd.textContent !== tAdd) bAdd.textContent = tAdd;
        bAdd.classList.toggle('on', na);
      } else if (row) {
        row.remove();
      }
    });

    /* 2) Faixa contextual dentro da aula atual (não aparece se a tela atual já é a página de flashcards) */
    var alvo = alvoFaixaAula();
    D.querySelectorAll('.vgfc-aula-bar').forEach(function (el) {
      if (!ba || !alvo || el.parentElement !== alvo || alvo.querySelector('[data-vg-flash]')) el.remove();
    });
    if (ba && alvo && !alvo.querySelector('[data-vg-flash]')) {
      var bar = alvo.querySelector(':scope > .vgfc-aula-bar');
      var na2 = estaNaLista(S, ba.id);
      if (!bar) {
        bar = D.createElement('div'); bar.className = 'vgfc-aula-bar';
        bar.innerHTML = '<div class="t"><b></b><small></small></div><div class="bs"><button type="button" class="vgfc-ab-ver">Flashcards desta aula</button><button type="button" class="vgfc-ab-add"></button></div>';
        bar.querySelector('.vgfc-ab-ver').addEventListener('click', function () {
          abrirModal(K, { soAula: bar.dataset.bid });
        });
        bar.querySelector('.vgfc-ab-add').addEventListener('click', function () {
          alternaAulaNaLista(K, bar.dataset.bid);
          atualizaInterfaceAula(d);
        });
        alvo.appendChild(bar);
      }
      if (bar.dataset.bid !== ba.id) bar.dataset.bid = ba.id;
      var tit = ba.t;
      var sub = ba.cards.length + ' cartas prontas · ' + (na2 ? 'já estão na sua lista da disciplina' : 'adicione à lista da disciplina quando terminar esta aula');
      if (bar.querySelector('.t b').textContent !== tit) bar.querySelector('.t b').textContent = tit;
      if (bar.querySelector('.t small').textContent !== sub) bar.querySelector('.t small').textContent = sub;
      var btAdd = bar.querySelector('.vgfc-ab-add');
      var tBtn = na2 ? '✓ Na lista da disciplina' : '+ Adicionar à lista da disciplina';
      if (btAdd.textContent !== tBtn) btAdd.textContent = tBtn;
      var cBtn = 'vgfc-ab-add ' + (na2 ? 'ok' : 'pri');
      if (btAdd.className !== cBtn) btAdd.className = cBtn; /* regravar igual também dispara o observer de 'class' */
    }
    /* 3) Item "🃏 Flashcards" na aba "Reta final / Revisão final" da barra lateral (quando não existir nativamente) */
    poeItemSidebar(d, st);
  }

  function poeItemSidebar(d, st) {
    if (html.classList.contains('vidro-aula')) return;
    var side = D.querySelector('aside, #sb, #sidebar, #side, nav.sb-nav, #nav, .s-nav');
    if (!side) return;
    var lbl = (!st.tudo && st.aulas === 0) ? 'montar' : (st.hoje ? st.hoje + ' hoje' : 'em dia');
    var ja = side.querySelector('.vgfc-sb-it');
    if (ja) {
      var sm = ja.querySelector('.vgfc-sb-c');
      if (sm && sm.textContent !== lbl) sm.textContent = lbl;
      return;
    }
    /* se a matéria já tem item nativo "Flashcards" na sidebar (Patologia, Humanização, Português), não duplica
       (ignora botões dentro do próprio .vgf-panel, senão o botão do Foco bloquearia a criação do item na Revisão final!) */
    var itens = side.querySelectorAll('.it, .sb, button, a');
    for (var i = 0; i < itens.length; i++) {
      if (itens[i].closest('.vgf-panel')) continue;
      if (/\bflashcards\b/i.test(itens[i].textContent || '')) return;
    }
    /* encontra o grupo "Reta final" ou "Revisão final" */
    var alvoBox = null, refItem = null;
    var grps = side.querySelectorAll('.grp, .sb-bloco, details, section');
    for (var g = 0; g < grps.length; g++) {
      var hd = grps[g].querySelector('.grp-h, .sb-bloco-h, summary, .gh, h3, h4');
      if (hd && /reta\s*final|revis[aã]o\s*final/i.test(hd.textContent || '')) {
        alvoBox = grps[g].querySelector('.grp-items, .grp-b, .sb-bloco-c, .items') || grps[g];
        refItem = alvoBox.querySelector('.it, button, a');
        break;
      }
    }
    /* fallback: item solto "Revisão final" / "Minha revisão" (Microbiologia / Semiologia) */
    if (!alvoBox) {
      for (var j = 0; j < itens.length; j++) {
        if (/^(?:🔁\s*)?(?:revis[aã]o\s*final|reta\s*final|minha\s*revis[aã]o)/i.test((itens[j].textContent || '').trim())) {
          alvoBox = itens[j].parentElement;
          refItem = itens[j];
          break;
        }
      }
    }
    if (!alvoBox) return;
    var el = D.createElement(refItem && refItem.tagName === 'BUTTON' ? 'button' : 'div');
    if (el.tagName === 'BUTTON') el.type = 'button';
    el.className = (refItem ? refItem.className.replace(/\b(?:active|on|isdone)\b/g, '').trim() + ' ' : 'it ') + 'vgfc-sb-it';
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    var temNo = refItem && refItem.querySelector('.no');
    var temLb = refItem && refItem.querySelector('.lb');
    if (temLb) {
      el.innerHTML = '<span class="lb">🃏 Flashcards</span><small class="vgfc-sb-c" style="opacity:.7;font-size:11.5px;margin-left:auto">' + lbl + '</small>';
    } else if (temNo) {
      el.innerHTML = '<span class="no">🃏</span><span class="x">Flashcards</span><small class="vgfc-sb-c" style="opacity:.7;font-size:11.5px;margin-left:auto">' + lbl + '</small>';
    } else {
      el.innerHTML = '<span class="x">🃏 Flashcards</span><small class="vgfc-sb-c" style="opacity:.7;font-size:11.5px;margin-left:auto">' + lbl + '</small>';
    }
    var abre = function (e) { e.preventDefault(); e.stopPropagation(); abrirModal(K); };
    el.addEventListener('click', abre);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') abre(e); });
    alvoBox.appendChild(el);
  }

  function iniciarAuto() {
    if (!K || K === 'th4' || K === 'dic' || window.__vgIndex) return;
    /* em iframes de aula, só roda para Patologia (onde cada aula é um iframe separado) */
    if (html.classList.contains('vidro-aula') && K !== 'pato') return;
    buscarDados(K).then(function (d) {
      if (!d || !d.baralhos.length) return;
      dispChave = d; estilo();
      var tm = 0;
      var agenda = function () { if (tm) return; tm = setTimeout(function () { tm = 0; atualizaInterfaceAula(d); }, 120); };
      atualizaInterfaceAula(d);
      new MutationObserver(agenda).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'src'] });
      addEventListener('hashchange', agenda);
      addEventListener('storage', function (e) { if (e.key === 'vg-flash:' + K) agenda(); });
      addEventListener('message', function (e) { if (e.data && e.data.vgFlashUpd === K) agenda(); });
      D.addEventListener('vg-flash-upd', agenda);
      D.dispatchEvent(new CustomEvent('vg-flash-pronto', { detail: { chave: K, hoje: contarHoje(K, d).hoje } }));
    }).catch(function () { /* matéria sem baralho ainda */ });
  }

  window.VGFlash = {
    montar: montarTudo,
    montarTudo: montarTudo,
    abrir: abrirModal,
    criarDeTexto: criarDeTexto,
    disponivel: function () { return !!dispChave; },
    adicionarAula: function (chave, bid) { return alternaAulaNaLista(chave || K, bid, true); },
    liberarTudo: function (chave, ativo) { definirTudo(chave || K, ativo !== false); },
    _anki: { proxSrs: proxSrs, rotProx: rotProx, rotIvl: rotIvl, inicioDia: inicioDia, normalizaCard: normalizaCard, ehCardPendenteHoje: ehCardPendenteHoje, ehLeech: ehLeech, calcStreak: calcStreak, gerarTxtAnki: gerarTxtAnki }
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { montarTudo(); iniciarAuto(); });
  else { montarTudo(); iniciarAuto(); }
})();
