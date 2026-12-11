/* Progresso na conta: copia o localStorage para /api/progresso e traz de volta em outro aparelho.
   Chave por chave, vence o ts maior. Para sozinho, sem erro, onde não há servidor
   (http.server local, github.io) ou sem sessão. Metadados em localStorage['vg-sinc']. */
(function () {
  var URL_API = '/api/progresso';
  var META = 'vg-sinc', REC = 'vg-sinc-rec';
  var FORA = { 'vg-sinc': 1, 'vg-revlog-sinc': 1, 'vidro-lento': 1, 'vidro-semgpu': 1, 'vidro-leve': 1 };
  var LOTE_CHAVES = 2000, LOTE_BYTES = 1500000;

  function deFora(k) { return !!FORA[k] || k.indexOf('vg-ed-') === 0; }

  // FNV-1a de 32 bits: barato, só para saber se o valor mudou.
  function hash(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + ':' + s.length;
  }

  function criar(o) {
    var ls = o.localStorage, ss = o.sessionStorage, agora = o.agora || Date.now;
    // Dentro de iframe (aulas da Patologia) quem sincroniza é o master: duas cópias brigariam pelo vg-sinc.
    var parado = !!o.emFrame;

    function lerMeta() {
      try {
        var m = JSON.parse(ls.getItem(META));
        if (m && typeof m === 'object') return { desde: m.desde || 0, ts: m.ts || {}, hash: m.hash || {} };
      } catch (e) {}
      return { desde: 0, ts: {}, hash: {} };
    }
    function gravarMeta(m) { try { ls.setItem(META, JSON.stringify(m)); } catch (e) {} }

    // O que mudou desde o último envio (chave sumida vai como null).
    function mudancas(m) {
      var itens = {}, vistas = {}, t = agora(), n = 0;
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i);
        if (k == null || deFora(k)) continue;
        vistas[k] = 1;
        var v = ls.getItem(k), h = hash(v);
        if (m.hash[k] !== h) { itens[k] = [v, t]; n++; }
      }
      for (var c in m.hash) if (!vistas[c] && !deFora(c)) { itens[c] = [null, t]; n++; }
      return n ? itens : null;
    }

    // Lotes dentro dos limites do servidor.
    function lotes(itens) {
      var out = [], atual = {}, n = 0, bytes = 0;
      for (var k in itens) {
        var tam = k.length + (itens[k][0] ? itens[k][0].length : 4) + 30;
        if (n && (n >= LOTE_CHAVES || bytes + tam > LOTE_BYTES)) { out.push(atual); atual = {}; n = 0; bytes = 0; }
        atual[k] = itens[k]; n++; bytes += tam;
      }
      if (n) out.push(atual);
      return out;
    }

    function marcar(m, lote) {
      for (var k in lote) {
        var v = lote[k][0];
        if (v === null) { delete m.hash[k]; delete m.ts[k]; }
        else { m.hash[k] = hash(v); m.ts[k] = lote[k][1]; }
      }
    }

    function puxar() {
      if (parado) return Promise.resolve(0);
      var m = lerMeta();
      return o.fetch(URL_API + '?desde=' + encodeURIComponent(m.desde), { credentials: 'same-origin' })
        .then(function (r) {
          if (!r.ok) { parado = true; return 0; }
          return r.json().then(function (d) {
            var n = 0, itens = (d && d.itens) || {};
            m = lerMeta();
            for (var k in itens) {
              if (deFora(k)) continue;
              var v = itens[k][0], ts = itens[k][1];
              if (!(ts > (m.ts[k] || 0))) continue;
              // Mudado aqui e ainda não enviado (inclui progresso de antes da 1ª sincronização): fica o local.
              var atual = ls.getItem(k);
              if (atual === null ? (k in m.hash) : hash(atual) !== m.hash[k]) continue;
              try {
                if (v === null) { ls.removeItem(k); delete m.hash[k]; }
                else { ls.setItem(k, v); m.hash[k] = hash(v); }
              } catch (e) { continue; }
              m.ts[k] = ts; n++;
            }
            if (d && typeof d.agora === 'number') m.desde = d.agora;
            gravarMeta(m);
            return n;
          });
        })
        .catch(function () { parado = true; return 0; });
    }

    function empurrar(beacon) {
      if (parado) return Promise.resolve();
      var m = lerMeta(), itens = mudancas(m);
      if (!itens) return Promise.resolve();
      var ls_ = lotes(itens);
      if (beacon) {
        for (var i = 0; i < ls_.length; i++) {
          var b = new Blob([JSON.stringify({ itens: ls_[i] })], { type: 'application/json' });
          o.sendBeacon(URL_API, b);
        }
        // Entrega incerta: nada é marcado; o empurrar da próxima carga reenvia (o servidor ignora ts repetido).
        return Promise.resolve();
      }
      var cadeia = Promise.resolve();
      ls_.forEach(function (lote) {
        cadeia = cadeia.then(function () {
          if (parado) return;
          return o.fetch(URL_API, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ itens: lote }),
          }).then(function (r) {
            // 413: o lote sai da fila (fica só neste aparelho), sem repetir.
            if (r.ok || r.status === 413) { var mm = lerMeta(); marcar(mm, lote); gravarMeta(mm); }
            else if (r.status === 401 || r.status === 403 || r.status === 404) parado = true;
          });
        });
      });
      return cadeia.catch(function () { parado = true; });
    }

    function iniciar() {
      var busca = o.busca != null ? o.busca : '';
      if (/[?&]vgindice/.test(busca)) { parado = true; return Promise.resolve(); }
      return puxar().then(function (n) {
        var rec = null;
        try { rec = ss.getItem(REC); } catch (e) {}
        if (n > 0 && !rec) {
          try { ss.setItem(REC, '1'); } catch (e) {}
          o.reload();
          return;
        }
        if (n === 0) try { ss.removeItem(REC); } catch (e) {}
        return empurrar();
      });
    }

    return { puxar: puxar, empurrar: empurrar, iniciar: iniciar, parado: function () { return parado; } };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { criar: criar, hash: hash }; return; }
  if (window.VGSinc || window.top !== window) return;
  var s = criar({
    localStorage: window.localStorage, sessionStorage: window.sessionStorage,
    fetch: window.fetch.bind(window),
    sendBeacon: function (u, b) { return navigator.sendBeacon ? navigator.sendBeacon(u, b) : false; },
    reload: function () { location.reload(); },
    busca: location.search,
    emFrame: window.top !== window,
  });
  window.VGSinc = { puxar: s.puxar, empurrar: function () { return s.empurrar(); } };
  s.iniciar();
  setInterval(function () { s.empurrar(); }, 30000);
  addEventListener('pagehide', function () { s.empurrar(true); });
})();
