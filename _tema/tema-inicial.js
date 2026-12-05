/* Decide claro ou escuro antes de a página desenhar (carregado sem defer, no topo do <head>).
   Ordem: 1) a escolha feita no site (vidro-tema, gravado quando a pessoa troca o tema);
          2) as chaves antigas de masters que já salvavam a escolha (Patologia, DIC IV);
          3) o tema do aparelho (prefers-color-scheme). Sem nada disso, claro.
   Quem nunca escolheu acompanha o aparelho também ao vivo: quando o sistema troca de tema,
   dispara o evento 'vg-tema-sistema' (detalhe: 'light' ou 'dark'); vidro.js e o hub trocam junto.
   TH IV fica de fora: o próprio master decide (abre escuro). */
(function (raiz) {
  var LEGADO = ['patho-theme', 'dic4.theme'];
  function valido(v) { return v === 'light' || v === 'dark' ? v : null; }
  function escolhido(ler) {
    try {
      var v = valido(ler('vidro-tema'));
      if (v) return v;
      for (var i = 0; i < LEGADO.length; i++) { v = valido(ler(LEGADO[i])); if (v) return v; }
    } catch (e) {}
    return null;
  }
  function temaInicial(ler, vidro, sistemaEscuro) {
    if (vidro === 'th4') return null;
    return escolhido(ler) || (sistemaEscuro ? 'dark' : 'light');
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { temaInicial: temaInicial, escolhido: escolhido }; return; }
  var html = raiz.document.documentElement;
  var lerLS = function (k) { return raiz.localStorage.getItem(k); };
  var mq = null;
  try { mq = raiz.matchMedia ? raiz.matchMedia('(prefers-color-scheme: dark)') : null; } catch (e) {}
  var t = temaInicial(lerLS, html.dataset.vidro, !!(mq && mq.matches));
  raiz.VGTemaLegado = LEGADO;
  if (!t) return;
  raiz.VGTemaInicial = t;
  html.dataset.theme = t;
  if (!mq) return;
  var aoTrocar = function (e) {
    if (escolhido(lerLS)) return; /* a pessoa escolheu no site: o aparelho não manda mais */
    var novo = e.matches ? 'dark' : 'light';
    if (raiz.VGTemaInicial === novo && html.dataset.theme === novo) return;
    raiz.VGTemaInicial = novo;
    try { raiz.dispatchEvent(new CustomEvent('vg-tema-sistema', { detail: novo })); } catch (err) {}
  };
  if (mq.addEventListener) mq.addEventListener('change', aoTrocar); else if (mq.addListener) mq.addListener(aoTrocar);
})(typeof window !== 'undefined' ? window : this);
