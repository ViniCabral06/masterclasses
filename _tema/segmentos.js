/* Segmentos: três padrões que valem para toda aula de toda masterclass.
   1) Barra lateral: o título do segmento aparece reduzido (no máximo 2 linhas, com reticências); ao abrir o segmento,
      o título completo aparece no "subtítulo" (migalha: Aula › N. título) logo acima do título da página.
   2) Logo abaixo do título principal do segmento: "Segmento X / Y".
   3) O segmento "O que mais cai" ganha uma ⭐ (no menu e no título) e continua podendo ser marcado como concluído.
   O script lê o próprio DOM de cada master (cada um tem uma estrutura), então não precisa de nada no HTML do master. */
(function () {
  const D = document, html = D.documentElement, K = html.dataset.vidro || '';
  if (window.__vgSeg || window.__vgIndex) return; window.__vgSeg = true;
  /* endereço deste script: o referencias.json mora ao lado (_tema/) */
  const SRC_SEG = (D.currentScript && D.currentScript.src) || '';
  const STAR = '⭐';
  const reMais = /o que mais (cai|foi cobrado|é cobrado)/i;
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  // texto do título sem os botões "Concluir" e os balões de referência que moram dentro dele
  const tit = e => { if (!e) return ''; const c = e.cloneNode(true); c.querySelectorAll('.done-t,.ref-pop').forEach(x => x.remove()); return txt(c); };

  /* ---------- estilo ---------- */
  const st = D.createElement('style'); st.id = 'vg-seg-css';
  st.textContent = `
.vg-segxy{display:block;margin:6px 0 16px;font:500 13.5px/1.2 var(--vg-text,system-ui,sans-serif);letter-spacing:.02em;color:var(--muted,#8a94a3);font-variant-numeric:tabular-nums}
.vg-readbar{position:fixed;top:0;left:0;right:0;height:2.5px;z-index:620;pointer-events:none;opacity:0;transition:opacity .22s ease}
.vg-readbar i{display:block;width:100%;height:100%;transform-origin:0 50%;transform:scaleX(0);background:var(--vb-mat,var(--vb-brand,#5f7c4c));will-change:transform}
@media print{.vg-readbar{display:none}}
.vg-segxy b{font-weight:600;color:var(--ink-2,var(--ink,inherit))}
.vg-crumb{display:block;margin:0 0 8px;font:400 13px/1.4 var(--vg-text,system-ui,sans-serif);color:var(--muted,#8a94a3)}
.vg-crumb b{font-weight:500;color:var(--ink-2,var(--ink,inherit))}
.vg-crumb span{opacity:.6;margin:0 4px}
/* barra lateral (padrão da Farmacologia): cada segmento numa linha só, com o nome curto (antes de ":" ou "(");
   o segmento aberto mostra o título inteiro, com o nome curto em negrito */
.vg-sb{display:block!important;flex:1 1 auto;min-width:0;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis}
.vg-sb .vg-f{display:none}
:is(.it.active,.it.on,.sb.on)>.vg-sb{white-space:normal!important;overflow:visible}
:is(.it.active,.it.on,.sb.on)>.vg-sb .vg-s{font-weight:600}
:is(.it.active,.it.on,.sb.on)>.vg-sb .vg-f{display:inline;font-weight:400;color:var(--ink-2,inherit)}
:is(.it.active,.it.on,.sb.on):has(>.vg-sb){align-items:flex-start}
/* Sidebar Padrão Oficial (Treinar + Revisar) — igual em todas as disciplinas teóricas */
.vg-sb-leg-hide,.vgf-rx,.vgf-h.vgf-rx,button.vgf-h.vgf-rx,[data-g^="rx-"],
html[data-vidro="micro"] [data-g="_rev"],html[data-vidro="semio"] [data-g="_rev"],
html[data-vidro="pato"] .grp[data-key="simgrade"],html[data-vidro="pato"] .grp[data-key="simulados"],
html[data-vidro="pato"] .grp[data-key^="simulado"],html[data-vidro="pato"] .grp[data-key="banco"],
html[data-vidro="pato"] .grp[data-key="revisao"],html[data-vidro="pato"] .grp[data-key="flash"],
html[data-vidro="pato"] [data-bloco="provas"],html[data-vidro="pato"] [data-bloco="provas"]+.sb-bloco-c{display:none!important}
/* Compactação visual da sidebar de Microbiologia (e Semiologia) no padrão enxuto das outras matérias */
html[data-vidro="micro"] #nav .gh,html[data-vidro="semio"] #nav .gh{padding:7px 10px!important;font-size:13.5px!important;line-height:1.28!important;gap:8px!important;border-radius:10px!important}
html[data-vidro="micro"] #nav .gh .t small,html[data-vidro="semio"] #nav .gh .t small{display:none!important}
html[data-vidro="micro"] #nav .grp,html[data-vidro="semio"] #nav .grp{margin-bottom:2px!important}
.vg-sb-std{margin:14px 8px 10px;padding-top:10px;border-top:1px solid color-mix(in srgb,currentColor 13%,transparent);font-family:var(--vg-text,"Instrument Sans",system-ui,sans-serif)}
.vg-sb-std-h{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.58;padding:10px 10px 5px;margin:0}
.vg-sb-std-h:first-child{padding-top:2px}
.vg-sb-std-btn{appearance:none;width:100%;display:flex;align-items:center;gap:9px;padding:8px 10px;margin:2px 0;border:1px solid transparent;border-radius:10px;background:transparent;color:inherit;font-family:inherit;font-weight:500;font-size:13px;line-height:1.25;text-align:left;cursor:pointer;transition:background .14s,border-color .14s}
.vg-sb-std-btn:hover{background:color-mix(in srgb,currentColor 7%,transparent)}
.vg-sb-std-btn.on{background:color-mix(in srgb,var(--vb-mat,var(--vg-acc,#1b6e66)) 11%,transparent);border-color:transparent;box-shadow:inset 3px 0 0 var(--vb-mat,var(--vg-acc,#1b6e66));font-weight:600}
.vg-sb-std-ic{flex:none;width:20px;text-align:center;font-size:14.5px;line-height:1;opacity:.62;display:inline-flex;justify-content:center}.vg-sb-std-ic .vg-i{width:16px;height:16px}
/* contenção de cor: segmentos da barra lateral em letra menor, como texto secundário */
html[data-vidro]:not([data-vidro="th4"]) .vg-sb{font-size:13px;letter-spacing:0}
.vg-sb-std-lb{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vg-sb-std-bd{flex:none;font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:color-mix(in srgb,var(--vb-mat,var(--vg-acc,var(--accent,#1b6e66))) 16%,transparent);color:var(--vb-mat,var(--vg-acc,var(--accent,inherit)))}
:is(body.sb-collapsed,.sidebar.collapsed,body.sb-off,#app.collapsed) :is(.vg-sb-std-h,.vg-sb-std-lb,.vg-sb-std-bd){display:none}
/* Modal seletor de Arenas por aula */
.vg-ar-bg{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,6,10,.64);font-family:var(--vg-text,"Instrument Sans",system-ui,sans-serif)}
.vg-ar-box{width:min(760px,100%);max-height:86vh;overflow:auto;border-radius:22px;padding:22px 22px 24px;background:var(--surface,#15181e);color:var(--ink,#eef2f5);border:1px solid color-mix(in srgb,currentColor 14%,transparent);box-shadow:0 24px 60px rgba(0,0,0,.45)}
:root[data-theme="light"] .vg-ar-box{background:#ffffff;color:#191b1c}
.vg-ar-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:0 0 14px}
.vg-ar-top h2{font-family:var(--vg-display,var(--serif,"Instrument Serif"),Georgia,serif);font-weight:400;font-size:30px;line-height:1.1;margin:0}
.vg-ar-top p{margin:4px 0 0;font-size:13.5px;opacity:.72}
.vg-ar-x{appearance:none;width:36px;height:36px;border-radius:50%;border:1px solid color-mix(in srgb,currentColor 16%,transparent);background:color-mix(in srgb,currentColor 6%,transparent);color:inherit;font-size:20px;line-height:1;cursor:pointer;flex:none}
.vg-ar-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px}
.vg-ar-card{appearance:none;text-align:left;padding:13px 14px;border-radius:15px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);color:inherit;cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:border-color .14s,background .14s,transform .12s}
.vg-ar-card:hover{border-color:color-mix(in srgb,var(--vg-acc,var(--accent,#1b6e66)) 65%,transparent);background:color-mix(in srgb,var(--vg-acc,var(--accent,#1b6e66)) 10%,transparent);transform:translateY(-1px)}
.vg-ar-card small{font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--vg-acc,var(--accent,inherit));opacity:.9}
.vg-ar-card b{font-size:14.5px;line-height:1.3;font-weight:600}
/* 📚 Referências (ABNT) por aula */
.vg-refs-box{width:min(820px,100%);background:var(--vb-bg,#15181e)!important;color:var(--vb-ink,#eef2f5)!important}
.vg-refs-msg{margin:6px 0;font-size:14px;opacity:.75}
.vg-refs-aula{border:1px solid color-mix(in srgb,currentColor 13%,transparent);border-radius:14px;margin:0 0 8px;background:color-mix(in srgb,currentColor 3%,transparent)}
.vg-refs-aula[open]{border-color:color-mix(in srgb,var(--vg-acc,var(--accent,#1b6e66)) 45%,transparent)}
.vg-refs-aula summary{display:flex;align-items:center;gap:10px;padding:11px 14px;cursor:pointer;font-weight:600;font-size:14.5px;line-height:1.3;list-style:none}
.vg-refs-aula summary::-webkit-details-marker{display:none}
.vg-refs-aula summary::before{content:"▸";flex:none;opacity:.55;transition:transform .15s}
.vg-refs-aula[open] summary::before{transform:rotate(90deg)}
.vg-refs-aula summary span{flex:1;min-width:0}
.vg-refs-aula summary em{flex:none;font-style:normal;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--vg-acc,var(--accent,inherit))}
.vg-refs-aula summary small{flex:none;font-size:11.5px;font-weight:700;padding:1px 7px;border-radius:999px;background:color-mix(in srgb,currentColor 9%,transparent)}
.vg-refs-aula ul{list-style:none;margin:0;padding:2px 16px 14px 16px;text-align:left;font-size:13.5px;line-height:1.55}
.vg-refs-aula li{margin:0 0 9px;overflow-wrap:anywhere}
.vg-refs-aula li b{font-weight:700}
.vg-refs-aula a{color:inherit;text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 35%,transparent)}
@media (max-width:600px){.vg-refs-box{padding:16px 14px 18px}.vg-refs-aula ul{padding:2px 12px 12px}}
.vg-ar-card span{margin-top:auto;padding-top:6px;font-size:12.5px;font-weight:600;opacity:.75}
`;
  D.head.appendChild(st);

  /* ---------- peças ---------- */
  function setXY(after, x, y, id) {
    if (!after || !x || !y) return;
    let el = after.nextElementSibling;
    if (!(el && el.classList.contains('vg-segxy'))) { el = D.createElement('div'); el.className = 'vg-segxy'; after.insertAdjacentElement('afterend', el); }
    const h = `Segmento <b>${x}</b> / ${y}`; if (el.dataset.k !== h) { el.innerHTML = h; el.dataset.k = h; }
  }
  function setCrumb(before, aula, titulo, x) {
    if (!before || !titulo) return;
    let el = before.previousElementSibling;
    if (!(el && el.classList.contains('vg-crumb'))) { el = D.createElement('div'); el.className = 'vg-crumb'; before.insertAdjacentElement('beforebegin', el); }
    const h = (aula ? aula + '<span>›</span>' : '') + '<b>' + (x ? x + '. ' : '') + titulo.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])) + '</b>';
    if (el.dataset.k !== h) { el.innerHTML = h; el.dataset.k = h; }
  }
  function starTitle(el) { if (el && reMais.test(tit(el)) && !tit(el).startsWith(STAR)) el.insertBefore(D.createTextNode(STAR + ' '), el.firstChild); }

  /* ---------- Patologia: dentro de cada aula (iframe) ---------- */
  function patoAula() {
    const navs = [...D.querySelectorAll('.nav-item[data-target]')];
    if (navs.length) {
      const segs = navs.filter(n => /^seg\d+$/.test(n.dataset.target));
      const y = segs.length;
      navs.forEach(n => { const l = [...n.querySelectorAll('span')].pop(); if (l && reMais.test(txt(l))) starTitle(l); });
      const capa = D.querySelector('#capa');
      const kick = txt(capa && capa.querySelector('.kicker,.eyebrow,.pane-kicker,[class*="kick"]'));
      const nome = txt(capa && capa.querySelector('h1'));
      const aula = [kick, nome].filter(Boolean).join(' · ') || (D.title || '').replace(/^Masterclass\s*[—-]\s*/, '');
      D.querySelectorAll('section.pane').forEach(p => {
        const m = /^seg(\d+)$/.exec(p.id); if (!m) return;
        const h1 = p.querySelector('h1.pane-title,h1'); if (!h1) return;
        starTitle(h1);
        setCrumb(h1, aula, tit(h1).replace(new RegExp('^' + STAR + '\\s*'), ''), +m[1]);
        setXY(h1, +m[1], y);
      });
      return;
    }
    /* aula2.html: renderização dinâmica em #content com .navbtn[data-view="s1".."s9"] */
    const btns = [...D.querySelectorAll('.navbtn[data-view]')];
    const segBtns = btns.filter(b => /^s\d+$/i.test(b.dataset.view || ''));
    if (!segBtns.length) return;
    const ativo = segBtns.find(b => b.classList.contains('active'));
    const m2 = ativo && /^s(\d+)$/i.exec(ativo.dataset.view || '');
    const h2 = D.querySelector('#content h2.seg-title');
    if (m2 && h2) {
      const aula = (D.title || '').replace(/^Masterclass\s*[—-]\s*/, '');
      starTitle(h2);
      setCrumb(h2, aula, tit(h2).replace(new RegExp('^' + STAR + '\\s*'), ''), +m2[1]);
      setXY(h2, +m2[1], segBtns.length);
    }
  }

  /* ---------- Farmacologia ---------- */
  function farmaco() {
    D.querySelectorAll('.ptop .k').forEach(k => {
      const m = /^(.*?)\s*·\s*Segmento\s+(\d+)\s+de\s+(\d+)\s*$/.exec(txt(k)); const h1 = k.parentElement.querySelector('h1');
      if (m && h1) { k.textContent = m[1]; setXY(h1, +m[2], +m[3]); }
      else if (k.dataset.vgx && h1) setXY(h1, +k.dataset.vgx, +k.dataset.vgy);
      if (m && h1) { k.dataset.vgx = m[2]; k.dataset.vgy = m[3]; }
    });
  }

  /* ---------- Microbiologia ---------- */
  function micro() {
    const page = D.querySelector('#view .page'); if (!page) return;
    const c = page.querySelector('.crumb'), h1 = page.querySelector('h1.pt'); if (!c || !h1) return;
    const m = /^(.*?)\s*·\s*Segmento\s+(\d+)\s+de\s+(\d+)\s*$/.exec(txt(c));
    if (m) { c.dataset.vgx = m[2]; c.dataset.vgy = m[3]; c.dataset.vgAula = m[1]; }
    if (c.dataset.vgx) {
      const t = tit(h1).replace(new RegExp('^' + STAR + '\\s*'), ''), h = '<span class="vg-aula">' + c.dataset.vgAula.replace(/[<>&]/g, '') + '</span><span>›</span><b>' + c.dataset.vgx + '. ' + t.replace(/[<>&]/g, '') + '</b>';
      if (c.dataset.vgK !== h) { c.innerHTML = h; c.dataset.vgK = h; }
      setXY(h1, +c.dataset.vgx, +c.dataset.vgy);
    }
    starTitle(h1);
  }

  /* ---------- Humanização e Medicina Preventiva ---------- */
  function humaPrev() {
    D.querySelectorAll('main section.section').forEach(sec => {
      const eb = sec.querySelector('.eyebrow'), h2 = sec.querySelector('h2'); if (!eb || !h2) return;
      /* só grava quando muda: classList.add e dataset regravam o atributo mesmo igual, e o observer
         de 'class' abaixo chamaria run() de novo a cada 80 ms, para sempre */
      const m = /^Segmento\s+(\d+)$/.exec(txt(eb)); if (m && eb.dataset.vgx !== m[1]) eb.dataset.vgx = m[1];
      const lh = D.querySelector('[data-lesson-h="' + sec.id.split('-')[0] + '"]');
      const cnt = lh && /\/(\d+)/.exec(txt(lh.querySelector('.cnt'))); if (cnt && sec.dataset.vgy !== cnt[1]) sec.dataset.vgy = cnt[1];
      const aula = lh ? txt(lh.querySelector('.lbl')).replace(/\s+/g, ' ') : '';
      if (eb.dataset.vgx) {
        if (!eb.classList.contains('vg-crumb')) eb.classList.add('vg-crumb'); const t = tit(h2).replace(new RegExp('^' + STAR + '\\s*'), '');
        if (!eb.dataset.vgDone || eb.dataset.vgDone !== t) { eb.innerHTML = (aula ? aula.replace(/[<>&]/g, '') + '<span>›</span>' : '') + '<b>' + eb.dataset.vgx + '. ' + t.replace(/[<>&]/g, '') + '</b>'; eb.dataset.vgDone = t; }
        if (sec.dataset.vgy) setXY(h2, +eb.dataset.vgx, +sec.dataset.vgy);
      }
      if (/^⭐?\s*O que mais foi cobrado/.test(tit(h2))) starTitle(h2);
    });
  }

  /* ---------- barra lateral: nome curto + título inteiro no item aberto ---------- */
  const SB = { pato: '.it>.x', huma: '#nav .it>.x', prev: '#nav .it>.x', img: '#nav .it>.x', lab: '#nav .it>.x', dic: '#nav .it>.x', to: '#nav .it>.x', port: '.sb>.x', micro: '.it>.lb', semio: '.it>.lb' }[K];
  function sidebar() {
    if (!SB || html.classList.contains('vidro-aula')) return;
    D.querySelectorAll(SB).forEach(x => {
      const full = txt(x);
      if (x.dataset.vgs === full) return;
      let cut = -1;
      [': ', ' (', ' — ', ' – '].forEach(sep => { const i = full.indexOf(sep); if (i > 0 && (cut < 0 || i < cut)) cut = i; });
      const e = s => s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
      x.innerHTML = cut > 0 ? '<span class="vg-s">' + e(full.slice(0, cut)) + '</span><span class="vg-f">' + e(full.slice(cut)) + '</span>' : '<span class="vg-s">' + e(full) + '</span>';
      x.classList.add('vg-sb'); x.dataset.vgs = full;
      const it = x.parentElement; if (it && !it.title) it.title = full;
    });
  }

  /* ---------- Sidebar Padrão Oficial: Aulas → Treinar (4) → Revisar (4) ---------- */
  const DISP_STD = /^(dic|th)\d*$/i.test(K) || html.classList.contains('vidro-aula') || /[?&]parte=pratica/i.test(location.search);
  const CADERNO_K = { huma: 1, prev: 1, img: 1, lab: 1, to: 1 };

  function acharNavSidebar() {
    return D.querySelector('#tabbtns') || D.querySelector('#nav') || D.querySelector('.sb-nav') || D.querySelector('#sbNav') || D.querySelector('#sidebar nav:not(.sb-partes)');
  }

  function fecharSidebarMobile() {
    const sb = D.querySelector('#sidebar, #side, #sb');
    if (sb && sb.classList.contains('open')) sb.classList.remove('open');
    D.body.classList.remove('sb-open', 'drawer');
    const app = D.getElementById('app');
    if (app && app.classList.contains('open')) app.classList.remove('open');
  }

  function irHash(h) {
    if (!h) return false;
    const alvo = h.startsWith('#') ? h : '#' + h;
    if (location.hash === alvo) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = alvo;
    fecharSidebarMobile();
    return true;
  }

  function clicarEl(el) {
    if (!el) return false;
    el.click();
    fecharSidebarMobile();
    return true;
  }

  /* ---------- Seletor de Arenas por aula ---------- */
  function coletarArenasPorAula(nav) {
    const out = [];
    if (!nav) return out;
    if (K === 'micro' || K === 'semio') {
      nav.querySelectorAll('.grp[data-g]').forEach(g => {
        const gid = g.getAttribute('data-g');
        if (!gid || gid === '_rev') return;
        const tEl = g.querySelector('.gh .t');
        const full = tEl ? txt(tEl).replace(/\d+\s+de\s+\d+\s+segmentos/i, '').trim() : gid;
        const m = /^(Aula\s*\d+)\s*[·:\-–]?\s*(.*)$/i.exec(full);
        out.push({ tag: m ? m[1] : gid.toUpperCase(), titulo: m && m[2] ? m[2] : full, ir: () => irHash('#' + gid + '/arena') });
      });
      return out;
    }
    if (K === 'pato') {
      nav.querySelectorAll('.it[data-seg="arena"]').forEach(it => {
        const key = it.getAttribute('data-key');
        const grp = it.closest('.grp');
        const lbl = grp ? txt(grp.querySelector('.grp-h .lbl')) : key;
        const m = /^([^·]+)\s*·\s*(.*)$/.exec(lbl);
        out.push({ tag: m ? m[1].trim() : 'Aula', titulo: m ? m[2].trim() : lbl, ir: () => clicarEl(it) });
      });
      return out;
    }
    if (K === 'farmaco') {
      D.querySelectorAll('.it[data-id^="arena-"]').forEach(it => {
        const grp = it.closest('.grp');
        const lbl = grp ? txt(grp.querySelector('.grp-h .lbl')) : it.getAttribute('data-id');
        const m = /^(Aula[^:·]+)[:·]\s*(.*)$/i.exec(lbl);
        const aid = it.getAttribute('data-id');
        out.push({ tag: m ? m[1].trim() : 'Aula', titulo: m ? m[2].trim() : lbl, ir: () => { if (!clicarEl(it)) irHash('#' + aid); } });
      });
      return out;
    }
    return out;
  }

  function abrirSeletorArenas(nav) {
    const lista = coletarArenasPorAula(nav);
    if (lista.length <= 1) return false;
    D.querySelector('.vg-ar-bg')?.remove();
    const bg = D.createElement('div');
    bg.className = 'vg-ar-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-modal', 'true');
    bg.setAttribute('aria-label', 'Escolher Arena por aula');
    const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    bg.innerHTML =
      '<div class="vg-ar-box">' +
        '<div class="vg-ar-top">' +
          '<div><h2>' + (window.VGIcone ? window.VGIcone('jogo') + ' ' : '') + 'Arena</h2><p>Escolha a aula em que você quer jogar e testar o raciocínio.</p></div>' +
          '<button type="button" class="vg-ar-x" aria-label="Fechar">×</button>' +
        '</div>' +
        '<div class="vg-ar-grid">' +
          lista.map((a, i) =>
            '<button type="button" class="vg-ar-card" data-ar-i="' + i + '">' +
              '<small>' + e(a.tag) + '</small>' +
              '<b>' + e(a.titulo) + '</b>' +
              '<span>Jogar Arena</span>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</div>';
    function fechar() {
      bg.remove();
      D.removeEventListener('keydown', onKey, true);
    }
    function onKey(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(); }
    }
    bg.addEventListener('click', ev => {
      if (ev.target === bg || ev.target.closest('.vg-ar-x')) { fechar(); return; }
      const c = ev.target.closest('[data-ar-i]');
      if (c) {
        const item = lista[+c.getAttribute('data-ar-i')];
        fechar();
        if (item && item.ir) item.ir();
      }
    });
    D.addEventListener('keydown', onKey, true);
    D.body.appendChild(bg);
    fecharSidebarMobile();
    return true;
  }

  /* ---------- 📚 Referências (ABNT) por aula ----------
     Dados em _tema/referencias.json, gerados pelo referencias.py. Slide não é fonte: só livro,
     artigo, diretriz/manual, lei/resolução e site de instituição. A aula aberta vem primeiro, aberta. */
  let refsCache = null;
  function carregarRefs() {
    if (refsCache) return refsCache;
    const url = SRC_SEG ? new URL('referencias.json', SRC_SEG).href : '../_tema/referencias.json';
    refsCache = fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(e => { refsCache = null; throw e; });
    return refsCache;
  }
  function aulaAtualRefs(aulas) {
    const ids = new Set(aulas.map(a => a.id));
    const h = (location.hash || '').replace(/^#/, '');
    let m = /^(a\d+|vir|pega)\b/.exec(h);
    if (m && ids.has(m[1])) return m[1];
    if (K === 'pato') {
      const on = D.querySelector('.grp.on[data-key], .it.active[data-key]');
      const k = on && on.getAttribute('data-key');
      if (k && ids.has(k)) return k;
    }
    if (K === 'farmaco') {
      const on = D.querySelector('.it.on[data-id], .it.active[data-id]');
      const raw = (on && on.getAttribute('data-id')) || h;
      m = /^(?:arena-)?([a-z])(?:\d+|quiz|-cob)?$/i.exec(raw);
      if (m && ids.has(m[1].toLowerCase())) return m[1].toLowerCase();
      const grp = on && on.closest('.grp');
      const prim = grp && grp.querySelector('.it[data-id]');
      const mp = prim && /^([a-z])\d+$/i.exec(prim.getAttribute('data-id') || '');
      if (mp && ids.has(mp[1].toLowerCase())) return mp[1].toLowerCase();
    }
    if (K === 'port') {
      const PORT_A = { cons: 'a1', anam: 'a2', pront: 'a3', atest: 'a4', laudo: 'a5', presc: 'a6', sum: 'a7', obito: 'a8' };
      const on = D.querySelector('#nav .nv.on[data-v="mod"][data-id]');
      const mapped = on && PORT_A[on.getAttribute('data-id')];
      if (mapped && ids.has(mapped)) return mapped;
    }
    /* reserva: o item ativo da barra lateral diz "Aula N" */
    const nav = acharNavSidebar();
    const at = nav && nav.querySelector('.on, .active, .open');
    m = at && /aula\s*(\d+)/i.exec(txt(at.closest('.grp') || at));
    if (m) { const a = aulas.find(x => new RegExp('^Aulas?\\s*' + m[1] + '\\b|\\b' + m[1] + '\\s*[–-]', 'i').test(x.t)); if (a) return a.id; }
    return '';
  }
  function abrirReferencias() {
    D.querySelector('.vg-ar-bg')?.remove();
    const bg = D.createElement('div');
    bg.className = 'vg-ar-bg vg-refs-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-modal', 'true');
    bg.setAttribute('aria-label', 'Referências bibliográficas');
    bg.innerHTML = '<div class="vg-ar-box vg-refs-box"><div class="vg-ar-top"><div><h2>' + (window.VGIcone ? window.VGIcone('livro') + ' ' : '') + 'Referências</h2>' +
      '<p>Fontes de cada aula, em ABNT (NBR 6023). Slides são guia de montagem do material, não fonte.</p></div>' +
      '<button type="button" class="vg-ar-x" aria-label="Fechar">×</button></div><div class="vg-refs-corpo"><p class="vg-refs-msg">Carregando…</p></div></div>';
    function fechar() { bg.remove(); D.removeEventListener('keydown', onKey, true); }
    function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(); } }
    bg.addEventListener('click', ev => { if (ev.target === bg || ev.target.closest('.vg-ar-x')) fechar(); });
    D.addEventListener('keydown', onKey, true);
    D.body.appendChild(bg);
    fecharSidebarMobile();
    const corpo = bg.querySelector('.vg-refs-corpo');
    const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /* o texto vem do nosso JSON (só <b> e entidades); links viram <a> */
    const lig = s => s.replace(/(https?:\/\/[^\s<]+?)(\.?)(?=\s|$|<)/g, (m, u, p) => '<a href="' + u.replace(/"/g, '%22') + '" target="_blank" rel="noopener">' + u + '</a>' + p);
    carregarRefs().then(dados => {
      const mat = dados[K];
      if (!mat || !mat.aulas || !mat.aulas.length) { corpo.innerHTML = '<p class="vg-refs-msg">As referências desta matéria ainda não foram cadastradas.</p>'; return; }
      const atual = aulaAtualRefs(mat.aulas);
      const ord = atual ? [mat.aulas.find(a => a.id === atual), ...mat.aulas.filter(a => a.id !== atual)] : mat.aulas;
      corpo.innerHTML = ord.map(a =>
        '<details class="vg-refs-aula"' + (a.id === atual ? ' open' : '') + '>' +
          '<summary><span>' + e(a.t) + '</span>' + (a.id === atual ? '<em>aula aberta</em>' : '') + '<small>' + a.r.length + '</small></summary>' +
          '<ul>' + a.r.map(r => '<li>' + lig(r) + '</li>').join('') + '</ul>' +
        '</details>').join('');
    }).catch(() => { corpo.innerHTML = '<p class="vg-refs-msg">Não foi possível carregar as referências agora. Tente de novo em instantes.</p>'; });
    return true;
  }

  /* Mapa explícito e determinístico das 8 rotas para cada arquitetura */
  function setSimModo(m) {
    window.__vgSimModo = m || '';
    if (window.VGSim && typeof window.VGSim.setModo === 'function') window.VGSim.setModo(m || '');
  }

  function navegarStd(id) {
    const nav = acharNavSidebar();
    if (id === 'flashcards') {
      if (window.VGFlash && typeof window.VGFlash.abrir === 'function') { fecharSidebarMobile(); window.VGFlash.abrir(K); return; }
      clicarEl(nav && nav.querySelector('[data-key="flash"],[data-v="flash"],[data-id="flash"]'));
      return;
    }
    if (id === 'frageis') {
      if (window.VGVerif && typeof window.VGVerif.abrirPainel === 'function') { fecharSidebarMobile(); window.VGVerif.abrirPainel(); return; }
      return;
    }

    if (id === 'refs') { abrirReferencias(); return; }

    if (id === 'arena' && abrirSeletorArenas(nav)) return;

    if (id === 'provas') setSimModo('provas');
    else if (id === 'simulados') setSimModo('simulados');

    /* 1. Cadernos JSON (huma, prev, img, lab, to) */
    if (CADERNO_K[K]) {
      const temCair = (K === 'huma' || K === 'prev' || K === 'to');
      const temHora = (K === 'img' || K === 'lab');
      const mapa = {
        provas: '#simulados',
        simulados: '#simulados',
        arena: '#arena',
        revisao: temHora ? '#hora' : '#revisao',
        raiox: temCair ? '#cair' : (temHora ? '#raiox' : '#revisao'),
        minha: '#minha'
      };
      irHash(mapa[id]);
      setTimeout(() => { setSimModo(window.__vgSimModo); montarSidebarPadrao(); }, 30);
      return;
    }

    /* 2. Microbiologia e Semiologia (const DATA) */
    if (K === 'micro' || K === 'semio') {
      if (id === 'arena') {
        const m = /^#?(a\d+)\b/.exec(location.hash || '');
        irHash('#' + (m ? m[1] : 'a1') + '/arena');
        return;
      }
      const mapa = {
        provas: '#sim',
        simulados: '#sim',
        revisao: '#r1h',
        raiox: '#cai',
        minha: '#my'
      };
      irHash(mapa[id]);
      setTimeout(() => { setSimModo(window.__vgSimModo); montarSidebarPadrao(); }, 30);
      return;
    }

    /* 3. Farmacologia (panes com data-id) */
    if (K === 'farmaco') {
      const mapa = {
        provas: 'sim-grade',
        simulados: 'sim-grade',
        arena: 'arena',
        revisao: 'r-resumo',
        raiox: 'f-raiox',
        minha: 'mrev'
      };
      const alvo = mapa[id];
      if (!clicarEl(nav && nav.querySelector('.it[data-id="' + alvo + '"]'))) irHash('#' + alvo);
      setTimeout(() => { setSimModo(window.__vgSimModo); montarSidebarPadrao(); }, 30);
      return;
    }

    /* 4. Patologia (TABS com button.grp-h[data-key] / .it[data-key][data-seg]) */
    if (K === 'pato' && nav) {
      if (id === 'arena') {
        const ativo = nav.querySelector('.grp.open .it[data-seg="arena"]') || nav.querySelector('.it[data-seg="arena"]');
        clicarEl(ativo);
        return;
      }
      const sels = {
        provas: ['button.grp-h[data-key="simgrade"]', '.it[data-key="simgrade"]'],
        simulados: ['button.grp-h[data-key="simgrade"]', '.it[data-key="simgrade"]'],
        revisao: ['.it[data-key="revisao"][data-seg="rev1h"]', '.it[data-key="revisao"][data-seg="capa"]', 'button.grp-h[data-key="revisao"]'],
        raiox: ['.it[data-key="revisao"][data-seg="cair"]', '.it[data-key="revisao"][data-seg="rank"]', 'button.grp-h[data-key="revisao"]'],
        minha: ['.it[data-key="revisao"][data-seg="minha"]', 'button.grp-h[data-key="revisao"]']
      }[id] || [];
      for (const s of sels) { if (clicarEl(nav.querySelector(s))) break; }
      setTimeout(() => { setSimModo(window.__vgSimModo); montarSidebarPadrao(); }, 80);
      return;
    }

    /* 5. Português II (.nv com data-v) */
    if (K === 'port' && nav) {
      const mapa = {
        provas: 'sim',
        simulados: 'sim',
        arena: 'arena',
        revisao: 'rfin',
        raiox: 'cair',
        minha: 'meu'
      };
      clicarEl(nav.querySelector('.nv[data-v="' + mapa[id] + '"]'));
      setTimeout(() => { setSimModo(window.__vgSimModo); montarSidebarPadrao(); }, 30);
      return;
    }
  }

  function idAtivoAtual() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    const sm = window.__vgSimModo === 'provas' ? 'provas' : 'simulados';
    if (CADERNO_K[K]) {
      if (h === 'somativas' || h === 'parciais') return 'provas';
      if (h === 'simulados') return sm;
      if (h === 'arena') return 'arena';
      if (h === 'cair' || h === 'raiox' || h === 'cai' || h === 'repetem') return 'raiox';
      if (h === 'revisao' || h === 'hora') return 'revisao';
      if (h === 'minha') return 'minha';
      return '';
    }
    if (K === 'micro' || K === 'semio') {
      if (h === 'pro' || h === 'som') return 'provas';
      if (h === 'sim') return sm;
      if (/\/arena$/.test(h)) return 'arena';
      if (h === 'r1h' || h.startsWith('rev')) return 'revisao';
      if (h === 'cai' || h.startsWith('rx')) return 'raiox';
      if (h === 'my') return 'minha';
      return '';
    }
    if (K === 'farmaco') {
      if (/^simu/.test(h)) return 'provas';
      if (h === 'sim-grade') return sm;
      if (/^sim-/.test(h)) return 'simulados';
      if (h === 'arena' || /^arena-/.test(h)) return 'arena';
      if (h === 'r-resumo' || /^r-/.test(h)) return 'revisao';
      if (h === 'f-raiox' || /^f-/.test(h)) return 'raiox';
      if (h === 'mrev') return 'minha';
      return '';
    }
    if (K === 'port') {
      const on = D.querySelector('#nav .nv.on');
      const v = on && on.getAttribute('data-v');
      if (v === 'sim') return sm;
      return { arena: 'arena', rfin: 'revisao', cair: 'raiox', meu: 'minha' }[v] || '';
    }
    if (K === 'pato') {
      const on = D.querySelector('.it.active, .grp.on');
      const key = on && on.getAttribute('data-key'), seg = on && on.getAttribute('data-seg');
      if (key === 'banco' || key === 'simulados') return 'provas';
      if (key === 'simgrade') return sm;
      if (/^simulado\d/.test(key || '')) return 'simulados';
      if (seg === 'arena') return 'arena';
      if (key === 'revisao' && seg === 'minha') return 'minha';
      if (key === 'revisao' && (seg === 'cair' || seg === 'rank')) return 'raiox';
      if (key === 'revisao') return 'revisao';
      return '';
    }
    return '';
  }

  function esconderLegadosFinais(nav) {
    /* Esconde os blocos/itens finais despadronizados (preservando aulas e Provas práticas) */
    const reBlocoFinal = /(provas e revis|treino e revis|provas e simulad|provas e reta final|simulados da prova|^[^\wÀ-ú]*simulados\b|revis[aã]o final|reta final|estudo e revis|arena dos gr[aá]ficos|foco do professor|somativas\s*\(espelhos|somativas em quest|5 parciais|flashcards)/i;
    const reItemFinal = /(simulados|provas anteriores|5 parciais|somativas em quest|quest[oõ]es das? (parcia|somativa)|parciais$|somativas 8|quest[oõ]es autorais|treino por aula|revis[aã]o final|revis[aã]o em 1 hora|reta final|o que vai cair|raio-?x|flashcards|minha revis[aã]o|termos a|documentos lado|pegadinhas · checklist|frequ[eê]ncia na prova|^arena$)/i;

    /* 1. Cabeçalhos e itens agrupados pelo foco.js (.vgf-rx = rx-provas, rx-final, rx-treino) e bloco provas da Patologia */
    nav.querySelectorAll('.vgf-rx, [data-g^="rx-"], [data-vgf-g^="rx-"], [data-bloco="provas"]').forEach(el => {
      if (el.closest('.vg-sb-std')) return;
      if (!el.classList.contains('vg-sb-leg-hide')) el.classList.add('vg-sb-leg-hide');
      if (el.getAttribute('data-bloco') === 'provas' && el.nextElementSibling && el.nextElementSibling.classList.contains('sb-bloco-c')) {
        if (!el.nextElementSibling.classList.contains('vg-sb-leg-hide')) el.nextElementSibling.classList.add('vg-sb-leg-hide');
      }
    });

    /* 2. Grupos inteiros (.grp, .sb-bloco + irmão, [data-g="_rev"]) e subtítulos .sb-sec finais */
    nav.querySelectorAll('.grp, .sb-bloco, [data-g="_rev"], .sb-sec').forEach(bl => {
      if (bl.closest('.vg-sb-std')) return;
      const head = bl.querySelector('.grp-h, .lbl') || bl;
      const t = txt(head);
      if (/provas pr[aá]ticas|^aula\s*\d/i.test(t)) return;
      if (reBlocoFinal.test(t) || bl.getAttribute('data-g') === '_rev') {
        if (!bl.classList.contains('vg-sb-leg-hide')) bl.classList.add('vg-sb-leg-hide');
        if (bl.classList.contains('sb-bloco') && bl.nextElementSibling && bl.nextElementSibling.classList.contains('sb-bloco-c')) {
          if (!bl.nextElementSibling.classList.contains('vg-sb-leg-hide')) bl.nextElementSibling.classList.add('vg-sb-leg-hide');
        }
      }
    });

    /* 3. Separadores .sb-sec ("Provas e revisão") e botões soltos depois dele (Cadernos / Português) */
    let escondendo = false;
    [...nav.children].forEach(ch => {
      if (ch.classList.contains('vg-sb-std') || ch.id === 'zerar') return;
      const t = txt(ch);
      if (ch.matches('.sb-sec, .grp') && reBlocoFinal.test(t) && !/provas pr[aá]ticas/i.test(t)) {
        escondendo = true;
        if (!ch.classList.contains('vg-sb-leg-hide')) ch.classList.add('vg-sb-leg-hide');
        return;
      }
      if (escondendo) {
        if (/provas pr[aá]ticas|fontes e atualiza/i.test(t) || ch.matches('.sb-sec')) { escondendo = false; return; }
        if (!ch.classList.contains('vg-sb-leg-hide')) ch.classList.add('vg-sb-leg-hide');
      } else if (ch.matches('a, button, .it, .nv') && !ch.classList.contains('vgf-h') && reItemFinal.test(t)) {
        if (!ch.classList.contains('vg-sb-leg-hide')) ch.classList.add('vg-sb-leg-hide');
      }
    });
  }

  function montarSidebarPadrao() {
    if (DISP_STD) return;
    const nav = acharNavSidebar();
    if (!nav || !nav.children.length) return;

    esconderLegadosFinais(nav);

    let box = nav.querySelector(':scope > .vg-sb-std');
    if (!box) {
      box = D.createElement('div');
      box.className = 'vg-sb-std';
      box.setAttribute('aria-label', 'Treinar e Revisar');
      const itens = [
        { sec: 'Treinar' },
        { id: 'provas', ic: 'nota', lb: 'Provas anteriores' },
        { id: 'simulados', ic: 'relogio', lb: 'Simulados' },
        { id: 'flashcards', ic: 'cartas', lb: 'Flashcards' },
        { id: 'arena', ic: 'jogo', lb: 'Arena' },
        { sec: 'Revisar' },
        { id: 'revisao', ic: 'raio', lb: 'Revisão em 1 hora' },
        { id: 'raiox', ic: 'chama', lb: 'O que mais cai · Raio-X' },
        { id: 'frageis', ic: 'alvo', lb: 'Meus pontos frágeis' },
        { id: 'minha', ic: 'lapis', lb: 'Minha revisão' },
        { sec: 'Fontes' },
        { id: 'refs', ic: 'livro', lb: 'Referências' }
      ];
      box.innerHTML = itens.map(it => it.sec
        ? '<div class="vg-sb-std-h">' + it.sec + '</div>'
        : '<button type="button" class="vg-sb-std-btn" data-vg-std="' + it.id + '"' + (it.id === 'frageis' ? ' title="Atalho: Alt+X"' : '') + '>' +
            '<span class="vg-sb-std-ic">' + (window.VGIcone ? window.VGIcone(it.ic) : '') + '</span>' +
            '<span class="vg-sb-std-lb">' + it.lb + '</span>' +
            (it.id === 'frageis' ? '<span class="vg-sb-std-bd" data-vg-fr-bd style="display:none"></span>' : '') +
          '</button>'
      ).join('');

      box.addEventListener('click', e => {
        const btn = e.target.closest('[data-vg-std]');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        navegarStd(btn.dataset.vgStd);
      });

      /* Na Patologia, insere antes de "Provas práticas" se existir; nos demais, no fim da sidebar */
      const pratica = [...nav.children].find(ch => /provas pr[aá]ticas/i.test(txt(ch)));
      if (pratica) nav.insertBefore(box, pratica);
      else nav.appendChild(box);
    }

    /* Destaca botão ativo + atualiza badge de pontos frágeis (100% idempotente) */
    const ativo = idAtivoAtual();
    box.querySelectorAll('[data-vg-std]').forEach(b => {
      const on = b.dataset.vgStd === ativo;
      if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
    });
    const bd = box.querySelector('[data-vg-fr-bd]');
    if (bd && window.VGVerif && typeof window.VGVerif.resumo === 'function') {
      const r = window.VGVerif.resumo();
      const n = (r && r.frageis && r.frageis.length) || 0;
      const want = n > 0 ? String(n) : '';
      if (bd.textContent !== want) bd.textContent = want;
      const disp = n > 0 ? '' : 'none';
      if (bd.style.display !== disp) bd.style.display = disp;
    }
  }

  /* ---------- contenção de cor: emojis da barra lateral em cinza ----------
     O emoji continua (cada aula tem o seu desenho; busca e grifos leem o mesmo texto), mas sem cor:
     vai para um <span class="vg-emo"> que o CSS deixa monocromático. Idempotente: só embrulha emoji solto. */
  const EMO = /(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*)/u;
  if (!D.getElementById('vg-emo-css')) {
    const st = D.createElement('style'); st.id = 'vg-emo-css';
    st.textContent =
      'html[data-vidro]:not([data-vidro="th4"]) .vg-emo{filter:grayscale(1);opacity:.72}' +
      'html[data-vidro]:not([data-vidro="th4"])[data-theme="dark"] .vg-emo,' +
      'html[data-vidro]:not([data-vidro="th4"]) .vgf-g5 .vg-emo{filter:grayscale(1) brightness(1.35);opacity:.82}';
    D.head.appendChild(st);
  }
  function emojisCinza() {
    if (K === 'th4') return;
    const alvo = SB && D.querySelector(SB);
    const raizes = new Set();
    if (alvo) { const r = alvo.closest('nav,aside,#nav,#side,.side,.sidebar,.sb,#sidebar'); if (r) raizes.add(r); }
    try { const nv = acharNavSidebar(); if (nv) raizes.add(nv); } catch (e) {}
    D.querySelectorAll('.vg-sb-std').forEach(r => raizes.add(r));
    raizes.forEach(r => {
      const w = D.createTreeWalker(r, NodeFilter.SHOW_TEXT, { acceptNode: n => (EMO.test(n.nodeValue) && !(n.parentNode && n.parentNode.closest && n.parentNode.closest('.vg-emo,script,style'))) ? 1 : 3 });
      const nos = []; let n; while ((n = w.nextNode())) nos.push(n);
      nos.forEach(n => {
        const partes = n.nodeValue.split(EMO);
        const fr = D.createDocumentFragment();
        partes.forEach((p, i) => { if (!p) return; if (i % 2) { const s = D.createElement('span'); s.className = 'vg-emo'; s.setAttribute('aria-hidden', 'true'); s.textContent = p; fr.appendChild(s); } else fr.appendChild(D.createTextNode(p)); });
        n.parentNode.replaceChild(fr, n);
      });
    });
  }

  /* ---------- varredura ---------- */
  function run() {
    try { sidebar(); } catch (e) { /* nunca quebra o master */ }
    try { montarSidebarPadrao(); } catch (e) { /* nunca quebra o master */ }
    try { emojisCinza(); } catch (e) { /* nunca quebra o master */ }
    try {
      if (html.classList.contains('vidro-aula') && K === 'pato') patoAula();
      else if (K === 'farmaco') farmaco();
      else if (K === 'micro' || K === 'semio') micro();
      else if (K === 'huma' || K === 'prev' || K === 'img' || K === 'lab' || K === 'dic' || K === 'to') humaPrev();
    } catch (e) { /* nunca quebra o master */ }
  }
  let t = 0, sbRaf = 0;
  const later = () => { if (!t) t = setTimeout(() => { t = 0; run(); }, 80); };
  const sbSoon = () => { if (!sbRaf) sbRaf = requestAnimationFrame(() => { sbRaf = 0; try { sidebar(); } catch (e) {} }); };
  /* ---------- barra fina de progresso de leitura (2.5 px no topo, na cor da matéria) ---------- */
  function initReadBar() {
    if (!K || K === 'th4' || window.__vgIndex || D.querySelector('.vg-readbar')) return;
    const rb = D.createElement('div'); rb.className = 'vg-readbar'; rb.setAttribute('aria-hidden', 'true');
    const fi = D.createElement('i'); rb.appendChild(fi); D.body.appendChild(rb);
    let raf = 0, vis = false, lastP = -1, alvo = null;
    const medir = () => {
      raf = 0;
      const el = (alvo && alvo !== D && alvo !== window && alvo.scrollHeight > alvo.clientHeight + 40)
        ? alvo : (D.scrollingElement || D.documentElement);
      const max = (el.scrollHeight || 0) - (el.clientHeight || innerHeight);
      const st = el.scrollTop != null ? el.scrollTop : scrollY;
      const show = max > 180 && st > 14;
      const p = show ? Math.max(0, Math.min(1, st / max)) : 0;
      if (show !== vis) { vis = show; rb.style.opacity = show ? '1' : '0'; }
      if (Math.abs(p - lastP) > 0.002) { lastP = p; fi.style.transform = 'scaleX(' + p.toFixed(4) + ')'; }
    };
    const onScroll = e => {
      const t = e && e.target;
      if (t && t.nodeType === 1 && !t.closest('nav,aside,#sidebar,#side,.sidebar,.sb,.vg-ar-box,.vgv-gav')) alvo = t;
      else if (!t || t === D || t === window) alvo = D.scrollingElement || D.documentElement;
      if (!raf) raf = requestAnimationFrame(medir);
    };
    addEventListener('scroll', onScroll, { passive: true, capture: true });
    addEventListener('hashchange', () => { alvo = null; if (!raf) raf = requestAnimationFrame(medir); });
  }

  function start() {
    run();
    initReadBar();
    // a barra lateral é ajustada antes do próximo quadro desenhar (coalescido por rAF para não rodar dezenas de vezes na mesma mutação)
    new MutationObserver(() => { sbSoon(); later(); }).observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    addEventListener('hashchange', later);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
