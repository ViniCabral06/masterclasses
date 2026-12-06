/* Abas de baixo: a navegação simples dos masters, no lugar da barra lateral (modo direto ao ponto).
   Uma barra fixa embaixo da tela, com cinco abas:
     📖 Aulas       lista das aulas: número, título, segmentos e x/N (verde quando todos concluídos),
                    com a cor de frequência na prova (a mesma do Foco de estudo). Clicar abre a aula
                    no primeiro segmento ainda não concluído.
     🎮 Arena       a Arena da aula aberta
     ⭐ Mais cai    "O que mais é cobrado" (revisão rápida) da aula aberta
     ⏱️ Simulados   lista dos simulados e das provas anteriores
     📝 Notas       Minha revisão: questões erradas e grifos
   Dentro do segmento: "Anterior · Concluir segmento · Próximo" no início e no fim.
   Sem fundo 3D, lâmpada, Foco de estudo nem enfeites. A barra lateral do master continua no DOM, escondida:
   é dela (ou dos dados do master) que o script lê as aulas, e é pelos cliques nela que ele navega.
   Cada master tem um adaptador em AD; master sem adaptador (TH IV) continua como sempre.
   A última aula aberta fica em "vg-abas:<chave>".
   Barra com ícones de traço; Anterior · Concluir · Próximo e o canto com o mesmo acabamento dela. No celular a barra de abas
   fica encaixada embaixo e opaca, e a casinha e a tela cheia viram uma barra fina no topo. */
(function () {
  const D = document, html = D.documentElement, K = html.dataset.vidro || '';
  if (window.__vgAbas || html.classList.contains('vidro-aula')) return; window.__vgAbas = true;

  const $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  const VI = n => (window.VGIcone ? window.VGIcone(n, 'vg-i vga-ic') : '');
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const fq = e => ((e && e.className && String(e.className).match(/vgf-g\d/)) || [''])[0];
  const LS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const CAI = /⭐|o que mais (é|foi) cobrado|o que mais cai/i;
  // tira o selo da barra lateral ("1", "1.2", "•", "Q") do começo do título; o "Q" só sai quando é selo (antes de espaço ou maiúscula),
  // para não comer o Q de "Questões da aula" e "Quiz final"
  const limpa = s => s.replace(/^\s*(?:(?:•|\d+(?:\.\d+)*\.?|Q(?=[\sA-ZÀ-Ý]))\s*)+(?=\S)/, '').replace(/^⭐\s*/, '').replace(/^(\p{Extended_Pictographic}️?)(?=[^\s️])/u, '$1 ').trim();
  const tipoAvulso = t => /simulad|parciais|somativas|provas antigas|banco/i.test(t) ? 'sim' : /minha revis/i.test(t) ? 'notas' : /arena/i.test(t) ? 'arena' : 'rev';

  /* ---------- adaptadores ----------
     aulas(): [{key, nome, rot, freq, segs:[{id, titulo, feito}], cai, arena}]   (segs: os que contam no x/N)
     avulsos(): [{id, titulo, tipo:'sim'|'rev'|'notas'|'arena'|'pratica'}]               (fora das aulas)
     atual(): id aberto; ir(id); concluir(id); feito(id)
     pagina(): {doc, topo, fim} do segmento aberto (onde pôr Anterior/Concluir/Próximo) ou null
     esconde: CSS para a página do segmento (botões próprios do master que as novas peças substituem)
     css: CSS do master (barra lateral fora, conteúdo na largura toda)
     vigia(fn): avisa quando a página muda */
  const caderno = { // Humanização, Medicina Preventiva, Propedêutica de Imagem e Laboratorial
    aulas: () => $$('#nav .grp[data-lesson]').map(g => {
      const h = $('.grp-h', g), lb = $('.lbl', h), ga = txt($('.ga', lb)).replace(/[·\s]+$/, '');
      const its = $$('.it[data-seg]', g), href = it => it.getAttribute('href');
      const cai = its.find(it => /-revisao$/.test(it.dataset.seg) || CAI.test(txt(it)));
      const arena = its.find(it => /-arena$/.test(it.dataset.seg));
      return { key: g.dataset.lesson, rot: ga, nome: txt(lb).replace(ga, '').replace(/^[·\s]+/, ''), freq: fq(h),
        segs: its.filter(it => it !== cai && it !== arena && $('input', it)).map(it => ({ id: href(it), titulo: txt($('.x', it)), feito: $('input', it).checked, freq: fq(it) })),
        cai: cai ? href(cai) : null, arena: arena ? href(arena) : null };
    }),
    avulsos: () => $$('#nav .grp.single .grp-h').filter(a => !/#home$/.test(a.getAttribute('href'))).map(a => { const t = txt($('.lbl', a)); return { id: a.getAttribute('href'), titulo: t, tipo: tipoAvulso(t) }; }),
    atual: () => location.hash || '#home',
    ir: id => { const h = String(id || '').startsWith('#') ? id : '#' + id; if (location.hash === h) return; location.hash = h; },
    feito: id => { const i = $('#nav .it[href="' + id + '"] input'); return !!(i && i.checked); },
    concluir: id => { const b = $('#main [data-read="' + id.split('/').pop() + '"]'); if (b) b.click(); },
    pagina: () => { const s = $('#main .section[id]'); if (!s) return null; const h = $('h2', s); return { doc: D, cont: s, topo: h && h.nextElementSibling && h.nextElementSibling.classList.contains('vg-segxy') ? h.nextElementSibling : h, fim: null }; },
    esconde: '#main .navfoot,#main .done-t,#main .cel-finish{display:none!important}',
    css: '#side,.side,.sidebar,aside,.drawer-btn,.mbar,.topbar,body>header.top{display:none!important}', // header.top: cabeçalho do celular (☰ e tema), substituído pelas abas
    vigia: fn => { addEventListener('hashchange', () => setTimeout(fn, 30)); new MutationObserver(fn).observe($('#main'), { childList: true }); },
  };
  const AD = {
    huma: caderno, prev: caderno, img: caderno, lab: caderno, dic: caderno, to: caderno,
    farmaco: {
      grupos: () => $$('.sb-nav > .grp, .sb-nav .sb-bloco-c > .grp, .sb-nav .grp').filter((g, i, a) => a.indexOf(g) === i),
      aulas: () => AD.farmaco.grupos().filter(g => $('.it[data-id^="arena-"]', g)).map(g => {
        const h = $('.grp-h', g), lbl = txt($('.lbl', h)), m = lbl.match(/^(.*?):\s*(.*)$/), its = $$('.it[data-id]', g);
        const cai = its.find(it => /-cob$/.test(it.dataset.id)), ar = its.find(it => /^arena-/.test(it.dataset.id));
        return { key: its[0] && its[0].dataset.id, rot: m ? m[1] : '', nome: m ? m[2] : lbl, freq: fq(h),
          segs: its.filter(it => $('input', it)).map(it => ({ id: it.dataset.id, titulo: txt($('.x', it)), feito: $('input', it).checked, freq: fq(it) })),
          cai: cai ? cai.dataset.id : null, arena: ar ? ar.dataset.id : null };
      }),
      avulsos: () => AD.farmaco.grupos().filter(g => !$('.it[data-id^="arena-"]', g)).flatMap(g => {
        const grp = txt($('.grp-h .lbl', g));
        return $$('.it[data-id]', g).filter(it => it.dataset.id !== 'home').map(it => {
          const id = it.dataset.id, t = txt($('.x', it));
          return { id, titulo: t, tipo: id === 'mrev' ? 'notas' : id === 'arena' ? 'arena' : /simulad|somativas/i.test(grp) ? 'sim' : 'rev' };
        });
      }),
      atual: () => { const a = $('.sb-nav .it.active'); return a ? a.dataset.id : (location.hash || '').slice(1); },
      ir: id => window.MC && MC.go && MC.go(id),
      feito: id => { const i = $('.sb-nav .it[data-id="' + id + '"] input'); return !!(i && i.checked); },
      concluir: id => { const b = $('#pane-' + id + ' .ptop .done-t'); if (b) b.click(); },
      pagina: () => { const p = $('.pane.active'); return p ? { doc: D, cont: p, topo: $('.ptop', p), fim: $('.navfoot', p) } : null; },
      esconde: '.navfoot,.pane .ptop .done-t{display:none!important}',
      css: '#sidebar,.mbar,.sb-scrim{display:none!important}',
      vigia: fn => D.addEventListener('pane', () => setTimeout(fn, 0)),
    },
    micro: {
      aulas: () => $$('#nav .grp[data-g]').filter(g => /^a\d+$/.test(g.dataset.g)).map(g => {
        const h = $('.gh', g), t = txt($('.t', h).firstChild), m = t.match(/^(Aula \d+)\s*·\s*(.*)$/), id = g.dataset.g;
        return { key: id, rot: m ? m[1] : '', nome: m ? m[2] : t, freq: fq(h),
          segs: $$('.it[data-go]', g).filter(it => new RegExp('^' + id + '/s').test(it.dataset.go)).map(it => ({ id: it.dataset.go, titulo: txt($('.lb', it)), feito: it.classList.contains('done'), freq: fq(it) })),
          cai: $('.it[data-go="' + id + '/cob"]', g) ? id + '/cob' : null, arena: $('.it[data-go="' + id + '/arena"]', g) ? id + '/arena' : null };
      }),
      avulsos: () => $$('#nav .grp[data-g="_rev"] .it[data-go]').map(it => {
        const id = it.dataset.go, t = txt($('.lb', it)).replace(/^[^\wÀ-ú]+/, '');
        return { id, titulo: t, tipo: id === 'my' ? 'notas' : /^(sim|xsim|som)$/.test(id) ? 'sim' : 'rev' };
      }),
      atual: () => { const a = $('#nav .it.on[data-go]'); return a ? a.dataset.go : (location.hash || '').slice(1); },
      ir: id => { location.hash = String(id || '').startsWith('#') ? id : '#' + id; },
      feito: id => { const i = $('#nav .it[data-go="' + id + '"]'); return !!(i && i.classList.contains('done')); },
      concluir: () => { const b = $('#view [data-act=done]'); if (b) b.click(); },
      pagina: () => { const p = $('#view .page'), h = p && $('h1.pt', p); if (!h || !$('[data-act=done]', p)) return null; const x = h.nextElementSibling; return { doc: D, cont: p, topo: x && x.classList.contains('vg-segxy') ? x : h, fim: null }; },
      esconde: '#view .page>.actions{display:none!important}',
      css: '#sb,#top,aside,.sbtoggle,.mtop,.topbar{display:none!important}',
      vigia: fn => { addEventListener('hashchange', () => setTimeout(fn, 30)); new MutationObserver(fn).observe($('#view'), { childList: true }); },
    },
    port: {
      ls: () => LS('lpii') || {},
      aulas: () => { const dn = (AD.port.ls().done) || {}; return (window.MODS || (typeof MODS !== 'undefined' ? MODS : [])).map(m => {
        const h = $('#nav .nv[data-v=mod][data-id="' + m.id + '"]');
        return { key: m.id, rot: 'Aula ' + m.n, nome: m.nome, freq: fq(h),
          segs: m.segs.map((s, i) => ({ id: m.id + ':' + i, titulo: s.t, feito: !!dn[m.id + ':' + i] })),
          cai: m.mais ? m.id + ':mais' : null, arena: null };
      }); },
      avulsos: () => $$('#nav .nv[data-v]').filter(b => !/^(mod|home)$/.test(b.dataset.v)).map(b => {
        const v = b.dataset.v, t = txt(b).replace(/^[^\wÀ-ú]+/, '');
        return { id: 'v:' + v, titulo: t, tipo: v === 'meu' ? 'notas' : v === 'arena' ? 'arena' : v === 'sim' ? 'sim' : 'rev' };
      }),
      atual: () => { const m = $('#nav .nv.on[data-v=mod]'); if (m) { const s = $('#nav .sub .sb.on'); return m.dataset.id + ':' + (s ? (s.dataset.mais ? 'mais' : s.dataset.sg) : '0'); } const v = $('#nav .nv.on[data-v]'); return v ? 'v:' + v.dataset.v : ''; },
      ir: id => {
        if (id.startsWith('v:')) { const b = $('#nav .nv[data-v="' + id.slice(2) + '"]'); if (b) b.click(); return; }
        const [m, s] = id.split(':'), b = $('#nav .nv[data-v=mod][data-id="' + m + '"]');
        if (b && !b.classList.contains('on')) b.click();
        const sb = $(s === 'mais' ? '#nav .sub .sb[data-mais]' : '#nav .sub .sb[data-sg="' + s + '"]'); if (sb && !sb.classList.contains('on')) sb.click();
      },
      feito: id => !!((AD.port.ls().done || {})[id]),
      concluir: id => { const b = $('#tb .cbtn[data-done="' + id + '"]'); if (b) b.click(); },
      pagina: () => { const tb = $('#tb'); if (!tb || !$('.cbtn[data-done]', tb)) return null; const p = $('.paper', tb); return { doc: D, cont: tb, topo: p ? p.previousElementSibling : null, antes: p, fim: $('.navfoot', tb) }; },
      esconde: '#tb>.steps2,#tb>.navfoot,#tb>.done{display:none!important}',
      css: '#sb,aside,.side,.mtop,.topbar{display:none!important}',
      vigia: fn => new MutationObserver(fn).observe($('main') || D.body, { childList: true, subtree: true }),
    },
    pato: {
      grupos: () => $$('#tabbtns .grp[data-key]'),
      aulas: () => AD.pato.grupos().filter(g => /^(aula|tgi|pratica)\d+$/.test(g.dataset.key) && g.dataset.cap !== 'extra').sort((a, b) => { const T = typeof TABS !== 'undefined' ? TABS.map(x => x.key) : []; return T.indexOf(a.dataset.key) - T.indexOf(b.dataset.key); }).map(g => {
        const k = g.dataset.key, h = $('.grp-h', g), t = (typeof TABS !== 'undefined' ? TABS : []).find(x => x.key === k) || {};
        const its = $$('.it[data-seg]', g), id = it => k + '/' + it.dataset.seg;
        const cai = its.find(it => CAI.test(txt(it))), ar = its.find(it => it.dataset.seg === 'arena');
        const cap = g.dataset.cap; // prática aberta sozinha: cada capítulo é uma aula (data-cap, data-nome, data-rot no grupo)
        return { key: cap ? k + ':' + cap : k, rot: String((cap ? g.dataset.rot : t.label) || '').replace(/\s*—\s*/, ' · '), nome: (cap && g.dataset.nome) || t.short || txt(h), freq: fq(h),
          segs: its.filter(it => $('input', it)).map(it => ({ id: id(it), titulo: limpa(txt(it)), feito: $('input', it).checked, freq: fq(it) })),
          cai: cai ? id(cai) : null, arena: ar ? id(ar) : null };
      }),
      avulsos: () => AD.pato.grupos().filter(g => (g.dataset.cap === 'extra' || !/^(aula|tgi|pratica)\d+$/.test(g.dataset.key)) && g.dataset.key !== 'home').flatMap(g => {
        const k = g.dataset.key, its = $$('.it[data-seg]', g).filter(it => it.dataset.seg !== 'capa');
        const t = (typeof TABS !== 'undefined' ? TABS : []).find(x => x.key === k) || {};
        if (!its.length || (t.group === 'pratica' && !g.dataset.cap)) return [{ id: k + '/', titulo: t.short || txt($('.grp-h', g)), tipo: t.group === 'pratica' ? 'pratica' : t.group === 'sim' && !/reta|flash/i.test(t.short || '') ? 'sim' : 'rev' }];
        return its.map(it => { const tt = limpa(txt(it)); return { id: k + '/' + it.dataset.seg, titulo: tt, tipo: /minha/i.test(tt) ? 'notas' : k === 'simulados' || (g.dataset.cap && /simulad/i.test(tt)) ? 'sim' : 'rev' }; });
      }),
      atual: () => { const it = $('#tabbtns .it.on[data-seg], #tabbtns .it.active[data-seg]'); if (it) return it.dataset.key + '/' + it.dataset.seg; const g = $('#tabbtns .grp.on[data-key]'); return g ? g.dataset.key + '/' : ''; },
      ir: id => { const [k, s] = id.split('/'), el = s ? $('#tabbtns .it[data-key="' + k + '"][data-seg="' + s + '"]') : $('#tabbtns .grp-h[data-key="' + k + '"]'); if (el) el.click(); },
      feito: id => { const [k, s] = id.split('/'), i = $('#tabbtns input[data-key="' + k + '"][data-seg="' + s + '"]'); return !!(i && i.checked); },
      fr: () => $$('iframe').find(f => f.offsetParent !== null),
      concluir: id => { const f = AD.pato.fr(), s = id.split('/')[1], b = f && f.contentDocument && $('.done-t[data-key="' + s + '"]', f.contentDocument); if (b) b.click(); },
      pagina: () => {
        const f = AD.pato.fr(), d = f && f.contentDocument; if (!d) return null;
        const s = AD.pato.atual().split('/')[1], p = s && d.getElementById(s); if (!p || !$('.done-t', p)) return null;
        const h = $('h1', p), x = h && h.nextElementSibling;
        return { doc: d, cont: p, topo: x && x.classList.contains('vg-segxy') ? x : h, fim: null };
      },
      esconde: '.pane .done-t,.pane .cel-finish,.pane .navfoot,.pane .pane-nav,.pane .nav-btns{display:none!important}',
      css: '#sidebar,.sidebar,aside,.mbar,.topbar{display:none!important}',
      vigia: fn => { new MutationObserver(fn).observe($('#tabbtns'), { attributes: true, subtree: true, attributeFilter: ['class'] }); D.addEventListener('load', e => { if (e.target.tagName === 'IFRAME') { setTimeout(fn, 60); try { e.target.contentWindow.addEventListener('hashchange', () => setTimeout(fn, 30)); } catch (x) {} } }, true); },
    },
  };
  AD.semio = AD.micro; // Semiologia usa o motor da Microbiologia
  const A = AD[K]; if (!A) return;

  const CK = 'vg-abas:' + K;
  const mem = LS(CK) || {};
  const salva = () => { try { localStorage.setItem(CK, JSON.stringify(mem)); } catch (e) {} };
  const esc = t => String(t == null ? '' : t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

  /* ---------- estilo ----------
     Visual limpo, no espírito dos sites da Apple: superfícies sólidas, linhas finas, títulos sans pesados,
     ícones de traço e a cor de destaque só no que está ativo. No celular a barra fica encaixada embaixo e opaca
     (o tema tira o desfoque no celular, então nada de vidro transparente por trás do texto). */
  const CSS_SEG = `
mark.vga-mk{background:color-mix(in srgb,#f5c542 60%,transparent);color:inherit;border-radius:3px;padding:0 1px;scroll-margin:120px}
/* Anterior · Concluir · Próximo: o mesmo acabamento desenhado da barra de abas (pílula, borda fina, luz no topo, ícone de traço) */
.vga-seg{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:16px 0 24px;font-family:var(--vga-font,var(--vg-text,var(--sans,system-ui,sans-serif)))}
.vga-seg.fim{margin:48px 0 8px;padding-top:22px;border-top:1px solid var(--vga-line,color-mix(in srgb,currentColor 12%,transparent))}
.vga-seg button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:44px;padding:0 18px;border-radius:999px;
  font:500 14px/1 var(--vga-font,var(--vg-text,var(--sans,system-ui,sans-serif)));letter-spacing:-.005em;white-space:nowrap;color:var(--vga-ink2,inherit);-webkit-tap-highlight-color:transparent;
  background:var(--vga-card,color-mix(in srgb,currentColor 7%,transparent));border:1px solid var(--vga-line,color-mix(in srgb,currentColor 14%,transparent));
  box-shadow:var(--vga-btn-sh,0 1px 2px rgba(0,0,0,.08),0 6px 18px rgba(0,0,0,.1));transition:color .2s ease,background-color .2s ease,border-color .2s ease,transform .15s ease}
.vga-seg button svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.vga-seg button .fl{fill:currentColor;fill-opacity:0;transition:fill-opacity .2s ease}
.vga-seg button:hover{color:var(--vga-ink,inherit)}
.vga-seg button:active{transform:scale(.96)}
.vga-seg button:focus-visible{outline:2px solid var(--vg-acc,#5aa9ff);outline-offset:2px}
.vga-seg .nx{color:var(--vga-on,color-mix(in srgb,var(--vb-brand) 72%,var(--vb-ink)));font-weight:600}
.vga-seg .nx:hover{color:var(--vga-on,color-mix(in srgb,var(--vb-brand) 72%,var(--vb-ink)))}
.vga-seg .nx .fl{fill-opacity:.22}
.vga-seg .dn.on{color:#30b350;font-weight:600}
.vga-seg .dn.on .fl{fill-opacity:.2}
.vga-seg span{flex:0 0 auto;min-width:1px}
@media (hover:none){.vga-seg button:hover{color:var(--vga-ink2,inherit)}}
@media (max-width:480px){.vga-seg{gap:8px}.vga-seg button{height:44px;padding:0 14px;border-radius:999px;font-size:13.5px}.vga-seg .pv{width:44px;padding:0}.vga-seg .pv .lb{display:none}}`;
  const st = D.createElement('style'); st.id = 'vg-abas-css';
  st.textContent = `
/* ---- cores e fonte do modo foco (liquid glass desenhado) ---- */
html.vga-on{--vga-font:var(--vb-fonte,var(--vg-text,"Instrument Sans"),system-ui,sans-serif);
  --vga-bg:#121413;--vga-card:#1c1f1d;--vga-card2:#262a28;--vga-line:rgba(255,255,255,.14);--vga-ink:#eceeec;--vga-ink2:#b5bbb6;
  --vga-bar:rgba(24,27,26,.62);--vga-pop:rgba(24,27,26,.78);--vga-solid:#1c1f1d;
  --vga-sh:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(0,0,0,.36),0 14px 36px -10px rgba(0,0,0,.62),0 2px 6px rgba(0,0,0,.32);
  --vga-pill-bg:color-mix(in srgb,var(--vb-brand,var(--vg-acc,#8fb877)) 20%,rgba(255,255,255,.07));
  --vga-pill-sh:inset 0 1px 0 rgba(255,255,255,.18),0 1px 3px rgba(0,0,0,.28);
  --vga-btn-sh:inset 0 1px 0 rgba(255,255,255,.1),0 2px 8px rgba(0,0,0,.24);
  --vga-on:var(--vb-brand,var(--vg-acc,#8fb877))}
html.vga-on[data-theme=light]{--vga-bg:#f5f5f7;--vga-card:#fff;--vga-card2:#ececf0;--vga-line:rgba(15,20,25,.11);--vga-ink:#1d1d1f;--vga-ink2:#515154;
  --vga-bar:rgba(255,255,255,.64);--vga-pop:rgba(255,255,255,.78);--vga-solid:#fff;
  --vga-sh:inset 0 1px 0 rgba(255,255,255,.94),inset 0 -1px 0 rgba(15,20,25,.06),0 12px 34px -10px rgba(15,20,25,.18),0 2px 6px rgba(15,20,25,.06);
  --vga-pill-bg:color-mix(in srgb,var(--vb-brand,var(--vg-acc,#5f7c4c)) 13%,rgba(255,255,255,.52));
  --vga-pill-sh:inset 0 1px 0 rgba(255,255,255,.85),0 1px 4px rgba(15,20,25,.08);
  --vga-btn-sh:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(15,20,25,.05),0 6px 16px -8px rgba(15,20,25,.14);
  --vga-on:var(--vb-brand-hover,var(--vb-brand,var(--vg-acc,#4e683d)))}
:root{--vga-h:62px;--vga-gap:14px}

/* ---- barra de abas (cápsula de liquid glass) ---- */
#vg-abas{position:fixed;left:50%;bottom:calc(var(--vga-gap) + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:610;
  width:min(580px,calc(100vw - 24px));height:var(--vga-h);padding:5px;box-sizing:border-box;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;
  border-radius:999px;background:var(--vga-bar);-webkit-backdrop-filter:saturate(190%) blur(22px);backdrop-filter:saturate(190%) blur(22px);
  border:1px solid var(--vga-line);box-shadow:var(--vga-sh);font-family:var(--vga-font);touch-action:none;user-select:none;-webkit-user-select:none}
#vg-abas button[hidden]{display:none!important}
#vg-abas button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;
  border-radius:999px;color:var(--vga-ink2);font:500 11px/1 var(--vga-font);letter-spacing:.005em;-webkit-tap-highlight-color:transparent;
  transition:color .2s ease,background-color .2s ease,box-shadow .2s ease,transform .15s ease}
#vg-abas button svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
#vg-abas button .fl{fill:currentColor;fill-opacity:0;transition:fill-opacity .2s ease}
#vg-abas button .t{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vg-abas button:hover{color:var(--vga-ink);background:color-mix(in srgb,var(--vga-ink) 6%,transparent)}
#vg-abas button:active{transform:scale(.94)}
#vg-abas button:focus-visible{outline:2px solid var(--vga-on);outline-offset:-2px}
#vg-abas button.on{color:var(--vga-on);font-weight:600;background:var(--vga-pill-bg);box-shadow:var(--vga-pill-sh)}
#vg-abas button.on svg{stroke-width:1.9}
#vg-abas button.on .fl{fill-opacity:.2}
#vg-abas.arrasta{cursor:grabbing;opacity:.92;box-shadow:0 22px 60px rgba(0,0,0,.45),0 0 0 2px color-mix(in srgb,var(--vb-brand,var(--vg-acc,#5f7c4c)) 55%,transparent)}
#vg-abas.arrasta button{pointer-events:none}
/* sem desfoque (celular e PC fraco: o tema desliga) a barra fica sólida, para o texto não aparecer por trás */
html.vidro-leve #vg-abas,html.vidro-leve :is(#vg-ajustes,#vg-busca,#vg-segs),html.vidro-leve #vg-canto>*{background:var(--vga-solid)!important}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){#vg-abas,#vg-ajustes,#vg-busca,#vg-segs,#vg-canto>*{background:var(--vga-solid)!important}}
/* barra encaixada: embaixo (padrão), em cima ou nas laterais (vertical) */
html[data-vga-lado=t] #vg-abas{bottom:auto;top:var(--vga-gap)}
html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas{left:auto;right:auto;bottom:auto;top:50%;transform:translateY(-50%);width:74px;height:auto;max-height:calc(100dvh - 20px);border-radius:30px;grid-template-columns:minmax(0,1fr)!important;grid-auto-rows:60px}
html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas button{border-radius:20px}
html[data-vga-lado=l] #vg-abas{left:var(--vga-gap)}
html[data-vga-lado=r] #vg-abas{right:var(--vga-gap)}
html[data-vga-lado=t].vga-on :is(.main,#main,#view,main){padding-top:calc(var(--vga-h) + 24px)!important}
html[data-vga-lado=t] #vg-lista .in{padding-top:calc(var(--vga-h) + 56px)}
@media (min-width:701px){html[data-vga-lado=l].vga-on :is(.main,#main,#view,main),html[data-vga-lado=l] #vg-lista .in{padding-left:112px!important}
html[data-vga-lado=r].vga-on :is(.main,#main,#view,main),html[data-vga-lado=r] #vg-lista .in{padding-right:112px!important}}
@media (hover:none){#vg-abas button:hover{background:none;color:var(--vga-ink2)}#vg-abas button.on:hover{color:var(--vga-on)}}

/* ---- celular e tablet: barra de abas encaixada na borda, opaca, como nos apps ---- */
@media (max-width:700px){
  :root{--vga-h:58px;--vga-gap:0px}
  #vg-abas,html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas{left:0;right:0;top:auto;bottom:0;transform:none;width:100%;max-height:none;
    height:calc(var(--vga-h) + env(safe-area-inset-bottom,0px));padding:4px 4px env(safe-area-inset-bottom,0px);gap:0;grid-auto-rows:auto;
    border-radius:0;border:0;border-top:1px solid var(--vga-line);box-shadow:0 -6px 24px rgba(0,0,0,.18);background:var(--vga-solid)}
  html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas{grid-template-columns:repeat(7,minmax(0,1fr))!important}
  html[data-vga-lado=t] #vg-abas{top:0;bottom:auto;height:calc(var(--vga-h) + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) 4px 4px;
    border-top:0;border-bottom:1px solid var(--vga-line);box-shadow:0 6px 24px rgba(0,0,0,.18)}
  #vg-abas button{font-size:10px;gap:3px;border-radius:14px}
  #vg-abas button svg{width:23px;height:23px}
  #vg-abas button .t{text-overflow:clip}
  #vg-busca,#vg-ajustes,#vg-segs{max-height:calc(100dvh - var(--vga-h) - 40px)}
}

/* ---- aviso rápido ---- */
#vg-abas-aviso{position:fixed;left:50%;bottom:calc(var(--vga-h) + var(--vga-gap) + 16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%) translateY(8px);z-index:612;
  padding:11px 18px;border-radius:999px;background:var(--vga-ink,#1d1d1f);color:var(--vga-bg,#fff);font:500 14px/1.2 var(--vga-font,system-ui,sans-serif);letter-spacing:-.01em;
  box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s ease,transform .25s cubic-bezier(.2,.8,.2,1);white-space:nowrap}
#vg-abas-aviso.on{opacity:1;transform:translateX(-50%)}

/* modo direto ao ponto: sem barra lateral, fundo 3D, lâmpada, Foco de estudo nem enfeites */
html.vga-on body{background:var(--ground,var(--vg-ground,#0b0d10))!important}
html.vga-on :is(#vidro-bg,#vidro-home,#vidro-lamp,#vidro-flash,#vidro-heart,.vg-credito,.vgf-panel,.vidro-inicio){display:none!important}
${A.css}
html.vga-on :is(.app,#app,.layout,.shell,body){grid-template-columns:minmax(0,1fr)!important}
html.vga-on :is(.main,#main,#view,main){margin-left:0!important;padding-bottom:calc(var(--vga-h) + 64px)!important}
html.vga-on #vidro-fx{display:none!important} /* no modo foco, a Personalização e a saída moram em Ajustes */
html.vga-on #vidro-pers .vp-sec:has(#vp-ninja){display:none}
html.vga-on #vidro-pers{bottom:calc(var(--vga-h) + var(--vga-gap) + 60px)!important;max-height:calc(100dvh - var(--vga-h) - 96px)!important}
html.vga-on body{padding-top:56px!important}
${A.esconde}
${CSS_SEG}

/* ---- janelinhas: Ajustes, Buscar e o menu de segmentos (liquid glass desenhado) ---- */
#vg-ajustes{position:fixed;z-index:611;width:min(320px,calc(100vw - 20px));max-height:calc(100dvh - var(--vga-h) - 60px);overflow-y:auto;padding:10px;box-sizing:border-box;border-radius:22px;
  background:var(--vga-pop);-webkit-backdrop-filter:saturate(185%) blur(22px);backdrop-filter:saturate(185%) blur(22px);
  border:1px solid var(--vga-line);box-shadow:var(--vga-sh);color:var(--vb-ink,var(--ink,inherit));font-family:var(--vga-font,system-ui,sans-serif);
  opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .15s ease,transform .15s ease,visibility 0s linear .15s}
#vg-ajustes.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-ajustes .h{padding:4px 6px 8px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,var(--ink-2,#8a94a3))}
html.vga-on #vg-ajustes .vgf-panel{display:block!important;margin:0}
#vg-ajustes .vga-aj{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%;padding:10px 10px;border-radius:12px;font-size:14px;font-weight:500}
#vg-ajustes .vga-aj:hover,#vg-ajustes .vga-aj:focus-visible{background:rgba(127,127,127,.14)}
#vg-ajustes .vga-aj small{display:block;font-size:12px;font-weight:400;color:var(--muted,var(--ink-2,#8a94a3))}
#vg-ajustes .vga-aj .tx{flex:1;min-width:0}
#vg-ajustes .vga-aj .vga-ic{width:20px;height:20px;flex:none;opacity:.8}
#vg-ajustes .vga-sw{flex:none;width:40px;height:24px;border-radius:999px;background:var(--vg-acc,#5aa9ff);position:relative}
#vg-ajustes .vga-sw::after{content:"";position:absolute;top:3px;right:3px;width:18px;height:18px;border-radius:50%;background:#fff}
#vg-ajustes .vga-aj.off .vga-sw{background:rgba(127,127,127,.4)}
#vg-ajustes .vga-aj.off .vga-sw::after{right:auto;left:3px}
#vg-ajustes hr{border:0;border-top:1px solid rgba(127,127,127,.22);margin:6px 4px 10px}
/* Buscar */
#vg-busca{position:fixed;z-index:611;width:min(560px,calc(100vw - 20px));max-height:min(620px,calc(100dvh - 110px));display:flex;flex-direction:column;box-sizing:border-box;padding:12px;border-radius:22px;
  background:var(--vga-pop);-webkit-backdrop-filter:saturate(185%) blur(22px);backdrop-filter:saturate(185%) blur(22px);
  border:1px solid var(--vga-line);box-shadow:var(--vga-sh);color:var(--ink,inherit);font-family:var(--vga-font,system-ui,sans-serif);
  opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .15s ease,transform .15s ease,visibility 0s linear .15s}
#vg-busca.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-busca input{all:unset;box-sizing:border-box;width:100%;height:44px;padding:0 14px;border-radius:12px;font-size:16px;background:rgba(127,127,127,.12);box-shadow:inset 0 0 0 1px rgba(127,127,127,.25);color:var(--ink,inherit)}
#vg-busca input:focus{box-shadow:inset 0 0 0 2px var(--vg-acc,#5aa9ff)}
#vg-busca .st{margin:8px 4px 6px;font-size:12.5px;color:var(--muted,var(--ink-2,#8a94a3))}
#vg-busca .rs{overflow-y:auto;min-height:0}
#vg-busca .r{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;padding:10px 12px;border-radius:10px}
#vg-busca .r:hover,#vg-busca .r:focus-visible{background:rgba(127,127,127,.14)}
#vg-busca .r small{display:block;font-size:11.5px;color:var(--muted,var(--ink-2,#8a94a3));margin-bottom:2px}
#vg-busca .r b{display:block;font-size:14.5px;font-weight:600}
#vg-busca .r p{margin:4px 0 0;font-size:13px;line-height:1.45;color:var(--ink-2,inherit)}
#vg-busca mark{background:color-mix(in srgb,#f5c542 55%,transparent);color:inherit;border-radius:3px;padding:0 1px}
/* menuzinho dos segmentos: passar o mouse em "Aulas" com uma aula aberta */
#vg-segs{position:fixed;z-index:611;bottom:calc(var(--vga-h) + var(--vga-gap) + 8px);width:min(360px,calc(100vw - 20px));max-height:min(460px,calc(100dvh - var(--vga-h) - 60px));overflow-y:auto;
  padding:8px;box-sizing:border-box;border-radius:22px;background:var(--vga-pop);-webkit-backdrop-filter:saturate(185%) blur(22px);backdrop-filter:saturate(185%) blur(22px);
  border:1px solid var(--vga-line);box-shadow:var(--vga-sh);font-family:var(--vga-font,system-ui,sans-serif);color:var(--ink,inherit);
  opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .15s ease,transform .15s ease,visibility 0s linear .15s}
#vg-segs.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-segs .h{padding:6px 10px 8px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,var(--ink-2,#8a94a3))}
#vg-segs button{margin:1px 0;
  all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border-radius:10px;font-size:14px;line-height:1.3}
#vg-segs button:hover,#vg-segs button:focus-visible{background:rgba(127,127,127,.14)}
#vg-segs button .n{flex:none;width:20px;text-align:right;font-variant-numeric:tabular-nums;color:var(--muted,var(--ink-2,#8a94a3))}
#vg-segs button .x{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vg-segs button .c{flex:none;width:16px;color:#3fb950;font-weight:700}
#vg-segs button.ok .n{color:#3fb950}
#vg-segs button.at{background:color-mix(in srgb,var(--vg-acc,#5aa9ff) 20%,transparent);font-weight:600}

/* ---- casinha e tela cheia (canto de cima em pílulas de liquid glass) ---- */
#vg-canto{position:fixed;top:12px;left:12px;z-index:615;display:flex;gap:8px}
html[data-vga-lado=t] #vg-canto{top:calc(var(--vga-h) + 22px)}
@media(min-width:701px){html[data-vga-lado=l] #vg-canto{left:98px}}
#vg-canto>*{width:42px;height:42px;display:grid;place-items:center;box-sizing:border-box;border-radius:999px;border:1px solid var(--vga-line);padding:0;cursor:pointer;text-decoration:none;
  background:var(--vga-bar);-webkit-backdrop-filter:saturate(190%) blur(22px);backdrop-filter:saturate(190%) blur(22px);color:var(--vga-ink2);box-shadow:var(--vga-sh);transition:transform .15s ease,color .2s ease}
#vg-ctx{position:fixed;top:12px;left:50%;transform:translateX(-50%) translateY(-8px);z-index:614;display:inline-flex;align-items:center;gap:8px;
  max-width:min(380px,calc(100vw - 240px));height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--vga-line);cursor:pointer;
  background:var(--vga-bar);-webkit-backdrop-filter:saturate(190%) blur(22px);backdrop-filter:saturate(190%) blur(22px);
  box-shadow:var(--vga-sh);color:var(--vga-ink);font:500 12.5px/1 var(--vga-font);
  opacity:0;pointer-events:none;transition:opacity .2s ease,transform .24s cubic-bezier(.22,.61,.36,1)}
#vg-ctx.on{opacity:1;pointer-events:auto;transform:translateX(-50%) translateY(0)}
#vg-ctx:active{transform:translateX(-50%) scale(.97)}
#vg-ctx i{width:7px;height:7px;border-radius:50%;flex:none;background:var(--vb-mat,var(--vb-brand,#5f7c4c))}
#vg-ctx b{flex:none;font-weight:600;color:var(--vga-ink2);font-variant-numeric:tabular-nums}
#vg-ctx span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-vga-lado=t] #vg-ctx{top:calc(var(--vga-h) + 22px)}
html.vga-lista #vg-ctx{opacity:0!important;pointer-events:none!important}
html.vidro-leve #vg-ctx{background:var(--vga-solid)!important}
@media (max-width:700px){#vg-ctx{display:none!important}}
#vg-canto>*[hidden]{display:none}
#vg-canto>*:hover{color:var(--vga-ink)}
#vg-canto>*:active{transform:scale(.94)}
#vg-canto svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
@media (max-width:700px){
  /* casinha e tela cheia viram uma barra fina no topo, sólida: o texto não passa por baixo dos botões */
  #vg-canto,html[data-vga-lado=t] #vg-canto{top:0;left:0;right:0;height:calc(48px + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) 10px 0;box-sizing:border-box;
    align-items:center;justify-content:space-between;background:var(--vga-solid);border-bottom:1px solid var(--vga-line)}
  html[data-vga-lado=t] #vg-canto{top:calc(var(--vga-h) + env(safe-area-inset-top,0px));padding-top:0}
  #vg-canto>*{width:36px;height:36px;border:0;box-shadow:none;background:transparent!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  html.vga-on body{padding-top:calc(52px + env(safe-area-inset-top,0px))!important}
}
html.vidro-ready body > :is(#vg-canto,#vg-lista,#vg-abas,#vg-segs,#vg-ajustes,#vg-busca,#vg-abas-aviso){animation:none!important}
html.vidro-ready body > #vg-lista{opacity:1!important}

/* ---- listas (aba "Aulas" e aba "Simulados"): visual de antes ---- */
/* listas (aba "Aulas" e aba "Simulados") */
#vg-lista{position:fixed;inset:0;z-index:590;overflow-y:auto;background:var(--ground,var(--vg-ground,#0b0d10));color:var(--ink,inherit);font-family:var(--vg-text,var(--sans,system-ui,sans-serif));display:none}
html.vga-lista #vg-lista{display:block}
/* fundo sempre sólido: em alguns masters o tema deixa --ground transparente e o master aparecia por trás */
#vg-lista{background:var(--vg-ground,#111312)!important;background-color:#111312!important}
html[data-theme=light] #vg-lista{background-color:#f7f8f7!important}
html[data-theme=light] .vga-l{background-color:#fff;border-color:rgba(0,0,0,.1)}
html[data-theme=light] .vga-l:hover{background-color:#f1f3f2}
#vg-lista{isolation:isolate}
#vg-lista .in{max-width:740px;margin:0 auto;padding:40px 20px calc(var(--vga-h) + 60px)}
#vg-lista h1{margin:0 0 6px;font:400 34px/1.1 var(--vg-display,var(--serif,serif));letter-spacing:-.01em;color:var(--ink,inherit)}
#vg-lista h2{margin:28px 0 10px;font:600 12px/1 var(--vg-text,system-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--muted,var(--ink-2,#8a94a3))}
#vg-lista p.s{margin:0 0 18px;color:var(--ink-2,inherit);font-size:14.5px}
#vg-lista .vga-partes{display:flex;gap:4px;max-width:440px;margin:10px 0 14px;padding:4px;border-radius:999px;background:var(--surface,rgba(127,127,127,.08));border:1px solid var(--border,rgba(127,127,127,.2))}
#vg-lista .vga-partes a{flex:1;min-width:0;text-align:center;padding:8px 6px;border-radius:999px;font:600 13.5px/1.2 var(--vg-text,system-ui,sans-serif);color:var(--muted,var(--ink-2,#8a94a3));text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background-color .2s,color .2s}
#vg-lista .vga-partes a:hover{color:var(--ink,inherit)}
#vg-lista .vga-partes a:focus-visible{outline:2px solid var(--vg-acc,#5aa9ff);outline-offset:2px}
#vg-lista .vga-partes a[aria-current=page]{background:var(--vg-acc,var(--accent,#e0407b));color:#fff}
html[data-theme=light] #vg-lista .vga-partes{background-color:#fff;border-color:rgba(0,0,0,.1)}
.vga-l{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:16px;width:100%;margin:0 0 10px;padding:16px 18px;border-radius:14px;
  background:var(--surface,rgba(127,127,127,.08));border:1px solid var(--border,rgba(127,127,127,.2));transition:background-color .15s ease,border-color .15s ease}
.vga-l:hover{background:var(--surface-2,rgba(127,127,127,.14))}
.vga-l:focus-visible{outline:2px solid var(--vg-acc,#5aa9ff);outline-offset:2px}
.vga-l .n{flex:none;width:28px;text-align:center;font:400 24px/1 var(--vg-display,var(--serif,serif));color:var(--vb-ink-3,var(--vg-acc,inherit))}
.vga-l .tx{flex:1;min-width:0}
.vga-l b{display:block;font-weight:600;font-size:16px;line-height:1.3;color:var(--ink,inherit)}
.vga-l small{display:block;margin-top:4px;font-size:13px;color:var(--muted,var(--ink-2,#8a94a3))}
.vga-l .ct{flex:none;font-size:13px;font-variant-numeric:tabular-nums;color:var(--muted,var(--ink-2,#8a94a3))}
.vga-l.ok{background:color-mix(in srgb,#3fb950 14%,var(--surface,transparent));border-color:color-mix(in srgb,#3fb950 55%,transparent)}
.vga-l .ct .g{color:#3fb950;font-weight:700}
.vga-l.ok .ct{color:#3fb950;font-weight:600}
.vga-l.atual{border-color:color-mix(in srgb,var(--vg-acc,#5aa9ff) 60%,transparent)}
.vga-div{display:flex;align-items:center;gap:12px;margin:18px 0 20px;color:var(--muted,var(--ink-2,#8a94a3));font-size:12px;font-weight:600;letter-spacing:.04em}
.vga-div::before,.vga-div::after{content:"";flex:1;height:2px;border-radius:2px;background:rgba(140,140,140,.45)}
.vga-l.sm{padding:12px 16px}
.vga-l.sm b{font-size:15px;font-weight:500}
@media (max-width:700px){#vg-lista .in{padding:72px 14px calc(var(--vga-h) + 40px)}#vg-lista h1{font-size:28px}.vga-l{gap:12px;padding:14px 14px}.vga-l b{font-size:15px}}
@media (prefers-reduced-motion:reduce){#vg-segs,#vg-ajustes,#vg-busca,#vg-abas button,#vg-abas-aviso,.vga-l,.vga-seg button,#vg-ajustes .vga-sw::after{transition:none!important}}
@media print{#vg-abas,#vg-abas-aviso,#vg-lista,#vg-canto,.vga-seg{display:none!important}}
`;

  /* ---------- montagem ---------- */
  const ABAS = [
    { k: 'aulas', t: 'Aulas', a: 'Lista de aulas', i: '<path class="fl" d="M12 6.6C10.4 5.3 8.2 4.6 5.4 4.6c-.8 0-1.6.1-2.4.2v13.6c.8-.1 1.6-.2 2.4-.2 2.8 0 5 .7 6.6 2 1.6-1.3 3.8-2 6.6-2 .8 0 1.6.1 2.4.2V4.8c-.8-.1-1.6-.2-2.4-.2-2.8 0-5 .7-6.6 2z"/><path d="M12 6.6v13.6"/>' },
    { k: 'arena', t: 'Arena', a: 'Arena da aula aberta', i: '<path class="fl" d="M7.6 5.5h8.8A4.6 4.6 0 0 1 21 10.1v2.3a4.6 4.6 0 0 1-4.6 4.6c-1.7 0-2.5-1.6-4.4-1.6s-2.7 1.6-4.4 1.6A4.6 4.6 0 0 1 3 12.4v-2.3a4.6 4.6 0 0 1 4.6-4.6z"/><path d="M6.5 11h4M8.5 9v4M15.5 10h.01M17.5 12h.01"/>' },
    { k: 'cai', t: 'Mais cai', a: 'O que mais cai em prova: revisão rápida da aula aberta', i: '<path class="fl" d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 17l-5.2 2.7 1-5.8-4.2-4.1 5.8-.9z"/>' },
    { k: 'sim', t: 'Simulados', a: 'Simulados e provas anteriores', i: '<circle class="fl" cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.4 1.6M9.5 2.8h5M12 2.8V6M18.3 7.2l1.4-1.4"/>' },
    { k: 'notas', t: 'Notas', a: 'Notas: questões erradas e grifos', i: '<path class="fl" d="M14 3.5H7.2A2.7 2.7 0 0 0 4.5 6.2v11.6a2.7 2.7 0 0 0 2.7 2.7h9.6a2.7 2.7 0 0 0 2.7-2.7V9z"/><path d="M14 3.5V9h5.5M8.5 13h7M8.5 16.5h4.5"/>' },
    { k: 'busca', t: 'Buscar', a: 'Buscar uma palavra na matéria', i: '<circle class="fl" cx="10.8" cy="10.8" r="6.3"/><path d="m20 20-4.7-4.7"/>' },
    { k: 'ajustes', t: 'Ajustes', a: 'Ajustes da matéria', i: '<path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20"/><circle class="fl" cx="15" cy="7.5" r="2.5"/><circle class="fl" cx="9" cy="16.5" r="2.5"/>' },
  ];
  let segsMenu, tSegs = 0, bar, aviso, lista, ctxPill, folha = '', tAviso = 0, cache = [];
  const aulas = () => { try { cache = A.aulas(); } catch (e) { } return cache; };
  const aulaDe = (id, L) => (L || aulas()).find(a => a.segs.some(s => s.id === id) || a.cai === id || a.arena === id);
  function aulaAberta() { const L = aulas(); return aulaDe(A.atual(), L) || L.find(a => a.key === mem.aula) || null; }
  function avulso(tipo) { try { return A.avulsos().filter(x => x.tipo === tipo); } catch (e) { return []; } }

  function avisar(msg) { aviso.textContent = msg; aviso.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => aviso.classList.remove('on'), 2400); }

  function abrir(qual) {
    folha = qual; html.classList.add('vga-lista'); monta(qual); pintar();
    setTimeout(() => { if (folha === qual) monta(qual); }, 900); // o Foco de estudo pode pintar as cores depois
    lista.scrollTop = 0; const f = $('.vga-l.atual', lista) || $('.vga-l', lista); if (f) f.focus({ preventScroll: true });
  }
  D.addEventListener('vgfoco', () => { if (!bar) return; if (folha) monta(folha); pintar(); }); // filtro do Foco mudou: cores novas na lista
  function fechar() { if (!folha) return; folha = ''; html.classList.remove('vga-lista'); pintar(); }

  function monta(qual) {
    const nome = (D.title || '').replace(/^(🍅|☕|⏸)( ⏸)? \d+:\d\d · /u, '').split(/\s[:—–-]\s|·|:/)[0].trim();
    if (qual === 'sim') {
      const ss = avulso('sim');
      lista.innerHTML = `<div class="in"><h1>Simulados</h1><p class="s">Simulados e provas anteriores de ${esc(nome)}.</p>`
        + (ss.length ? ss.map(x => `<button type="button" class="vga-l sm" data-id="${esc(x.id)}"><span class="tx"><b>${esc(x.titulo)}</b></span><span class="ct">›</span></button>`).join('') : '<p class="s">Esta matéria ainda não tem simulados.</p>') + '</div>';
      return;
    }
    const L = aulas(), au = aulaAberta(), rev = avulso('rev'), prat = avulso('pratica');
    const item = (a, n) => {
      const tot = a.segs.length, f = a.segs.filter(s => s.feito).length, ok = tot > 0 && f === tot;
      return `<button type="button" class="vga-l${a.freq ? ' ' + a.freq : ''}${ok ? ' ok' : ''}${au && au.key === a.key ? ' atual' : ''}" data-aula="${esc(a.key)}">`
        + `<span class="n">${n}</span><span class="tx"><b>${esc(a.nome)}</b><small>${a.rot ? esc(a.rot) + ' · ' : ''}${tot} ${tot === 1 ? 'segmento' : 'segmentos'}</small></span>`
        + `<span class="ct"><span class="f${f ? ' g' : ''}">${f}</span>/${tot}</span></button>`;
    };
    /* seletor de partes da barra lateral (.sb-partes: Matéria / Prática 1 / Prática 2 na Patologia, Laboratorial / Imagem na Propedêutica), copiado para baixo do título */
    const sp = $('.sb-partes'), partes = sp ? `<nav class="vga-partes" aria-label="${esc(sp.getAttribute('aria-label') || 'Trocar de parte')}">`
      + $$('a', sp).map(a => `<a href="${esc(a.getAttribute('href'))}"${a.getAttribute('aria-current') === 'page' ? ' aria-current="page"' : ''}>${esc(a.textContent.trim())}</a>`).join('') + '</nav>' : '';
    lista.innerHTML = `<div class="in"><h1>${esc(nome || 'Aulas')}</h1>${partes}<p class="s">Escolha a aula. Ela abre no segmento em que você parou.</p>`
      + porProva(L).map(g => (g.t ? '<div class="vga-div"><span>' + esc(g.t) + '</span></div>' : '') + g.a.map(([a, i]) => item(a, i + 1)).join('')).join('')
      + (rev.length ? '<h2>Revisão</h2>' + rev.map(x => `<button type="button" class="vga-l sm" data-id="${esc(x.id)}"><span class="tx"><b>${esc(x.titulo)}</b></span><span class="ct">›</span></button>`).join('') : '')
      + (prat.length ? '<h2>🔬 Provas práticas</h2>' + prat.map(x => `<button type="button" class="vga-l sm" data-id="${esc(x.id)}"><span class="tx"><b>${esc(x.titulo)}</b></span><span class="ct">›</span></button>`).join('') : '')
      + '</div>';
  }
  /* barrinhas cinza da divisão: seguem o que a pessoa marcou no Foco de estudo (Parcial, Somativa, Pós-somativa);
     sem marcação, a lista fica em ordem, sem divisão */
  function porProva(L) {
    const pv = (LS('vg-foco:' + K) || {}).prova || {}, ix = L.map((a, i) => [a, i]);
    if (!L.some(a => pv[a.key])) return [{ t: null, a: ix }];
    const G = [['p', 'Parcial'], ['s', 'Somativa'], ['ps', 'Pós-somativa']].map(([k, t]) => ({ t, a: ix.filter(([a]) => pv[a.key] === k) }));
    G.push({ t: 'Sem marcação', a: ix.filter(([a]) => !pv[a.key]) });
    return G.filter(g => g.a.length);
  }
  const CORTE0 = { to: 9, dic: 5, huma: 4, prev: 5, img: 7, micro: 3, semio: 4, farmaco: 3, port: 4, pato: 7 }; // o mesmo padrão do foco.js
  function corte() {
    const c = LS('vg-foco:' + K) || {}; if (c.div === false) return 0;
    const n = aulas().length; return Math.max(1, Math.min(n || 1, c.corte || CORTE0[K] || Math.ceil((n || 2) / 2)));
  }
  function abreAula(key) {
    const a = aulas().find(x => x.key === key); if (!a) return;
    const alvo = a.segs.find(s => !s.feito) || a.segs[0];
    fechar(); if (alvo) A.ir(alvo.id);
  }

  function pintar() {
    const id = A.atual(), au = aulaAberta(), na = aulaDe(id);
    const t = (avulso('notas')[0] || {}).id, ar = avulso('arena').map(x => x.id), sims = avulso('sim').map(x => x.id);
    let on = 'aulas';
    if (folha) on = folha;
    else if (id === t) on = 'notas';
    else if (sims.indexOf(id) !== -1) on = 'sim';
    else if ((na && id === na.arena) || ar.indexOf(id) !== -1) on = 'arena';
    else if (na && id === na.cai) on = 'cai';
    const dentro = !!na && folha !== 'aulas' && folha !== 'sim'; // Arena e Mais cai só com uma aula aberta na tela
    const bA = bar.querySelector('[data-k=ajustes]'); bA.hidden = !temAjustes(); bA.classList.toggle('on', ajAberto()); bA.setAttribute('aria-expanded', String(ajAberto()));
    const nB = (dentro ? 6 : 4) + (temAjustes() ? 1 : 0);
    { const bb = bar.querySelector('[data-k=busca]'); bb.classList.toggle('on', buscaAberta()); bb.setAttribute('aria-expanded', String(buscaAberta())); }
    bar.style.gridTemplateColumns = 'repeat(' + nB + ',minmax(0,1fr))'; // nas laterais o CSS põe uma coluna só
    bar.querySelectorAll('button').forEach(b => {
      const k = b.dataset.k, sel = k === on; if (k === 'ajustes' || k === 'busca') return;
      b.classList.toggle('on', sel);
      if (sel) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      if (k === 'arena' || k === 'cai') b.hidden = !dentro;
      if (k === 'arena' || k === 'cai') { const base = ABAS.find(x => x.k === k).a, n = na ? (na.rot || na.nome) : ''; b.title = n ? base.replace('da aula aberta', 'da ' + n) : base; b.setAttribute('aria-label', b.title); }
    });
    if (ctxPill) {
      const idx = na ? na.segs.findIndex(s => s.id === id) : -1;
      const chave = (dentro && idx >= 0) ? (idx + 1) + '/' + na.segs.length + '|' + na.segs[idx].titulo : '';
      if (ctxPill.dataset.k !== chave) {
        ctxPill.dataset.k = chave;
        if (chave) {
          ctxPill.innerHTML = '<i aria-hidden="true"></i><b>' + (idx + 1) + '/' + na.segs.length + '</b><span>' + esc(na.segs[idx].titulo) + '</span>';
          ctxPill.title = 'Voltar ao topo · ' + na.segs[idx].titulo;
        } else { ctxPill.classList.remove('on'); }
      }
    }
  }
  /* ---------- ⚙️ Ajustes da matéria: o painel do Foco de estudo, numa janelinha ---------- */
  let aj;
  const temAjustes = () => !!aj; // sempre: tem a saída do modo foco e a Personalização
  const ajAberto = () => !!(aj && aj.classList.contains('on'));
  /* janelinha ao lado da barra, do lado de dentro da tela, conforme a borda em que a barra está */
  function posPop(el, btn, w0) {
    const b = btn.getBoundingClientRect(), br = bar.getBoundingClientRect(), w = el.offsetWidth || w0, h = el.offsetHeight || 300, lado = innerWidth <= 700 && /[lr]/.test(html.dataset.vgaLado || '') ? 'b' : (html.dataset.vgaLado || 'b');
    el.style.left = el.style.right = el.style.top = el.style.bottom = 'auto';
    if (lado === 'l' || lado === 'r') {
      if (lado === 'l') el.style.left = (br.right + 8) + 'px'; else el.style.right = (innerWidth - br.left + 8) + 'px';
      el.style.top = Math.max(10, Math.min(innerHeight - h - 10, b.top + b.height / 2 - h / 2)) + 'px';
    } else {
      el.style.left = Math.max(10, Math.min(innerWidth - w - 10, b.left + b.width / 2 - w / 2)) + 'px';
      if (lado === 't') el.style.top = (br.bottom + 8) + 'px'; else el.style.bottom = (innerHeight - br.top + 8) + 'px';
    }
  }
  function posAj() { posPop(aj, bar.querySelector('[data-k=ajustes]'), 320); }
  let pintaExtrasFn = null;
  function ajustes(abre) {
    if (!aj) return; abre = abre == null ? !ajAberto() : abre;
    if (abre) { if (pintaExtrasFn) pintaExtrasFn(); const p = aj.querySelector('.vgf-panel'); if (p) p.open = true; posAj(); }
    aj.classList.toggle('on', abre); pintar();
  }
  function toque(k) {
    if (k === 'ajustes') { busca(false); ajustes(); return; }
    if (k === 'busca') { ajustes(false); busca(); return; }
    ajustes(false); busca(false);
    if (k === 'sim') { /* Simulados abre direto na grade de cartões, sem lista antes */
      if (AD[K] === caderno) { fechar(); A.ir('#simulados'); return; }
      const ss = avulso('sim'), alvo = ss.find(x => /^simulados?$/i.test(x.titulo.replace(/^[^\wÀ-ú]+/, '').trim())) || ss.find(x => /simulad/i.test(x.titulo)) || ss[0];
      if (alvo) { fechar(); A.ir(alvo.id); return; }
    }
    if (k === 'aulas' || k === 'sim') { if (folha === k) fechar(); else abrir(k); return; }
    fechar();
    if (k === 'notas') { const n = avulso('notas')[0]; if (n) A.ir(n.id); else avisar('Esta matéria ainda não tem a página de notas'); return; }
    const au = aulaDe(A.atual()); if (!au) return;
    if (k === 'arena') { const id = au && au.arena; if (id) A.ir(id); else { abrir('aulas'); avisar('Escolha uma aula para abrir a Arena dela'); } return; }
    if (k === 'cai') { const id = au && au.cai; if (id) A.ir(id); else { abrir('aulas'); avisar('Escolha uma aula para ver o que mais cai nela'); } }
  }

  /* ---------- 🔍 Buscar: índice de todo o texto da matéria ----------
     Os masters montam o texto por JavaScript, então o índice é feito numa cópia escondida da própria página
     (srcdoc, sem gravar nada no navegador): ela abre segmento por segmento e manda o texto para cá. */
  const norm = t => { let o = ''; for (const c of t) { const n = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); o += n.length === 1 ? n : (c.toLowerCase()[0] || ' '); } return o; };
  function corpo() {
    if (K === 'pato') { const f = AD.pato.fr(), sg = A.atual().split('/')[1], fd = f && f.contentDocument; return fd && sg ? fd.getElementById(sg) : null; }
    let p = null; try { p = A.pagina(); } catch (e) {}
    return (p && p.cont) || $('.pane.active') || $('#tb') || $('#view .page') || $('#main .section[id]') || $('#main') || $('main');
  }
  const textoDe = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('script,style,.vga-seg,.vg-crumb,.vg-segxy,button').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const nomeAula = a => a.rot ? a.rot + ' · ' + a.nome : a.nome;
  const alvos = () => aulas().flatMap(a => a.segs.map(sg => ({ id: sg.id, titulo: sg.titulo, aula: nomeAula(a) })).concat(a.cai ? [{ id: a.cai, titulo: '⭐ O que mais cai', aula: nomeAula(a) }] : []));
  async function indexar() { // roda dentro da cópia escondida
    const T = alvos(), pa = window.parent; let ant = '';
    pa.postMessage({ vgIdx: 'ini', n: T.length }, '*');
    for (const t of T) {
      try { A.ir(t.id); } catch (e) {}
      let tx = '';
      const t0 = Date.now();
      while (Date.now() - t0 < 4000) {
        await new Promise(r => setTimeout(r, 60));
        if (A.atual() !== t.id) continue;
        tx = textoDe(corpo()); if (tx.length > 30 && tx !== ant) break;
      }
      ant = tx; pa.postMessage({ vgIdx: 'seg', id: t.id, titulo: t.titulo, aula: t.aula, texto: tx }, '*');
    }
    pa.postMessage({ vgIdx: 'fim' }, '*');
  }
  let bx, IDX = null, idxN = 0, idxFr = null, mobBuscaCb = null;
  const buscaAberta = () => !!(bx && bx.classList.contains('on'));
  const avisarBusca = () => { if (buscaAberta()) roda(); if (mobBuscaCb) mobBuscaCb(); };
  async function criaIndice() {
    if (IDX) return; IDX = [];
    /* 1º tenta o índice estático pré-gerado em _tema/busca/<K>.json (instantâneo, sem abrir iframe oculto) */
    try {
      const sc = D.querySelector('script[src*="_tema/abas.js"]');
      const base = sc ? new URL('.', sc.src).href : '_tema/';
      const r = await fetch(base + 'busca/' + encodeURIComponent(K) + '.json', { cache: 'no-cache' });
      if (r.ok) {
        const arr = await r.json();
        if (Array.isArray(arr) && arr.length) {
          arr.forEach(x => IDX.push({ id: x.id, titulo: x.titulo, aula: x.aula, texto: x.texto, n: norm(x.texto) }));
          idxN = -1; avisarBusca(); return;
        }
      }
    } catch (_) {}
    if (K === 'pato') { // Patologia: cada aula é um arquivo (aulas/<aula>.html), lido direto, sem cópia escondida
      const T = alvos(), porAula = {}; idxN = T.length;
      T.forEach(t => { const k = t.id.split('/')[0]; (porAula[k] = porAula[k] || []).push(t); });
      for (const k of Object.keys(porAula)) {
        try {
          const d = new DOMParser().parseFromString(await (await fetch('aulas/' + k + '.html')).text(), 'text/html');
          porAula[k].forEach(t => { const tx = textoDe(d.getElementById(t.id.split('/')[1])); IDX.push({ id: t.id, titulo: t.titulo, aula: t.aula, texto: tx, n: norm(tx) }); });
        } catch (e) {}
        avisarBusca();
      }
      idxN = -1; avisarBusca(); return;
    }
    try {
      idxFr = D.createElement('iframe'); idxFr.setAttribute('aria-hidden', 'true'); idxFr.tabIndex = -1;
      idxFr.style.cssText = 'position:fixed;left:-12000px;top:0;width:1200px;height:900px;border:0;visibility:hidden;pointer-events:none';
      idxFr.src = location.pathname + '?vgindice=1'; // o <head> do master (publicar.py) liga o modo índice e não grava nada
      D.body.appendChild(idxFr);
    } catch (e) { idxN = -1; }
  }
  addEventListener('message', e => {
    const m = e.data; if (!m || !m.vgIdx || !idxFr || e.source !== idxFr.contentWindow) return;
    if (m.vgIdx === 'ini') idxN = m.n;
    else if (m.vgIdx === 'seg') { m.n = norm(m.texto); IDX.push(m); }
    else if (m.vgIdx === 'fim') { idxN = -1; const f = idxFr; setTimeout(() => f.remove(), 100); }
    avisarBusca();
  });
  const stBusca = t => { const x = bx && bx.querySelector('.st'); if (x) x.textContent = t; };
  let tRoda = 0;
  function roda() { clearTimeout(tRoda); tRoda = setTimeout(rodaJa, 150); }
  function rodaJa() {
    const q = bx.querySelector('input').value.trim(), nq = norm(q), rs = bx.querySelector('.rs');
    const lendo = idxN >= 0 && IDX ? ' · lendo a matéria… ' + IDX.length + '/' + (idxN || '?') : '';
    if (nq.length < 2) { rs.innerHTML = ''; stBusca('Digite pelo menos 2 letras' + lendo); return; }
    const res = [];
    alvos().forEach(t => { if (norm(t.titulo).includes(nq)) res.push({ id: t.id, titulo: t.titulo, aula: t.aula, n: 0, trecho: '' }); });
    (IDX || []).forEach(x => {
      const i = x.n.indexOf(nq); if (i < 0) return;
      let n = 0, p = i; while (p >= 0 && n < 99) { n++; p = x.n.indexOf(nq, p + nq.length); }
      const a = Math.max(0, i - 70), b = Math.min(x.texto.length, i + nq.length + 90);
      const trecho = (a ? '…' : '') + esc(x.texto.slice(a, i)) + '<mark>' + esc(x.texto.slice(i, i + nq.length)) + '</mark>' + esc(x.texto.slice(i + nq.length, b)) + (b < x.texto.length ? '…' : '');
      const j = res.find(r => r.id === x.id);
      if (j) { j.trecho = trecho; j.n = n; } else res.push({ id: x.id, titulo: x.titulo, aula: x.aula, n, trecho });
    });
    stBusca((res.length ? res.length + (res.length === 1 ? ' segmento' : ' segmentos') : 'Nada encontrado') + lendo);
    rs.innerHTML = res.slice(0, 80).map(r => `<button type="button" class="r" data-id="${esc(r.id)}"><small>${esc(r.aula)}${r.n > 1 ? ' · ' + r.n + ' vezes' : ''}</small><b>${esc(r.titulo)}</b>${r.trecho ? '<p>' + r.trecho + '</p>' : ''}</button>`).join('');
  }
  function busca(abre) {
    if (!bx) return; abre = abre == null ? !buscaAberta() : abre;
    bx.classList.toggle('on', abre);
    if (abre) { posPop(bx, bar.querySelector('[data-k=busca]'), 560); criaIndice(); rodaJa(); setTimeout(() => { const i = bx.querySelector('input'); i.focus(); i.select(); }, 30); }
    pintar();
  }
  function grifa(q, id) { // depois de abrir o resultado: marca a palavra no texto e rola até ela
    const nq = norm(q); let n = 0;
    const tenta = () => {
      if (A.atual() !== id) return false;
      const c = corpo(); if (!c) return false;
      const d = c.ownerDocument; d.querySelectorAll('mark.vga-mk').forEach(m => m.replaceWith(...m.childNodes));
      const w = d.createTreeWalker(c, NodeFilter.SHOW_TEXT); let t;
      while ((t = w.nextNode())) {
        if (t.parentElement.closest('script,style,.vga-seg')) continue;
        const i = norm(t.data).indexOf(nq); if (i < 0) continue;
        const r = t.splitText(i); r.splitText(nq.length);
        const m = d.createElement('mark'); m.className = 'vga-mk'; r.replaceWith(m); m.appendChild(r);
        let e = m.parentElement; while (e && e !== c) { if (e.tagName === 'DETAILS') e.open = true; e = e.parentElement; }
        const vai = () => m.isConnected && m.scrollIntoView({ block: 'center', behavior: 'instant' }); vai(); setTimeout(vai, 350); setTimeout(vai, 900); return true; // o master rola para o topo depois de abrir
      }
      return false;
    };
    const loop = () => { if (!tenta() && ++n < 40) setTimeout(loop, 100); };
    setTimeout(loop, 150);
  }

  /* ---------- Anterior · Concluir · Próximo no início e no fim do segmento ---------- */
  function navSeg() {
    let p; try { p = A.pagina(); } catch (e) { p = null; }
    if (!p || !p.cont) return;
    const id = A.atual(), au = aulaDe(id); if (!au) return;
    const seq = au.segs.map(s => s.id), i = seq.indexOf(id); if (i < 0) return;
    const prev = seq[i - 1], next = seq[i + 1] || (au.cai && seq.indexOf(au.cai) < 0 ? au.cai : null);
    const d = p.doc;
    if (d !== D && !d.getElementById('vg-abas-seg-css')) { const s = d.createElement('style'); s.id = 'vg-abas-seg-css'; s.textContent = CSS_SEG + '\n' + A.esconde; d.head.appendChild(s); }
    const nomeDe = x => { const s = au.segs.find(z => z.id === x); return s ? s.titulo : x === au.cai ? 'O que mais cai' : ''; };
    const faz = cls => {
      const el = d.createElement('div'); el.className = 'vga-seg ' + cls; el.dataset.seg = id;
      el.innerHTML = (prev ? `<button type="button" class="pv" data-to="${esc(prev)}" title="${esc(nomeDe(prev))}" aria-label="Anterior: ${esc(nomeDe(prev))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg><span class="lb">Anterior</span></button>` : '<span></span>')
        + '<button type="button" class="dn"></button>'
        + (next ? `<button type="button" class="nx" data-to="${esc(next)}" title="${esc(nomeDe(next))}">${next === au.cai ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fl" d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 17l-5.2 2.7 1-5.8-4.2-4.1 5.8-.9z"/></svg>O que mais cai' : 'Próximo<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>'}</button>` : '<span></span>');
      el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('dn')) { A.concluir(id); setTimeout(pintaDone, 60); setTimeout(pintaDone, 300); } else A.ir(b.dataset.to); });
      return el;
    };
    $$('.vga-seg', p.cont).forEach(x => { if (x.dataset.seg !== id) x.remove(); });
    if (!$('.vga-seg.ini', p.cont)) { const t = faz('ini'); if (p.topo) p.topo.insertAdjacentElement('afterend', t); else if (p.antes) p.antes.insertAdjacentElement('beforebegin', t); else p.cont.prepend(t); }
    if (!$('.vga-seg.fim', p.cont)) { const f = faz('fim'); if (p.fim) p.fim.insertAdjacentElement('beforebegin', f); else p.cont.append(f); }
    pintaDone();
  }
  function pintaDone() {
    let p; try { p = A.pagina(); } catch (e) { p = null; } if (!p || !p.cont) return;
    $$('.vga-seg .dn', p.cont).forEach(b => {
      const on = A.feito(b.closest('.vga-seg').dataset.seg);
      b.classList.toggle('on', on); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="fl" cx="12" cy="12" r="8.5"/>' + (on ? '<path d="m8.4 12.2 2.4 2.4 4.8-5"/>' : '') + '</svg>' + (on ? 'Segmento concluído' : 'Concluir segmento');
    });
  }

  let tRef = 0;
  function atualiza() {
    if (tRef) return;
    tRef = setTimeout(() => {
      tRef = 0;
      const au = aulaDe(A.atual()); if (au && mem.aula !== au.key) { mem.aula = au.key; salva(); }
      pintar(); navSeg();
      if (folha === 'aulas') monta('aulas');
    }, 40);
  }

  function start() {
    let ligado = false; try { ligado = localStorage.getItem('vidro-modo-foco') === 'true'; } catch (e) {} if (!ligado) return; // só com o Modo foco ligado na Personalização
    if (!aulas().length) return;
    D.head.appendChild(st);
    html.classList.add('vga-on');
    lista = D.createElement('div'); lista.id = 'vg-lista'; lista.setAttribute('role', 'dialog'); lista.setAttribute('aria-label', 'Aulas');
    lista.addEventListener('click', e => { const b = e.target.closest('.vga-l'); if (!b) return; if (b.dataset.aula) abreAula(b.dataset.aula); else { fechar(); A.ir(b.dataset.id); } });
    aviso = D.createElement('div'); aviso.id = 'vg-abas-aviso'; aviso.setAttribute('role', 'status');
    { /* canto de cima à esquerda: casinha (volta ao hub) e tela cheia, só ícones */
      const sc = D.querySelector('script[src*="_tema/abas.js"]');
      let hub = '../index.html'; try { hub = new URL('../index.html', sc.src).href; } catch (e) {}
      const cn = D.createElement('div'); cn.id = 'vg-canto';
      cn.innerHTML = `<a href="${hub}" data-liquido title="Menu principal" aria-label="Menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-6h3v6h5V9.5"/></svg></a><button type="button" data-liquido title="Tela cheia" aria-label="Tela cheia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`;
      const fs = cn.querySelector('button');
      if (!D.documentElement.requestFullscreen) fs.hidden = true;
      fs.addEventListener('click', () => { if (D.fullscreenElement) D.exitFullscreen(); else D.documentElement.requestFullscreen().catch(() => {}); });
      D.addEventListener('fullscreenchange', () => { const on = !!D.fullscreenElement; fs.title = fs.ariaLabel = on ? 'Sair da tela cheia' : 'Tela cheia'; fs.querySelector('path').setAttribute('d', on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'); });
      D.body.appendChild(cn);
    }
    bar = D.createElement('nav'); bar.id = 'vg-abas'; bar.setAttribute('data-liquido', ''); bar.setAttribute('aria-label', 'Navegação da masterclass');
    bar.innerHTML = ABAS.map(x => `<button type="button" data-k="${x.k}" title="${x.a}" aria-label="${x.a}"><svg viewBox="0 0 24 24" aria-hidden="true">${x.i}</svg><span class="t">${x.t}</span></button>`).join('');
    bar.addEventListener('click', e => { if (arrastou) { arrastou = false; return; } const b = e.target.closest('button'); if (b) toque(b.dataset.k); });
    /* barra móvel: segurar e arrastar até uma borda (embaixo, em cima, esquerda ou direita); nas laterais ela fica vertical.
       A borda fica salva para todos os masters; duplo clique volta para baixo. */
    const PK = 'vg-abas-lado';
    const lado = l => { if (l && l !== 'b') html.dataset.vgaLado = l; else delete html.dataset.vgaLado; };
    { let l0 = null; try { l0 = localStorage.getItem(PK); } catch (e) {} if (/^[tlr]$/.test(l0 || '')) lado(l0); }
    const borda = (x, y) => { const d = { b: innerHeight - y, t: y, l: x, r: innerWidth - x }; return Object.keys(d).reduce((m, k) => d[k] < d[m] ? k : m, 'b'); };
    const volta = () => { lado('b'); try { localStorage.removeItem(PK); } catch (e) {} };
    let arrastou = false, ini = null;
    bar.addEventListener('pointerdown', e => { if (e.button !== 0) return; ini = { x: e.clientX, y: e.clientY, mov: false, id: e.pointerId }; });
    addEventListener('pointermove', e => {
      if (!ini) return;
      if (!ini.mov && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 12) return;
      if (!ini.mov) { ini.mov = true; bar.classList.add('arrasta'); segsMenu.classList.remove('on'); ajustes(false); busca(false); try { bar.setPointerCapture(ini.id); } catch (x) {} }
      lado(borda(e.clientX, e.clientY));
    });
    addEventListener('pointerup', () => {
      if (!ini) return;
      if (ini.mov) { arrastou = true; setTimeout(() => { arrastou = false; }, 0); bar.classList.remove('arrasta'); try { localStorage.setItem(PK, html.dataset.vgaLado || 'b'); } catch (x) {} }
      ini = null;
    });
    try { localStorage.removeItem('vg-abas-pos'); } catch (e) {}
    bar.addEventListener('dblclick', e => { e.preventDefault(); volta(); });
    segsMenu = D.createElement('div'); segsMenu.id = 'vg-segs'; segsMenu.setAttribute('data-liquido', ''); segsMenu.setAttribute('role', 'menu');
    aj = D.createElement('div'); aj.id = 'vg-ajustes'; aj.setAttribute('data-liquido', ''); aj.setAttribute('role', 'dialog'); aj.setAttribute('aria-label', 'Ajustes da matéria');
    aj.innerHTML = '<div class="h">Ajustes da matéria</div>'
      + '<button type="button" class="vga-aj" data-aj="sair" role="switch" aria-checked="true">' + VI('olho') + '<span class="tx">Modo foco<small>Desligar volta ao master com a barra lateral (recarrega a página)</small></span><span class="vga-sw" aria-hidden="true"></span></button>'
      + '<button type="button" class="vga-aj" data-aj="tema" role="switch">' + VI('sol') + '<span class="tx">Tema claro<small>Liga o modo foco claro; desligado fica escuro</small></span><span class="vga-sw" aria-hidden="true"></span></button>'
      + '<button type="button" class="vga-aj" data-aj="pomo" role="switch" hidden>' + VI('tomate') + '<span class="tx">Pomodoro<small>Foco e pausa com alarme. Chame pelo tomatinho no canto.</small></span><span class="vga-sw" aria-hidden="true"></span></button>'
      + '<button type="button" class="vga-aj" data-aj="reta" hidden>' + VI('chama') + '<span class="tx">Modo Reta Final<small>Plano automático até a data da prova, pelo que mais cai</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="verif" hidden>' + VI('alvo') + '<span class="tx">Meus pontos frágeis<small>Raio-X de erros, incertezas e micro-questões abertas (Alt+X)</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="flash" hidden>' + VI('cartas') + '<span class="tx">Flashcards<small>Revisão espaçada e lacunas da matéria</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="val" hidden>' + VI('frasco') + '<span class="tx">Valores de referência<small>Hemograma, eletrólitos, gasometria, fígado e rim (Alt+V)</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="conc" hidden>' + VI('grafico') + '<span class="tx">Meu rendimento<small>Tempo ativo, horários e fatores que ajudam ou atrapalham</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="pers">' + VI('pincel') + '<span class="tx">Personalização<small>Tema claro ou escuro, fundo, fonte e cor</small></span><span aria-hidden="true">›</span></button><hr>';
    const pintaTema = () => { const b = aj.querySelector('[data-aj=tema]'), on = html.dataset.theme === 'light'; b.setAttribute('aria-checked', String(on)); b.classList.toggle('off', !on); };
    pintaTema(); new MutationObserver(pintaTema).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    // 🍅 Pomodoro (_tema/pomodoro.js): a chave só aparece onde o script existe
    const pintaPomo = () => { const b = aj.querySelector('[data-aj=pomo]'), P = window.VGPomo; b.hidden = !P; if (!P) return; const on = P.ligado(); b.setAttribute('aria-checked', String(on)); b.classList.toggle('off', !on); };
    const pintaExtras = () => {
      const c = aj.querySelector('[data-aj=conc]'); if (c) c.hidden = !window.VGConc;
      const r = aj.querySelector('[data-aj=reta]'); if (r) r.hidden = !window.VGRetaFinal;
      const vf = aj.querySelector('[data-aj=verif]'); if (vf) vf.hidden = !(window.VGVerif && VGVerif.abrirPainel);
      const v = aj.querySelector('[data-aj=val]'); if (v) v.hidden = !window.VGValores;
      const f = aj.querySelector('[data-aj=flash]'); if (f) f.hidden = !(window.VGFlash && VGFlash.disponivel && VGFlash.disponivel());
    };
    pintaExtrasFn = pintaExtras;
    pintaPomo(); pintaExtras(); addEventListener('load', () => { pintaPomo(); pintaExtras(); }); addEventListener('vgpomo', pintaPomo); D.addEventListener('vg-flash-pronto', pintaExtras); D.addEventListener('vg-verif-pronto', pintaExtras); D.addEventListener('vg-conc-pronto', pintaExtras);
    aj.addEventListener('click', e => {
      const b = e.target.closest('[data-aj]'); if (!b) return;
      if (b.dataset.aj === 'pomo') {
        const P = window.VGPomo; if (!P) return;
        if (P.ligado()) P.desligar(); else { ajustes(false); P.ligar(); }
        setTimeout(pintaPomo, 50); return;
      }
      if (b.dataset.aj === 'reta') { if (window.VGRetaFinal) { ajustes(false); VGRetaFinal.abrir(); } return; }
      if (b.dataset.aj === 'verif') { if (window.VGVerif && VGVerif.abrirPainel) { ajustes(false); VGVerif.abrirPainel(); } return; }
      if (b.dataset.aj === 'flash') { if (window.VGFlash) { ajustes(false); (VGFlash.abrir || VGFlash.abrirModal)(K); } return; }
      if (b.dataset.aj === 'val') { if (window.VGValores) { ajustes(false); VGValores.abrir(); } return; }
      if (b.dataset.aj === 'conc') {
        if (window.VGConc && VGConc.abrir) { ajustes(false); VGConc.abrir(); }
        return;
      }
      if (b.dataset.aj === 'tema') {
        // o botão de tema do master fica escondido no modo foco: clica nele direto
        const t = D.querySelector('[data-act="theme"],#btnTheme,.themebtn');
        if (t) t.click(); setTimeout(pintaTema, 50); return;
      }
      if (b.dataset.aj === 'sair') { try { localStorage.setItem('vidro-modo-foco', 'false'); } catch (x) {} location.reload(); }
      else { ajustes(false); const fx = D.getElementById('vidro-fx'); if (fx) setTimeout(() => fx.click(), 0); }
    });
    window.VGFocoHost = aj;
    bx = D.createElement('div'); bx.id = 'vg-busca'; bx.setAttribute('data-liquido', ''); bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-label', 'Buscar na matéria');
    bx.innerHTML = '<input type="search" placeholder="Buscar na matéria…" aria-label="Palavra para buscar" autocomplete="off"><div class="st"></div><div class="rs"></div>';
    bx.querySelector('input').addEventListener('input', roda);
    bx.querySelector('input').addEventListener('keydown', e => { if (e.key === 'Enter') { const r = bx.querySelector('.r'); if (r) r.click(); } });
    bx.addEventListener('click', e => { const r = e.target.closest('.r'); if (!r) return; const q = bx.querySelector('input').value.trim(); busca(false); fechar(); A.ir(r.dataset.id); grifa(q, r.dataset.id); });
    D.body.append(lista, aviso, bar, segsMenu, aj, bx);
    ctxPill = D.createElement('button'); ctxPill.id = 'vg-ctx'; ctxPill.type = 'button'; ctxPill.setAttribute('data-liquido', ''); ctxPill.setAttribute('aria-label', 'Voltar ao topo do segmento');
    let ctxAlvo = null, ctxRaf = 0;
    ctxPill.addEventListener('click', () => {
      const el = (ctxAlvo && ctxAlvo.scrollTop > 0) ? ctxAlvo : (D.scrollingElement || D.documentElement);
      if (el.scrollTo) el.scrollTo({ top: 0, behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const ctxSync = () => {
      ctxRaf = 0;
      const el = (ctxAlvo && ctxAlvo !== D && ctxAlvo !== window && ctxAlvo.scrollHeight > ctxAlvo.clientHeight + 40) ? ctxAlvo : (D.scrollingElement || D.documentElement);
      const st = el.scrollTop != null ? el.scrollTop : scrollY;
      const show = !folha && !!ctxPill.dataset.k && st > 140;
      if (ctxPill.classList.contains('on') !== show) ctxPill.classList.toggle('on', show);
    };
    addEventListener('scroll', e => {
      const t = e && e.target;
      if (t && t.nodeType === 1 && !t.closest('#vg-lista,#vg-ajustes,#vg-busca,#vg-segs')) ctxAlvo = t;
      else if (!t || t === D || t === window) ctxAlvo = D.scrollingElement || D.documentElement;
      if (!ctxRaf) ctxRaf = requestAnimationFrame(ctxSync);
    }, { passive: true, capture: true });
    D.body.appendChild(ctxPill);
    if (window.Liquido) window.Liquido.scan();
    { const p = D.querySelector('.vgf-panel'); if (p) { p.open = true; aj.appendChild(p); } setTimeout(pintar, 0); new MutationObserver(() => pintar()).observe(aj, { childList: true }); }
    aj.addEventListener('change', () => setTimeout(() => { if (folha === 'aulas') monta('aulas'); }, 30));
    D.addEventListener('pointerdown', e => { if (ajAberto() && !aj.contains(e.target) && !e.target.closest('#vg-abas [data-k=ajustes]')) ajustes(false); });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && ajAberto()) ajustes(false);
      if (e.key === 'Escape' && buscaAberta()) busca(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ajustes(false); busca(true); }
    });
    D.addEventListener('pointerdown', e => { if (buscaAberta() && !bx.contains(e.target) && !e.target.closest('#vg-abas [data-k=busca]')) busca(false); });
    const bAulas = bar.querySelector('[data-k=aulas]');
    const mostra = () => {
      clearTimeout(tSegs); if (folha) return;
      const id = A.atual(), au = aulaDe(id); if (!au) return;
      segsMenu.innerHTML = `<div class="h">${esc(au.rot ? au.rot + ' · ' : '')}${esc(au.nome)}</div>` + au.segs.map((s, i) =>
        `<button type="button" role="menuitem" data-id="${esc(s.id)}" class="${s.freq || ''}${s.feito ? ' ok' : ''}${s.id === id ? ' at' : ''}"><span class="n">${i + 1}</span><span class="x" title="${esc(s.titulo)}">${esc(s.titulo)}</span><span class="c">${s.feito ? '✓' : ''}</span></button>`).join('');
      posPop(segsMenu, bAulas, 360);
      segsMenu.classList.add('on');
    };
    const some = () => { clearTimeout(tSegs); tSegs = setTimeout(() => segsMenu.classList.remove('on'), 180); };
    bAulas.addEventListener('mouseenter', mostra); bAulas.addEventListener('mouseleave', some);
    segsMenu.addEventListener('mouseenter', () => clearTimeout(tSegs)); segsMenu.addEventListener('mouseleave', some);
    bAulas.addEventListener('click', () => segsMenu.classList.remove('on'));
    segsMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; segsMenu.classList.remove('on'); A.ir(b.dataset.id); });

    A.vigia(atualiza);
    addEventListener('keydown', e => { if (e.key === 'Escape' && folha) { fechar(); const b = bar.querySelector('button.on'); if (b) b.focus(); } });
    pintar(); navSeg();
    // ao entrar no master no PC: abre na lista de aulas; no celular fica direto no conteúdo com o dock inferior
    if (!matchMedia('(max-width: 860px)').matches) abrir('aulas');
  }

  /* ---------- Navegação Mobile App (<= 860px, automática fora TH IV): dock flutuante de 5 abas + bottom sheets ----------
     Zona do polegar, máximo de 5 destinos (Aulas · Treinar · Revisar · Buscar · Mais), auto-hide suave ao rolar para baixo,
     sem blur pesado no celular (desempenho). No desktop (> 860px) some completamente sem afetar a sidebar flutuante. */
  function initMobileDock() {
    if (!K || K === 'th4' || html.classList.contains('vidro-aula')) return;
    const mq = matchMedia('(max-width: 860px)');
    let montado = false, dock = null, bg = null, sh = null, shTit = null, shBody = null, abaAtiva = '', tBuscaM = 0;

    function hubHref() {
      const sc = D.querySelector('script[src*="_tema/abas.js"]');
      try { return new URL('../index.html#p4', sc ? sc.src : location.href).href; } catch (_) { return '../index.html#p4'; }
    }

    function injetaCssMobile() {
      if (D.getElementById('vgm-css')) return;
      const m = D.createElement('style'); m.id = 'vgm-css';
      m.textContent = `
@media (min-width:861px){#vgm-dock,#vgm-bg{display:none!important}}
@media (max-width:860px){
  html.vgm-on :is(.mbar,#top,body>header.top,.mtop,.drawer-btn,.sidebar,#side,#scrim,.sb-scrim,#vidro-fx,#vidro-home,#vg-pomo-chama,#vg-abas,#vg-canto,#vg-ctx,#vg-segs,#vg-ajustes,#vg-busca){display:none!important}
  html.vgm-on body{padding-top:0!important}
  html.vgm-on :is(.app,#app,.layout,.shell){grid-template-columns:minmax(0,1fr)!important}
  html.vgm-on :is(main,#main,#view,.main){margin-left:0!important;width:100%!important;padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}
  html.vgm-on[data-vidro="pato"] #content{height:100dvh!important;width:100%!important}
  html.vgm-on #vidro-pers{right:12px!important;left:12px!important;width:auto!important;bottom:calc(80px + env(safe-area-inset-bottom,0px))!important;z-index:665!important}
  html.vgm-on #vg-pomo{right:12px!important;bottom:calc(80px + env(safe-area-inset-bottom,0px))!important;z-index:665!important}
}
#vgm-dock{position:fixed;left:12px;right:12px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:640;max-width:440px;margin:0 auto;
  height:60px;padding:5px;box-sizing:border-box;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;border-radius:999px;
  background:rgba(255,255,255,.96);border:1px solid color-mix(in srgb,var(--vb-ink,#1d1d1f) 11%,transparent);
  box-shadow:inset 0 1px 0 #fff,0 10px 30px -8px rgba(15,20,25,.22),0 2px 6px rgba(15,20,25,.08);
  font-family:var(--vb-fonte,"Instrument Sans",system-ui,sans-serif);
  transition:transform .26s cubic-bezier(.22,.61,.36,1),opacity .2s ease;will-change:transform}
:root[data-theme="dark"] #vgm-dock{background:rgba(26,29,28,.96);border-color:rgba(255,255,255,.14);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 12px 32px -8px rgba(0,0,0,.62),0 2px 6px rgba(0,0,0,.32)}
#vgm-dock.hide{transform:translateY(calc(100% + 28px + env(safe-area-inset-bottom,0px)));opacity:.15;pointer-events:none}
#vgm-dock button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:48px;min-width:0;
  border-radius:999px;color:var(--vb-ink-2,#515154);font:500 10.5px/1 var(--vb-fonte,"Instrument Sans",system-ui,sans-serif);
  -webkit-tap-highlight-color:transparent;transition:color .16s,background-color .16s,transform .14s}
#vgm-dock button .vg-i{width:20px;height:20px;stroke-width:1.85;vertical-align:0}
#vgm-dock button:active{transform:scale(.93)}
#vgm-dock button.on{background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 14%,transparent);color:var(--vb-brand-hover,var(--vb-brand,#4e683d));font-weight:650}
:root[data-theme="dark"] #vgm-dock button.on{color:var(--vb-brand,#8fb877)}
#vgm-dock button .vgm-bd{position:absolute;top:5px;right:calc(50% - 17px);min-width:15px;height:15px;padding:0 4px;border-radius:999px;
  background:var(--vb-brand,#5f7c4c);color:var(--vb-on-brand,#fff);font:700 9.5px/15px var(--vb-fonte,sans-serif);text-align:center;font-variant-numeric:tabular-nums}
#vgm-dock button{position:relative}
html.vgfc-open #vgm-dock,body:has(.vgv-bg) #vgm-dock,body:has(.vgq-ov.on) #vgm-dock{display:none!important}
/* Bottom sheet */
#vgm-bg{position:fixed;inset:0;z-index:655;background:rgba(8,12,15,.44);display:flex;align-items:flex-end;justify-content:center;
  opacity:0;visibility:hidden;transition:opacity .2s ease,visibility 0s linear .2s;font-family:var(--vb-fonte,"Instrument Sans",system-ui,sans-serif)}
#vgm-bg.on{opacity:1;visibility:visible;transition-delay:0s}
#vgm-sheet{width:100%;max-width:520px;max-height:84dvh;display:flex;flex-direction:column;border-radius:24px 24px 0 0;
  background:var(--vb-surface,#fff);color:var(--vb-ink,#1d1d1f);
  border-top:1px solid var(--vb-line,#e3e3e6);box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 -12px 36px rgba(0,0,0,.22);
  padding-bottom:env(safe-area-inset-bottom,0px);transform:translateY(28px);transition:transform .24s cubic-bezier(.22,.61,.36,1)}
:root[data-theme="dark"] #vgm-sheet{box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 -14px 40px rgba(0,0,0,.6)}
#vgm-bg.on #vgm-sheet{transform:none}
#vgm-sheet .vgm-grip{width:38px;height:4px;border-radius:999px;background:color-mix(in srgb,var(--vb-ink,#1d1d1f) 18%,transparent);margin:9px auto 2px;flex:none}
#vgm-sheet .vgm-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 18px 12px;border-bottom:1px solid var(--vb-line,#e3e3e6);flex:none}
#vgm-sheet .vgm-hd h3{margin:0;font:650 18px/1.2 var(--vb-fonte,sans-serif);letter-spacing:-.02em}
#vgm-sheet .vgm-x{all:unset;box-sizing:border-box;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:var(--vb-bg-soft,#f5f5f7);color:var(--vb-ink-2,#515154);border:1px solid var(--vb-line,#e3e3e6)}
#vgm-sheet .vgm-x:active{transform:scale(.94)}
#vgm-sheet .vgm-x .vg-i{width:17px;height:17px;vertical-align:0}
#vgm-sheet .vgm-body{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 16px 20px}
.vgm-sec{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--vb-ink-3,#6e6e73);margin:14px 4px 8px}
.vgm-sec:first-child{margin-top:2px}
.vgm-row{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-height:50px;padding:10px 14px;margin:0 0 7px;
  border-radius:16px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);color:inherit;cursor:pointer;
  transition:transform .14s,border-color .15s,background-color .15s;-webkit-tap-highlight-color:transparent}
.vgm-row:active{transform:scale(.985)}
.vgm-row.at{border-color:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 48%,var(--vb-line));background:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 10%,var(--vb-bg-soft))}
.vgm-row.ok{border-color:color-mix(in srgb,#2f9e44 45%,var(--vb-line))}
.vgm-row .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);color:var(--vb-ink-2,#515154)}
.vgm-row .ic .vg-i{width:18px;height:18px;vertical-align:0}
.vgm-row .n{width:26px;text-align:center;font:700 15px/1 var(--vb-fonte,sans-serif);color:var(--vb-ink-3,#6e6e73);font-variant-numeric:tabular-nums;flex:none}
.vgm-row .tx{flex:1;min-width:0}
.vgm-row .tx b{display:block;font:600 14.5px/1.3 var(--vb-fonte,sans-serif);color:var(--vb-ink,#1d1d1f)}
.vgm-row .tx small{display:block;margin-top:2px;font-size:12.5px;color:var(--vb-ink-3,#6e6e73);line-height:1.35}
.vgm-row .rt{flex:none;font:600 12.5px/1 var(--vb-fonte,sans-serif);color:var(--vb-ink-3,#6e6e73);font-variant-numeric:tabular-nums;display:inline-flex;align-items:center;gap:4px}
.vgm-row .rt .vg-i{width:16px;height:16px;vertical-align:0;opacity:.6}
.vgm-row .bd{padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 16%,transparent);color:var(--vb-brand,#5f7c4c);font:700 11.5px/1.2 var(--vb-fonte,sans-serif);font-variant-numeric:tabular-nums}
.vgm-row .rt.ok{color:#2f9e44}
html .vgm-row.vgf-g5,html .vgm-row.vgf-g5 *{color:#fff!important}
html .vgm-row.vgf-g5 .tx small,html .vgm-row.vgf-g5 .n,html .vgm-row.vgf-g5 .rt{opacity:.85}
.vgm-segbox{background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);border-radius:18px;padding:10px 10px 4px;margin:0 0 12px}
.vgm-segbox .vgm-row{background:var(--vb-surface,#fff);min-height:44px;padding:8px 12px;border-radius:12px}
.vgm-partes{display:flex;gap:4px;padding:3px;border-radius:999px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);margin:0 0 12px}
.vgm-partes a{flex:1;text-align:center;padding:8px 6px;border-radius:999px;font:600 13px/1.1 var(--vb-fonte,sans-serif);color:var(--vb-ink-2,#515154);text-decoration:none}
.vgm-partes a[aria-current="page"]{background:var(--vb-surface,#fff);color:var(--vb-ink,#1d1d1f);box-shadow:0 1px 3px rgba(0,0,0,.12)}
/* Buscar no sheet */
.vgm-in{width:100%;box-sizing:border-box;height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--vb-line,#e3e3e6);
  background:var(--vb-bg-soft,#f5f5f7);color:var(--vb-ink,#1d1d1f);font:400 15px/1 var(--vb-fonte,sans-serif);outline:none}
.vgm-in:focus{border-color:var(--vb-brand,#5f7c4c)}
.vgm-st{font-size:12px;color:var(--vb-ink-3,#6e6e73);margin:8px 4px 10px}
.vgm-rs mark{background:var(--vb-brand-soft,#e8f0e2);color:inherit;border-radius:3px;padding:0 2px}
/* Controles rápidos (Tema + Fonte A-/A+) no topo do Mais */
.vgm-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}
.vgm-qcard{padding:11px 12px;border-radius:16px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);display:flex;flex-direction:column;gap:8px}
.vgm-qcard small{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--vb-ink-3,#6e6e73)}
.vgm-qbtn{all:unset;box-sizing:border-box;height:38px;padding:0 12px;border-radius:999px;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);
  display:flex;align-items:center;justify-content:center;gap:7px;font:600 13.5px/1 var(--vb-fonte,sans-serif);cursor:pointer}
.vgm-qbtn:active{transform:scale(.97)}
.vgm-qbtn .vg-i{width:17px;height:17px;vertical-align:0}
.vgm-fs{display:grid;grid-template-columns:36px 1fr 36px;gap:6px;align-items:center}
.vgm-fs button{all:unset;box-sizing:border-box;height:38px;border-radius:999px;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);
  display:grid;place-items:center;font:700 14px/1 var(--vb-fonte,sans-serif);cursor:pointer}
.vgm-fs button:active{transform:scale(.95)}
.vgm-fs span{text-align:center;font:600 13px/1 var(--vb-fonte,sans-serif);font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){#vgm-dock,#vgm-bg,#vgm-sheet{transition:none!important}}
@media print{#vgm-dock,#vgm-bg{display:none!important}}
`;
      D.head.appendChild(m);
    }

    function fragCount() {
      try {
        const r = window.VGVerif && typeof window.VGVerif.resumo === 'function' ? window.VGVerif.resumo() : null;
        return (r && r.frageis && r.frageis.length) || 0;
      } catch (_) { return 0; }
    }

    function fonteAtual() {
      try { const v = Number(JSON.parse(localStorage.getItem('vidro-fonte') || '100')); return v >= 85 && v <= 135 ? v : 100; } catch (_) { return 100; }
    }
    function mudaFonte(d) {
      const f = Math.max(85, Math.min(135, fonteAtual() + d));
      try { localStorage.setItem('vidro-fonte', JSON.stringify(f)); } catch (_) {}
      if (f === 100) { html.style.removeProperty('--vg-fs'); delete html.dataset.vgfonte; }
      else { html.style.setProperty('--vg-fs', String(f / 100)); html.dataset.vgfonte = String(f); }
      D.querySelectorAll('iframe').forEach(fr => { try { fr.contentWindow && fr.contentWindow.dispatchEvent(new Event('vg-prefs')); } catch (_) {} });
      const sp = shBody && shBody.querySelector('[data-m-fv]'); if (sp) sp.textContent = f + '%';
    }

    function alternaTema() {
      const t = D.querySelector('[data-act="theme"],#btnTheme,.themebtn,#themeBtn');
      if (t) { t.click(); }
      else {
        const prox = html.dataset.theme === 'dark' ? 'light' : 'dark';
        html.dataset.theme = prox;
      }
      setTimeout(() => {
        try { if (html.dataset.theme) localStorage.setItem('vidro-tema', html.dataset.theme); } catch (_) {}
        if (abaAtiva === 'mais') renderSheet('mais');
      }, 60);
    }

    function acionarStd(id) {
      const b = D.querySelector('.vg-sb-std [data-vg-std="' + id + '"]');
      if (b) { b.click(); return true; }
      return false;
    }

    function pintarDock() {
      if (!dock) return;
      const nFr = fragCount();
      dock.querySelectorAll('button').forEach(b => {
        const k = b.dataset.mk;
        b.classList.toggle('on', abaAtiva === k);
        if (k === 'revisar') {
          let bd = b.querySelector('.vgm-bd');
          if (nFr > 0) {
            if (!bd) { bd = D.createElement('span'); bd.className = 'vgm-bd'; b.appendChild(bd); }
            const want = nFr > 99 ? '99+' : String(nFr);
            if (bd.textContent !== want) bd.textContent = want;
          } else if (bd) bd.remove();
        }
      });
    }

    function fecharSheet() {
      if (!bg) return;
      abaAtiva = '';
      mobBuscaCb = null;
      bg.classList.remove('on');
      pintarDock();
    }

    function abrirSheet(k) {
      if (abaAtiva === k) { fecharSheet(); return; }
      abaAtiva = k;
      if (dock) dock.classList.remove('hide');
      renderSheet(k);
      bg.classList.add('on');
      pintarDock();
    }

    function renderSheet(k) {
      mobBuscaCb = null;
      if (k === 'aulas') {
        shTit.textContent = 'Aulas';
        const L = aulas(), au = aulaAberta(), curId = A.atual();
        const sp = $('.sb-partes');
        const partes = sp ? '<nav class="vgm-partes">' + $$('a', sp).map(a =>
          `<a href="${esc(a.getAttribute('href'))}"${a.getAttribute('aria-current') === 'page' ? ' aria-current="page"' : ''}>${esc(a.textContent.trim())}</a>`
        ).join('') + '</nav>' : '';
        const segsAtual = (au && au.segs && au.segs.length)
          ? '<div class="vgm-sec">Nesta aula · ' + esc(au.rot ? au.rot + ' · ' + au.nome : au.nome) + '</div><div class="vgm-segbox">'
            + au.segs.map((s, i) =>
              `<button type="button" class="vgm-row${s.freq ? ' ' + s.freq : ''}${s.id === curId ? ' at' : ''}${s.feito ? ' ok' : ''}" data-m-go="${esc(s.id)}">`
              + `<span class="n">${i + 1}</span><span class="tx"><b>${esc(s.titulo)}</b></span>`
              + `<span class="rt${s.feito ? ' ok' : ''}">${s.feito ? VI('check') : VI('seta-dir')}</span></button>`
            ).join('') + '</div>' : '';
        const grupos = porProva(L).map(g =>
          (g.t ? '<div class="vgm-sec">' + esc(g.t) + '</div>' : '')
          + g.a.map(([a, i]) => {
            const tot = a.segs.length, f = a.segs.filter(s => s.feito).length, ok = tot > 0 && f === tot;
            return `<button type="button" class="vgm-row${a.freq ? ' ' + a.freq : ''}${au && au.key === a.key ? ' at' : ''}${ok ? ' ok' : ''}" data-m-aula="${esc(a.key)}">`
              + `<span class="n">${i + 1}</span>`
              + `<span class="tx"><b>${esc(a.nome)}</b><small>${a.rot ? esc(a.rot) + ' · ' : ''}${tot} ${tot === 1 ? 'segmento' : 'segmentos'}</small></span>`
              + `<span class="rt${ok ? ' ok' : ''}">${f}/${tot}${VI('seta-dir')}</span></button>`;
          }).join('')
        ).join('');
        shBody.innerHTML = partes + segsAtual + '<div class="vgm-sec">Todas as aulas</div>' + (grupos || '<p class="vgm-st">Nenhuma aula listada nesta tela.</p>');
        return;
      }

      if (k === 'treinar') {
        shTit.textContent = 'Treinar';
        const temStd = !!D.querySelector('.vg-sb-std');
        let h = '';
        if (temStd) {
          const itens = [
            { id: 'provas', ic: 'nota', t: 'Provas anteriores', s: 'Parciais e somativas na íntegra' },
            { id: 'simulados', ic: 'relogio', t: 'Simulados', s: 'Cronômetro, gabarito e Monte seu simulado' },
            { id: 'flashcards', ic: 'cartas', t: 'Flashcards', s: 'Repetição espaçada por aula' },
            { id: 'arena', ic: 'jogo', t: 'Arena', s: 'Desafios rápidos de raciocínio' }
          ];
          h += itens.map(it =>
            `<button type="button" class="vgm-row" data-m-std="${it.id}"><span class="ic">${VI(it.ic)}</span><span class="tx"><b>${it.t}</b><small>${it.s}</small></span><span class="rt">${VI('seta-dir')}</span></button>`
          ).join('');
        } else {
          const av = avulso('sim').concat(avulso('arena'));
          h += av.map(x => `<button type="button" class="vgm-row" data-m-go="${esc(x.id)}"><span class="ic">${VI('relogio')}</span><span class="tx"><b>${esc(x.titulo)}</b></span><span class="rt">${VI('seta-dir')}</span></button>`).join('');
        }
        const prats = avulso('pratica');
        if (prats.length) {
          h += '<div class="vgm-sec">Provas práticas</div>' + prats.map(x =>
            `<button type="button" class="vgm-row" data-m-go="${esc(x.id)}"><span class="ic">${VI('microscopio')}</span><span class="tx"><b>${esc(x.titulo)}</b></span><span class="rt">${VI('seta-dir')}</span></button>`
          ).join('');
        }
        shBody.innerHTML = h || '<p class="vgm-st">Sem itens de treino nesta matéria.</p>';
        return;
      }

      if (k === 'revisar') {
        shTit.textContent = 'Revisar';
        const temStd = !!D.querySelector('.vg-sb-std'), nFr = fragCount();
        let h = '';
        if (temStd) {
          const itens = [
            { id: 'revisao', ic: 'raio', t: 'Revisão em 1 hora', s: 'Esquemas, tabelas e pontos-chave' },
            { id: 'raiox', ic: 'chama', t: 'O que mais cai · Raio-X', s: 'Ranking de frequência nas provas' },
            { id: 'frageis', ic: 'alvo', t: 'Meus pontos frágeis', s: 'Erros, incertezas e micro-perguntas', bd: nFr },
            { id: 'minha', ic: 'lapis', t: 'Minha revisão', s: 'Grifos, anotações e questões salvas' },
            { id: 'refs', ic: 'livro', t: 'Referências', s: 'Bibliografia ABNT por aula' }
          ];
          h += itens.map(it =>
            `<button type="button" class="vgm-row" data-m-std="${it.id}"><span class="ic">${VI(it.ic)}</span><span class="tx"><b>${it.t}</b><small>${it.s}</small></span><span class="rt">${it.bd ? '<span class="bd">' + it.bd + '</span>' : ''}${VI('seta-dir')}</span></button>`
          ).join('');
        } else {
          const av = avulso('rev').concat(avulso('notas'));
          h += av.map(x => `<button type="button" class="vgm-row" data-m-go="${esc(x.id)}"><span class="ic">${VI('chama')}</span><span class="tx"><b>${esc(x.titulo)}</b></span><span class="rt">${VI('seta-dir')}</span></button>`).join('');
        }
        shBody.innerHTML = h || '<p class="vgm-st">Sem itens de revisão nesta matéria.</p>';
        return;
      }

      if (k === 'buscar') {
        shTit.textContent = 'Buscar na matéria';
        shBody.innerHTML = '<input type="search" class="vgm-in" placeholder="Digite um tema, fármaco ou conceito…" autocomplete="off"><div class="vgm-st">Digite pelo menos 2 letras</div><div class="vgm-rs"></div>';
        const inp = shBody.querySelector('.vgm-in'), stEl = shBody.querySelector('.vgm-st'), rsEl = shBody.querySelector('.vgm-rs');
        const rodarM = () => {
          const q = inp.value.trim(), nq = norm(q);
          const lendo = idxN >= 0 && IDX ? ' · indexando… ' + IDX.length + '/' + (idxN || '?') : '';
          if (nq.length < 2) { rsEl.innerHTML = ''; stEl.textContent = 'Digite pelo menos 2 letras' + lendo; return; }
          const res = [];
          alvos().forEach(t => { if (norm(t.titulo).includes(nq)) res.push({ id: t.id, titulo: t.titulo, aula: t.aula, n: 0, trecho: '' }); });
          (IDX || []).forEach(x => {
            const i = x.n.indexOf(nq); if (i < 0) return;
            let n = 0, p = i; while (p >= 0 && n < 99) { n++; p = x.n.indexOf(nq, p + nq.length); }
            const a = Math.max(0, i - 60), b = Math.min(x.texto.length, i + nq.length + 80);
            const trecho = (a ? '…' : '') + esc(x.texto.slice(a, i)) + '<mark>' + esc(x.texto.slice(i, i + nq.length)) + '</mark>' + esc(x.texto.slice(i + nq.length, b)) + (b < x.texto.length ? '…' : '');
            const j = res.find(r => r.id === x.id);
            if (j) { j.trecho = trecho; j.n = n; } else res.push({ id: x.id, titulo: x.titulo, aula: x.aula, n, trecho });
          });
          stEl.textContent = (res.length ? res.length + (res.length === 1 ? ' segmento' : ' segmentos') : 'Nada encontrado') + lendo;
          rsEl.innerHTML = res.slice(0, 60).map(r =>
            `<button type="button" class="vgm-row" data-m-busca="${esc(r.id)}"><span class="tx"><small>${esc(r.aula)}${r.n > 1 ? ' · ' + r.n + 'x' : ''}</small><b>${esc(r.titulo)}</b>${r.trecho ? '<small>' + r.trecho + '</small>' : ''}</span></button>`
          ).join('');
        };
        mobBuscaCb = rodarM;
        criaIndice();
        inp.addEventListener('input', () => { clearTimeout(tBuscaM); tBuscaM = setTimeout(rodarM, 140); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const r = rsEl.querySelector('[data-m-busca]'); if (r) r.click(); } });
        setTimeout(() => inp.focus(), 60);
        return;
      }

      if (k === 'mais') {
        shTit.textContent = 'Ajustes e ferramentas';
        const escuro = html.dataset.theme === 'dark';
        const fs = fonteAtual();
        const pomoOn = !!(window.VGPomo && window.VGPomo.ligado && window.VGPomo.ligado());
        let h = '<div class="vgm-quick">'
          + '<div class="vgm-qcard"><small>Tema</small><button type="button" class="vgm-qbtn" data-m-act="tema">' + VI(escuro ? 'lua' : 'sol') + (escuro ? 'Escuro' : 'Claro') + '</button></div>'
          + '<div class="vgm-qcard"><small>Texto</small><div class="vgm-fs"><button type="button" data-m-act="f-" aria-label="Diminuir fonte">A−</button><span data-m-fv>' + fs + '%</span><button type="button" data-m-act="f+" aria-label="Aumentar fonte">A+</button></div></div>'
          + '</div><div class="vgm-sec">Ferramentas</div>';
        if (window.VGValores) h += '<button type="button" class="vgm-row" data-m-act="val"><span class="ic">' + VI('frasco') + '</span><span class="tx"><b>Valores de referência</b><small>Hemograma, eletrólitos, gasometria e função hepática</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        if (window.VGRetaFinal) h += '<button type="button" class="vgm-row" data-m-act="reta"><span class="ic">' + VI('chama') + '</span><span class="tx"><b>Modo Reta Final</b><small>Cronograma automático até a prova</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        if (window.VGPomo) h += '<button type="button" class="vgm-row" data-m-act="pomo"><span class="ic">' + VI('tomate') + '</span><span class="tx"><b>Pomodoro</b><small>' + (pomoOn ? 'Ligado · toque para abrir ou desligar' : 'Foco e pausa com alarme') + '</small></span><span class="rt">' + (pomoOn ? '<span class="bd">Ativo</span>' : '') + VI('seta-dir') + '</span></button>';
        if (window.VGConc) h += '<button type="button" class="vgm-row" data-m-act="conc"><span class="ic">' + VI('grafico') + '</span><span class="tx"><b>Meu rendimento</b><small>Tempo ativo e associações de estudo</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        h += '<button type="button" class="vgm-row" data-m-act="pers"><span class="ic">' + VI('pincel') + '</span><span class="tx"><b>Personalização</b><small>Fundo, cor de destaque e Foco de estudo</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        h += '<a class="vgm-row" href="' + esc(hubHref()) + '"><span class="ic">' + VI('casa') + '</span><span class="tx"><b>Todas as masterclasses</b><small>Voltar para a escolha de matérias</small></span><span class="rt">' + VI('seta-dir') + '</span></a>';
        shBody.innerHTML = h;
      }
    }

    function montarMobile() {
      if (montado) return; montado = true;
      injetaCssMobile();
      dock = D.createElement('nav'); dock.id = 'vgm-dock'; dock.setAttribute('aria-label', 'Navegação principal');
      const TABS = [
        { k: 'aulas', ic: 'livro', t: 'Aulas' },
        { k: 'treinar', ic: 'relogio', t: 'Treinar' },
        { k: 'revisar', ic: 'chama', t: 'Revisar' },
        { k: 'buscar', ic: 'busca', t: 'Buscar' },
        { k: 'mais', ic: 'engrenagem', t: 'Mais' }
      ];
      dock.innerHTML = TABS.map(x => `<button type="button" data-mk="${x.k}" aria-label="${x.t}">${VI(x.ic)}<span>${x.t}</span></button>`).join('');
      dock.addEventListener('click', e => { const b = e.target.closest('[data-mk]'); if (b) abrirSheet(b.dataset.mk); });

      bg = D.createElement('div'); bg.id = 'vgm-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
      sh = D.createElement('div'); sh.id = 'vgm-sheet';
      sh.innerHTML = '<div class="vgm-grip" aria-hidden="true"></div><div class="vgm-hd"><h3></h3><button type="button" class="vgm-x" aria-label="Fechar">' + VI('x') + '</button></div><div class="vgm-body"></div>';
      shTit = sh.querySelector('h3'); shBody = sh.querySelector('.vgm-body');
      bg.appendChild(sh);
      bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('.vgm-x')) fecharSheet(); });

      /* puxar a alça/cabeçalho do bottom sheet para baixo fecha suavemente */
      let ty0 = null;
      const hd = sh.querySelector('.vgm-hd'), gr = sh.querySelector('.vgm-grip');
      [hd, gr].forEach(el => {
        el.addEventListener('touchstart', e => { ty0 = e.touches[0].clientY; }, { passive: true });
        el.addEventListener('touchend', e => { if (ty0 != null && e.changedTouches[0].clientY - ty0 > 55) fecharSheet(); ty0 = null; }, { passive: true });
      });

      shBody.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.mGo) { fecharSheet(); A.ir(b.dataset.mGo); return; }
        if (b.dataset.mAula) { fecharSheet(); abreAula(b.dataset.mAula); return; }
        if (b.dataset.mStd) { fecharSheet(); acionarStd(b.dataset.mStd); return; }
        if (b.dataset.mBusca) {
          const inp = shBody.querySelector('.vgm-in'), q = inp ? inp.value.trim() : '';
          fecharSheet(); A.ir(b.dataset.mBusca); if (q) grifa(q, b.dataset.mBusca); return;
        }
        const ac = b.dataset.mAct; if (!ac) return;
        if (ac === 'tema') { alternaTema(); return; }
        if (ac === 'f-') { mudaFonte(-5); return; }
        if (ac === 'f+') { mudaFonte(5); return; }
        fecharSheet();
        if (ac === 'val' && window.VGValores) VGValores.abrir();
        else if (ac === 'reta' && window.VGRetaFinal) VGRetaFinal.abrir();
        else if (ac === 'conc' && window.VGConc && VGConc.abrir) VGConc.abrir();
        else if (ac === 'pomo' && window.VGPomo) {
          if (VGPomo.ligado()) { const c = D.getElementById('vg-pomo-chama'); if (c) c.click(); else VGPomo.desligar(); }
          else VGPomo.ligar();
        }
        else if (ac === 'pers') { const fx = D.getElementById('vidro-fx'); if (fx) fx.click(); }
      });

      D.body.append(dock, bg);
      pintarDock();
      D.addEventListener('vg-verif-pronto', pintarDock);
      addEventListener('keydown', e => { if (e.key === 'Escape' && abaAtiva) fecharSheet(); });
      addEventListener('hashchange', () => { if (dock) dock.classList.remove('hide'); });

      /* auto-hide suave ao rolar para baixo durante a leitura */
      const lastMap = new WeakMap();
      let scRaf = 0, scTarget = null;
      const checarScroll = () => {
        scRaf = 0;
        if (!dock || !html.classList.contains('vgm-on') || abaAtiva) return;
        const el = scTarget || (D.scrollingElement || D.documentElement);
        const st = el.scrollTop != null ? el.scrollTop : scrollY;
        const max = (el.scrollHeight || 0) - (el.clientHeight || innerHeight);
        const prev = lastMap.get(el); lastMap.set(el, st);
        if (prev == null || max < 180) { dock.classList.remove('hide'); return; }
        const dy = st - prev;
        if (st <= 80 || st >= max - 60 || dy < -8) dock.classList.remove('hide');
        else if (dy > 12 && st > 120) dock.classList.add('hide');
      };
      addEventListener('scroll', e => {
        if (!html.classList.contains('vgm-on') || abaAtiva) return;
        const t = e && e.target;
        if (t && t.nodeType === 1 && t.closest('#vgm-bg,#vg-lista,#vidro-pers,.vgv-bg,.vgq-ov,.vgfc-ov')) return;
        scTarget = (t && t.nodeType === 1) ? t : (D.scrollingElement || D.documentElement);
        if (!scRaf) scRaf = requestAnimationFrame(checarScroll);
      }, { passive: true, capture: true });
    }

    const sync = () => {
      if (mq.matches) { montarMobile(); if (folha) fechar(); html.classList.add('vgm-on'); pintarDock(); }
      else { html.classList.remove('vgm-on'); fecharSheet(); }
    };
    sync();
    if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync);
  }

  // depois dos scripts do master (a barra lateral e o Foco de estudo já montados)
  const go = window.__vgIndex && window.parent !== window ? () => setTimeout(indexar, 400) : () => { start(); initMobileDock(); };
  if (D.readyState === 'complete') setTimeout(go, 0); else addEventListener('load', () => setTimeout(go, 0));
})();
