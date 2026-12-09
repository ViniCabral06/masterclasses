/* Liquid glass de verdade: refração do fundo na borda do vidro, com leve aumento no meio,
   como uma lente. Cada peça ganha um mapa de deslocamento feito do seu tamanho e do seu raio
   (feDisplacementMap dentro de backdrop-filter). Só o Chromium aceita isso; nos outros
   navegadores e em aparelho modesto fica o vidro fosco de sempre, sem mexer em nada.
   Vale só para barras, botões e janelas flutuantes (ver "Cuidados de desempenho" no CLAUDE.md). */
(function () {
  'use strict';
  var html = document.documentElement;
  var chromium = navigator.userAgentData && navigator.userAgentData.brands.some(function (b) { return /Chrom/.test(b.brand); });
  var semTransp = matchMedia('(prefers-reduced-transparency: reduce)');
  var semMov = matchMedia('(prefers-reduced-motion: reduce)');
  function ehLeve() { return html.classList.contains('vidro-leve') || html.classList.contains('modo-leve'); }

  /* Brilho tátil universal (todos os navegadores): ilumina o vidro de dentro para fora no ponto do cursor/toque,
     sem alterar classes nem gerar mutações quando parado. */
  if (!semMov.matches) {
    var TATO = '#vidro-fx,#vidro-home,#vg-pomo-chama,#vg-abas,.vg-n-barra,.vg-seg-trilho,.topbar,.trilha,.tema-btn,.vg-btn,.prop-op,.card,.period';
    var rafTato = 0, pendEl = null, pendX = 50, pendY = 50;
    function pintarTato() {
      rafTato = 0;
      if (!pendEl || !pendEl.isConnected) return;
      pendEl.style.setProperty('--lq-x', pendX.toFixed(1) + '%');
      pendEl.style.setProperty('--lq-y', pendY.toFixed(1) + '%');
      pendEl = null;
    }
    function moverTato(ev) {
      if (semMov.matches || ehLeve() || !ev.target || !ev.target.closest) return;
      var alvo = ev.target.closest(TATO);
      if (!alvo) return;
      var rc = alvo.getBoundingClientRect();
      if (rc.width < 16 || rc.height < 16) return;
      pendEl = alvo;
      pendX = Math.max(0, Math.min(100, ((ev.clientX - rc.left) / rc.width) * 100));
      pendY = Math.max(0, Math.min(100, ((ev.clientY - rc.top) / rc.height) * 100));
      if (!rafTato) rafTato = requestAnimationFrame(pintarTato);
    }
    document.addEventListener('pointermove', moverTato, { passive: true });
    document.addEventListener('pointerdown', moverTato, { passive: true });
  }

  var fraco = window.FRACO || window.LENTO || matchMedia('(pointer:coarse)').matches ||
    semTransp.matches || semMov.matches ||
    (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  var API = window.Liquido = { on: false, off: function () {}, scan: function () {} };
  if (!chromium || fraco || !window.ResizeObserver) return;

  var SEL = '[data-liquido],.glass,#vidro-fx,#vidro-home,#vidro-pers,#vidro-heart,#vg-pomo-chama,#vg-pomo,#vg-abas,#vg-pop,#vg-ajustes,.vg-n-barra,.vg-n-tip,.vg-n-ed,.vg-sgtip,.vg-elo-tip,.vgv-gav,.vgq-top,.vgq-foot,.vgfc-ov-top,.vgs-bar,.sidebar,.mbar,#side,#top,.sb,.top,.tip,#tip';
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  var cache = {}, cacheOrdem = [], MAX_CACHE = 40, seq = 0, feitos = new Set(), desligado = false;

  function ehGrande(w, h) {
    return (w * h >= 140000) || (Math.min(w, h) > 120 && w * h >= 95000);
  }

  /* mapa: R = desvio em x, G = desvio em y (128 = parado). Na borda o vidro curva o fundo para dentro;
     no miolo puxa de leve para o centro (lente). Peças grandes (sidebar, modais) usam bisel mais contido
     para simular vidro mais espesso sem deformar texto próximo da margem. */
  function mapa(w, h, r, grande) {
    var k = Math.min(1, 520 / Math.max(w, h)), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k));
    var bisel = grande
      ? Math.max(10, Math.min(r * .72 + 6, 22, Math.min(w, h) / 2))
      : Math.max(10, Math.min(r * .88 + 7, 26, Math.min(w, h) / 2));
    var forca = bisel * (grande ? .52 : .85);
    var zoom = grande
      ? Math.min(.016, 4.5 / (Math.max(w, h) / 2))
      : Math.min(.038, 8 / (Math.max(w, h) / 2));
    var max = forca + (grande ? 5 : 8.5);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
    var hx = w / 2, hy = h / 2, rr = Math.min(r, hx, hy);
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var px = (i + .5) * w / W - hx, py = (j + .5) * h / H - hy;
      var qx = Math.abs(px) - (hx - rr), qy = Math.abs(py) - (hy - rr);
      var ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
      var dist = rr - (len + Math.min(Math.max(qx, qy), 0));           /* distância até a borda, por dentro */
      var nx, ny;                                                      /* normal apontando para fora */
      if (qx > 0 && qy > 0) { nx = ox / len; ny = oy / len; }
      else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
      nx *= px < 0 ? -1 : 1; ny *= py < 0 ? -1 : 1;
      var t = Math.min(Math.max(dist / bisel, 0), 1), u = 1 - t;
      var f = (1 - Math.sqrt(1 - u * u)) * forca;                      /* perfil de lente convexa */
      var dx = -nx * f - px * zoom, dy = -ny * f - py * zoom;
      var o = (j * W + i) * 4;
      d[o] = 128 + Math.max(-1, Math.min(1, dx / max)) * 127;
      d[o + 1] = 128 + Math.max(-1, Math.min(1, dy / max)) * 127;
      d[o + 2] = 128; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return { url: c.toDataURL('image/png'), escala: max * 2 };
  }

  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

  function filtro(w, h, r, grande) {
    var chave = w + 'x' + h + 'r' + r + (grande ? 'g' : 'p');
    if (cache[chave]) {
      var idx = cacheOrdem.indexOf(chave);
      if (idx >= 0) { cacheOrdem.splice(idx, 1); cacheOrdem.push(chave); }
      return cache[chave];
    }
    while (cacheOrdem.length >= MAX_CACHE) {
      var antiga = cacheOrdem.shift();
      var oldId = cache[antiga];
      delete cache[antiga];
      if (oldId) { var oldEl = svg.querySelector('#' + oldId); if (oldEl) oldEl.remove(); }
    }
    var m = mapa(w, h, r, grande), id = 'lq' + (++seq);
    var f = el('filter', { id: id, x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' });
    var img = el('feImage', { x: '0', y: '0', width: '100%', height: '100%', preserveAspectRatio: 'none', result: 'm' });
    img.setAttribute('href', m.url);
    f.appendChild(img);
    if (!grande && w * h < 90000 && r >= 10) {
      /* pílula ou botão arredondado compacto: dispersão prismática sutil na borda */
      [['r', 1, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'], ['g', .945, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0'], ['b', .89, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0']]
        .forEach(function (c) {
          f.appendChild(el('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: (m.escala * c[1]).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c[0] }));
          f.appendChild(el('feColorMatrix', { in: 'd' + c[0], type: 'matrix', values: c[2], result: c[0] }));
        });
      f.appendChild(el('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }));
      f.appendChild(el('feBlend', { in: 'rg', in2: 'b', mode: 'screen' }));
    } else {
      f.appendChild(el('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: m.escala.toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G' }));
    }
    svg.appendChild(f);
    cacheOrdem.push(chave);
    return (cache[chave] = id);
  }

  function vestir(e) {
    if (desligado) return;
    var w = Math.round(e.offsetWidth), h = Math.round(e.offsetHeight);
    if (w < 24 || h < 24) return;
    var cs = getComputedStyle(e);
    if (!e.dataset.lq && (cs.backdropFilter || 'none') === 'none') return;   /* só onde o tema já põe vidro */
    var r = Math.round(parseFloat(cs.borderTopLeftRadius) || 0);
    var grande = ehGrande(w, h);
    var v = 'url(#' + filtro(w, h, r, grande) + ') blur(' + (grande ? 14 : 6) + 'px) saturate(' + (grande ? 185 : 190) + '%) brightness(' + (grande ? '1.03' : '1.04') + ')';
    e._lqW = w; e._lqH = h;
    if (e._lqV === v) return;
    e._lqV = v;
    e.dataset.lq = '1';
    e.style.setProperty('-webkit-backdrop-filter', v);
    e.style.setProperty('backdrop-filter', v);
  }

  /* Peça mudando de tamanho (barra lateral abrindo ou fechando, janela sendo arrastada): o mapa que ela
     já tem estica junto (o feImage ocupa 100%) e só se faz um mapa novo quando ela para de mexer.
     Fazer um mapa por quadro (canvas → PNG → filtro novo) travava a animação e enchia a memória. */
  var ESPERA = 180;
  var ro = new ResizeObserver(function (es) {
    es.forEach(function (x) {
      var e = x.target;
      if (!e.dataset.lq) { vestir(e); return; }
      if (Math.round(e.offsetWidth) === e._lqW && Math.round(e.offsetHeight) === e._lqH) return;
      clearTimeout(e._lqT);
      e._lqT = setTimeout(function () { vestir(e); }, ESPERA);
    });
  });
  API.scan = function (raiz) {
    if (desligado) return;
    feitos.forEach(function (e) { if (!e.isConnected) { ro.unobserve(e); clearTimeout(e._lqT); feitos.delete(e); } });
    (raiz && raiz.querySelectorAll ? raiz : document).querySelectorAll(SEL).forEach(function (e) {
      if (feitos.has(e)) return; feitos.add(e); ro.observe(e);
    });
  };
  API.off = function () {
    desligado = true; API.on = false; ro.disconnect();
    feitos.forEach(function (e) { e.style.removeProperty('-webkit-backdrop-filter'); e.style.removeProperty('backdrop-filter'); delete e.dataset.lq; clearTimeout(e._lqT); e._lqV = ''; });
    html.classList.remove('liquido');
  };

  function leve() { return html.classList.contains('vidro-leve') || html.classList.contains('modo-leve'); }
  function ligar() {
    if (leve()) return;
    document.body.appendChild(svg);
    html.classList.add('liquido'); API.on = true;
    API.scan();
    /* peças que entram depois (cartões do hub, botões do tema) */
    /* olha só o que entrou (antes varria o documento inteiro a cada mudança: ~1 s nos masters grandes) */
    var t, novos = new Set();
    function scanNovos() {
      var lista = Array.from(novos); novos.clear();
      feitos.forEach(function (e) { if (!e.isConnected) { ro.unobserve(e); clearTimeout(e._lqT); feitos.delete(e); } });
      lista.forEach(function (n) {
        if (!n.isConnected || desligado) return;
        if (n.matches(SEL) && !feitos.has(n)) { feitos.add(n); ro.observe(n); }
        if (n.firstElementChild) API.scan(n);
      });
    }
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1) novos.add(a[j]); }
      if (!novos.size) return;
      clearTimeout(t); t = setTimeout(scanNovos, 250);
    }).observe(document.body, { childList: true, subtree: true });
    /* se o tema concluir que o aparelho não aguenta, ou se o sistema ativar acessibilidade, sai de cena */
    new MutationObserver(function () { if (leve()) API.off(); })
      .observe(html, { attributes: true, attributeFilter: ['class'] });
    [semTransp, semMov].forEach(function (mq) {
      if (mq && mq.addEventListener) mq.addEventListener('change', function (ev) { if (ev.matches) API.off(); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
