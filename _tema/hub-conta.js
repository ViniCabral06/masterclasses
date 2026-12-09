/* Hub com conta: consulta /api/eu e tranca os períodos que a pessoa não comprou.
   404 ou erro de rede (GitHub Pages, servidor local): nada muda, o hub fica como sempre foi.
   401: períodos trancados levam a entrar.html. Logado: só os de eu.periodos abrem; os outros levam a conta.html?periodo=N. */
(function (raiz) {
  function icone(n) { return typeof raiz.VGIcone === 'function' ? raiz.VGIcone(n) : ''; }

  function trancar(el, destino, rotulo, ic) {
    el.classList.remove('live');
    el.classList.add('trancado');
    el.dataset.ir = destino;
    el.setAttribute('aria-disabled', 'false');
    el.setAttribute('aria-label', rotulo);
    var st = el.querySelector('.st');
    if (st) st.innerHTML = ic('fecha') + rotulo;
  }

  function aplicarConta(eu, status, doc, ic) {
    ic = ic || icone;
    if (status !== 200 && status !== 401) return;
    var logado = status === 200;
    var meus = {};
    if (logado) (eu && eu.periodos || []).forEach(function (p) { meus[p.periodo] = true; });
    doc.querySelectorAll('.period').forEach(function (el) {
      if (el.classList.contains('soon')) return; /* "Em breve" continua em breve */
      var n = +el.dataset.p;
      if (!logado) trancar(el, 'entrar.html', 'Entrar para acessar', ic);
      else if (!meus[n] && !(eu && eu.admin)) trancar(el, 'conta.html?periodo=' + n, 'Comprar acesso', ic); /* admin vê todos */
    });
    var vis = logado ? ['minha'].concat(eu && eu.admin ? ['admin'] : []) : ['entrar', 'cadastrar'];
    doc.querySelectorAll('[data-conta]').forEach(function (b) { b.hidden = vis.indexOf(b.dataset.conta) < 0; });
    if (doc.body) doc.body.dataset.conta = logado ? 'logado' : 'anonimo';
  }

  function iniciar(fetchFn, doc, ic) {
    return Promise.resolve().then(function () { return fetchFn('/api/eu', { credentials: 'same-origin', cache: 'no-store' }); })
      .then(function (r) {
        if (r.status === 200) return r.json().then(function (j) { aplicarConta(j, 200, doc, ic); });
        aplicarConta(null, r.status, doc, ic);
      })
      .catch(function () { /* sem servidor: hub como sempre */ });
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { aplicarConta: aplicarConta, iniciar: iniciar };
  if (raiz.document && raiz.fetch) {
    /* período trancado não abre: o clique vai para entrar.html ou conta.html (captura, antes do handler do hub) */
    raiz.document.addEventListener('click', function (e) {
      var p = e.target && e.target.closest && e.target.closest('.period[data-ir]');
      if (!p) return;
      e.preventDefault(); e.stopImmediatePropagation();
      raiz.location.href = p.dataset.ir;
    }, true);
    iniciar(raiz.fetch.bind(raiz), raiz.document);
  }
})(typeof window !== 'undefined' ? window : globalThis);
