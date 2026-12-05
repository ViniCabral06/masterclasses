/* Decide claro ou escuro antes de a página desenhar (carregado sem defer, no topo do <head>).
   Claro é o padrão; fica escuro só quem escolheu de propósito:
   - vidro-tema (gravado pelo vidro.js quando a pessoa troca o tema), ou
   - as chaves antigas de masters que já salvavam a escolha (Patologia, DIC IV). */
(function (raiz) {
  var LEGADO = ['patho-theme', 'dic4.theme'];
  function valido(v) { return v === 'light' || v === 'dark' ? v : null; }
  function temaInicial(ler, vidro) {
    if (vidro === 'th4') return null; /* TH IV fica fora da reforma: o próprio master decide (abre escuro) */
    try {
      var v = valido(ler('vidro-tema'));
      if (v) return v;
      for (var i = 0; i < LEGADO.length; i++) { v = valido(ler(LEGADO[i])); if (v) return v; }
    } catch (e) {}
    return 'light';
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { temaInicial: temaInicial }; return; }
  var t = temaInicial(function (k) { return raiz.localStorage.getItem(k); }, raiz.document.documentElement.dataset.vidro);
  if (!t) return;
  raiz.VGTemaInicial = t;
  raiz.document.documentElement.dataset.theme = t;
})(typeof window !== 'undefined' ? window : this);
