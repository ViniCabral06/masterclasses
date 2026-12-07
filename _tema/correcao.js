/* Correção alternativa por alternativa, igual em todo o site (modelo: Patologia).
   VGCorrecao.bloco(q, {pick, letras}) devolve o HTML de "Por que as outras alternativas estão erradas".
   Dados da questão:
     q.alts    : textos das alternativas
     q.gab     : índice da certa
     q.porque  : [por quê de cada alternativa] (vazio na certa ou onde não há)
                 se faltar, usa q.com quando for lista (formato da Microbiologia)
     q.trecho  : [trecho exato da alternativa que está errado] (opcional; grifado em ondinha)
   pick: índice que a pessoa marcou; a alternativa dela vem primeiro e destacada.
   Uso só depois de a pessoa responder: o bloco nunca entrega a resposta antes. */
(function () {
  'use strict';
  var L = 'ABCDEFGHIJ';
  function limpa(s) {
    return String(s == null ? '' : s)
      .replace(/^\s*(<b>)?\s*(Errad[ao]s?|Incorret[ao]s?|Fals[ao])\s*[.:—-]?\s*(<\/b>)?\s*/i, '')
      .trim();
  }
  function semTag(s) { return String(s || '').replace(/<[^>]+>/g, ''); }
  function ehGab(q, j) {
    if (!q || q.gab == null) return false;
    return Array.isArray(q.gab) ? q.gab.indexOf(j) >= 0 : j === q.gab;
  }
  function dentroDeTag(s, pos) {
    var lt = s.lastIndexOf('<', pos), gt = s.lastIndexOf('>', pos);
    return lt > gt;
  }
  function grifa(alt, tr) {
    if (!tr) return alt;
    var s = String(alt || ''), needle = String(tr);
    var i = s.indexOf(needle);
    if (i >= 0 && !dentroDeTag(s, i) && !/<[^>]+>/.test(needle)) {
      return s.slice(0, i) + '<mark class="pv-x">' + needle + '</mark>' + s.slice(i + needle.length);
    }
    var trTxt = semTag(needle).trim();
    if (!trTxt) return s;
    /* Quando há tags inline (ex.: <i>Pseudomonas</i>), destaca sobre os nós de texto preservando o HTML */
    var box = document.createElement('div');
    box.innerHTML = s;
    var nodes = [], full = '';
    (function walk(el) {
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { nodes.push({ n: c, a: full.length, b: full.length + c.nodeValue.length }); full += c.nodeValue; }
        else if (c.nodeType === 1) walk(c);
      }
    })(box);
    var k = full.toLowerCase().indexOf(trTxt.toLowerCase());
    if (k < 0) return s;
    var end = k + trTxt.length;
    for (var m = nodes.length - 1; m >= 0; m--) {
      var it = nodes[m];
      if (it.b <= k || it.a >= end) continue;
      var s0 = Math.max(0, k - it.a), s1 = Math.min(it.n.nodeValue.length, end - it.a);
      var txt = it.n.nodeValue, frag = document.createDocumentFragment();
      if (s0 > 0) frag.appendChild(document.createTextNode(txt.slice(0, s0)));
      var mk = document.createElement('mark'); mk.className = 'pv-x'; mk.textContent = txt.slice(s0, s1);
      frag.appendChild(mk);
      if (s1 < txt.length) frag.appendChild(document.createTextNode(txt.slice(s1)));
      it.n.parentNode.replaceChild(frag, it.n);
    }
    return box.innerHTML;
  }
  /* dados gravados pelo importar_porques.py: window.VG_PORQUE = {chave: [[início da alternativa, porquê, trecho], ...]} */
  var dv = document.createElement('div');
  function norm(s) { dv.innerHTML = String(s == null ? '' : s); return (dv.textContent || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }
  function achar(alts) {
    var D = window.VG_PORQUE; if (!D || !alts) return null;
    var n = alts.map(norm), e = D[fnv(n.slice().sort().join('|'))]; if (!e) return null;
    var p = [], t = [], usados = {};
    /* 1ª passada: casamentos únicos por prefixo; 2ª passada: desempate pelo trecho normalizado */
    var pend = [];
    n.forEach(function (x, j) {
      p[j] = ''; t[j] = '';
      var cands = [];
      for (var ri = 0; ri < e.length; ri++) if (x.slice(0, 24) === e[ri][0]) cands.push(ri);
      if (cands.length === 1 && !usados[cands[0]]) {
        usados[cands[0]] = 1; p[j] = e[cands[0]][1]; t[j] = e[cands[0]][2];
      } else if (cands.length) {
        pend.push({ j: j, x: x, cands: cands });
      }
    });
    pend.forEach(function (item) {
      var livres = item.cands.filter(function (ri) { return !usados[ri]; });
      if (!livres.length) return;
      var esc = -1;
      for (var k = 0; k < livres.length; k++) {
        var tn = norm(e[livres[k]][2]);
        if (tn && item.x.indexOf(tn) >= 0) { esc = livres[k]; break; }
      }
      if (esc < 0) esc = livres[0];
      usados[esc] = 1; p[item.j] = e[esc][1]; t[item.j] = e[esc][2];
    });
    return { p: p, t: t };
  }
  function resolverDados(q) {
    if (!q) return null;
    if (Array.isArray(q.porque)) return { p: q.porque, t: q.trecho || [] };
    var a = q.alts && achar(q.alts), c = Array.isArray(q.com) ? q.com : null;
    if (a) {
      return {
        p: a.p.map(function (x, j) { return ehGab(q, j) ? '' : (x || (c && c[j]) || ''); }),
        t: q.trecho || a.t || []
      };
    }
    if (c) return { p: c.map(function (x, j) { return ehGab(q, j) ? '' : x; }), t: q.trecho || [] };
    return null;
  }
  function tem(q) {
    var d = resolverDados(q);
    return !!(d && d.p && q.alts && d.p.some(function (c, j) { return !ehGab(q, j) && limpa(c); }));
  }
  function bloco(q, o) {
    o = o || {};
    var d = resolverDados(q); if (!d || !d.p || !q.alts) return '';
    var p = d.p, Ls = o.letras || L, tr = d.t || [], ordem = [];
    q.alts.forEach(function (_, j) { if (!ehGab(q, j) && limpa(p[j])) ordem.push(j); });
    if (!ordem.length) return '';
    if (o.pick != null && ordem.indexOf(o.pick) > 0) { ordem.splice(ordem.indexOf(o.pick), 1); ordem.unshift(o.pick); }
    var h = '<div class="pv-alts vg-cor"><b>Por que as outras alternativas estão erradas</b><ul>';
    ordem.forEach(function (j) {
      h += '<li' + (j === o.pick ? ' class="sua"' : '') + '><span class="pv-al">' + (Ls[j] || j + 1) + '</span><div class="pv-ab">' +
        '<p class="pv-op">' + grifa(String(q.alts[j]), tr[j]) + (j === o.pick ? ' <i class="vg-cor-sua">sua resposta</i>' : '') + '</p>' +
        '<p class="pv-pq">' + limpa(p[j]) + '</p></div></li>';
    });
    return h + '</ul></div>';
  }
  window.VGCorrecao = { bloco: bloco, tem: tem, limpa: limpa, achar: achar };

  /* Questões montadas no HTML (Farmacologia): <div class="q" data-a="D"> com .opt[data-l] > .ot.
     Quando a questão ganha "done", põe a correção depois da última alternativa; some ao refazer. */
  function domQ(q) {
    var ok = q.classList.contains('done'), velho = q.querySelector('.vg-cor');
    if (!ok) { if (velho) velho.remove(); return; }
    if (velho) return;
    var ops = Array.prototype.slice.call(q.querySelectorAll('.opt[data-l]'));
    if (ops.length < 2) return;
    var L = ops.map(function (o) { return o.getAttribute('data-l'); }), gab = L.indexOf(q.getAttribute('data-a'));
    var alts = ops.map(function (o) { var t = o.querySelector('.ot'); return t ? t.innerHTML : ''; });
    var w = ops.findIndex(function (o) { return o.classList.contains('wrong'); });
    var h = bloco({ alts: alts, gab: gab }, { pick: w >= 0 ? w : null, letras: L.join('') });
    if (!h) return;
    var ult = ops[ops.length - 1];
    ult.insertAdjacentHTML('afterend', h);
  }
  function varrer(raiz) {
    if (!window.VG_PORQUE) return;
    (raiz.querySelectorAll ? raiz : document).querySelectorAll('.q[data-a]').forEach(domQ);
  }
  function ligar() {
    if (!window.VG_PORQUE || !document.querySelector('.q[data-a] .opt[data-l]')) return;
    varrer(document);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { if (m.type === 'attributes' && m.target.matches && m.target.matches('.q[data-a]')) domQ(m.target); });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
