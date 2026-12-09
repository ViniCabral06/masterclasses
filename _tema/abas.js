/* Abas flutuantes: navegação unificada de 5 abas (Aulas · Treinar · Revisar · Buscar · Mais).
   - No desktop com Modo Foco ligado: cápsula flutuante em Liquid Glass (arrastável para qualquer borda)
     com popovers flutuantes em Liquid Glass estilo Control Center / Spotlight (sem cobrir a aula inteira).
   - No celular (<= 860 px, automático fora do TH IV): cápsula inferior sólida + Bottom Sheets na zona do polegar.
   Dentro do segmento no Modo Foco: "Anterior · Concluir segmento · Próximo" no início e no fim.
   A barra lateral do master continua no DOM, escondida: é dela que o script lê as aulas e aciona atalhos.
   Cada master tem um adaptador em AD; master sem adaptador (TH IV) continua como sempre. */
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
    concluir: id => { const b = $('#main [data-read="' + id.split('/').pop() + '"]') || $('#main #rd'); if (b) b.click(); },
    pagina: () => { const s = $('#main .section[id]'); if (!s) return null; const h = $('h2', s); return { doc: D, cont: s, topo: h && h.nextElementSibling && h.nextElementSibling.classList.contains('vg-segxy') ? h.nextElementSibling : h, fim: null }; },
    esconde: '#main .navfoot,#main .done-t,#main .cel-fin,#main .cel-finish,#main .done-bar{display:none!important}',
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
      atual: () => { const a = $('.sb-nav .it.active'); return a ? a.dataset.id : (location.hash || '').replace(/^#/, '').replace(/^pane-/, ''); },
      ir: id => { const clean = String(id || '').replace(/^#/, '').replace(/^pane-/, ''); if (window.MC && MC.go) MC.go(clean); },
      feito: id => { const clean = String(id || '').replace(/^#/, '').replace(/^pane-/, ''); const i = $('.sb-nav .it[data-id="' + clean + '"] input'); return !!(i && i.checked); },
      concluir: id => { const clean = String(id || '').replace(/^#/, '').replace(/^pane-/, ''); const b = $('#pane-' + clean + ' .ptop .done-t'); if (b) b.click(); },
      pagina: () => { const p = $('.pane.active'); return p ? { doc: D, cont: p, topo: $('.ptop', p), fim: $('.navfoot', p) } : null; },
      esconde: '.navfoot,.pane .done-t,.pane .cel-fin,.pane .cel-finish,.cel-fin,.cel-finish{display:none!important}',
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
      atual: () => { const a = $('#nav .it.on[data-go]'); return a ? a.dataset.go : (location.hash || '').replace(/^#\/?/, ''); },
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
        id = String(id || '').replace(/^#/, '');
        if (id.startsWith('v:')) { const b = $('#nav .nv[data-v="' + id.slice(2) + '"]'); if (b) b.click(); return; }
        const [m, s] = id.split(':'), b = $('#nav .nv[data-v=mod][data-id="' + m + '"]');
        if (b && !b.classList.contains('on')) b.click();
        const sb = $(s === 'mais' ? '#nav .sub .sb[data-mais]' : '#nav .sub .sb[data-sg="' + s + '"]'); if (sb && !sb.classList.contains('on')) sb.click();
      },
      feito: id => !!((AD.port.ls().done || {})[id]),
      concluir: id => { const b = $('#tb .cbtn[data-done="' + id + '"]'); if (b) b.click(); },
      pagina: () => { const tb = $('#tb'); if (!tb || !$('.cbtn[data-done]', tb)) return null; const p = $('.paper', tb); return { doc: D, cont: tb, topo: p ? p.previousElementSibling : null, antes: p, fim: $('.navfoot', tb) }; },
      esconde: '#tb>.steps2,#tb>.navfoot,#tb .done{display:none!important}',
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
        const s = AD.pato.atual().split('/')[1], p = (s && d.getElementById(s)) || d.getElementById('content');
        if (!p || !$('.done-t', p)) return null;
        const h = $('h1, h2.seg-title', p), x = h && h.nextElementSibling;
        return { doc: d, cont: p, topo: x && x.classList.contains('vg-segxy') ? x : h, fim: null };
      },
      esconde: '.done-t,.cel-fin,.cel-finish,.navfoot,.segnav,.pane-nav,.nav-btns{display:none!important}',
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
  font:500 14px/1 var(--vga-font,var(--vg-text,var(--sans,system-ui,sans-serif)));letter-spacing:-.005em;white-space:nowrap;color:var(--vga-ink,inherit);-webkit-tap-highlight-color:transparent;
  background:var(--vg-pill-bg,linear-gradient(180deg,color-mix(in srgb,currentColor 9%,transparent),color-mix(in srgb,currentColor 4%,transparent)));
  border:1px solid var(--vg-pill-bd,var(--vga-line,color-mix(in srgb,currentColor 15%,transparent)));
  box-shadow:var(--vg-pill-sh,var(--vga-btn-sh,0 1px 2px rgba(0,0,0,.08),0 6px 18px rgba(0,0,0,.1)));
  transition:color .2s ease,background .18s ease,border-color .18s ease,box-shadow .18s ease,transform .15s cubic-bezier(.22,.61,.36,1),filter .15s ease}
.vga-seg button svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
.vga-seg button .fl{fill:currentColor;fill-opacity:0;transition:fill-opacity .2s ease}
.vga-seg button:hover{background:var(--vg-pill-bgh,var(--vga-card2));box-shadow:var(--vg-pill-shh,var(--vga-btn-sh));transform:translateY(-1px)}
.vga-seg button:active{transform:scale(.96)}
.vga-seg button:focus-visible{outline:2px solid var(--vb-brand,var(--vg-acc,#5f7c4c));outline-offset:2px}
.vga-seg .nx{background:var(--vg-pill-pri,var(--vb-brand,#5f7c4c));border-color:transparent;color:var(--vb-on-brand,#fff);font-weight:600;box-shadow:var(--vg-pill-pri-sh,var(--vga-btn-sh))}
.vga-seg .nx:hover{background:var(--vg-pill-pri,var(--vb-brand,#5f7c4c));color:var(--vb-on-brand,#fff);filter:brightness(1.06);transform:translateY(-1px)}
.vga-seg .nx .fl{fill-opacity:.22}
.vga-seg .dn.on{background:var(--vg-pill-ok,rgba(48,164,108,.16));border-color:var(--vg-pill-ok-bd,rgba(48,164,108,.48));color:var(--vg-pill-ok-ink,#30b350);font-weight:600;box-shadow:var(--vg-pill-ok-sh,var(--vga-btn-sh))}
.vga-seg .dn.on:hover{background:var(--vg-pill-ok,rgba(48,164,108,.2));filter:brightness(1.04)}
.vga-seg .dn.on .fl{fill-opacity:.22}
.vga-seg span{flex:0 0 auto;min-width:1px}
@media (hover:none){.vga-seg button:hover{color:var(--vga-ink2,inherit)}}
@media (max-width:480px){.vga-seg{gap:8px}.vga-seg button{height:44px;padding:0 14px;border-radius:999px;font-size:13.5px}.vga-seg .pv{width:44px;padding:0}.vga-seg .pv .lb{display:none}}`;
  /* ---------- CSS compartilhado entre popovers Liquid Glass (Modo Foco PC) e Bottom Sheets (celular) ---------- */
  function injetaCssCompartilhado() {
    if (D.getElementById('vg-nav-shared-css')) return;
    const s = D.createElement('style'); s.id = 'vg-nav-shared-css';
    s.textContent = `
.vgm-sec{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--vb-ink-3,#6e6e73);margin:14px 4px 8px}
.vgm-sec:first-child{margin-top:2px}
.vgm-row{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:10px 14px;margin:0 0 7px;
  border-radius:16px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);color:inherit;cursor:pointer;text-decoration:none;
  transition:transform .14s,border-color .15s,background-color .15s;-webkit-tap-highlight-color:transparent}
.vgm-row:hover{background:color-mix(in srgb,var(--vb-ink,#1d1d1f) 7%,var(--vb-bg-soft,#f5f5f7))}
.vgm-row:active{transform:scale(.985)}
.vgm-row:focus-visible{outline:2px solid var(--vb-brand,#5f7c4c);outline-offset:1px}
.vgm-row.at{border-color:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 48%,var(--vb-line));background:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 10%,var(--vb-bg-soft))}
.vgm-row.ok{border-color:color-mix(in srgb,#2f9e44 45%,var(--vb-line))}
.vgm-row.dest{border-color:color-mix(in srgb,var(--vb-brand,#5f7c4c) 42%,var(--vb-line));background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 9%,var(--vb-bg-soft))}
.vgm-row .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);color:var(--vb-ink-2,#515154)}
.vgm-row .ic .vg-i{width:18px;height:18px;vertical-align:0}
.vgm-row .n{width:26px;text-align:center;font:700 14.5px/1 var(--vb-fonte,sans-serif);color:var(--vb-ink-3,#6e6e73);font-variant-numeric:tabular-nums;flex:none}
.vgm-row .tx{flex:1;min-width:0}
.vgm-row .tx b{display:block;font:600 14px/1.3 var(--vb-fonte,sans-serif);color:var(--vb-ink,#1d1d1f)}
.vgm-row .tx small{display:block;margin-top:2px;font-size:12px;color:var(--vb-ink-3,#6e6e73);line-height:1.35}
.vgm-row .rt{flex:none;font:600 12.5px/1 var(--vb-fonte,sans-serif);color:var(--vb-ink-3,#6e6e73);font-variant-numeric:tabular-nums;display:inline-flex;align-items:center;gap:4px}
.vgm-row .rt .vg-i{width:16px;height:16px;vertical-align:0;opacity:.6}
.vgm-row .bd{padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 16%,transparent);color:var(--vb-brand,#5f7c4c);font:700 11.5px/1.2 var(--vb-fonte,sans-serif);font-variant-numeric:tabular-nums}
.vgm-row .rt.ok{color:#2f9e44}
.vgm-segbox{background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);border-radius:18px;padding:10px 10px 6px;margin:0 0 12px}
.vgm-segbox .vgm-row{background:var(--vb-surface,#fff);min-height:42px;padding:8px 12px;border-radius:12px}
.vgm-chips{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 4px}
.vgm-chip{all:unset;box-sizing:border-box;flex:1 1 130px;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;padding:0 12px;border-radius:999px;
  background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);color:var(--vb-ink,#1d1d1f);font:600 12.5px/1 var(--vb-fonte,sans-serif);cursor:pointer;transition:background-color .14s,border-color .14s,transform .14s}
.vgm-chip:hover{border-color:color-mix(in srgb,var(--vb-brand,#5f7c4c) 45%,var(--vb-line))}
.vgm-chip:active{transform:scale(.97)}
.vgm-chip .vg-i{width:15px;height:15px;vertical-align:0;color:var(--vb-brand,#5f7c4c)}
.vgm-partes{display:flex;gap:4px;padding:3px;border-radius:999px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);margin:0 0 12px}
.vgm-partes a{flex:1;text-align:center;padding:8px 6px;border-radius:999px;font:600 13px/1.1 var(--vb-fonte,sans-serif);color:var(--vb-ink-2,#515154);text-decoration:none}
.vgm-partes a[aria-current="page"]{background:var(--vb-surface,#fff);color:var(--vb-ink,#1d1d1f);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.vgm-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}
.vgm-qcard{padding:10px 11px;border-radius:16px;background:var(--vb-bg-soft,#f5f5f7);border:1px solid var(--vb-line,#e3e3e6);display:flex;flex-direction:column;gap:7px}
.vgm-qcard small{font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--vb-ink-3,#6e6e73)}
.vgm-qbtn{all:unset;box-sizing:border-box;height:36px;padding:0 10px;border-radius:999px;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);
  display:flex;align-items:center;justify-content:center;gap:7px;font:600 13px/1 var(--vb-fonte,sans-serif);cursor:pointer;transition:transform .14s,border-color .14s}
.vgm-qbtn:active{transform:scale(.97)}
.vgm-qbtn .vg-i{width:16px;height:16px;vertical-align:0}
.vgm-fs{display:grid;grid-template-columns:34px 1fr 34px;gap:5px;align-items:center}
.vgm-fs button{all:unset;box-sizing:border-box;height:36px;border-radius:999px;background:var(--vb-surface,#fff);border:1px solid var(--vb-line,#e3e3e6);
  display:grid;place-items:center;font:700 13.5px/1 var(--vb-fonte,sans-serif);cursor:pointer;transition:transform .14s}
.vgm-fs button:active{transform:scale(.95)}
.vgm-fs span{text-align:center;font:600 12.5px/1 var(--vb-fonte,sans-serif);font-variant-numeric:tabular-nums}
.vgm-st{font-size:12px;color:var(--vb-ink-3,#6e6e73);margin:8px 4px 10px}
`;
    D.head.appendChild(s);
  }

  const st = D.createElement('style'); st.id = 'vg-abas-css';
  st.textContent = `
/* ---- cores e fonte do modo foco (liquid glass desenhado) ---- */
html.vga-on{--vga-font:var(--vb-fonte,var(--vg-text,"Instrument Sans"),system-ui,sans-serif);
  --vga-bg:#121413;--vga-card:#1c1f1d;--vga-card2:#262a28;--vga-line:rgba(255,255,255,.14);--vga-ink:#eceeec;--vga-ink2:#b5bbb6;
  --vga-bar:rgba(24,27,26,.64);--vga-pop:rgba(24,27,26,.82);--vga-solid:#1c1f1d;
  --vga-rim:linear-gradient(135deg,rgba(255,255,255,.44) 0%,rgba(255,255,255,.14) 26%,rgba(255,255,255,.03) 54%,rgba(255,255,255,.22) 100%);
  --vga-sh:inset 0 1px 0 rgba(255,255,255,.24),inset 1px 0 0 rgba(255,255,255,.12),inset 0 -1px 0 rgba(0,0,0,.38),0 14px 36px -10px rgba(0,0,0,.62),0 2px 6px rgba(0,0,0,.32);
  --vga-pill-bg:color-mix(in srgb,var(--vb-brand,var(--vg-acc,#8fb877)) 20%,rgba(255,255,255,.07));
  --vga-pill-sh:inset 0 1px 0 rgba(255,255,255,.18),0 1px 3px rgba(0,0,0,.28);
  --vga-btn-sh:inset 0 1px 0 rgba(255,255,255,.1),0 2px 8px rgba(0,0,0,.24);
  --vga-on:var(--vb-brand,var(--vg-acc,#8fb877))}
html.vga-on[data-theme=light]{--vga-bg:#f5f5f7;--vga-card:#fff;--vga-card2:#ececf0;--vga-line:rgba(15,20,25,.11);--vga-ink:#1d1d1f;--vga-ink2:#515154;
  --vga-bar:rgba(255,255,255,.68);--vga-pop:rgba(255,255,255,.84);--vga-solid:#fff;
  --vga-rim:linear-gradient(135deg,rgba(255,255,255,.96) 0%,rgba(255,255,255,.46) 28%,rgba(15,20,25,.08) 54%,rgba(255,255,255,.52) 100%);
  --vga-sh:inset 0 1px 0 rgba(255,255,255,.94),inset 1px 0 0 rgba(255,255,255,.48),inset 0 -1px 0 rgba(15,20,25,.06),0 12px 34px -10px rgba(15,20,25,.18),0 2px 6px rgba(15,20,25,.06);
  --vga-pill-bg:color-mix(in srgb,var(--vb-brand,var(--vg-acc,#5f7c4c)) 13%,rgba(255,255,255,.52));
  --vga-pill-sh:inset 0 1px 0 rgba(255,255,255,.85),0 1px 4px rgba(15,20,25,.08);
  --vga-btn-sh:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(15,20,25,.05),0 6px 16px -8px rgba(15,20,25,.14);
  --vga-on:var(--vb-brand-hover,var(--vb-brand,var(--vg-acc,#4e683d)))}
:root{--vga-h:62px;--vga-gap:14px}

/* ---- barra de abas (cápsula de liquid glass, 5 abas unificadas com o celular) ---- */
#vg-abas{position:fixed;left:50%;bottom:calc(var(--vga-gap) + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:610;
  width:min(460px,calc(100vw - 24px));height:var(--vga-h);padding:5px;box-sizing:border-box;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;
  border-radius:999px;background:var(--vga-bar);background-image:radial-gradient(150px circle at var(--lq-x,50%) var(--lq-y,50%),rgba(255,255,255,.24),transparent 72%);-webkit-backdrop-filter:saturate(195%) blur(22px);backdrop-filter:saturate(195%) blur(22px);
  border:0;box-shadow:var(--vga-sh);font-family:var(--vga-font);touch-action:none;user-select:none;-webkit-user-select:none}
html.vga-on:not([data-theme=light]) #vg-abas{background-image:radial-gradient(150px circle at var(--lq-x,50%) var(--lq-y,50%),rgba(255,255,255,.14),transparent 72%)}
#vg-abas button{all:unset;box-sizing:border-box;position:relative;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;
  border-radius:999px;color:var(--vga-ink2);font:500 11px/1 var(--vga-font);letter-spacing:.005em;-webkit-tap-highlight-color:transparent;
  transition:color .2s ease,background-color .2s ease,box-shadow .22s ease,transform .24s var(--vb-mola,cubic-bezier(.34,1.56,.64,1))}
#vg-abas button .vg-i{width:21px;height:21px;flex:none;stroke-width:1.75;vertical-align:0}
#vg-abas button .t{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vg-abas button:hover{color:var(--vga-ink);background:color-mix(in srgb,var(--vga-ink) 6%,transparent)}
#vg-abas button:active{transform:scale(.94)}
#vg-abas button:focus-visible{outline:2px solid var(--vga-on);outline-offset:-2px}
#vg-abas button.on{color:var(--vga-on);font-weight:600;background:var(--vga-pill-bg);box-shadow:var(--vga-pill-sh)}
#vg-abas button.on .vg-i{stroke-width:2}
#vg-abas button .vga-bd{position:absolute;top:5px;right:calc(50% - 18px);min-width:16px;height:16px;padding:0 4px;border-radius:999px;
  background:var(--vb-brand,#5f7c4c);color:var(--vb-on-brand,#fff);font:700 9.5px/16px var(--vga-font);text-align:center;font-variant-numeric:tabular-nums}
#vg-abas.arrasta{cursor:grabbing;opacity:.92;box-shadow:0 22px 60px rgba(0,0,0,.45),0 0 0 2px color-mix(in srgb,var(--vb-brand,var(--vg-acc,#5f7c4c)) 55%,transparent)}
#vg-abas.arrasta button{pointer-events:none}
html.vidro-leve #vg-abas,html.vidro-leve :is(#vg-pop,#vg-ajustes,#vg-busca,#vg-segs,#vg-ctx),html.vidro-leve #vg-canto>*{background:var(--vga-solid)!important}
html.vga-on:not(.vidro-leve) :is(#vg-abas,#vg-pop)::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:2;
  background:var(--vga-rim);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
/* Scroll Edge Effect (soft) na base da tela atrás da barra flutuante de abas */
html.vga-on:not([data-vga-lado=t]):not([data-vga-lado=l]):not([data-vga-lado=r]):not(.vidro-leve) body::after{
  content:"";position:fixed;left:0;right:0;bottom:0;height:82px;pointer-events:none;z-index:605;
  background:linear-gradient(0deg,color-mix(in srgb,var(--vga-bg) 82%,transparent) 0%,transparent 100%)}
/* Popovers brotando da barra conforme o lado encaixado */
#vg-pop,#vg-ajustes{transform-origin:bottom center}
html[data-vga-lado=t] :is(#vg-pop,#vg-ajustes){transform-origin:top center}
html[data-vga-lado=l] :is(#vg-pop,#vg-ajustes){transform-origin:left center}
html[data-vga-lado=r] :is(#vg-pop,#vg-ajustes){transform-origin:right center}
/* Concentricidade + zero glass-on-glass dentro dos popovers */
#vg-pop :is(.vgm-row,.vgm-segbox,.vgm-partes,.vgm-qcard){border-radius:14px}
#vg-ajustes :is(.vgm-row,.vgm-segbox,.vgm-partes,.vgm-qcard){border-radius:12px}
:is(#vg-abas,#vg-pop,#vg-ajustes) button{-webkit-backdrop-filter:none;backdrop-filter:none}
@media (prefers-reduced-transparency:reduce){
  #vg-abas,#vg-pop,#vg-ajustes,#vg-busca,#vg-segs,#vg-ctx,#vg-canto>*{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:var(--vga-solid)!important}
  html.vga-on :is(#vg-abas,#vg-pop)::after,html.vga-on body::after{display:none!important}}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){#vg-abas,#vg-pop,#vg-ajustes,#vg-busca,#vg-segs,#vg-ctx,#vg-canto>*{background:var(--vga-solid)!important}}
/* barra encaixada: embaixo (padrão), em cima ou nas laterais (vertical) */
html[data-vga-lado=t] #vg-abas{bottom:auto;top:var(--vga-gap)}
html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas{left:auto;right:auto;bottom:auto;top:50%;transform:translateY(-50%);width:74px;height:auto;max-height:calc(100dvh - 20px);border-radius:30px;grid-template-columns:minmax(0,1fr)!important;grid-auto-rows:58px}
html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas button{border-radius:20px}
html:is([data-vga-lado=l],[data-vga-lado=r]) #vg-abas button .vga-bd{right:10px;top:6px}
html[data-vga-lado=l] #vg-abas{left:var(--vga-gap)}
html[data-vga-lado=r] #vg-abas{right:var(--vga-gap)}
@media (min-width:861px){html[data-vga-lado=t].vga-on :is(.main,#main,#view,main){padding-top:calc(var(--vga-h) + 24px)!important}
html[data-vga-lado=l].vga-on :is(.main,#main,#view,main){padding-left:108px!important}
html[data-vga-lado=r].vga-on :is(.main,#main,#view,main){padding-right:108px!important}}
@media (hover:none){#vg-abas button:hover{background:none;color:var(--vga-ink2)}#vg-abas button.on:hover{color:var(--vga-on)}}

/* ---- aviso rápido ---- */
#vg-abas-aviso{position:fixed;left:50%;bottom:calc(var(--vga-h) + var(--vga-gap) + 16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%) translateY(8px);z-index:612;
  padding:11px 18px;border-radius:999px;background:var(--vga-ink,#1d1d1f);color:var(--vga-bg,#fff);font:500 14px/1.2 var(--vga-font,system-ui,sans-serif);letter-spacing:-.01em;
  box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s ease,transform .25s cubic-bezier(.2,.8,.2,1);white-space:nowrap}
#vg-abas-aviso.on{opacity:1;transform:translateX(-50%)}

/* modo direto ao ponto: sem barra lateral, fundo 3D, lâmpada, Foco de estudo na lateral nem enfeites */
html.vga-on body{background:var(--ground,var(--vg-ground,#0b0d10))!important}
html.vga-on :is(#vidro-bg,#vidro-home,#vidro-lamp,#vidro-flash,#vidro-heart,.vg-credito,.vgf-panel,.vidro-inicio){display:none!important}
${A.css}
html.vga-on :is(.app,#app,.layout,.shell,body){grid-template-columns:minmax(0,1fr)!important}
html.vga-on :is(.main,#main,#view,main){margin-left:0!important;padding-bottom:calc(var(--vga-h) + 64px)!important}
html.vga-on #vidro-fx{display:none!important}
html.vga-on:not(.vgm-on) #vidro-pers .vp-sec:has(#vp-ninja){display:none}
html.vga-on #vidro-pers{bottom:calc(var(--vga-h) + var(--vga-gap) + 60px)!important;max-height:calc(100dvh - var(--vga-h) - 96px)!important}
html.vga-on body{padding-top:56px!important}
${A.esconde}
${CSS_SEG}

/* ---- popovers flutuantes em liquid glass (Aulas · Treinar · Revisar · Buscar · Mais) ---- */
#vg-pop{position:fixed;z-index:611;width:min(420px,calc(100vw - 24px));max-height:min(580px,calc(100dvh - var(--vga-h) - 64px));
  display:flex;flex-direction:column;box-sizing:border-box;border-radius:24px;overflow:hidden;
  background:var(--vga-pop);-webkit-backdrop-filter:saturate(190%) blur(24px);backdrop-filter:saturate(190%) blur(24px);
  border:0;box-shadow:var(--vga-sh);color:var(--vga-ink);font-family:var(--vga-font);
  opacity:0;visibility:hidden;transform:translateY(10px) scale(.94);transition:opacity .18s ease,transform .28s var(--vb-mola,cubic-bezier(.34,1.56,.64,1)),visibility 0s linear .24s}
#vg-pop.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-pop[data-aba="aulas"]{width:min(456px,calc(100vw - 24px))}
#vg-pop[data-aba="treinar"],#vg-pop[data-aba="revisar"]{width:min(392px,calc(100vw - 24px))}
#vg-pop .vgp-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px 11px;border-bottom:1px solid var(--vga-line);flex:none}
#vg-pop .vgp-hd h3{margin:0;font:650 17px/1.15 var(--vga-font);letter-spacing:-.02em}
#vg-pop .vgp-x{all:unset;box-sizing:border-box;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:color-mix(in srgb,var(--vga-ink) 7%,transparent);color:var(--vga-ink2);transition:background-color .14s,transform .14s}
#vg-pop .vgp-x:hover{background:color-mix(in srgb,var(--vga-ink) 13%,transparent);color:var(--vga-ink)}
#vg-pop .vgp-x:active{transform:scale(.93)}
#vg-pop .vgp-x .vg-i{width:15px;height:15px;vertical-align:0}
#vg-pop .vgp-body{flex:1 1 auto;overflow-y:auto;padding:10px 14px 14px}
/* superfícies translúcidas delicadas dentro dos popovers de vidro líquido */
:is(#vg-pop,#vg-ajustes) .vgm-row{background:color-mix(in srgb,var(--vga-ink) 5%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 9%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-row:hover{background:color-mix(in srgb,var(--vga-ink) 10%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-row.at{background:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 15%,transparent);border-color:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 48%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-row.dest{background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 14%,transparent);border-color:color-mix(in srgb,var(--vb-brand,#5f7c4c) 44%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-row .ic{background:color-mix(in srgb,var(--vga-card) 72%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 10%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-segbox{background:color-mix(in srgb,var(--vga-ink) 4%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 9%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-segbox .vgm-row{background:color-mix(in srgb,var(--vga-card) 68%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-segbox .vgm-row:hover{background:color-mix(in srgb,var(--vga-card) 92%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-chip{background:color-mix(in srgb,var(--vga-card) 72%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 11%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-partes,:is(#vg-pop,#vg-ajustes) .vgm-qcard{background:color-mix(in srgb,var(--vga-ink) 5%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 10%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-qbtn,:is(#vg-pop,#vg-ajustes) .vgm-fs button{background:color-mix(in srgb,var(--vga-card) 78%,transparent);border-color:color-mix(in srgb,var(--vga-ink) 11%,transparent)}
:is(#vg-pop,#vg-ajustes) .vgm-qbtn:hover,:is(#vg-pop,#vg-ajustes) .vgm-fs button:hover{background:var(--vga-card)}

/* ---- Mais (#vg-ajustes, estilo Control Center + VGFocoHost) ---- */
#vg-ajustes{position:fixed;z-index:611;width:min(356px,calc(100vw - 24px));max-height:min(620px,calc(100dvh - var(--vga-h) - 64px));overflow-y:auto;padding:12px;box-sizing:border-box;border-radius:24px;
  background:var(--vga-pop);-webkit-backdrop-filter:saturate(190%) blur(24px);backdrop-filter:saturate(190%) blur(24px);
  border:0;box-shadow:var(--vga-sh);color:var(--vga-ink);font-family:var(--vga-font);
  opacity:0;visibility:hidden;transform:translateY(10px) scale(.94);transition:opacity .18s ease,transform .28s var(--vb-mola,cubic-bezier(.34,1.56,.64,1)),visibility 0s linear .24s}
#vg-ajustes.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-ajustes .vgp-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 4px 10px;margin-bottom:10px;border-bottom:1px solid var(--vga-line)}
#vg-ajustes .vgp-hd h3{margin:0;font:650 16.5px/1.15 var(--vga-font);letter-spacing:-.02em}
#vg-ajustes .vgp-x{all:unset;box-sizing:border-box;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;cursor:pointer;
  background:color-mix(in srgb,var(--vga-ink) 7%,transparent);color:var(--vga-ink2)}
#vg-ajustes .vgp-x:hover{background:color-mix(in srgb,var(--vga-ink) 13%,transparent);color:var(--vga-ink)}
#vg-ajustes .vgp-x .vg-i{width:14px;height:14px;vertical-align:0}
#vg-ajustes .vga-pos{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:3px;border-radius:999px;background:color-mix(in srgb,var(--vga-ink) 6%,transparent);border:1px solid var(--vga-line);margin:0 0 10px}
#vg-ajustes .vga-pos button{all:unset;box-sizing:border-box;height:30px;border-radius:999px;text-align:center;font:600 12px/30px var(--vga-font);color:var(--vga-ink2);cursor:pointer;transition:background-color .15s,color .15s,box-shadow .15s}
#vg-ajustes .vga-pos button:hover{color:var(--vga-ink)}
#vg-ajustes .vga-pos button[aria-pressed="true"]{background:var(--vga-card);color:var(--vga-ink);box-shadow:0 1px 3px rgba(0,0,0,.16)}
html.vga-on #vg-ajustes .vgf-panel{display:block!important;margin:4px 0 0}
#vg-ajustes .vgf-panel :is(.vgr-foco-bt,.vgv-foco-bt,.vgc-bt){display:none!important}
#vg-ajustes .vga-aj{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border-radius:12px;font-size:13.5px;font-weight:500;transition:background-color .14s}
#vg-ajustes .vga-aj:hover,#vg-ajustes .vga-aj:focus-visible{background:color-mix(in srgb,var(--vga-ink) 9%,transparent)}
#vg-ajustes .vga-aj small{display:block;font-size:11.5px;font-weight:400;color:var(--vga-ink2);opacity:.85}
#vg-ajustes .vga-aj .tx{flex:1;min-width:0}
#vg-ajustes .vga-aj .vga-ic{width:19px;height:19px;flex:none;opacity:.85}
#vg-ajustes .vga-sw{flex:none;width:38px;height:22px;border-radius:999px;background:var(--vb-brand,#5f7c4c);position:relative;transition:background-color .16s}
#vg-ajustes .vga-sw::after{content:"";position:absolute;top:3px;right:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .16s,right .16s}
#vg-ajustes .vga-aj.off .vga-sw{background:rgba(127,127,127,.4)}
#vg-ajustes .vga-aj.off .vga-sw::after{right:auto;left:3px}
#vg-ajustes hr{border:0;border-top:1px solid var(--vga-line);margin:8px 2px 10px}

/* ---- Buscar (#vg-busca, estilo Spotlight) ---- */
#vg-busca{position:fixed;z-index:611;width:min(540px,calc(100vw - 24px));max-height:min(600px,calc(100dvh - var(--vga-h) - 64px));display:flex;flex-direction:column;box-sizing:border-box;padding:12px;border-radius:24px;
  background:var(--vga-pop);-webkit-backdrop-filter:saturate(190%) blur(24px);backdrop-filter:saturate(190%) blur(24px);
  border:0;box-shadow:var(--vga-sh);color:var(--vga-ink);font-family:var(--vga-font);
  opacity:0;visibility:hidden;transform:translateY(10px) scale(.94);transition:opacity .18s ease,transform .28s var(--vb-mola,cubic-bezier(.34,1.56,.64,1)),visibility 0s linear .24s}
#vg-busca.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-busca .vgb-top{display:flex;align-items:center;gap:8px;padding:0 12px;height:44px;border-radius:999px;
  background:color-mix(in srgb,var(--vga-ink) 7%,transparent);box-shadow:inset 0 0 0 1px var(--vga-line)}
#vg-busca .vgb-top:focus-within{box-shadow:inset 0 0 0 2px var(--vb-brand,#5f7c4c)}
#vg-busca .vgb-top .vg-i{width:17px;height:17px;flex:none;color:var(--vga-ink2);vertical-align:0}
#vg-busca input{all:unset;box-sizing:border-box;flex:1;min-width:0;height:100%;font-size:15px;color:var(--vga-ink)}
#vg-busca kbd{flex:none;padding:3px 7px;border-radius:7px;font:600 11px/1 var(--vga-font);color:var(--vga-ink2);background:color-mix(in srgb,var(--vga-ink) 8%,transparent);border:1px solid var(--vga-line)}
#vg-busca .st{margin:8px 6px 6px;font-size:12px;color:var(--vga-ink2)}
#vg-busca .rs{overflow-y:auto;min-height:0}
#vg-busca .r{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;padding:10px 12px;border-radius:12px;transition:background-color .12s}
#vg-busca .r:hover,#vg-busca .r.sel,#vg-busca .r:focus-visible{background:color-mix(in srgb,var(--vga-ink) 10%,transparent)}
#vg-busca .r small{display:block;font-size:11.5px;color:var(--vga-ink2);margin-bottom:2px}
#vg-busca .r b{display:block;font-size:14px;font-weight:600}
#vg-busca .r p{margin:4px 0 0;font-size:12.5px;line-height:1.45;color:var(--vga-ink2)}
#vg-busca mark{background:var(--vb-brand-soft,#e8f0e2);color:inherit;border-radius:3px;padding:0 2px}

/* ---- hover rápido em "Aulas": segmentos + Mais cai + Arena da aula aberta ---- */
#vg-segs{position:fixed;z-index:611;bottom:calc(var(--vga-h) + var(--vga-gap) + 8px);width:min(360px,calc(100vw - 24px));max-height:min(460px,calc(100dvh - var(--vga-h) - 64px));overflow-y:auto;
  padding:8px;box-sizing:border-box;border-radius:22px;background:var(--vga-pop);-webkit-backdrop-filter:saturate(190%) blur(24px);backdrop-filter:saturate(190%) blur(24px);
  border:1px solid var(--vga-line);box-shadow:var(--vga-sh);font-family:var(--vga-font);color:var(--vga-ink);
  opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .15s ease,transform .15s ease,visibility 0s linear .15s}
#vg-segs.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}
#vg-segs .h{padding:6px 10px 8px;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--vga-ink2)}
#vg-segs button{margin:1px 0;all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border-radius:11px;font-size:13.5px;line-height:1.3}
#vg-segs button:hover,#vg-segs button:focus-visible{background:color-mix(in srgb,var(--vga-ink) 10%,transparent)}
#vg-segs button .n{flex:none;width:20px;text-align:right;font-variant-numeric:tabular-nums;color:var(--vga-ink2)}
#vg-segs button .x{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vg-segs button .c{flex:none;width:16px;color:#3fb950;font-weight:700}
#vg-segs button.ok .n{color:#3fb950}
#vg-segs button.at{background:color-mix(in srgb,var(--vb-mat,var(--vb-brand)) 18%,transparent);font-weight:600}
#vg-segs .vgs-q{display:flex;gap:6px;padding:6px 4px 2px;margin-top:4px;border-top:1px solid var(--vga-line)}
#vg-segs .vgs-q button{flex:1;justify-content:center;gap:6px;padding:7px 8px;border-radius:999px;font:600 12px/1 var(--vga-font);background:color-mix(in srgb,var(--vga-ink) 7%,transparent)}
#vg-segs .vgs-q .vg-i{width:14px;height:14px;vertical-align:0;color:var(--vb-brand,#5f7c4c)}

/* ---- casinha e tela cheia (canto de cima em pílulas de liquid glass) ---- */
#vg-canto{position:fixed;top:12px;left:12px;z-index:615;display:flex;gap:8px}
html[data-vga-lado=t] #vg-canto{top:calc(var(--vga-h) + 22px)}
@media(min-width:861px){html[data-vga-lado=l] #vg-canto{left:98px}}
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
#vg-canto>*[hidden]{display:none}
#vg-canto>*:hover{color:var(--vga-ink)}
#vg-canto>*:active{transform:scale(.94)}
#vg-canto svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
html.vidro-ready body > :is(#vg-canto,#vg-pop,#vg-abas,#vg-segs,#vg-ajustes,#vg-busca,#vg-abas-aviso){animation:none!important}
@media (prefers-reduced-motion:reduce){#vg-pop,#vg-segs,#vg-ajustes,#vg-busca,#vg-abas button,#vg-abas-aviso,.vga-seg button,#vg-ajustes .vga-sw::after{transition:none!important}}
@media print{#vg-abas,#vg-abas-aviso,#vg-pop,#vg-canto,.vga-seg{display:none!important}}
`;

  /* ---------- helpers compartilhados (Modo Foco PC + Dock Mobile) ---------- */
  const ABAS = [
    { k: 'aulas', t: 'Aulas', ic: 'livro', a: 'Aulas e segmentos' },
    { k: 'treinar', t: 'Treinar', ic: 'relogio', a: 'Provas, simulados, flashcards e arena' },
    { k: 'revisar', t: 'Revisar', ic: 'chama', a: 'Revisão, Raio-X, pontos frágeis e notas' },
    { k: 'buscar', t: 'Buscar', ic: 'busca', a: 'Buscar na matéria (Ctrl+K)' },
    { k: 'mais', t: 'Mais', ic: 'engrenagem', a: 'Tema, fonte, posição e ferramentas' },
  ];
  let segsMenu, tSegs = 0, bar, aviso, pop, popTit, popBody, popAba = '', ctxPill, tAviso = 0, cache = [];
  const aulas = () => { try { cache = A.aulas(); } catch (e) { } return cache; };
  const aulaDe = (id, L) => (L || aulas()).find(a => a.segs.some(s => s.id === id) || a.cai === id || a.arena === id);
  function aulaAberta() { const L = aulas(); return aulaDe(A.atual(), L) || L.find(a => a.key === mem.aula) || null; }
  function avulso(tipo) { try { return A.avulsos().filter(x => x.tipo === tipo); } catch (e) { return []; } }

  function hubHref() {
    const sc = D.querySelector('script[src*="_tema/abas.js"]');
    const rel = '../index.html#' + (K === 'to' ? 'p5' : 'p4');
    try { return new URL(rel, sc ? sc.src : location.href).href; } catch (_) { return rel; }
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
    D.querySelectorAll('[data-m-fv]').forEach(sp => { sp.textContent = f + '%'; });
  }
  function alternaTema(apos) {
    const todos = $$('[data-act="theme"],#btnTheme,.themebtn,#themeBtn,#theme');
    const t = todos.find(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || todos[0];
    if (t) {
      const sv = D.startViewTransition, had = 'startViewTransition' in D;
      D.startViewTransition = undefined;
      try { t.click(); } catch (_) {}
      finally { if (had) D.startViewTransition = sv; else delete D.startViewTransition; }
    } else {
      html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
    }
    try { if (html.dataset.theme) localStorage.setItem('vidro-tema', html.dataset.theme); } catch (_) {}
    if (apos) setTimeout(apos, 20);
  }
  function acionarStd(id) {
    const b = D.querySelector('.vg-sb-std [data-vg-std="' + id + '"]');
    if (b) { b.click(); return true; }
    return false;
  }

  function porProva(L) {
    const pv = (LS('vg-foco:' + K) || {}).prova || {}, ix = L.map((a, i) => [a, i]);
    if (!L.some(a => pv[a.key])) return [{ t: null, a: ix }];
    const G = [['p', 'Parcial'], ['s', 'Somativa'], ['ps', 'Pós-somativa']].map(([k, t]) => ({ t, a: ix.filter(([a]) => pv[a.key] === k) }));
    G.push({ t: 'Sem marcação', a: ix.filter(([a]) => !pv[a.key]) });
    return G.filter(g => g.a.length);
  }
  function abreAula(key) {
    const a = aulas().find(x => x.key === key); if (!a) return;
    const alvo = a.segs.find(s => !s.feito) || a.segs[0];
    fecharTudo(); if (alvo) A.ir(alvo.id);
  }

  function htmlAulas() {
    const L = aulas(), au = aulaAberta(), curId = A.atual();
    const sp = $('.sb-partes');
    const partes = sp ? '<nav class="vgm-partes">' + $$('a', sp).map(a =>
      `<a href="${esc(a.getAttribute('href'))}"${a.getAttribute('aria-current') === 'page' ? ' aria-current="page"' : ''}>${esc(a.textContent.trim())}</a>`
    ).join('') + '</nav>' : '';
    const chipsAula = au && (au.cai || au.arena)
      ? '<div class="vgm-chips">'
        + (au.cai ? `<button type="button" class="vgm-chip" data-m-go="${esc(au.cai)}">${VI('chama')}O que mais cai</button>` : '')
        + (au.arena ? `<button type="button" class="vgm-chip" data-m-go="${esc(au.arena)}">${VI('jogo')}Arena da aula</button>` : '')
        + '</div>' : '';
    const segsAtual = (au && au.segs && au.segs.length)
      ? '<div class="vgm-sec">Nesta aula · ' + esc(au.rot ? au.rot + ' · ' + au.nome : au.nome) + '</div><div class="vgm-segbox">'
        + au.segs.map((s, i) =>
          `<button type="button" class="vgm-row${s.freq ? ' ' + s.freq : ''}${s.id === curId ? ' at' : ''}${s.feito ? ' ok' : ''}" data-m-go="${esc(s.id)}">`
          + `<span class="n">${i + 1}</span><span class="tx"><b>${esc(s.titulo)}</b></span>`
          + `<span class="rt${s.feito ? ' ok' : ''}">${s.feito ? VI('check') : VI('seta-dir')}</span></button>`
        ).join('') + chipsAula + '</div>' : '';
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
    return partes + segsAtual + '<div class="vgm-sec">Todas as aulas</div>' + (grupos || '<p class="vgm-st">Nenhuma aula listada nesta tela.</p>');
  }

  function htmlTreinar() {
    const temStd = !!D.querySelector('.vg-sb-std'), au = aulaAberta();
    let h = '';
    if (au && au.arena) {
      h += '<div class="vgm-sec">Nesta aula</div>'
        + `<button type="button" class="vgm-row dest" data-m-go="${esc(au.arena)}"><span class="ic">${VI('jogo')}</span><span class="tx"><b>Arena desta aula</b><small>${esc(au.rot ? au.rot + ' · ' + au.nome : au.nome)}</small></span><span class="rt">${VI('seta-dir')}</span></button>`
        + '<div class="vgm-sec">Matéria completa</div>';
    }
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
    return h || '<p class="vgm-st">Sem itens de treino nesta matéria.</p>';
  }

  function htmlRevisar() {
    const temStd = !!D.querySelector('.vg-sb-std'), nFr = fragCount(), au = aulaAberta();
    let h = '';
    if (au && au.cai) {
      h += '<div class="vgm-sec">Nesta aula</div>'
        + `<button type="button" class="vgm-row dest" data-m-go="${esc(au.cai)}"><span class="ic">${VI('chama')}</span><span class="tx"><b>O que mais cai nesta aula</b><small>${esc(au.rot ? au.rot + ' · ' + au.nome : au.nome)}</small></span><span class="rt">${VI('seta-dir')}</span></button>`
        + '<div class="vgm-sec">Revisão geral</div>';
    }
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
    return h || '<p class="vgm-st">Sem itens de revisão nesta matéria.</p>';
  }

  function avisar(msg) { if (!aviso) return; aviso.textContent = msg; aviso.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => aviso.classList.remove('on'), 2400); }

  function posPop(el, btn, w0) {
    if (!el || !btn || !bar) return;
    const b = btn.getBoundingClientRect(), br = bar.getBoundingClientRect(), w = el.offsetWidth || w0, h = el.offsetHeight || 340, lado = html.dataset.vgaLado || 'b';
    el.style.left = el.style.right = el.style.top = el.style.bottom = 'auto';
    if (lado === 'l' || lado === 'r') {
      if (lado === 'l') el.style.left = (br.right + 10) + 'px'; else el.style.right = (innerWidth - br.left + 10) + 'px';
      el.style.top = Math.max(12, Math.min(innerHeight - h - 12, b.top + b.height / 2 - h / 2)) + 'px';
    } else {
      el.style.left = Math.max(12, Math.min(innerWidth - w - 12, b.left + b.width / 2 - w / 2)) + 'px';
      if (lado === 't') el.style.top = (br.bottom + 10) + 'px'; else el.style.bottom = (innerHeight - br.top + 10) + 'px';
    }
  }

  let aj, bx, pintaExtrasFn = null;
  const ajAberto = () => !!(aj && aj.classList.contains('on'));
  const buscaAberta = () => !!(bx && bx.classList.contains('on'));
  const popAberto = () => !!(pop && pop.classList.contains('on'));

  function fecharPop() { if (!pop || !popAba) return; popAba = ''; pop.classList.remove('on'); pintar(); }
  function fecharTudo() {
    if (segsMenu) segsMenu.classList.remove('on');
    if (pop && popAba) { popAba = ''; pop.classList.remove('on'); }
    if (aj && aj.classList.contains('on')) aj.classList.remove('on');
    if (bx && bx.classList.contains('on')) bx.classList.remove('on');
    pintar();
  }
  function renderPop(qual) {
    if (!pop) return;
    pop.dataset.aba = qual;
    popTit.textContent = qual === 'aulas' ? 'Aulas' : qual === 'treinar' ? 'Treinar' : 'Revisar';
    popBody.innerHTML = qual === 'aulas' ? htmlAulas() : qual === 'treinar' ? htmlTreinar() : htmlRevisar();
    popBody.scrollTop = 0;
  }
  function abrirPop(qual) {
    if (!pop) return;
    if (popAba === qual && popAberto()) { fecharPop(); return; }
    if (segsMenu) segsMenu.classList.remove('on');
    if (aj) aj.classList.remove('on');
    if (bx) bx.classList.remove('on');
    popAba = qual;
    renderPop(qual);
    posPop(pop, bar.querySelector('[data-k="' + qual + '"]'), qual === 'aulas' ? 456 : 392);
    pop.classList.add('on');
    requestAnimationFrame(() => posPop(pop, bar.querySelector('[data-k="' + qual + '"]'), qual === 'aulas' ? 456 : 392));
    pintar();
  }

  function pintar() {
    if (!bar) return;
    const id = A.atual(), na = aulaDe(id);
    const notasIds = avulso('notas').map(x => x.id), revIds = avulso('rev').map(x => x.id);
    const arIds = avulso('arena').map(x => x.id), sims = avulso('sim').map(x => x.id), prats = avulso('pratica').map(x => x.id);
    let pag = 'aulas';
    if (sims.indexOf(id) !== -1 || arIds.indexOf(id) !== -1 || prats.indexOf(id) !== -1 || (na && id === na.arena)) pag = 'treinar';
    else if (notasIds.indexOf(id) !== -1 || revIds.indexOf(id) !== -1 || (na && id === na.cai)) pag = 'revisar';
    const aberto = popAberto() ? popAba : buscaAberta() ? 'buscar' : ajAberto() ? 'mais' : '';
    const on = aberto || pag;
    const nFr = fragCount();
    bar.querySelectorAll('button').forEach(b => {
      const k = b.dataset.k, sel = k === on, exp = k === aberto;
      b.classList.toggle('on', sel);
      b.setAttribute('aria-expanded', String(exp));
      if (!aberto && k === pag) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      if (k === 'revisar') {
        let bd = b.querySelector('.vga-bd');
        if (nFr > 0) {
          if (!bd) { bd = D.createElement('span'); bd.className = 'vga-bd'; b.appendChild(bd); }
          const want = nFr > 99 ? '99+' : String(nFr);
          if (bd.textContent !== want) bd.textContent = want;
        } else if (bd) bd.remove();
      }
    });
    if (ctxPill) {
      const idx = na ? na.segs.findIndex(s => s.id === id) : -1;
      const chave = (na && idx >= 0) ? (idx + 1) + '/' + na.segs.length + '|' + na.segs[idx].titulo : '';
      if (ctxPill.dataset.k !== chave) {
        ctxPill.dataset.k = chave;
        if (chave) {
          ctxPill.innerHTML = '<i aria-hidden="true"></i><b>' + (idx + 1) + '/' + na.segs.length + '</b><span>' + esc(na.segs[idx].titulo) + '</span>';
          ctxPill.title = 'Voltar ao topo · ' + na.segs[idx].titulo;
        } else { ctxPill.classList.remove('on'); }
      }
    }
  }
  D.addEventListener('vgfoco', () => { if (!bar) return; if (popAba && popAberto()) renderPop(popAba); pintar(); });

  function posAj() { posPop(aj, bar.querySelector('[data-k=mais]'), 356); }
  function ajustes(abre) {
    if (!aj) return; abre = abre == null ? !ajAberto() : abre;
    if (abre) {
      if (segsMenu) segsMenu.classList.remove('on');
      if (pop) { popAba = ''; pop.classList.remove('on'); }
      if (bx) bx.classList.remove('on');
      if (pintaExtrasFn) pintaExtrasFn();
      const p = aj.querySelector('.vgf-panel'); if (p) p.open = true;
      posAj();
      requestAnimationFrame(posAj);
    }
    aj.classList.toggle('on', abre); pintar();
  }
  function toque(k) {
    if (k === 'mais') { ajustes(); return; }
    if (k === 'buscar') { busca(); return; }
    abrirPop(k);
  }

  /* ---------- 🔍 Buscar: índice de todo o texto da matéria ----------
     Os masters montam o texto por JavaScript, então o índice é feito numa cópia escondida da própria página
     (srcdoc, sem gravar nada no navegador): ela abre segmento por segmento e manda o texto para cá. */
  const norm = t => { let o = ''; for (const c of t) { const n = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); o += n.length === 1 ? n : (c.toLowerCase()[0] || ' '); } return o; };
  function corpo() {
    if (K === 'pato') { const f = AD.pato.fr(), sg = A.atual().split('/')[1], fd = f && f.contentDocument; return fd ? ((sg && fd.getElementById(sg)) || fd.getElementById('content')) : null; }
    let p = null; try { p = A.pagina(); } catch (e) {}
    return (p && p.cont) || $('.pane.active') || $('#tb') || $('#view .page') || $('#main .section[id]') || $('#main') || $('main');
  }
  const textoDe = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('script,style,.vga-seg,.vg-crumb,.vg-segxy,button').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const nomeAula = a => a.rot ? a.rot + ' · ' + a.nome : a.nome;
  const alvos = () => aulas().flatMap(a => a.segs.map(sg => ({ id: sg.id, titulo: sg.titulo, aula: nomeAula(a) })).concat(a.cai ? [{ id: a.cai, titulo: 'O que mais cai', aula: nomeAula(a) }] : []));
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
  let IDX = null, idxN = 0, idxFr = null, mobBuscaCb = null;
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
        if (Array.isArray(arr) && arr.length && !(K === 'dic' && arr.length <= 1 && alvos().length > 2)) {
          const pmPato = K === 'pato' ? /[?&]parte=(pratica\d+)/i.exec(location.search) : null;
          const partePato = pmPato ? pmPato[1].toLowerCase() : '';
          const filt = K === 'pato'
            ? arr.filter(x => {
                const sid = String(x.id || '').toLowerCase();
                return partePato ? sid.startsWith(partePato + '/') : !/^pratica\d+\//.test(sid);
              })
            : arr;
          filt.forEach(x => IDX.push({ id: x.id, titulo: x.titulo, aula: x.aula, texto: x.texto, n: norm(x.texto) }));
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
  const normId = s => String(s || '').replace(/^#\/?/, '').replace(/^pane-/, '');
  let tRoda = 0;
  function roda() { clearTimeout(tRoda); tRoda = setTimeout(rodaJa, 150); }
  function rodaJa() {
    if (!bx) return;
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
      const j = res.find(r => normId(r.id) === normId(x.id));
      if (j) { j.trecho = trecho; j.n = n; } else res.push({ id: x.id, titulo: x.titulo, aula: x.aula, n, trecho });
    });
    stBusca((res.length ? res.length + (res.length === 1 ? ' segmento' : ' segmentos') : 'Nada encontrado') + lendo);
    rs.innerHTML = res.slice(0, 80).map((r, i) => `<button type="button" class="r${i === 0 ? ' sel' : ''}" data-id="${esc(r.id)}"><small>${esc(r.aula)}${r.n > 1 ? ' · ' + r.n + ' vezes' : ''}</small><b>${esc(r.titulo)}</b>${r.trecho ? '<p>' + r.trecho + '</p>' : ''}</button>`).join('');
  }
  function busca(abre) {
    if (!bx) return; abre = abre == null ? !buscaAberta() : abre;
    if (abre) {
      if (segsMenu) segsMenu.classList.remove('on');
      if (pop) { popAba = ''; pop.classList.remove('on'); }
      if (aj) aj.classList.remove('on');
    }
    bx.classList.toggle('on', abre);
    if (abre) {
      posPop(bx, bar.querySelector('[data-k=buscar]'), 540);
      requestAnimationFrame(() => posPop(bx, bar.querySelector('[data-k=buscar]'), 540));
      criaIndice(); rodaJa();
      setTimeout(() => { const i = bx.querySelector('input'); if (i) { i.focus(); i.select(); } }, 30);
    }
    pintar();
  }
  function grifa(q, id) { // depois de abrir o resultado: marca a palavra no texto e rola até ela
    const nq = norm(q), alvoN = normId(id); let n = 0;
    const tenta = () => {
      if (normId(A.atual()) !== alvoN) return false;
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
      const sig = on ? '1' : '0';
      if (b.dataset.vgDone === sig) return;
      b.dataset.vgDone = sig;
      b.classList.toggle('on', on);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="fl" cx="12" cy="12" r="8.5"/>' + (on ? '<path d="m8.4 12.2 2.4 2.4 4.8-5"/>' : '') + '</svg>' + (on ? 'Segmento concluído' : 'Concluir segmento');
    });
  }

  let tRef = 0;
  function atualiza() {
    if (tRef) return;
    tRef = setTimeout(() => {
      tRef = 0;
      const au = aulaDe(A.atual()); if (au && mem.aula !== au.key) { mem.aula = au.key; salva(); }
      pintar(); navSeg();
      if (popAba && popAberto()) renderPop(popAba);
    }, 40);
  }

  function start() {
    let ligado = false; try { ligado = localStorage.getItem('vidro-modo-foco') === 'true'; } catch (e) {} if (!ligado) return;
    if (!aulas().length) return;
    injetaCssCompartilhado();
    D.head.appendChild(st);
    html.classList.add('vga-on');

    aviso = D.createElement('div'); aviso.id = 'vg-abas-aviso'; aviso.setAttribute('role', 'status');
    { /* canto de cima à esquerda: casinha (volta ao hub) e tela cheia, em pílulas de liquid glass */
      const cn = D.createElement('div'); cn.id = 'vg-canto'; cn.setAttribute('data-nosiglas', '');
      cn.innerHTML = `<a href="${esc(hubHref())}" data-liquido title="Menu principal" aria-label="Menu principal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-6h3v6h5V9.5"/></svg></a><button type="button" data-liquido title="Tela cheia" aria-label="Tela cheia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`;
      const fs = cn.querySelector('button');
      if (!D.documentElement.requestFullscreen) fs.hidden = true;
      fs.addEventListener('click', () => { if (D.fullscreenElement) D.exitFullscreen(); else D.documentElement.requestFullscreen().catch(() => {}); });
      D.addEventListener('fullscreenchange', () => { const on = !!D.fullscreenElement; fs.title = fs.ariaLabel = on ? 'Sair da tela cheia' : 'Tela cheia'; fs.querySelector('path').setAttribute('d', on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'); });
      D.body.appendChild(cn);
    }

    bar = D.createElement('nav'); bar.id = 'vg-abas'; bar.setAttribute('data-liquido', ''); bar.setAttribute('data-nosiglas', ''); bar.setAttribute('aria-label', 'Navegação da masterclass');
    bar.innerHTML = ABAS.map(x => `<button type="button" data-k="${x.k}" title="${x.a}" aria-label="${x.a}" aria-expanded="false">${VI(x.ic)}<span class="t">${x.t}</span></button>`).join('');
    bar.addEventListener('click', e => { if (arrastou) { arrastou = false; return; } const b = e.target.closest('button'); if (b) toque(b.dataset.k); });

    /* barra móvel: arrastar para qualquer borda (ou escolher em Mais > Posição); duplo clique volta para baixo */
    const PK = 'vg-abas-lado';
    let pintaPos = () => {};
    const lado = l => {
      if (l && l !== 'b') html.dataset.vgaLado = l; else delete html.dataset.vgaLado;
      pintaPos();
    };
    { let l0 = null; try { l0 = localStorage.getItem(PK); } catch (e) {} if (/^[tlr]$/.test(l0 || '')) lado(l0); }
    const borda = (x, y) => { const d = { b: innerHeight - y, t: y, l: x, r: innerWidth - x }; return Object.keys(d).reduce((m, k) => d[k] < d[m] ? k : m, 'b'); };
    const volta = () => { lado('b'); try { localStorage.removeItem(PK); } catch (e) {} };
    let arrastou = false, ini = null;
    bar.addEventListener('pointerdown', e => { if (e.button !== 0) return; ini = { x: e.clientX, y: e.clientY, mov: false, id: e.pointerId }; });
    addEventListener('pointermove', e => {
      if (!ini) return;
      if (!ini.mov && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 12) return;
      if (!ini.mov) { ini.mov = true; bar.classList.add('arrasta'); fecharTudo(); try { bar.setPointerCapture(ini.id); } catch (x) {} }
      lado(borda(e.clientX, e.clientY));
    });
    addEventListener('pointerup', () => {
      if (!ini) return;
      if (ini.mov) { arrastou = true; setTimeout(() => { arrastou = false; }, 0); bar.classList.remove('arrasta'); try { localStorage.setItem(PK, html.dataset.vgaLado || 'b'); } catch (x) {} }
      ini = null;
    });
    try { localStorage.removeItem('vg-abas-pos'); } catch (e) {}
    bar.addEventListener('dblclick', e => { e.preventDefault(); volta(); });

    /* popover flutuante unificado (Aulas · Treinar · Revisar) em Liquid Glass */
    pop = D.createElement('div'); pop.id = 'vg-pop'; pop.setAttribute('data-liquido', ''); pop.setAttribute('data-nosiglas', '');
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Navegação');
    pop.innerHTML = '<div class="vgp-hd"><h3></h3><button type="button" class="vgp-x" aria-label="Fechar">' + VI('x') + '</button></div><div class="vgp-body"></div>';
    popTit = pop.querySelector('h3'); popBody = pop.querySelector('.vgp-body');
    pop.querySelector('.vgp-x').addEventListener('click', fecharPop);
    popBody.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mGo) { fecharPop(); A.ir(b.dataset.mGo); return; }
      if (b.dataset.mAula) { abreAula(b.dataset.mAula); return; }
      if (b.dataset.mStd) { fecharPop(); acionarStd(b.dataset.mStd); return; }
    });

    /* hover rápido em Aulas: segmentos + Mais cai + Arena */
    segsMenu = D.createElement('div'); segsMenu.id = 'vg-segs'; segsMenu.setAttribute('data-liquido', ''); segsMenu.setAttribute('data-nosiglas', ''); segsMenu.setAttribute('role', 'menu');

    /* popover Mais (#vg-ajustes, estilo Control Center + VGFocoHost) */
    aj = D.createElement('div'); aj.id = 'vg-ajustes'; aj.setAttribute('data-liquido', ''); aj.setAttribute('data-nosiglas', ''); aj.setAttribute('role', 'dialog'); aj.setAttribute('aria-label', 'Mais e ajustes');
    const ajTop = D.createElement('div'); ajTop.className = 'vga-aj-top';
    ajTop.innerHTML = '<div class="vgp-hd"><h3>Mais e ajustes</h3><button type="button" class="vgp-x" data-aj="fechar" aria-label="Fechar">' + VI('x') + '</button></div>'
      + '<div class="vgm-quick">'
      + '<div class="vgm-qcard"><small>Tema</small><button type="button" class="vgm-qbtn" data-aj="tema">' + VI('sol') + '<span data-aj-tlb>Claro</span></button></div>'
      + '<div class="vgm-qcard"><small>Texto</small><div class="vgm-fs"><button type="button" data-aj="f-" aria-label="Diminuir fonte">A−</button><span data-m-fv>' + fonteAtual() + '%</span><button type="button" data-aj="f+" aria-label="Aumentar fonte">A+</button></div></div>'
      + '</div>'
      + '<div class="vgm-sec">Posição da barra</div>'
      + '<div class="vga-pos" role="group" aria-label="Posição da barra">'
      + '<button type="button" data-vga-pos="b" aria-pressed="true">Baixo</button>'
      + '<button type="button" data-vga-pos="t" aria-pressed="false">Topo</button>'
      + '<button type="button" data-vga-pos="l" aria-pressed="false">Esq.</button>'
      + '<button type="button" data-vga-pos="r" aria-pressed="false">Dir.</button>'
      + '</div>'
      + '<button type="button" class="vga-aj" data-aj="sair" role="switch" aria-checked="true">' + VI('olho') + '<span class="tx">Modo foco<small>Desligar volta à sidebar flutuante (recarrega)</small></span><span class="vga-sw" aria-hidden="true"></span></button>'
      + '<button type="button" class="vga-aj" data-aj="pomo" role="switch" hidden>' + VI('tomate') + '<span class="tx">Pomodoro<small>Foco e pausa com alarme</small></span><span class="vga-sw" aria-hidden="true"></span></button>'
      + '<button type="button" class="vga-aj" data-aj="val" hidden>' + VI('frasco') + '<span class="tx">Valores de referência<small>Hemograma, eletrólitos, gasometria e rim (Alt+V)</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="reta" hidden>' + VI('chama') + '<span class="tx">Modo Reta Final<small>Plano automático até a data da prova</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="conc" hidden>' + VI('grafico') + '<span class="tx">Meu rendimento<small>Tempo ativo, horários e fatores</small></span><span aria-hidden="true">›</span></button>'
      + '<button type="button" class="vga-aj" data-aj="pers">' + VI('pincel') + '<span class="tx">Personalização<small>Fundo, fonte e cor de destaque</small></span><span aria-hidden="true">›</span></button><hr>';
    aj.appendChild(ajTop);

    const pintaTema = () => {
      const b = ajTop.querySelector('[data-aj=tema]'); if (!b) return;
      const escu = html.dataset.theme === 'dark';
      b.innerHTML = VI(escu ? 'lua' : 'sol') + '<span data-aj-tlb>' + (escu ? 'Escuro' : 'Claro') + '</span>';
    };
    pintaPos = () => {
      const cur = html.dataset.vgaLado || 'b';
      ajTop.querySelectorAll('[data-vga-pos]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vgaPos === cur)));
    };
    pintaTema(); pintaPos();
    new MutationObserver(pintaTema).observe(html, { attributes: true, attributeFilter: ['data-theme'] });

    const pintaPomo = () => { const b = ajTop.querySelector('[data-aj=pomo]'), P = window.VGPomo; if (!b) return; b.hidden = !P; if (!P) return; const on = P.ligado(); b.setAttribute('aria-checked', String(on)); b.classList.toggle('off', !on); };
    const pintaExtras = () => {
      const c = ajTop.querySelector('[data-aj=conc]'); if (c) c.hidden = !window.VGConc;
      const r = ajTop.querySelector('[data-aj=reta]'); if (r) r.hidden = !window.VGRetaFinal;
      const v = ajTop.querySelector('[data-aj=val]'); if (v) v.hidden = !window.VGValores;
      const fv = ajTop.querySelector('[data-m-fv]'); if (fv) fv.textContent = fonteAtual() + '%';
      pintaTema(); pintaPos();
    };
    pintaExtrasFn = pintaExtras;
    pintaPomo(); pintaExtras();
    addEventListener('load', () => { pintaPomo(); pintaExtras(); pintar(); });
    addEventListener('vgpomo', pintaPomo);
    D.addEventListener('vg-verif-pronto', () => { pintaExtras(); pintar(); });
    D.addEventListener('vg-conc-pronto', pintaExtras);

    aj.addEventListener('click', e => {
      const pb = e.target.closest('[data-vga-pos]');
      if (pb) {
        const l = pb.dataset.vgaPos;
        lado(l);
        try { if (l === 'b') localStorage.removeItem(PK); else localStorage.setItem(PK, l); } catch (_) {}
        requestAnimationFrame(posAj);
        return;
      }
      const b = e.target.closest('[data-aj]'); if (!b) return;
      const ac = b.dataset.aj;
      if (ac === 'fechar') { ajustes(false); return; }
      if (ac === 'tema') { alternaTema(pintaTema); return; }
      if (ac === 'f-') { mudaFonte(-5); return; }
      if (ac === 'f+') { mudaFonte(5); return; }
      if (ac === 'pomo') {
        const P = window.VGPomo; if (!P) return;
        if (P.ligado()) P.desligar(); else { ajustes(false); P.ligar(); }
        setTimeout(pintaPomo, 50); return;
      }
      if (ac === 'reta') { if (window.VGRetaFinal) { ajustes(false); VGRetaFinal.abrir(); } return; }
      if (ac === 'val') { if (window.VGValores) { ajustes(false); VGValores.abrir(); } return; }
      if (ac === 'conc') { if (window.VGConc && VGConc.abrir) { ajustes(false); VGConc.abrir(); } return; }
      if (ac === 'sair') { try { localStorage.setItem('vidro-modo-foco', 'false'); } catch (x) {} location.reload(); return; }
      if (ac === 'pers') { ajustes(false); const fx = D.getElementById('vidro-fx'); if (fx) setTimeout(() => fx.click(), 0); }
    });
    window.VGFocoHost = aj;

    /* popover Buscar (#vg-busca, estilo Spotlight) */
    bx = D.createElement('div'); bx.id = 'vg-busca'; bx.setAttribute('data-liquido', ''); bx.setAttribute('data-nosiglas', ''); bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-label', 'Buscar na matéria');
    bx.innerHTML = '<div class="vgb-top">' + VI('busca') + '<input type="search" placeholder="Buscar tema, fármaco ou conceito…" aria-label="Palavra para buscar" autocomplete="off"><kbd>Esc</kbd></div><div class="st"></div><div class="rs"></div>';
    const bInp = bx.querySelector('input');
    bInp.addEventListener('input', roda);
    bInp.addEventListener('keydown', e => {
      const rs = $$('.r', bx);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!rs.length) return;
        e.preventDefault();
        const cur = rs.findIndex(x => x.classList.contains('sel'));
        const next = e.key === 'ArrowDown' ? (cur + 1) % rs.length : (cur <= 0 ? rs.length - 1 : cur - 1);
        rs.forEach((x, i) => x.classList.toggle('sel', i === next));
        rs[next].scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'Enter') { const r = bx.querySelector('.r.sel') || rs[0]; if (r) r.click(); }
    });
    bx.addEventListener('click', e => { const r = e.target.closest('.r'); if (!r) return; const q = bInp.value.trim(); busca(false); A.ir(r.dataset.id); grifa(q, r.dataset.id); });

    D.body.append(aviso, bar, pop, segsMenu, aj, bx);

    ctxPill = D.createElement('button'); ctxPill.id = 'vg-ctx'; ctxPill.type = 'button'; ctxPill.setAttribute('data-liquido', ''); ctxPill.setAttribute('data-nosiglas', ''); ctxPill.setAttribute('aria-label', 'Voltar ao topo do segmento');
    let ctxAlvo = null, ctxRaf = 0;
    ctxPill.addEventListener('click', () => {
      const el = (ctxAlvo && ctxAlvo.scrollTop > 0) ? ctxAlvo : (D.scrollingElement || D.documentElement);
      if (el.scrollTo) el.scrollTo({ top: 0, behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const ctxSync = () => {
      ctxRaf = 0;
      const el = (ctxAlvo && ctxAlvo !== D && ctxAlvo !== window && ctxAlvo.scrollHeight > ctxAlvo.clientHeight + 40) ? ctxAlvo : (D.scrollingElement || D.documentElement);
      const st = el.scrollTop != null ? el.scrollTop : scrollY;
      const show = !!ctxPill.dataset.k && st > 140;
      if (ctxPill.classList.contains('on') !== show) ctxPill.classList.toggle('on', show);
    };
    addEventListener('scroll', e => {
      const t = e && e.target;
      if (t && t.nodeType === 1 && !t.closest('#vg-pop,#vg-ajustes,#vg-busca,#vg-segs')) ctxAlvo = t;
      else if (!t || t === D || t === window) ctxAlvo = D.scrollingElement || D.documentElement;
      if (!ctxRaf) ctxRaf = requestAnimationFrame(ctxSync);
    }, { passive: true, capture: true });
    D.body.appendChild(ctxPill);
    if (window.Liquido) window.Liquido.scan();

    { const p = D.querySelector('.vgf-panel'); if (p) { p.open = true; aj.appendChild(p); } setTimeout(pintar, 0); new MutationObserver(() => pintar()).observe(aj, { childList: true }); }
    aj.addEventListener('change', () => setTimeout(() => { if (popAba === 'aulas' && popAberto()) renderPop('aulas'); }, 30));

    D.addEventListener('pointerdown', e => {
      if (popAberto() && !pop.contains(e.target) && !e.target.closest('#vg-abas')) fecharPop();
      if (ajAberto() && !aj.contains(e.target) && !e.target.closest('#vg-abas [data-k=mais]')) ajustes(false);
      if (buscaAberta() && !bx.contains(e.target) && !e.target.closest('#vg-abas [data-k=buscar]')) busca(false);
    });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && (popAberto() || ajAberto() || buscaAberta())) { fecharTudo(); const b = bar.querySelector('button.on'); if (b) b.focus(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !html.classList.contains('vgm-on')) { e.preventDefault(); busca(true); }
    });
    addEventListener('resize', () => {
      if (popAberto()) posPop(pop, bar.querySelector('[data-k="' + popAba + '"]'), popAba === 'aulas' ? 456 : 392);
      if (ajAberto()) posAj();
      if (buscaAberta()) posPop(bx, bar.querySelector('[data-k=buscar]'), 540);
    });

    /* hover rápido sobre Aulas: lista compacta de segmentos + atalhos Mais cai e Arena */
    const bAulas = bar.querySelector('[data-k=aulas]');
    const mostra = () => {
      clearTimeout(tSegs);
      if (popAberto() || ajAberto() || buscaAberta()) return;
      const id = A.atual(), au = aulaDe(id); if (!au) return;
      const qx = (au.cai || au.arena)
        ? '<div class="vgs-q">'
          + (au.cai ? `<button type="button" data-id="${esc(au.cai)}">${VI('chama')}Mais cai</button>` : '')
          + (au.arena ? `<button type="button" data-id="${esc(au.arena)}">${VI('jogo')}Arena</button>` : '')
          + '</div>' : '';
      segsMenu.innerHTML = `<div class="h">${esc(au.rot ? au.rot + ' · ' : '')}${esc(au.nome)}</div>` + au.segs.map((s, i) =>
        `<button type="button" role="menuitem" data-id="${esc(s.id)}" class="${s.freq || ''}${s.feito ? ' ok' : ''}${s.id === id ? ' at' : ''}"><span class="n">${i + 1}</span><span class="x" title="${esc(s.titulo)}">${esc(s.titulo)}</span><span class="c">${s.feito ? '✓' : ''}</span></button>`).join('') + qx;
      posPop(segsMenu, bAulas, 360);
      segsMenu.classList.add('on');
    };
    const some = () => { clearTimeout(tSegs); tSegs = setTimeout(() => segsMenu.classList.remove('on'), 180); };
    bAulas.addEventListener('mouseenter', mostra); bAulas.addEventListener('mouseleave', some);
    segsMenu.addEventListener('mouseenter', () => clearTimeout(tSegs)); segsMenu.addEventListener('mouseleave', some);
    bAulas.addEventListener('click', () => segsMenu.classList.remove('on'));
    segsMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; segsMenu.classList.remove('on'); A.ir(b.dataset.id); });

    A.vigia(atualiza);
    pintar(); navSeg();
  }

  /* ---------- Navegação Mobile App (<= 860px, automática fora TH IV): dock flutuante de 5 abas + bottom sheets ----------
     Zona do polegar, máximo de 5 destinos (Aulas · Treinar · Revisar · Buscar · Mais), auto-hide suave ao rolar para baixo,
     sem blur pesado no celular (desempenho). No desktop (> 860px) some completamente sem afetar a sidebar ou o Modo Foco. */
  function initMobileDock() {
    if (!K || K === 'th4' || html.classList.contains('vidro-aula')) return;
    const mq = matchMedia('(max-width: 860px)');
    let montado = false, dock = null, bg = null, sh = null, shTit = null, shBody = null, abaAtiva = '', tBuscaM = 0;

    function injetaCssMobile() {
      injetaCssCompartilhado();
      if (D.getElementById('vgm-css')) return;
      const m = D.createElement('style'); m.id = 'vgm-css';
      m.textContent = `
@media (min-width:861px){#vgm-dock,#vgm-bg{display:none!important}}
@media (max-width:860px){
  html.vgm-on :is(.mbar,#top,body>header.top,.mtop,.drawer-btn,.sidebar,#side,#scrim,.sb-scrim,#vidro-fx,#vidro-home,#vg-pomo-chama,#vg-abas,#vg-pop,#vg-canto,#vg-ctx,#vg-segs,#vg-ajustes,#vg-busca){display:none!important}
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
#vgm-dock button{all:unset;box-sizing:border-box;position:relative;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:48px;min-width:0;
  border-radius:999px;color:var(--vb-ink-2,#515154);font:500 10.5px/1 var(--vb-fonte,"Instrument Sans",system-ui,sans-serif);
  -webkit-tap-highlight-color:transparent;transition:color .16s,background-color .16s,transform .14s}
#vgm-dock button .vg-i{width:20px;height:20px;stroke-width:1.85;vertical-align:0}
#vgm-dock button:active{transform:scale(.93)}
#vgm-dock button.on{background:color-mix(in srgb,var(--vb-brand,#5f7c4c) 14%,transparent);color:var(--vb-brand-hover,var(--vb-brand,#4e683d));font-weight:650}
:root[data-theme="dark"] #vgm-dock button.on{color:var(--vb-brand,#8fb877)}
#vgm-dock button .vgm-bd{position:absolute;top:5px;right:calc(50% - 17px);min-width:15px;height:15px;padding:0 4px;border-radius:999px;
  background:var(--vb-brand,#5f7c4c);color:var(--vb-on-brand,#fff);font:700 9.5px/15px var(--vb-fonte,sans-serif);text-align:center;font-variant-numeric:tabular-nums}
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
.vgm-in{width:100%;box-sizing:border-box;height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--vb-line,#e3e3e6);
  background:var(--vb-bg-soft,#f5f5f7);color:var(--vb-ink,#1d1d1f);font:400 15px/1 var(--vb-fonte,sans-serif);outline:none}
.vgm-in:focus{border-color:var(--vb-brand,#5f7c4c)}
.vgm-rs mark{background:var(--vb-brand-soft,#e8f0e2);color:inherit;border-radius:3px;padding:0 2px}
#vgm-sheet .vgf-panel{display:block!important;margin:0}
#vgm-sheet .vgf-panel :is(.vgr-foco-bt,.vgv-foco-bt,.vgc-bt,.vgfc-foco-bt,.vgfc-foco-aula,.vgq-foco-bt){display:none!important}
@media (prefers-reduced-motion:reduce){#vgm-dock,#vgm-bg,#vgm-sheet{transition:none!important}}
@media print{#vgm-dock,#vgm-bg{display:none!important}}
`;
      D.head.appendChild(m);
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

    let focoVolta = null;
    function restauraFocoMobile() {
      if (!focoVolta) return;
      const { el, pai, next } = focoVolta;
      focoVolta = null;
      if (el && pai && pai.isConnected) {
        if (next && next.parentElement === pai) pai.insertBefore(el, next);
        else pai.appendChild(el);
      }
    }
    function fecharSheet() {
      if (!bg) return;
      restauraFocoMobile();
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
      restauraFocoMobile();
      mobBuscaCb = null;
      if (k === 'aulas') { shTit.textContent = 'Aulas'; shBody.innerHTML = htmlAulas(); return; }
      if (k === 'treinar') { shTit.textContent = 'Treinar'; shBody.innerHTML = htmlTreinar(); return; }
      if (k === 'revisar') { shTit.textContent = 'Revisar'; shBody.innerHTML = htmlRevisar(); return; }

      if (k === 'foco') {
        const p = D.querySelector('.vgf-panel');
        if (!p) { renderSheet('mais'); return; }
        shTit.textContent = 'Foco de estudo';
        shBody.innerHTML = '<button type="button" class="vgm-row" data-m-act="voltar-mais"><span class="ic">' + VI('seta-esq') + '</span><span class="tx"><b>Voltar para Ajustes</b></span></button>';
        focoVolta = { el: p, pai: p.parentElement, next: p.nextSibling };
        p.open = true;
        shBody.appendChild(p);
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
            const j = res.find(r => normId(r.id) === normId(x.id));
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
        const temFoco = !!D.querySelector('.vgf-panel');
        let h = '<div class="vgm-quick">'
          + '<div class="vgm-qcard"><small>Tema</small><button type="button" class="vgm-qbtn" data-m-act="tema">' + VI(escuro ? 'lua' : 'sol') + (escuro ? 'Escuro' : 'Claro') + '</button></div>'
          + '<div class="vgm-qcard"><small>Texto</small><div class="vgm-fs"><button type="button" data-m-act="f-" aria-label="Diminuir fonte">A−</button><span data-m-fv>' + fs + '%</span><button type="button" data-m-act="f+" aria-label="Aumentar fonte">A+</button></div></div>'
          + '</div><div class="vgm-sec">Ferramentas</div>';
        if (temFoco) h += '<button type="button" class="vgm-row" data-m-act="foco"><span class="ic">' + VI('alvo') + '</span><span class="tx"><b>Foco de estudo</b><small>Filtrar grifos por parcial/somativa e marcar aulas</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        if (window.VGValores) h += '<button type="button" class="vgm-row" data-m-act="val"><span class="ic">' + VI('frasco') + '</span><span class="tx"><b>Valores de referência</b><small>Hemograma, eletrólitos, gasometria e função hepática</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        if (window.VGRetaFinal) h += '<button type="button" class="vgm-row" data-m-act="reta"><span class="ic">' + VI('chama') + '</span><span class="tx"><b>Modo Reta Final</b><small>Cronograma automático até a prova</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        if (window.VGPomo) h += '<button type="button" class="vgm-row" data-m-act="pomo"><span class="ic">' + VI('tomate') + '</span><span class="tx"><b>Pomodoro</b><small>' + (pomoOn ? 'Ligado · toque para abrir ou desligar' : 'Foco e pausa com alarme') + '</small></span><span class="rt">' + (pomoOn ? '<span class="bd">Ativo</span>' : '') + VI('seta-dir') + '</span></button>';
        if (window.VGConc) h += '<button type="button" class="vgm-row" data-m-act="conc"><span class="ic">' + VI('grafico') + '</span><span class="tx"><b>Meu rendimento</b><small>Tempo ativo e associações de estudo</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        h += '<button type="button" class="vgm-row" data-m-act="pers"><span class="ic">' + VI('pincel') + '</span><span class="tx"><b>Personalização</b><small>Fundo, fonte e cor de destaque</small></span><span class="rt">' + VI('seta-dir') + '</span></button>';
        h += '<a class="vgm-row" href="' + esc(hubHref()) + '"><span class="ic">' + VI('casa') + '</span><span class="tx"><b>Todas as masterclasses</b><small>Voltar para a escolha de matérias</small></span><span class="rt">' + VI('seta-dir') + '</span></a>';
        shBody.innerHTML = h;
      }
    }

    function montarMobile() {
      if (montado) return; montado = true;
      injetaCssMobile();
      dock = D.createElement('nav'); dock.id = 'vgm-dock'; dock.setAttribute('data-nosiglas', ''); dock.setAttribute('aria-label', 'Navegação principal');
      dock.innerHTML = ABAS.map(x => `<button type="button" data-mk="${x.k}" aria-label="${x.t}">${VI(x.ic)}<span>${x.t}</span></button>`).join('');
      dock.addEventListener('click', e => { const b = e.target.closest('[data-mk]'); if (b) abrirSheet(b.dataset.mk); });

      bg = D.createElement('div'); bg.id = 'vgm-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
      sh = D.createElement('div'); sh.id = 'vgm-sheet'; sh.setAttribute('data-nosiglas', '');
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
        if (ac === 'foco') { renderSheet('foco'); return; }
        if (ac === 'voltar-mais') { renderSheet('mais'); return; }
        if (ac === 'tema') { alternaTema(() => { if (abaAtiva === 'mais') renderSheet('mais'); }); return; }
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
        if (t && t.nodeType === 1 && t.closest('#vgm-bg,#vg-pop,#vidro-pers,.vgv-bg,.vgq-ov,.vgfc-ov')) return;
        scTarget = (t && t.nodeType === 1) ? t : (D.scrollingElement || D.documentElement);
        if (!scRaf) scRaf = requestAnimationFrame(checarScroll);
      }, { passive: true, capture: true });
    }

    const sync = () => {
      if (mq.matches) { montarMobile(); fecharTudo(); html.classList.add('vgm-on'); pintarDock(); }
      else { html.classList.remove('vgm-on'); fecharSheet(); }
    };
    sync();
    if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync);
  }

  // depois dos scripts do master (a barra lateral e o Foco de estudo já montados)
  const go = window.__vgIndex && window.parent !== window ? () => setTimeout(indexar, 400) : () => { start(); initMobileDock(); };
  if (D.readyState === 'complete') setTimeout(go, 0); else addEventListener('load', () => setTimeout(go, 0));
})();
