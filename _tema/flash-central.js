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
    if (k === 'port' || ['pega','vir','doc','_custom','_turma'].includes(bid)) return href;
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
  const ABAS = ['Baralhos','Revisar','Criar flashcards','Estatísticas','Ajustes FSRS'];
  // Foto da carta = linha ![foto](/api/fotos/<id>) no texto.
  const FOTO_CONTA = /!\[[^\]]*\]\(\/api\/fotos\/([a-f0-9]{32})\)/g;
  function comFotos(texto,urls) {
    return [String(texto || '').trim(),...urls.map(u => '![foto]('+u+')')].filter(Boolean).join('\n');
  }
  function separarFotos(s) {
    const fotos=[];
    const texto=String(s || '').replace(/!\[[^\]]*\]\(([^)\s]+)\)/g,(_,u) => {fotos.push(u); return '';}).trim();
    return {texto,fotos};
  }
  function fotosOrfas(carta,outras) {
    const ids = c => [...(c.f+'\n'+(c.v || '')).matchAll(FOTO_CONTA)].map(m => m[1]);
    const usadas = new Set(outras.flatMap(ids));
    return [...new Set(ids(carta))].filter(id => !usadas.has(id));
  }
  // Cartas aprovadas da matéria, menos as que a pessoa ainda tem em "Meus flashcards".
  function cartasDaTurma(turma,k,custom) {
    const minhas=new Set(custom.map(c => c.id));
    return turma.filter(c => c.mat === k && !minhas.has(c.meu));
  }
  // Data da prova de uma matéria. "de/até" = primeira e última aula que caem; todas = sem intervalo.
  function montarDataProva(anterior,mudanca,idsAulas) {
    const v={...anterior,...mudanca};
    if (!v.data) return null;
    const base={data:v.data,ciclo:v.ciclo || 'final'};
    if (!idsAulas.length) {
      const {escopo,aulas,de,ate}=anterior || {};
      return ate ? {...base,escopo,aulas,de,ate} : base;
    }
    const ultima=idsAulas.length-1;
    const pos=(id,padrao) => idsAulas.includes(id) ? idsAulas.indexOf(id) : padrao;
    const [i,j]=[pos(v.de,0),pos(v.ate,ultima)].sort((a,b) => a-b);
    if (i === 0 && j === ultima) return base;
    return {...base,escopo:'sel',aulas:idsAulas.slice(i,j+1),de:idsAulas[i],ate:idsAulas[j]};
  }
  // Cartas com aula precisam do baralho, para saber se a aula cai na prova.
  function precisaDoBaralho(S,cartasTurma,bid) {
    return !!bid && bid !== '_turma' || !!S.tudo || S.lib.length > 0 || [...S.custom,...cartasTurma].some(c => c.aula);
  }
  // Se o baralho só serve para saber a aula das cartas próprias ou da turma e não baixou, elas
  // entram na revisão assim mesmo.
  async function baralhoParaRevisar(S,cartasTurma,bid,buscar) {
    const vazio={baralhos:[]};
    if (!precisaDoBaralho(S,cartasTurma,bid)) return vazio;
    try { return await buscar(); }
    catch (e) {
      if (bid && bid !== '_turma' || !bid && (S.tudo || S.lib.some(x => x !== '_turma'))) throw e;
      return vazio;
    }
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {baralhoParaRevisar,precisaDoBaralho,montarDataProva,cartasDaTurma,ABAS,comFotos,separarFotos,fotosOrfas,urlAulaMaster,resolverImgCarta,resolverPeriodoUrl,resolverRedirecionamentoAcesso}; return;
  }
  const M = window.VGFsrsMotor, D = window.VGFlashDados, F = window.VGFlashFotos, A = window.VGAnki;
  const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g,
    c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const app = $('fc-app');
  const [BARALHOS,REVISAR,CRIAR,ESTATISTICAS] = [0,1,2,3];
  const ic = n => window.VGIcone(n);
  const botao = (acao,rotulo,attrs='',pri=false) => `<button class="vg-btn vg-btn--${pri?'pri':'sec'}" data-acao="${acao}" ${attrs}>${rotulo}</button>`;
  const pct = n => n == null ? '—' : n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const dias = n => n == null ? '—' : n.toLocaleString('pt-BR',{maximumFractionDigits:1})+' d';
  const sel = (campo,v) => `${campo}="${esc(v)}"`;
  const marca = (acao,label,valor) => `<label><input type="checkbox" data-campo="${acao}" ${valor?'checked':''}>${label}</label>`;
  const cache = new Map(), abertas = new Set();
  let aba = 0, periodo, cat, perfil, stats, entradas = [], atual, virada, escopo, historico = [], ultimas = [];
  let edicao = 0, versaoFila = 0, escopoPrevisao = '', avisoTimer, pendentes = 0, vistaTs = 0;
  let revDias = 30, revTempo = false, revMat = '', revLogs = [];
  // Rascunho da carta: sobrevive a trocar de aba e a redesenhos vindos da sincronização.
  const rascunho = {mat:'',aula:undefined,frente:'',verso:'',fotos:{frente:[],verso:[]},turma:true};
  let matAnki = '', aulaAnki = '', avisoAnki = '', ocupadoAnki = false, turma = [];
  function baralhoTurma(k,S) {
    const cards=cartasDaTurma(turma,k,S.custom);
    return cards.length ? {id:'_turma',t:'Da turma',aulas:[],cards} : null;
  }
  function mensagem(msg) {
    $('fc-aviso').textContent = msg;
    clearTimeout(avisoTimer); avisoTimer = setTimeout(() => {$('fc-aviso').textContent='';},4000);
  }
  function deck(k) {
    if (!cache.has(k)) cache.set(k,D.buscarBaralho(k).catch(e => {cache.delete(k); throw e;}));
    return cache.get(k);
  }
  function materia(k) { return cat.materias.find(m => m.k === k); }
  function aulasDaMateria(k) { return deck(k).then(d => d.baralhos.filter(b => M.ehAula(b.id))).catch(() => []); }
  function opcoesAula(aulas,escolhida) {
    return '<option value="">Sem aula específica</option>'+aulas.map(a =>
      `<option value="${esc(a.id)}" ${a.id===escolhida?'selected':''}>${esc(a.t)}</option>`).join('');
  }
  function opcoesMat() { return cat.materias.map(m => `<option value="${esc(m.k)}">${esc(m.nome)}</option>`).join(''); }
  function contexto(k,agora) {
    const ler = chave => { try {return JSON.parse(localStorage.getItem(chave));} catch (_) {return null;} };
    const estado = D.lerEstado(k,agora);
    const liberadas = estado.tudo ? Object.keys(materia(k).cartasPorAula) : estado.lib.filter(id => id !== '_turma');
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
      if (S.lib.includes('_turma')) for (const c of cartasDaTurma(turma,m.k,S.custom)) lista.push({id:'_turma:'+c.id,bid:'_turma'});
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
    const args = sel('data-k',m.k), daTurma = cartasDaTurma(turma,m.k,S.custom).length;
    let lista = '';
    if (abertas.has(m.k)) {
      const d = await deck(m.k);
      const naLista = S.lib.includes('_turma'), attrsTurma = args+' '+sel('data-bid','_turma');
      lista = `<p>${botao('todas',S.tudo?'Voltar à seleção de aulas':'Liberar todas as aulas',args)}</p>` +
        (daTurma ? `<div class="fc-row fc-between fc-aula"><span><b>Da turma</b> <small>(${daTurma}) · feitas por alunos</small></span><div class="fc-row">
          ${botao('turma',naLista?'Na lista':'+ Adicionar',args+` aria-pressed="${naLista}"`)}
          ${botao('estudar','Estudar',attrsTurma)}</div></div>` : '') +
        d.baralhos.map(b => {
          const attrs = args+' '+sel('data-bid',b.id), liberada = S.tudo || S.lib.includes(b.id);
          return `<div class="fc-row fc-between fc-aula"><span>${esc(b.t)} <small>(${b.cards.length})</small></span><div class="fc-row">
            ${botao('aula',liberada?'Na lista':'+ Adicionar',attrs+` aria-pressed="${liberada}"`)}
            ${botao('estudar','Estudar aula',attrs)}</div></div>`;
        }).join('');
    }
    return `<article class="fc-panel" style="--mat-c:${m.corClaro};--mat-d:${m.corEscuro}"><div class="fc-row fc-between"><div>
      <button class="fc-lesson" data-acao="expandir" ${args} aria-expanded="${abertas.has(m.k)}"><span class="fc-dot"></span>${esc(m.nome)}</button>
      <div class="fc-muted">${total.aulasLiberadas}/${m.aulas} aulas · ${total.total} para hoje · Retenção ${pct(ret?.retencao30d)}${daTurma?' · '+daTurma+' da turma':''}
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
  function restantesRev() {
    if (!perfil.limRev) return Infinity;
    return Math.max(0,cat.materias.reduce((n,m) => {
      const d = D.lerEstado(m.k).dia; return n+(d.extraRev || 0)-Object.keys(d.rev || {}).length;
    },perfil.limRev));
  }
  function contadorDia() {
    let nov=0, rev=0;
    for (const m of cat.materias) { const d=D.lerEstado(m.k).dia; nov+=Object.keys(d.nov || {}).length; rev+=Object.keys(d.rev || {}).length; }
    return `Hoje: ${nov}${perfil.limNov?'/'+perfil.limNov:''} novas · ${rev}${perfil.limRev?'/'+perfil.limRev:''} revisões`;
  }
  async function iniciarRevisao(k,bid) {
    const vez = ++versaoFila;
    aba = REVISAR; escopo = {k,bid}; historico=[]; ultimas=[]; atual=null; entradas=[]; virada=false;
    nav(); app.innerHTML='<h1>Revisar</h1><p>Carregando cartas…</p>';
    const grupos = await Promise.all(cat.materias.filter(m => !k || m.k === k).map(async m => {
      const S = D.lerEstado(m.k);
      const d = await baralhoParaRevisar(S,cartasDaTurma(turma,m.k,S.custom),bid,() => deck(m.k));
      const visiveis = d.baralhos.filter(b => bid ? b.id === bid : S.tudo || S.lib.includes(b.id));
      if (!bid && S.custom.length) visiveis.push({id:'_custom',t:'Meus flashcards',cards:S.custom});
      const t = baralhoTurma(m.k,S);
      if (t && (bid ? bid === '_turma' : S.lib.includes('_turma'))) visiveis.push(t);
      return visiveis.flatMap(b => b.cards.map(c => ({id:b.id === '_custom' || b.id === '_turma'?b.id+':'+c.id:M.idCarta(b,c),
        mat:m.k,bid:b.id,b,c,baralhos:d.baralhos,nv:M.nivelProva(c.c)})));
    }));
    if (vez !== versaoFila || aba !== REVISAR) return;
    entradas=grupos.flat(); escolher(); await desenhar();
  }
  function escolher(evitarId) {
    const agora=Date.now(), estados=new Map(), metas=new Map(), contextos=new Map();
    const opcoes = entradas.map((x,ordem) => {
      if (!estados.has(x.mat)) {estados.set(x.mat,D.lerEstado(x.mat)); contextos.set(x.mat,contexto(x.mat,agora));}
      const S=estados.get(x.mat), chave=x.mat+':'+x.bid+':'+(x.c.aula || '');
      if (!metas.has(chave)) metas.set(chave,M.resolverProvaCarta(x.mat,x.b,x.c,x.baralhos,contextos.get(x.mat)));
      const meta=metas.get(chave);
      return {...x,ordem,st:S.s[x.id],m:S.m[x.id],meta,urgencia:meta.urgencia};
    });
    const restNov = restantesNovas();
    const restRev = restantesRev();
    const novas = opcoes.filter(x => M.faseCard(x.st,x.m) === 'new').length;
    const revs = opcoes.filter(x => M.faseCard(x.st,x.m) === 'rev' && M.ehCardPendenteHoje(x.st,x.m,agora)).length;
    pendentes = Math.min(novas,restNov) + Math.min(revs,restRev) + opcoes.filter(x => !['new','rev'].includes(M.faseCard(x.st,x.m)) &&
      M.ehCardPendenteHoje(x.st,x.m,agora)).length;
    atual = M.escolherProximaCarta(opcoes,{agora,misturar:perfil.misturar,ultimasMats:ultimas,evitarId,
      restNov,restRev,pesos:perfil.pesos}); virada=false; vistaTs=agora;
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
      ${perfil.limNov && restantesNovas() === 0?botao('extra','+10 novas hoje'):''}${perfil.limRev && restantesRev() === 0?botao('extra-rev','+10 revisões hoje'):''}${undo}</div>
      <p>${contadorDia()}</p></section></div>`;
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
    const meta=M.resolverProvaCarta(x.mat,x.b,x.c,x.baralhos,contexto(x.mat,agora));
    const r=M.proxSrs(S.s[x.id],nota,agora,{...meta,pesos:perfil.pesos,legadoM:S.m[x.id]});
    const id=crypto.randomUUID();
    const undo={x,id,dia,s:S.s[x.id],m:S.m[x.id],ok:S.dia.ok[x.id],nov:S.dia.nov[x.id],rev:S.dia.rev[x.id],ts:agora};
    S.s[x.id]=r.card;
    if (r.stateAntes === 'new') S.dia.nov[x.id]=1;
    else if (r.stateAntes === 'rev') S.dia.rev[x.id]=1;
    if (r.card.fase === 'rev') {S.m[x.id]=1; S.dia.ok[x.id]=1;}
    else {if (!nota) S.m[x.id]=0; delete S.dia.ok[x.id];}
    S.histDias[dia]=(S.histDias[dia] || 0)+1;
    D.gravaEstado(x.mat,S);
    D.registrarRevlog({id,ts:agora,per:periodo,mat:x.mat,cid:x.id,rating:nota+1,stateAntes:r.stateAntes,
      dueAntes:r.dueAntes,elapsedDias:r.elapsedDias,schedDias:r.ivl,rPrevista:r.rPrevista,retAlvo:meta.retencao,ms:Math.min(M.TETO_MS,agora-vistaTs)});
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
    if (u.dia === S.dia.d) {restaurar(S.dia.ok,u.ok); restaurar(S.dia.nov,u.nov); restaurar(S.dia.rev,u.rev);}
    if (--S.histDias[u.dia] <= 0) delete S.histDias[u.dia];
    D.gravaEstado(x.mat,S); D.removerRevlogPorId(u.id);
    if (u.fragil.mudou) D.restaurarPontoFragil(x.mat,u.fragil.key,u.fragil.prev);
    escolher(); atual=x; virada=false; vistaTs=Date.now(); desenhar(); mensagem('Última avaliação desfeita.');
  }

  const FASES = [['maduras','Maduras'],['jovens','Jovens'],['reaprendendo','Reaprendendo'],['aprendendo','Aprendendo']];
  const num = n => n.toLocaleString('pt-BR',{maximumFractionDigits:0});
  const tempo = ms => ms < 60000 ? num(ms/1000)+' s' : ms < 3600000 ? num(ms/60000)+' min'
    : (ms/3600000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' h';
  const diaCurto = d => d.slice(8,10)+'/'+d.slice(5,7);
  function painelRevisoes() {
    const s=M.serieRevisoes({agora:Date.now(),eventos:revLogs,dias:revDias,mat:revMat});
    const v=o => revTempo ? o.ms : o.n, fmt=x => revTempo ? tempo(x) : num(x);
    const max=Math.max(...s.barras.map(v),1), total=v({n:s.total,ms:s.ms});
    let soma=0;
    const linha=s.barras.map((b,i) => {soma+=v(b); return `${(i+.5)/s.barras.length*100},${100-soma/Math.max(total,1)*100}`;}).join(' ');
    const barras=s.barras.map(b => {
      const quando=b.de===b.ate ? diaCurto(b.de) : diaCurto(b.de)+' a '+diaCurto(b.ate);
      const partes=FASES.filter(([k]) => b[k].n).map(([k,n]) => n+' '+fmt(v(b[k]))).join(' · ');
      const info=quando+' · '+(b.n ? fmt(v(b))+(revTempo?'':' revisões')+' ('+partes+')' : 'sem revisões');
      return `<button type="button" data-acao="rev-barra" data-info="${esc(info)}" title="${esc(info)}" aria-label="${esc(info)}">${
        FASES.map(([k]) => `<i class="fc-rev-${k}" style="height:${100*v(b[k])/max}%"></i>`).join('')}</button>`;
    }).join('');
    const item=(rotulo,valor) => `<div><dt>${rotulo}</dt><dd>${valor}</dd></div>`;
    const porDia=x => revTempo ? tempo(x) : num(x)+' revisões';
    return `<section class="fc-panel fc-rev"><h2>Revisões</h2>
      <div class="fc-row">${[[30,'1 mês'],[90,'3 meses'],[365,'1 ano']].map(([d,t]) =>
        `<button class="vg-chip" data-acao="rev-dias" data-n="${d}" aria-pressed="${revDias===d}">${t}</button>`).join('')}
      ${marca('rev-tempo','Tempo',revTempo)}<label>Matéria <select data-campo="rev-mat"><option value="">Todo o período</option>${opcoesMat()}</select></label></div>
      <p class="fc-muted">${revTempo?'Tempo gasto respondendo':'Quantas cartas você respondeu'}${s.passo>1?', por semana':', por dia'}.</p>
      <div class="fc-rev-grafico"><span class="fc-rev-max">${fmt(max)}</span>
        <div class="fc-rev-barras">${barras}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${total?`<polyline points="${linha}"/>`:''}</svg></div>
        <div class="fc-row fc-between fc-muted"><span>${diaCurto(s.barras[0].de)}</span><span>Linha: acumulado até ${fmt(total)}</span><span>Hoje</span></div></div>
      <p class="fc-rev-info" aria-live="polite">Toque numa barra para ver o detalhe.</p>
      <div class="fc-rev-legenda">${FASES.map(([k,n]) => `<span><i class="fc-rev-${k}"></i>${n}</span>`).join('')}</div>
      <dl>${item('Dias estudados',`${s.diasEstudados} de ${s.dias} (${num(100*s.diasEstudados/s.dias)}%)`)}
      ${item('Total',porDia(total))}${item('Se você estudasse todos os dias',porDia(total/s.dias)+'/dia')}
      ${item('Média dos dias estudados',porDia(total/Math.max(1,s.diasEstudados))+'/dia')}
      ${revTempo?item('Tempo médio por carta',s.comTempo?(s.ms/s.comTempo/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s':'—'):''}</dl>
      ${revTempo && s.comTempo<s.total?'<p class="fc-muted">Revisões antigas não têm tempo registrado; ele conta das novas em diante.</p>':''}</section>`;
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
      ${painelRevisoes()}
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
  // "Cai da … até …": só nas matérias que já têm data.
  async function intervalosDeProva() {
    const pares=await Promise.all(cat.materias.filter(m => perfil.datasCustom[m.k]?.data).map(async m => {
      const aulas=await aulasDaMateria(m.k), atual=perfil.datasCustom[m.k];
      if (!aulas.length) return [m.k,''];
      const lista=(campo,rotulo,padrao) => `<label>${rotulo} <select data-campo="${campo}" ${sel('data-id',m.k)}>${aulas.map(a =>
        `<option value="${esc(a.id)}" ${a.id===(atual[campo] || padrao)?'selected':''}>${esc(a.t)}</option>`).join('')}</select></label>`;
      return [m.k,`<div class="fc-row fc-intervalo">${lista('de','Cai da',aulas[0].id)}${lista('ate','até',aulas[aulas.length-1].id)}</div>`];
    }));
    return Object.fromEntries(pares);
  }
  async function ajustes() {
    const cal=stats.calibracao, intervalos=await intervalosDeProva();
    const kAnki=matAnki || cat.materias[0]?.k, aulasAnki=kAnki ? await aulasDaMateria(kAnki) : [];
    const datas=[...cat.materias.map(m=>({id:m.k,nome:m.nome})),...cat.blocos.map(b=>({id:b.id,nome:b.rotulo,data:b.data,ciclo:b.ciclo}))];
    return `<h1>Ajustes FSRS</h1><section class="fc-panel"><h2>Calendário de provas</h2>
      ${marca('pilotoAuto','Piloto automático',perfil.pilotoAuto)}
      <p>${cat.blocos.length?'Ajuste as datas à sua turma.':'O calendário oficial do semestre ainda não foi publicado. Você pode cadastrar as datas da sua turma.'}</p>
      <details><summary>Editar datas</summary>${datas.map(d => {
        const ciclo = perfil.datasCustom[d.id]?.ciclo || d.ciclo || 'final';
        return `<div class="fc-aula"><label>${esc(d.nome)} <input type="date" data-campo="data" ${sel('data-id',d.id)}
          value="${esc(perfil.datasCustom[d.id]?.data || d.data || '')}"></label>
          <label>Ciclo <select data-campo="ciclo" ${sel('data-id',d.id)}>${['parcial','somativa','final'].map(c=>`<option ${c===ciclo?'selected':''}>${c}</option>`).join('')}</select></label>${intervalos[d.id] || ''}</div>`;
      }).join('')}${botao('restaurar','Restaurar datas oficiais')}</details></section>
      <section class="fc-panel"><h2>Meta de retenção</h2><div class="fc-row">
      ${[[85,'Leve'],[90,'Padrão'],[95,'Pré-prova']].map(([n,t])=>botao('meta',n+'% '+t,sel('data-n',n))).join('')}</div>
      <label>Meta <input type="range" min="75" max="97" data-campo="meta" value="${Math.round(perfil.retencaoBase*100)}"><output>${pct(perfil.retencaoBase*100)}</output></label>
      <p>Com estabilidade de 10 dias, o intervalo estimado é de ${M.intervalo(10,perfil.retencaoBase,perfil.maxIvl,perfil.pesos)} dias.</p></section>
      <section class="fc-panel"><h2>Preferências de estudo</h2><div class="fc-row">
      ${marca('misturar','Misturar matérias',perfil.misturar)}${marca('semAula','Modo prova',perfil.semAula)}
      <label>Novas por dia <input type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="limNov" placeholder="Sem limite" value="${perfil.limNov || ''}"></label>
      <label>Máximo de revisões por dia <input type="number" inputmode="numeric" min="0" max="9999" step="1" data-campo="limRev" placeholder="Sem limite" value="${perfil.limRev || ''}"></label></div>
      <p>Deixe vazio para não ter limite. Com limite de revisões, as cartas mais esquecidas entram primeiro e as demais ficam para outro dia. ${contadorDia()}</p></section>
      <section class="fc-panel"><h2>Calibração pessoal</h2><progress max="400" value="${stats.totalRevlogGlobal}" aria-label="Histórico de revisões"></progress>
      <p>${stats.totalRevlogGlobal} / 400 revisões no perfil. ${cal.previstaMedia === null ?
        'O diagnóstico aparece após 20 revisões vencidas no período.':`Prevista ${pct(cal.previstaMedia*100)} · Real ${pct(cal.realMedia*100)} · Erro médio absoluto ${pct(cal.mae*100)}.`}</p></section>
      <section class="fc-panel"><h2>Anki (.apkg)</h2>
      <p class="fc-muted">Exportar leva as aulas da sua lista e os seus flashcards, com as fotos. Importar coloca as cartas do Anki nos seus flashcards, como novas.</p>
      <div class="fc-row fc-intervalo"><label>Importar para <select data-campo="anki-mat">${opcoesMat()}</select></label>
      <label>Aula <select data-campo="anki-aula">${opcoesAula(aulasAnki,aulaAnki)}</select></label></div>
      <div class="fc-row">
      <label class="vg-btn vg-btn--sec">Importar do Anki <input type="file" data-campo="anki-importar" accept=".apkg" aria-label="Baralho do Anki" ${ocupadoAnki?'disabled':''}></label>
      ${botao('anki','Exportar para o Anki',ocupadoAnki?'disabled':'',true)}</div>
      <p id="fc-anki-aviso" role="status">${esc(avisoAnki)}</p>
      <div id="fc-anki-apagar">${botaoApagarImportadas()}</div></section>`;
  }
  const importadas = k => D.lerEstado(k).custom.filter(c => c.id.startsWith('anki-'));
  function botaoApagarImportadas() {
    const k=matAnki || cat.materias[0]?.k, n=k ? importadas(k).length : 0;
    return n ? `<p>${botao('apagar-importadas',`Apagar as ${n} cartas importadas de ${esc(materia(k).nome)}`,sel('data-k',k))}</p>` : '';
  }
  function avisarAnki(msg) {
    avisoAnki=msg;
    const p=$('fc-anki-aviso'); if (p) p.textContent=msg;
  }
  function apagarCartas(k,ids) {
    const S=D.lerEstado(k), sai=S.custom.filter(c=>ids.has(c.id));
    S.custom=S.custom.filter(c=>!ids.has(c.id));
    for (const c of sai) {
      if (c.turma) D.retirarTurma(c.id);
      const cid='_custom:'+c.id;
      delete S.s[cid]; delete S.m[cid]; delete S.dia.nov[cid]; delete S.dia.ok[cid];
      D.removerPontoFragil(k,cid);
    }
    D.gravaEstado(k,S);
    const outras=cat.materias.flatMap(m=>D.lerEstado(m.k).custom);
    for (const foto of new Set(sai.flatMap(c=>fotosOrfas(c,outras)))) F.apagar(foto);
  }
  const IMAGENS = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  async function exportarAnki() {
    avisarAnki('Preparando o arquivo do Anki…');
    const {SQL}=await A.carregar();
    const cartas=[], midias=new Map();
    for (const m of cat.materias) {
      const S=D.lerEstado(m.k);
      const grupos=S.tudo || S.lib.length ? (await deck(m.k)).baralhos.filter(b=>S.tudo || S.lib.includes(b.id)) : [];
      if (S.custom.length) grupos.push({id:'_custom',t:'Meus flashcards',cards:S.custom});
      const t=S.lib.includes('_turma') && baralhoTurma(m.k,S); if (t) grupos.push(t);
      const absoluto = s => String(s || '').replace(IMAGENS,(_,alt,src)=>'!['+alt+']('+resolverImgCarta(src,m.href)+')');
      for (const b of grupos) for (const c of b.cards) {
        cartas.push({baralho:'Masterclasses::'+m.nome+'::'+b.t.replace(/::/g,' '),tags:m.k,f:absoluto(c.f),v:absoluto(c.v),cloze:c.cloze});
      }
    }
    if (!cartas.length) return avisarAnki('Adicione uma aula à lista ou crie um flashcard antes de exportar.');
    let semFoto=0;
    for (const c of cartas) for (const [,,src] of (c.f+'\n'+c.v).matchAll(IMAGENS)) {
      if (midias.has(src)) continue;
      midias.set(src,null);
      try {
        const r=await fetch(src,{credentials:'same-origin'});
        if (!r.ok) throw Error();
        const blob=await r.blob(), ext=(blob.type.split('/')[1] || 'jpg').replace('jpeg','jpg').replace('+xml','');
        midias.set(src,{nome:'mc-'+M.hash(src)+'.'+ext,dados:new Uint8Array(await blob.arrayBuffer())});
        avisarAnki('Juntando as imagens… '+midias.size);
      } catch (_) {semFoto++;}
    }
    baixar('masterclasses-p'+periodo+'.apkg',await A.criarApkg(SQL,cartas,midias),'application/octet-stream');
    avisarAnki(`Arquivo gerado com ${cartas.length} cartas. Abra-o no Anki para importar.`+(semFoto?` ${semFoto} imagens não puderam ser incluídas.`:''));
  }
  async function importarAnki(arquivo,k,aula) {
    if (arquivo.size > 150e6) return avisarAnki('Arquivo grande demais (máximo 150 MB).');
    avisarAnki('Lendo o baralho…');
    const {SQL,zstd}=await A.carregar();
    const r=await A.lerApkg(SQL,zstd,new Uint8Array(await arquivo.arrayBuffer()));
    if (!r.cartas.length) return avisarAnki('Não encontrei cartas que o site consiga mostrar nesse arquivo.');
    // Só envia as fotos das cartas que cabem na matéria.
    const cabem=new Set(A.juntarImportadas(D.lerEstado(k).custom,r.cartas.map(c=>({...c,aula}))).custom.map(c=>c.id));
    const cartas=r.cartas.filter(c=>cabem.has(A.idImportada(c.chave)));
    const DO_ANKI=/!\[[^\]]*\]\(anki-media:([^)]+)\)/g;
    const nomes=[...new Set(cartas.flatMap(c=>[...(c.f+'\n'+c.v).matchAll(DO_ANKI)].map(m=>m[1])))];
    const urls=new Map();
    let motivo='', parar=false;
    for (const [i,nome] of nomes.entries()) {
      if (parar) break;
      avisarAnki(`Enviando as fotos… ${i+1} de ${nomes.length}`);
      try {
        const dados=await r.midia(decodeURIComponent(nome));
        if (!dados) continue;
        urls.set(nome,await F.enviar(await F.preparar(new Blob([dados]))));
      } catch (e) {
        motivo=e.message;
        // Sem sessão, sem espaço ou sem servidor: as próximas também falhariam.
        parar=[401,403,404,503].includes(e.status) || /100 MB|Sem conexão/.test(e.message);
      }
    }
    const comUrl = s => s.replace(DO_ANKI,(_,nome)=>urls.has(nome)?'![foto]('+urls.get(nome)+')':'(imagem não importada)');
    const S=D.lerEstado(k);
    const j=A.juntarImportadas(S.custom,cartas.map(c=>({...c,f:comUrl(c.f),v:comUrl(c.v),aula})));
    S.custom=j.custom; D.gravaEstado(k,S);
    const fora=r.cartas.length-cartas.length+j.fora, semFoto=nomes.length-urls.size;
    avisarAnki([`Importei ${j.novas} cartas novas para ${materia(k).nome}.`,
      j.atualizadas?`${j.atualizadas} já existiam e foram atualizadas.`:'',
      semFoto?`${semFoto} fotos não foram importadas${motivo?' ('+motivo+')':''}.`:'',
      r.puladas?`${r.puladas} cartas puladas (oclusão de imagem ou vazias).`:'',
      fora?`${fora} ficaram de fora: cada matéria aceita até ${A.MAX_CARTAS} flashcards seus.`:''].filter(Boolean).join(' '));
  }
  async function comAnki(fn) {
    if (ocupadoAnki) return;
    ocupadoAnki=true;
    try { await fn(); }
    catch (e) { avisarAnki(/Anki|Baralho|Sem conexão/.test(e.message) ? e.message : 'Não consegui concluir. Confira se o arquivo é um .apkg do Anki.'); }
    finally { ocupadoAnki=false; await desenhar(); }
  }
  function campoCarta(lado,rotulo,dica) {
    return `<div class="fc-campo"><textarea name="${lado}" aria-label="${rotulo}" placeholder="${dica}">${esc(rascunho[lado])}</textarea>
      <div class="fc-row fc-fotos" data-fotos="${lado}">${miniaturas(lado)}</div>
      <div><label class="vg-btn vg-btn--sec">${ic('imagem')}Adicionar foto <input type="file" accept="image/*" multiple data-campo="foto" data-lado="${lado}" aria-label="Foto: ${rotulo.toLowerCase()}"></label></div></div>`;
  }
  function miniaturas(lado) {
    return rascunho.fotos[lado].map((u,i)=>`<figure class="fc-mini"><img src="${esc(u)}" alt="Foto ${i+1}">
      <button type="button" class="vg-chip" data-acao="tirar-foto" data-lado="${lado}" data-n="${i}">Tirar</button></figure>`).join('');
  }
  function criar(aulas,aula) {
    const pessoais=cat.materias.flatMap(m=>D.lerEstado(m.k).custom.map(c => {
      const f=separarFotos(c.f), fotos=[...f.fotos,...separarFotos(c.v).fotos];
      return `<div class="fc-row fc-between fc-aula"><div class="fc-row">${fotos.slice(0,2).map(u=>`<img class="fc-thumb" loading="lazy" src="${esc(resolverImgCarta(u,m.href))}" alt="">`).join('')}
        <span>${esc(m.nome)} · ${esc(f.texto.slice(0,120) || 'Carta com foto')}${c.turma?' <small>· Compartilhada</small>':''}</span></div>${botao('remover','Excluir',sel('data-k',m.k)+' '+sel('data-id',c.id))}</div>`;
    })).join('');
    return `<h1>Criar flashcards</h1><section class="fc-panel"><form id="fc-criar">
      <div class="fc-row fc-intervalo"><label>Matéria <select name="mat">${opcoesMat()}</select></label>
      <label>Aula <select name="aula">${opcoesAula(aulas,aula)}</select></label></div>
      ${campoCarta('frente','Pergunta','Pergunta ou frase com {{lacuna}}')}
      ${campoCarta('verso','Resposta','Resposta')}
      <p class="fc-muted">Também dá para colar uma imagem com Ctrl+V. Antes de enviar, corte ou cubra nome, data e outros dados do paciente.</p>
      <div><label><input type="checkbox" name="turma" ${rascunho.turma?'checked':''}>Compartilhar com a turma</label>
      <p class="fc-muted">Depois de aprovada, a carta e as fotos ficam no site para todos do período, sem o seu nome. Desmarque para só você ver.</p></div>
      <div><button class="vg-btn vg-btn--pri">Criar flashcard</button></div></form></section>
      <section class="fc-panel"><h2>Meus flashcards</h2>${pessoais || '<p class="fc-muted">Nenhum flashcard seu ainda.</p>'}</section>`;
  }
  function nav() {
    $('fc-abas').innerHTML=ABAS.map((t,i)=>`<button class="vg-chip" data-aba="${i}" aria-pressed="${aba===i}">${t}</button>`).join('');
  }
  async function desenhar() {
    if (!cat) return;
    const n=++edicao;
    perfil=D.lerPerfil(); nav();
    for (const m of cat.materias) m.turma=cartasDaTurma(turma,m.k,D.lerEstado(m.k).custom).length;
    if (aba===REVISAR) {app.innerHTML=revisao(); return;}
    if (aba===CRIAR) {
      const k=rascunho.mat || cat.materias[0]?.k;
      const aulas=k ? await aulasDaMateria(k) : [];
      if (n!==edicao) return;
      app.innerHTML=criar(aulas,rascunho.aula ?? (k ? D.lerEstado(k).ultAula : ''));
      if (rascunho.mat) app.querySelector('#fc-criar select').value=rascunho.mat;
      return;
    }
    const [logs,total]=await Promise.all([D.listarRevlog({per:periodo}),D.contarRevlogGlobal()]);
    if (n!==edicao) return;
    revLogs=logs;
    stats=M.calcularEstatisticasPeriodo({agora:Date.now(),periodo,materias:cat.materias,...estadoCartas(),revlogPeriodo:logs,totalRevlogGlobal:total});
    const html=aba===BARALHOS ? await baralhos() : aba===ESTATISTICAS ? estatisticas() : await ajustes();
    if (n===edicao) {
      app.innerHTML=html;
      const select=app.querySelector('[data-campo="previsao"]'); if (select) select.value=escopoPrevisao;
      const rev=app.querySelector('[data-campo="rev-mat"]'); if (rev) rev.value=revMat;
      const anki=app.querySelector('[data-campo="anki-mat"]'); if (anki && matAnki) anki.value=matAnki;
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
    if (a==='rev-barra') {app.querySelector('.fc-rev-info').textContent=b.dataset.info; return;}
    if (a==='rev-dias') {revDias=Number(n); return desenhar();}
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
        if (S.tudo) {S.lib=[...Object.keys(materia(k).cartasPorAula),...S.lib.filter(id=>id==='_turma')]; S.tudo=false;}
        S.lib=S.lib.includes(bid)?S.lib.filter(id=>id!==bid):[...S.lib,bid];
      }
      D.gravaEstado(k,S);
    } else if (a==='turma') {
      const S=D.lerEstado(k);
      S.lib=S.lib.includes('_turma')?S.lib.filter(id=>id!=='_turma'):[...S.lib,'_turma'];
      D.gravaEstado(k,S);
    } else if (a==='virar') virada=true;
    else if (a==='avaliar') return avaliar(Number(n));
    else if (a==='undo') return desfazer();
    else if (a==='valores') return window.VGValores?.abrir();
    else if (a==='extra') {
      const mat=escopo?.k || cat.materias[0]?.k; if (!mat) return;
      const S=D.lerEstado(mat); S.dia.extraNov+=10; D.gravaEstado(mat,S); escolher();
    } else if (a==='extra-rev') {
      const mat=escopo?.k || cat.materias[0]?.k; if (!mat) return;
      const S=D.lerEstado(mat); S.dia.extraRev=(S.dia.extraRev || 0)+10; D.gravaEstado(mat,S); escolher();
    } else if (a==='meta') salvarPerfil('retencaoBase',Number(n)/100);
    else if (a==='restaurar') salvarPerfil('datasCustom',{});
    else if (a==='remover') apagarCartas(k,new Set([id]));
    else if (a==='tirar-foto') {
      const lado=b.dataset.lado; rascunho.fotos[lado].splice(Number(n),1); return mostrarFotos(lado);
    } else if (a==='anki') {
      return comAnki(exportarAnki);
    } else if (a==='apagar-importadas') {
      const ids=new Set(importadas(k).map(c=>c.id));
      if (!confirm(`Apagar as ${ids.size} cartas importadas de ${materia(k).nome}? Não dá para desfazer.`)) return;
      apagarCartas(k,ids); avisarAnki('Cartas importadas apagadas.');
    }
    await desenhar();
  }
  function mostrarFotos(lado) {
    const caixa=app.querySelector(`[data-fotos="${lado}"]`);
    if (caixa) caixa.innerHTML=miniaturas(lado);
  }
  async function enviarParaTurma(chaves) {
    const r=await D.enviarTurma(chaves);
    if (r.recusa) mensagem('Não deu para compartilhar: '+r.recusa);
  }
  async function anexar(lado,arquivos) {
    for (const arquivo of arquivos) {
      mensagem('Enviando foto…');
      try {
        rascunho.fotos[lado].push(await F.enviar(await F.preparar(arquivo)));
        mostrarFotos(lado); mensagem('Foto adicionada.');
      } catch (e) {mensagem(e.message); return;}
    }
  }
  async function editar(el) {
    const campo=el.dataset.campo;
    // Outra matéria, outras aulas: troca só a lista, sem apagar o que foi digitado.
    if (el.name==='mat' && el.closest('#fc-criar')) {
      rascunho.mat=el.value; rascunho.aula=undefined;
      const lista=app.querySelector('#fc-criar [name="aula"]'); lista.innerHTML=opcoesAula([],'');
      const aulas=await aulasDaMateria(el.value);
      if (rascunho.mat===el.value) lista.innerHTML=opcoesAula(aulas,D.lerEstado(el.value).ultAula);
      return;
    }
    if (campo==='foto') {const arquivos=[...el.files]; el.value=''; return anexar(el.dataset.lado,arquivos);}
    if (campo==='anki-aula') {aulaAnki=el.value; return;}
    if (campo==='anki-mat') {
      matAnki=el.value; aulaAnki=''; $('fc-anki-apagar').innerHTML=botaoApagarImportadas();
      const lista=app.querySelector('[data-campo="anki-aula"]'); lista.innerHTML=opcoesAula([],'');
      const aulas=await aulasDaMateria(el.value);
      if (matAnki===el.value) lista.innerHTML=opcoesAula(aulas,aulaAnki);
      return;
    }
    if (campo==='anki-importar') {
      const arquivo=el.files[0], k=app.querySelector('[data-campo="anki-mat"]').value; el.value='';
      const aula=app.querySelector('[data-campo="anki-aula"]').value;
      if (arquivo) await comAnki(()=>importarAnki(arquivo,k,aula));
      return;
    }
    if (campo==='previsao') escopoPrevisao=el.value;
    else if (campo==='rev-mat') revMat=el.value;
    else if (campo==='rev-tempo') revTempo=el.checked;
    else if (['pilotoAuto','misturar','semAula'].includes(campo)) salvarPerfil(campo,el.checked);
    else if (campo==='limNov' || campo==='limRev') {
      const max = campo==='limNov' ? 999 : 9999, n = Math.floor(Number(el.value));
      salvarPerfil(campo,Number.isFinite(n) && n > 0 ? Math.min(n,max) : 0);
    }
    else if (campo==='meta') salvarPerfil('retencaoBase',Number(el.value)/100);
    else if (['data','ciclo','de','ate'].includes(campo)) {
      const row=el.closest('.fc-aula'), id=el.dataset.id;
      const naTela={data:row.querySelector('input').value,ciclo:row.querySelector('[data-campo="ciclo"]').value,[campo]:el.value};
      const aulas=materia(id) ? await aulasDaMateria(id) : [];
      const datas={...D.lerPerfil().datasCustom}, nova=montarDataProva(datas[id],naTela,aulas.map(a=>a.id));
      if (nova) datas[id]=nova; else delete datas[id];
      salvarPerfil('datasCustom',datas);
    } else return;
    const aberto=el.closest('details')?.open;
    await desenhar();
    if (aberto && app.querySelector('details')) app.querySelector('details').open=true;
  }
  function proteger(fn) { return (...args)=>Promise.resolve().then(()=>fn(...args)).catch(() => mensagem('Não foi possível concluir. Tente novamente.')); }
  app.addEventListener('click',proteger(e=>{const b=e.target.closest('[data-acao]'); if (b) return acao(b);}));
  app.addEventListener('change',proteger(e=>editar(e.target)));
  app.addEventListener('input',e=>{
    if (e.target.dataset.campo==='meta') e.target.nextElementSibling.value=e.target.value+'%';
    if (!e.target.closest('#fc-criar')) return;
    if (['mat','aula','frente','verso'].includes(e.target.name)) rascunho[e.target.name]=e.target.value;
    if (e.target.name==='turma') rascunho.turma=e.target.checked;
  });
  app.addEventListener('paste',e=>{
    const lado=e.target.name, arquivos=[...(e.clipboardData?.files || [])].filter(f=>f.type.startsWith('image/'));
    if (!arquivos.length || !e.target.closest('#fc-criar') || !['frente','verso'].includes(lado)) return;
    e.preventDefault(); proteger(anexar)(lado,arquivos);
  });
  app.addEventListener('submit',e=>{
    if (e.target.id!=='fc-criar') return;
    e.preventDefault(); const f=new FormData(e.target), k=f.get('mat');
    const frente=comFotos(f.get('frente'),rascunho.fotos.frente), verso=comFotos(f.get('verso'),rascunho.fotos.verso);
    const cloze=/\{\{[^}]+\}\}/.test(frente);
    if (!frente || (!cloze && !verso)) return mensagem('Preencha a pergunta e a resposta (texto ou foto).');
    const aula=f.get('aula') || '';
    const S=D.lerEstado(k); S.custom.push({id:crypto.randomUUID(),f:frente,v:verso,cloze,ts:Date.now(),turma:rascunho.turma?1:0,...(aula?{aula}:{})});
    S.ultAula=aula;
    D.gravaEstado(k,S);
    Object.assign(rascunho,{mat:k,aula,frente:'',verso:'',fotos:{frente:[],verso:[]}});
    desenhar(); mensagem(rascunho.turma?'Flashcard criado. A turma vê depois da aprovação.':'Flashcard criado.');
    if (rascunho.turma) proteger(enviarParaTurma)([k]);
  });
  $('fc-abas').addEventListener('click',proteger(e=>{
    const b=e.target.closest('[data-aba]'); if (!b) return;
    aba=Number(b.dataset.aba); versaoFila++; return desenhar();
  }));
  let toque;
  // Deslizar é só com dedo ou caneta: no mouse, arrastar (selecionar texto) passava a carta.
  app.addEventListener('pointerdown',e=>{if (e.pointerType!=='mouse' && e.target.closest('.fc-face')) toque={x:e.clientX,y:e.clientY};});
  app.addEventListener('pointercancel',()=>{toque=null;});
  app.addEventListener('pointerup',e=>{
    if (!toque) return; const dx=e.clientX-toque.x, dy=e.clientY-toque.y; toque=null;
    if (aba!==REVISAR || Math.abs(dx)<70 || Math.abs(dy)>Math.abs(dx)*0.6) return;
    if (!virada) {virada=true; desenhar();} else avaliar(dx<0?0:2);
  });
  document.addEventListener('keydown',e=>{
    if (aba!==REVISAR || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.repeat || document.querySelector('.vgv-bg')) return;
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
  addEventListener('vg-revlog-upd',()=>{if (cat && aba!==REVISAR && aba!==CRIAR) desenhar();});
  addEventListener('storage',e=>{
    if (e.key==='vidro-tema' && e.newValue) tema(e.newValue);
    if (!cat || !/^(vg-fsrs-perfil|vg-flash:|vg-hab:)/.test(e.key || '')) return;
    if (aba===REVISAR) {perfil=D.lerPerfil(); escolher();} desenhar();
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
    turma=await D.lerTurma(periodo);
    D.iniciarSyncRevlog(); await desenhar();
    await enviarParaTurma(cat.materias.map(m=>m.k));
  }
  addEventListener('hashchange',()=>location.reload());
  proteger(iniciar)();
})()
