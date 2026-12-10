(function () {
  'use strict';
  function resolverPeriodoUrl(hash, search) {
    const n = /^#p(\d+)$/.exec(hash)?.[1] || new URLSearchParams(search).get('p');
    return /^[1-9]\d*$/.test(n) ? Number(n) : null;
  }
  function resolverRedirecionamentoAcesso(status,n,path) {
    if (status === 401) return '/entrar.html?volta='+encodeURIComponent(path+'?p='+n);
    return status === 403 ? '/conta.html?periodo='+n : null;
  }
  function urlAulaMaster(k,bid,href) {
    if (k === 'port' || ['pega','vir','doc','_custom'].includes(bid)) return href;
    if (k === 'pato') return href+'?aula='+encodeURIComponent(bid);
    if (k === 'farmaco') return href+'#'+bid+('kmn'.includes(bid)?'0':'1');
    return href+'#'+encodeURIComponent(bid)+(['micro','semio'].includes(k)?'/s1':'');
  }
  function resolverImgCarta(src,href) {
    try {
      const url = new URL(src,new URL(href,globalThis.location?.href));
      return ['https:','http:','file:'].includes(url.protocol) ? url.href : '';
    } catch (_) { return ''; }
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {urlAulaMaster,resolverImgCarta,resolverPeriodoUrl,resolverRedirecionamentoAcesso}; return;
  }
  const M = window.VGFsrsMotor, D = window.VGFlashDados;
  const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g,
    c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const app = $('fc-app'), abas = ['Baralhos','Revisar','Estatísticas','Ajustes FSRS'];
  const ic = n => window.VGIcone(n);
  const botao = (acao,rotulo,attrs='',pri=false) => `<button class="vg-btn vg-btn--${pri?'pri':'sec'}" data-acao="${acao}" ${attrs}>${rotulo}</button>`;
  const pct = n => n == null ? '—' : n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const dias = n => n == null ? '—' : n.toLocaleString('pt-BR',{maximumFractionDigits:1})+' d';
  const sel = (campo,v) => `${campo}="${esc(v)}"`;
  const marca = (acao,label,valor) => `<label><input type="checkbox" data-campo="${acao}" ${valor?'checked':''}>${label}</label>`;
  const cache = new Map(), abertas = new Set();
  let aba = 0, periodo, cat, perfil, stats, entradas = [], atual, virada, escopo, historico = [], ultimas = [];
  let edicao = 0, versaoFila = 0, escopoPrevisao = '', avisoTimer, pendentes = 0;
  function mensagem(msg) {
    $('fc-aviso').textContent = msg;
    clearTimeout(avisoTimer); avisoTimer = setTimeout(() => {$('fc-aviso').textContent='';},4000);
  }
  function deck(k) {
    if (!cache.has(k)) cache.set(k,D.buscarBaralho(k).catch(e => {cache.delete(k); throw e;}));
    return cache.get(k);
  }
  function materia(k) { return cat.materias.find(m => m.k === k); }
  function opcoesMat() { return cat.materias.map(m => `<option value="${esc(m.k)}">${esc(m.nome)}</option>`).join(''); }
  function contexto(k,agora) {
    const ler = chave => { try {return JSON.parse(localStorage.getItem(chave));} catch (_) {return null;} };
    const estado = D.lerEstado(k,agora);
    const liberadas = estado.tudo ? Object.keys(materia(k).cartasPorAula) : estado.lib;
    return {agora,perfil,blocos:cat.blocos,liberadas,focoObj:ler('vg-foco:'+k),retaObj:ler('vg-reta:'+k)};
  }
  function estadoCartas() {
    const estados = {}, cartas = {};
    for (const m of cat.materias) {
      const S = estados[m.k] = D.lerEstado(m.k), lista = cartas[m.k] = [];
      const vistos = {};
      for (const id of Object.keys(S.s)) {
        const bid = id.split(':')[0];
        if (!(bid in m.cartasPorAula)) continue;
        lista.push({id,bid}); vistos[bid] = (vistos[bid] || 0)+1;
      }
      for (const [bid,n] of Object.entries(m.cartasPorAula)) {
        if (!S.tudo && !S.lib.includes(bid)) continue;
        for (let i=vistos[bid] || 0; i<n; i++) lista.push({bid});
      }
      for (const c of S.custom) lista.push({id:'_custom:'+c.id,bid:'_custom'});
    }
    return {estadosPorMat:estados,cartasPorMat:cartas};
  }
  function blocos() {
    const custom = {};
    for (const id of [...cat.materias.map(m => m.k),...cat.blocos.map(b => b.id)]) {
      if (perfil.datasCustom[id]) custom[id] = perfil.datasCustom[id];
    }
    return M.resumirBlocosProximos(cat.blocos,custom,Date.now(),perfil.pilotoAuto);
  }
  function radar() {
    const lista = blocos();
    return lista.length ? `<section class="fc-panel"><h2>Próximas provas</h2>${lista.map(b =>
      `<p><b>${esc(b.rotulo)}</b> · ${b.diasAte ? 'em '+b.diasAte+' dias':'hoje'} · ${pct(Math.max(perfil.retencaoBase,b.retencao)*100)}<br>${b.materias.map(k=>esc(materia(k)?.nome || k)).join(', ')}</p>`).join('')}</section>` : '';
  }
  async function linhaMateria(m) {
    const S = D.lerEstado(m.k), total = D.contarHojePeriodo({materias:[m]},perfil);
    const ret = stats.porMateria.find(p => p.k === m.k);
    const prox = M.resolverProvaMateria(m.k,'_custom',contexto(m.k,Date.now()));
    const args = sel('data-k',m.k);
    let lista = '';
    if (abertas.has(m.k)) {
      const d = await deck(m.k);
      lista = `<p>${botao('todas',S.tudo?'Voltar à seleção de aulas':'Liberar todas as aulas',args)}</p>` +
        d.baralhos.map(b => {
          const attrs = args+' '+sel('data-bid',b.id), liberada = S.tudo || S.lib.includes(b.id);
          return `<div class="fc-row fc-between fc-aula"><span>${esc(b.t)} <small>(${b.cards.length})</small></span><div class="fc-row">
            ${botao('aula',liberada?'Na lista':'+ Adicionar',attrs+` aria-pressed="${liberada}"`)}
            ${botao('estudar','Estudar aula',attrs)}</div></div>`;
        }).join('');
    }
    return `<article class="fc-panel" style="--mat-c:${m.corClaro};--mat-d:${m.corEscuro}"><div class="fc-row fc-between"><div>
      <button class="fc-lesson" data-acao="expandir" ${args} aria-expanded="${abertas.has(m.k)}"><span class="fc-dot"></span>${esc(m.nome)}</button>
      <div class="fc-muted">${total.aulasLiberadas}/${m.aulas} aulas · ${total.total} para hoje · Retenção ${pct(ret?.retencao30d)}
      ${prox.ativo?' · '+esc(prox.rotulo):''}</div></div>${botao('estudar','Estudar',args)}</div>${lista}</article>`;
  }
  async function baralhos() {
    const t = D.contarHojePeriodo(cat,perfil), hoje = stats.heatmap[83].n;
    const linhas = await Promise.all(cat.materias.map(linhaMateria));
    return `<h1>Baralhos</h1>${radar()}<section class="fc-panel fc-hoje"><h2>Para hoje</h2>
      <p><strong class="fc-num">${t.total}</strong> cartas</p><p>${t.revApr} em revisão ou aprendizagem · ${t.novas} novas</p>
      <progress value="${hoje}" max="${Math.max(1,hoje+t.total)}" aria-label="Progresso de hoje"></progress>
      <p>${hoje} avaliações hoje · Sequência de ${stats.streak} dias · Retenção ${pct(stats.retencao30d)} (meta ${pct(perfil.retencaoBase*100)})</p>
      <div class="fc-row">${botao('estudar','Estudar tudo de hoje','',true)}${botao('gerenciar','Gerenciar aulas')}
      ${marca('misturar','Misturar matérias',perfil.misturar)}</div></section><h2 id="fc-materias">Matérias</h2>${linhas.join('')}`;
  }
  function restantesNovas() {
    if (!perfil.limNov) return Infinity;
    return Math.max(0,cat.materias.reduce((n,m) => {
      const d = D.lerEstado(m.k).dia; return n+(d.extraNov || 0)-Object.keys(d.nov).length;
    },perfil.limNov));
  }
  async function iniciarRevisao(k,bid) {
    const vez = ++versaoFila;
    aba = 1; escopo = {k,bid}; historico=[]; ultimas=[]; atual=null; entradas=[]; virada=false;
    nav(); app.innerHTML='<h1>Revisar</h1><p>Carregando cartas…</p>';
    const grupos = await Promise.all(cat.materias.filter(m => !k || m.k === k).map(async m => {
      const S = D.lerEstado(m.k);
      const precisa = !!bid || S.tudo || S.lib.length > 0;
      const d = precisa ? await deck(m.k) : {baralhos:[]};
      const visiveis = d.baralhos.filter(b => bid ? b.id === bid : S.tudo || S.lib.includes(b.id));
      if (!bid && S.custom.length) visiveis.push({id:'_custom',t:'Meus flashcards',cards:S.custom});
      return visiveis.flatMap(b => b.cards.map(c => ({id:b.id === '_custom'?'_custom:'+c.id:M.idCarta(b,c),
        mat:m.k,bid:b.id,b,c,nv:M.nivelProva(c.c)})));
    }));
    if (vez !== versaoFila || aba !== 1) return;
    entradas=grupos.flat(); escolher(); await desenhar();
  }
  function escolher(evitarId) {
    const agora=Date.now(), estados=new Map(), metas=new Map(), contextos=new Map();
    const opcoes = entradas.map((x,ordem) => {
      if (!estados.has(x.mat)) {estados.set(x.mat,D.lerEstado(x.mat)); contextos.set(x.mat,contexto(x.mat,agora));}
      const S=estados.get(x.mat), chave=x.mat+':'+x.bid;
      if (!metas.has(chave)) metas.set(chave,M.resolverProvaMateria(x.mat,x.bid,{...contextos.get(x.mat),aulas:x.b.aulas}));
      const meta=metas.get(chave);
      return {...x,ordem,st:S.s[x.id],m:S.m[x.id],meta,urgencia:meta.urgencia};
    });
    const restNov = restantesNovas();
    const novas = opcoes.filter(x => M.faseCard(x.st,x.m) === 'new').length;
    pendentes = Math.min(novas,restNov) + opcoes.filter(x => M.faseCard(x.st,x.m) !== 'new' &&
      M.ehCardPendenteHoje(x.st,x.m,agora)).length;
    atual = M.escolherProximaCarta(opcoes,{agora,misturar:perfil.misturar,ultimasMats:ultimas,evitarId,
      restNov,pesos:perfil.pesos}); virada=false;
  }
  function formatar(s,href) {
    // Processa imagens como tokens separados para não aplicar markdown dentro de atributos HTML.
    return String(s || '').split(/(!\[[^\]]*\]\([^\s)]+\))/g).map(t => {
      const m = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(t);
      if (m) return `<img loading="lazy" src="${esc(resolverImgCarta(m[2],href))}" alt="${esc(m[1])}">`;
      return esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>').replace(/`([^`\n]+)`/g,'<code>$1</code>');
    }).join('');
  }
  function faces(c,href) {
    if (!c.cloze) return [formatar(c.f,href),formatar(c.v,href)];
    function frase(revelar) {
      return c.f.split(/(\{\{[^}]+\}\})/g).map(t => {
        if (!t.startsWith('{{')) return formatar(t,href);
        const l=M.lacuna(t.slice(2,-2)), oculta=!c.n || !l.n || c.n === l.n;
        if (!oculta) return esc(l.t);
        return revelar ? `<mark>${esc(l.t)}</mark>` : `[ ${esc(l.d || '…')} ]`;
      }).join('');
    }
    return [frase(false),frase(true)+(c.v?'\n'+formatar(c.v,href):'')];
  }
  function revisao() {
    const voltar=botao('aba','Ver baralhos','data-n="0"');
    const undo=botao('undo',ic('desfaz')+'Desfazer',historico.length?'':'disabled');
    if (!atual) return `<div class="fc-review"><h1>Revisar</h1><section class="fc-panel"><h2>${escopo?'Nenhuma carta pendente':'Escolha seu baralho'}</h2>
      <div class="fc-row">${voltar}${!escopo?botao('estudar','Estudar tudo de hoje','',true):''}
      ${perfil.limNov && restantesNovas() === 0?botao('extra','+10 novas hoje'):''}${undo}</div></section></div>`;
    const x=atual, m=materia(x.mat), S=D.lerEstado(x.mat), [frente,verso]=faces(x.c,m.href);
    const nome = !perfil.semAula && !S.semAula || virada ? `${esc(m.nome)} · ${esc(x.b.t)}` : 'Modo prova';
    const ctx=escopo?.k ? (perfil.semAula && !virada?'Sessão por matéria':'Sessão selecionada') : 'Tudo de hoje';
    const respostas=['Errei','Difícil','Bom','Fácil'].map((nome,n) => {
      const r=M.proxSrs(x.st,n,Date.now(),{...x.meta,pesos:perfil.pesos});
      return botao('avaliar',`${n+1} ${nome}<small>${esc(M.rotProx(r))}</small>`,sel('data-n',n),n===2);
    }).join('');
    return `<div class="fc-review"><h1>Revisar</h1><p>${ctx} · ${pendentes} restantes</p>
      <progress max="${Math.max(1,pendentes+historico.length)}" value="${historico.length}" aria-label="Progresso da sessão"></progress>
      <article class="fc-panel fc-face"><p class="fc-muted">${nome}${x.c.cloze?' · Cloze':''}</p>
      ${x.c.c?`<p class="fc-freq" style="--freq:var(--vgf${x.nv || 1})">${esc(x.c.c)}</p>`:''}
      <div class="fc-question">${frente}</div>${virada?`<hr><div class="fc-answer">${verso}</div>`:''}</article>
      ${virada?`<div class="fc-grades">${respostas}</div>`:botao('virar','Ver resposta','',true)}
      <p class="fc-row">${undo}${botao('valores',ic('frasco')+'Valores')}</p>
      ${M.ehLeech(x.st)?`<p>Carta com erros repetidos. <a href="${esc(urlAulaMaster(x.mat,x.bid,m.href))}">Rever a aula</a></p>`:''}</div>`;
  }
  function avaliar(nota) {
    if (!atual || !virada) return;
    const x=atual, agora=Date.now(), S=D.lerEstado(x.mat,agora), dia=S.dia.d;
    const meta=M.resolverProvaMateria(x.mat,x.bid,{...contexto(x.mat,agora),aulas:x.b.aulas});
    const r=M.proxSrs(S.s[x.id],nota,agora,{...meta,pesos:perfil.pesos,legadoM:S.m[x.id]});
    const id=crypto.randomUUID();
    const undo={x,id,dia,s:S.s[x.id],m:S.m[x.id],ok:S.dia.ok[x.id],nov:S.dia.nov[x.id],ts:agora};
    S.s[x.id]=r.card;
    if (r.stateAntes === 'new') S.dia.nov[x.id]=1;
    if (r.card.fase === 'rev') {S.m[x.id]=1; S.dia.ok[x.id]=1;}
    else {if (!nota) S.m[x.id]=0; delete S.dia.ok[x.id];}
    S.histDias[dia]=(S.histDias[dia] || 0)+1;
    D.gravaEstado(x.mat,S);
    D.registrarRevlog({id,ts:agora,per:periodo,mat:x.mat,cid:x.id,rating:nota+1,stateAntes:r.stateAntes,
      dueAntes:r.dueAntes,elapsedDias:r.elapsedDias,schedDias:r.ivl,rPrevista:r.rPrevista,retAlvo:meta.retencao});
    undo.fragil=D.sincronizarPontoFragil(x.mat,{...x.c,id:x.id,baralhoId:x.bid,baralhoTitulo:x.b.t},r.card,nota,agora);
    historico.push(undo); ultimas.push(x.mat); escolher(x.id); desenhar();
  }
  function desfazer() {
    const u=historico[historico.length-1]; if (!u) return;
    const x=u.x, S=D.lerEstado(x.mat);
    if (S.s[x.id]?.last !== u.ts) return mensagem('Esta carta já mudou em outra sessão.');
    historico.pop(); ultimas.pop();
    function restaurar(obj,v) {if (v === undefined) delete obj[x.id]; else obj[x.id]=v;}
    restaurar(S.s,u.s); restaurar(S.m,u.m);
    if (u.dia === S.dia.d) {restaurar(S.dia.ok,u.ok); restaurar(S.dia.nov,u.nov);}
    if (--S.histDias[u.dia] <= 0) delete S.histDias[u.dia];
    D.gravaEstado(x.mat,S); D.removerRevlogPorId(u.id);
    if (u.fragil.mudou) D.restaurarPontoFragil(x.mat,u.fragil.key,u.fragil.prev);
    escolher(); atual=x; virada=false; desenhar(); mensagem('Última avaliação desfeita.');
  }

  function estatisticas() {
    const s=stats, mm=s.maturidade, vals=[mm.novas,mm.aprendendo,mm.jovens,mm.maduras];
    const qtds=s.previsao30d.map(v => escopoPrevisao ? v.porMat[escopoPrevisao] || 0 : v.n);
    const max=Math.max(...qtds,1);
    const kpi=(label,v) => `<div class="fc-panel"><span>${label}</span><b class="fc-value">${v}</b></div>`;
    const fracos=D.contarPontosFrageisDeFlash(cat.materias.map(m=>m.k)).filter(m=>m.total);
    return `<h1>Estatísticas</h1><div class="fc-grid">
      ${kpi('Retenção em 30 dias',pct(s.retencao30d))}${kpi('Estabilidade média',dias(s.estabilidadeMedia))}
      ${kpi('Sequência / recorde',s.streak+' / '+s.recordeStreak+' dias')}${kpi('Revisões no perfil',s.totalRevlogGlobal+' / 400')}</div>
      <section class="fc-panel"><h2>Últimas 12 semanas</h2><div class="fc-heat">${s.heatmap.map(d =>
        `<span title="${d.data} · ${d.n} revisões" aria-label="${d.data}, ${d.n} revisões" style="--nivel:${d.n?Math.min(100,25+d.n*3):0}%"></span>`).join('')}</div></section>
      <section class="fc-panel"><h2>Maturidade das cartas</h2><div class="fc-stack">${vals.map((n,i) =>
        `<span style="flex:${n};--nivel:${20+25*i}%"></span>`).join('')}</div><p>${vals.map((n,i) => n+' '+['novas','em aprendizagem','jovens','maduras'][i]).join(' · ')}</p></section>
      <section class="fc-panel"><h2>Previsão de revisões</h2><label>Matéria <select data-campo="previsao"><option value="">Todo o período</option>${opcoesMat()}</select></label>
      <div class="fc-bars">${qtds.map((n,i)=>`<span style="--altura:${100*n/max}%" title="${s.previsao30d[i].data} · ${n}"></span>`).join('')}</div>
      <div class="fc-row fc-between"><span>Hoje · ${qtds[0]}</span><span>Próximos 30 dias · ${qtds.reduce((a,b)=>a+b,0)}</span></div></section>
      <section class="fc-panel"><h2>Retenção por matéria</h2><p>Meta ${pct(perfil.retencaoBase*100)} · Últimos 30 dias</p>
      ${s.porMateria.map(m=>`<div class="fc-aula"><b>${esc(m.nome)} · ${pct(m.retencao30d)}</b><br>
      ${m.retencao30d == null?'':'<progress max="100" value="'+m.retencao30d+'" aria-label="Retenção real"></progress>'}
      <span class="fc-muted">${m.amostra30d} revisões vencidas · Estabilidade ${dias(m.estabilidadeMedia)} · Dificuldade ${m.dificuldadeMedia?.toFixed(1) || '—'}</span></div>`).join('')}</section>
      <section class="fc-panel"><h2>Meus pontos frágeis</h2>${fracos.length?fracos.map(m=>`<p><a href="${esc(materia(m.k).href)}">${esc(materia(m.k).nome)}</a> · ${m.total} flashcards</p>`).join(''):'Nenhum flashcard ativo neste período.'}</section>`;
  }
  function ajustes() {
    const cal=stats.calibracao;
    const datas=[...cat.materias.map(m=>({id:m.k,nome:m.nome})),...cat.blocos.map(b=>({id:b.id,nome:b.rotulo,data:b.data,ciclo:b.ciclo}))];
    const pessoais=cat.materias.flatMap(m=>D.lerEstado(m.k).custom.map(c =>
      `<p>${esc(m.nome)} · ${esc(c.f)} ${botao('remover','Excluir',sel('data-k',m.k)+' '+sel('data-id',c.id))}</p>`)).join('');
    return `<h1>Ajustes FSRS</h1><section class="fc-panel"><h2>Calendário de provas</h2>
      ${marca('pilotoAuto','Piloto automático',perfil.pilotoAuto)}
      <p>${cat.blocos.length?'Ajuste as datas à sua turma.':'O calendário oficial do semestre ainda não foi publicado. Você pode cadastrar as datas da sua turma.'}</p>
      <details><summary>Editar datas</summary>${datas.map(d => {
        const ciclo = perfil.datasCustom[d.id]?.ciclo || d.ciclo || 'final';
        return `<div class="fc-aula"><label>${esc(d.nome)} <input type="date" data-campo="data" ${sel('data-id',d.id)}
          value="${esc(perfil.datasCustom[d.id]?.data || d.data || '')}"></label>
          <label>Ciclo <select data-campo="ciclo" ${sel('data-id',d.id)}>${['parcial','somativa','final'].map(c=>`<option ${c===ciclo?'selected':''}>${c}</option>`).join('')}</select></label></div>`;
      }).join('')}${botao('restaurar','Restaurar datas oficiais')}</details></section>
      <section class="fc-panel"><h2>Meta de retenção</h2><div class="fc-row">
      ${[[85,'Leve'],[90,'Padrão'],[95,'Pré-prova']].map(([n,t])=>botao('meta',n+'% '+t,sel('data-n',n))).join('')}</div>
      <label>Meta <input type="range" min="75" max="97" data-campo="meta" value="${Math.round(perfil.retencaoBase*100)}"><output>${pct(perfil.retencaoBase*100)}</output></label>
      <p>Com estabilidade de 10 dias, o intervalo estimado é de ${M.intervalo(10,perfil.retencaoBase,perfil.maxIvl,perfil.pesos)} dias.</p></section>
      <section class="fc-panel"><h2>Preferências de estudo</h2><div class="fc-row">
      ${marca('misturar','Misturar matérias',perfil.misturar)}${marca('semAula','Modo prova',perfil.semAula)}
      <label>Novas por dia <select data-campo="limNov">${[0,10,15,20,30].map(n=>`<option value="${n}" ${n===perfil.limNov?'selected':''}>${n || 'Sem limite'}</option>`).join('')}</select></label></div></section>
      <section class="fc-panel"><h2>Calibração pessoal</h2><progress max="400" value="${stats.totalRevlogGlobal}" aria-label="Histórico de revisões"></progress>
      <p>${stats.totalRevlogGlobal} / 400 revisões no perfil. ${cal.previstaMedia === null ?
        'O diagnóstico aparece após 20 revisões vencidas no período.':`Prevista ${pct(cal.previstaMedia*100)} · Real ${pct(cal.realMedia*100)} · Erro médio absoluto ${pct(cal.mae*100)}.`}</p></section>
      <section class="fc-panel"><h2>Meus flashcards</h2>${pessoais}
      <form id="fc-criar"><label>Matéria <select name="mat">${opcoesMat()}</select></label>
      <textarea name="frente" required aria-label="Pergunta" placeholder="Pergunta ou frase com {{lacuna}}"></textarea>
      <textarea name="verso" aria-label="Resposta" placeholder="Resposta"></textarea>
      <div><button class="vg-btn vg-btn--pri">Criar flashcard</button></div></form></section>
      <section class="fc-panel"><h2>Backup e Anki</h2><div class="fc-row">${botao('exportar','Salvar backup')}
      <label class="vg-btn vg-btn--sec">Importar backup <input type="file" data-campo="importar" accept=".json" aria-label="Arquivo de backup"></label>
      ${botao('anki','Exportar para Anki')}</div></section>`;
  }
  function nav() {
    $('fc-abas').innerHTML=abas.map((t,i)=>`<button class="vg-chip" data-aba="${i}" aria-pressed="${aba===i}">${t}</button>`).join('');
  }
  async function desenhar() {
    if (!cat) return;
    const n=++edicao;
    perfil=D.lerPerfil(); nav();
    if (aba===1) {app.innerHTML=revisao(); return;}
    const [logs,total]=await Promise.all([D.listarRevlog({per:periodo}),D.contarRevlogGlobal()]);
    if (n!==edicao) return;
    stats=M.calcularEstatisticasPeriodo({agora:Date.now(),periodo,materias:cat.materias,...estadoCartas(),revlogPeriodo:logs,totalRevlogGlobal:total});
    const html=aba===0 ? await baralhos() : aba===2 ? estatisticas() : ajustes();
    if (n===edicao) {
      app.innerHTML=html;
      const select=app.querySelector('[data-campo="previsao"]'); if (select) select.value=escopoPrevisao;
    }
  }
  function baixar(nome,conteudo,tipo) {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([conteudo],{type:tipo})); link.download=nome; link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function salvarPerfil(campo,valor) { perfil=D.gravaPerfil({...D.lerPerfil(),[campo]:valor}); }
  async function acao(b) {
    const {acao:a,k,bid,n,id}=b.dataset;
    if (a==='aba') {aba=Number(n); return desenhar();}
    if (a==='expandir') {
      if (abertas.has(k)) abertas.delete(k); else abertas.add(k);
    } else if (a==='gerenciar') {
      if (cat.materias.length) abertas.add(cat.materias[0].k);
      await desenhar(); $('fc-materias')?.scrollIntoView({block:'center'}); return;
    } else if (a==='estudar') return iniciarRevisao(k,bid);
    else if (a==='aula' || a==='todas') {
      const S=D.lerEstado(k);
      if (a==='todas') S.tudo=!S.tudo;
      else {
        if (S.tudo) {S.lib=Object.keys(materia(k).cartasPorAula); S.tudo=false;}
        S.lib=S.lib.includes(bid)?S.lib.filter(id=>id!==bid):[...S.lib,bid];
      }
      D.gravaEstado(k,S);
    } else if (a==='virar') virada=true;
    else if (a==='avaliar') return avaliar(Number(n));
    else if (a==='undo') return desfazer();
    else if (a==='valores') return window.VGValores?.abrir();
    else if (a==='extra') {
      const mat=escopo?.k || cat.materias[0]?.k; if (!mat) return;
      const S=D.lerEstado(mat); S.dia.extraNov+=10; D.gravaEstado(mat,S); escolher();
    } else if (a==='meta') salvarPerfil('retencaoBase',Number(n)/100);
    else if (a==='restaurar') salvarPerfil('datasCustom',{});
    else if (a==='remover') {
      const S=D.lerEstado(k), cid='_custom:'+id;
      S.custom=S.custom.filter(c=>c.id!==id); delete S.s[cid]; delete S.m[cid]; delete S.dia.nov[cid]; delete S.dia.ok[cid];
      D.gravaEstado(k,S); D.removerPontoFragil(k,cid);
    } else if (a==='exportar') {
      const b=await D.exportarBackupV3(periodo,cat.materias.map(m=>m.k));
      return baixar('flashcards-p'+periodo+'.json',JSON.stringify(b,null,2),'application/json');
    } else if (a==='anki') {
      const linhas=['#separator:tab','#html:true','#tags column:3'];
      for (const m of cat.materias) {
        const S=D.lerEstado(m.k);
        const grupos=S.tudo || S.lib.length ? (await deck(m.k)).baralhos.filter(b=>S.tudo || S.lib.includes(b.id)) : [];
        for (const b of [...grupos,{id:'_custom',cards:S.custom}]) for (const c of b.cards) {
          const textos=faces(c,m.href).map(s=>s.replace(/\r?\n/g,'<br>').replace(/\t/g,' '));
          linhas.push(textos.join('\t')+'\t'+m.k+' '+b.id);
        }
      }
      return baixar('anki-p'+periodo+'.txt',linhas.join('\n'),'text/plain;charset=utf-8');
    }
    await desenhar();
  }
  async function editar(el) {
    const campo=el.dataset.campo;
    if (campo==='previsao') escopoPrevisao=el.value;
    else if (['pilotoAuto','misturar','semAula'].includes(campo)) salvarPerfil(campo,el.checked);
    else if (campo==='limNov') salvarPerfil(campo,Number(el.value));
    else if (campo==='meta') salvarPerfil('retencaoBase',Number(el.value)/100);
    else if (campo==='data' || campo==='ciclo') {
      const row=el.closest('.fc-aula'), id=el.dataset.id, datas={...perfil.datasCustom};
      const data=row.querySelector('input').value;
      if (data) datas[id]={data,ciclo:row.querySelector('select').value}; else delete datas[id];
      salvarPerfil('datasCustom',datas);
    } else if (campo==='importar' && el.files.length) {
      await D.importarBackup(JSON.parse(await el.files[0].text()),cat.materias.map(m=>m.k)); mensagem('Backup importado.');
    } else return;
    const aberto=el.closest('details')?.open;
    await desenhar();
    if (aberto && app.querySelector('details')) app.querySelector('details').open=true;
  }
  function proteger(fn) { return (...args)=>Promise.resolve().then(()=>fn(...args)).catch(() => mensagem('Não foi possível concluir. Tente novamente.')); }
  app.addEventListener('click',proteger(e=>{const b=e.target.closest('[data-acao]'); if (b) return acao(b);}));
  app.addEventListener('change',proteger(e=>editar(e.target)));
  app.addEventListener('input',e=>{if (e.target.dataset.campo==='meta') e.target.nextElementSibling.value=e.target.value+'%';});
  app.addEventListener('submit',e=>{
    if (e.target.id!=='fc-criar') return;
    e.preventDefault(); const f=new FormData(e.target), k=f.get('mat'), frente=f.get('frente').trim(), verso=f.get('verso').trim();
    const cloze=/\{\{[^}]+\}\}/.test(frente);
    if (!frente || (!cloze && !verso)) return mensagem('Preencha a pergunta e a resposta.');
    const S=D.lerEstado(k); S.custom.push({id:crypto.randomUUID(),f:frente,v:verso,cloze,ts:Date.now()});
    D.gravaEstado(k,S); desenhar(); mensagem('Flashcard criado.');
  });
  $('fc-abas').addEventListener('click',proteger(e=>{
    const b=e.target.closest('[data-aba]'); if (!b) return;
    aba=Number(b.dataset.aba); versaoFila++; return desenhar();
  }));
  let toque;
  app.addEventListener('pointerdown',e=>{if (e.target.closest('.fc-face')) toque={x:e.clientX,y:e.clientY};});
  app.addEventListener('pointercancel',()=>{toque=null;});
  app.addEventListener('pointerup',e=>{
    if (!toque) return; const dx=e.clientX-toque.x, dy=e.clientY-toque.y; toque=null;
    if (aba!==1 || Math.abs(dx)<70 || Math.abs(dy)>Math.abs(dx)*0.6) return;
    if (!virada) {virada=true; desenhar();} else avaliar(dx<0?0:2);
  });
  document.addEventListener('keydown',e=>{
    if (aba!==1 || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.repeat || document.querySelector('.vgv-bg')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z') {e.preventDefault(); desfazer();}
    else if (atual && e.code==='Space' && e.target.tagName!=='BUTTON') {e.preventDefault(); virada=true; desenhar();}
    else if (atual && /^[1-4]$/.test(e.key) && virada) {e.preventDefault(); avaliar(Number(e.key)-1);}
  });
  function tema(t) {
    document.documentElement.dataset.theme=t;
    $('fc-tema').textContent=t==='dark'?'Tema claro':'Tema escuro';
  }
  $('fc-tema').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark'; localStorage.setItem('vidro-tema',t); tema(t);};
  addEventListener('vg-tema-sistema',e=>tema(e.detail)); tema(document.documentElement.dataset.theme || 'light');
  addEventListener('vg-revlog-upd',()=>{if (cat && aba!==1) desenhar();});
  addEventListener('storage',e=>{
    if (e.key==='vidro-tema' && e.newValue) tema(e.newValue);
    if (!cat || !/^(vg-fsrs-perfil|vg-flash:|vg-hab:)/.test(e.key || '')) return;
    if (aba===1) {perfil=D.lerPerfil(); escolher();} desenhar();
  });
  async function iniciar() {
    periodo=resolverPeriodoUrl(location.hash,location.search);
    if (!periodo) {
      try {
        const r=await fetch('/api/eu',{credentials:'same-origin',cache:'no-store'});
        if (r.ok) periodo=(await r.json()).periodos?.[0]?.periodo;
      } catch (_) {}
      periodo=periodo || 4;
    }
    const res=await D.buscarCatalogoPeriodo(periodo);
    const destino=resolverRedirecionamentoAcesso(res.status,periodo,location.pathname);
    if (destino) {location.replace(destino); return;}
    if (!res.ok) {app.textContent='Não foi possível carregar os baralhos deste período.'; return;}
    cat=res.dados; perfil=D.lerPerfil();
    $('fc-voltar').href='index.html#p'+periodo; $('fc-voltar').innerHTML=ic('seta-esq')+periodo+'º período';
    $('fc-titulo').textContent=document.title='Flashcards · '+periodo+'º período';
    D.iniciarSyncRevlog(); await desenhar();
  }
  addEventListener('hashchange',()=>location.reload());
  proteger(iniciar)();
})()
