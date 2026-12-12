(function () {
  'use strict';
  const browser = typeof window !== 'undefined' ? window : null;
  const M = browser?.VGFsrsMotor || (typeof require === 'function' && require('./fsrs-motor'));
  const CURSOR = 'vg-revlog-sinc';
  function criarDados(deps = {}) {
    const motor = deps.motor || M, bloqueado = !!browser?.__vgIndex;
    const mem = new Map();
    let dbPromise, fila = Promise.resolve(), syncEmCurso, timer, iniciou = false, pausado = false;
    function recurso(nome) {
      try { return bloqueado ? null : (nome in deps ? deps[nome] : browser?.[nome]); } catch (_) { return null; }
    }
    const storage = recurso('storage') || recurso('localStorage');
    const fetchFn = deps.fetchFn || browser?.fetch?.bind(browser);
    function ler(k, padrao = {}) {
      try { return JSON.parse(storage?.getItem(k)) ?? padrao; } catch (_) { return padrao; }
    }
    function gravar(k, obj) { if (!bloqueado) storage?.setItem(k,JSON.stringify(obj)); }
    function perfil(p) {
      return { v:1, retencaoBase:0.90, maxIvl:365, misturar:true, pilotoAuto:true, semAula:false,
        limNov:0, limRev:0, pesos:null, pesosAtualizadosEm:null, datasCustom:{}, ultSync:null, ...p };
    }
    function lerPerfil() { return perfil(ler('vg-fsrs-perfil')); }
    function gravaPerfil(p) { const v = perfil(p); gravar('vg-fsrs-perfil',v); return v; }
    function gravaEstado(k,S) { gravar('vg-flash:'+k,S); }
    function lerEstado(k, agora = Date.now()) {
      const raw = ler('vg-flash:'+k);
      const s = {...raw.s}, m = {...raw.m}, ids = new Set([...Object.keys(s),...Object.keys(m)]);
      const tudo = raw.tudo ?? (ids.size > 0 && !Array.isArray(raw.lib));
      const S = { b:tudo?'todos':'lista', so:'hoje', semAula:false, limNov:0, ...raw,
        s,m,tudo,v:3, lib:raw.lib || [], custom:raw.custom || [], histDias:raw.histDias || {} };
      let migrado = raw.v !== 3 && Object.keys(raw).length > 0;
      for (const id of ids) if (s[id]?.algo !== 'fsrs6') {
        s[id] = motor.normalizaCard(s[id],m[id],agora); migrado = true;
      }
      const dia = motor.dataStr(agora);
      if (S.dia?.d !== dia) S.dia = {d:dia,ok:{},nov:{},rev:{},extraNov:0,extraRev:0};
      else S.dia = {ok:{}, nov:{}, rev:{}, extraNov:0, extraRev:0, ...S.dia};
      if (migrado) gravaEstado(k,S);
      return S;
    }
    function serial(fn) {
      const p = fila.then(fn); fila = p.catch(() => {}); return p;
    }
    function abrir() {
      if (!dbPromise) dbPromise = new Promise((resolve,reject) => {
        const factory = recurso('indexedDB');
        if (!factory) return resolve(null);
        const req = factory.open('vg-flash-db',1);
        req.onupgradeneeded = () => {
          const store = req.result.createObjectStore('revlog',{keyPath:'seq',autoIncrement:true});
          for (const k of ['id','ts','mat','per','cid','synced']) store.createIndex(k,k,{unique:k === 'id'});
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.onblocked = () => resolve(null);
      }).catch(() => null);
      return dbPromise;
    }
    function transacao(db,modo,fn) {
      return new Promise((resolve,reject) => {
        const tx = db.transaction('revlog',modo);
        const req = fn(tx.objectStore('revlog'));
        tx.oncomplete = () => resolve(req?.result);
        tx.onabort = tx.onerror = () => reject(tx.error || Error('IndexedDB'));
      });
    }
    async function todos(indice,valor) {
      const db = await abrir();
      if (db) return transacao(db,'readonly',s => indice ? s.index(indice).getAll(valor) : s.getAll());
      return [...mem.values()].filter(e => !indice || e[indice] === valor);
    }
    // A consulta do id e a alteração usam a mesma transação, inclusive entre abas.
    async function aplicar(lote, modo) {
      const db = await abrir();
      function alterar(atual, item) {
        if (modo === 'remover' || item.apagado) return null;
        if (modo === 'inserir' && atual) return atual;
        if (modo === 'confirmar') return atual ? {...atual,synced:1} : null;
        const {seq, apagado, ...semSeq} = item;
        return atual ? {...semSeq,seq:atual.seq} : semSeq;
      }
      if (!db) {
        for (const item of lote) {
          const novo = alterar(mem.get(item.id),item);
          if (novo) mem.set(item.id,novo); else mem.delete(item.id);
        }
        return false;
      }
      await transacao(db,'readwrite',store => {
        for (const item of lote) {
          const req = store.index('id').get(item.id);
          req.onsuccess = () => {
            const atual = req.result, novo = alterar(atual,item);
            if (novo && novo !== atual) store.put(novo);
            else if (!novo && atual) store.delete(atual.seq);
          };
        }
      });
      return true;
    }
    function sinal(nome,detail) { if (browser && !bloqueado) browser.dispatchEvent(new CustomEvent(nome,{detail})); }
    function agendar() {
      if (!browser || bloqueado || pausado) return;
      clearTimeout(timer); timer = setTimeout(() => sincronizarRevlog({apenasEmpurrar:true}),750);
    }
    const campos = ['id','ts','per','mat','cid','rating','stateAntes','dueAntes','elapsedDias','schedDias','rPrevista','retAlvo','ms'];
    function metadados(e) { return Object.fromEntries(campos.filter(k => e[k] !== undefined).map(k => [k,e[k]])); }
    function registrarRevlog(ev) {
      const id = ev.id || globalThis.crypto.randomUUID();
      return serial(async () => {
        const gravadoIdb = !bloqueado && await aplicar([{...metadados(ev),id,synced:0}],'inserir');
        agendar(); return {id,gravadoIdb};
      });
    }
    function cursor() { return {desde:0,apagar:[],...ler(CURSOR)}; }
    function removerRevlogPorId(id) {
      return serial(async () => {
        if (!id || bloqueado) return false;
        const c = cursor(); c.apagar = [...new Set([...c.apagar,id])]; gravar(CURSOR,c);
        await aplicar([{id}],'remover'); agendar(); return true;
      });
    }
    function listarRevlog(f = {}) {
      return serial(async () => (await todos(f.per ? 'per' : null,f.per)).filter(e =>
        (!f.mat || e.mat === f.mat) && (!f.desdeTs || e.ts >= f.desdeTs)));
    }
    function contarRevlogGlobal() {
      return serial(async () => {
        const db = await abrir();
        return db ? transacao(db,'readonly',s => s.count()) : mem.size;
      });
    }
    async function sincronizar(opts) {
      const resultado = {puxados:0,enviados:0,parado:false};
      const url = '/api/revlog';
      try {
        if (bloqueado || !fetchFn) return {...resultado,parado:true};
        if (!opts.apenasEmpurrar && !opts.beacon) {
          let mais = true;
          while (mais) {
            const c = cursor();
            const r = await fetchFn(url+'?desde='+c.desde,{credentials:'same-origin',cache:'no-store'});
            if (!r.ok) throw Error('indisponível');
            const pagina = await r.json();
            if (!Array.isArray(pagina.itens) || (pagina.mais && !(pagina.agora > c.desde))) throw Error('página inválida');
            await serial(async () => {
              const atual = cursor(), excluir = new Set(atual.apagar);
              await aplicar(pagina.itens.filter(e => !excluir.has(e.id)).map(e => ({...metadados(e),apagado:e.apagado,synced:1})),'puxar');
              const ultimo = cursor();
              gravar(CURSOR,{...ultimo,desde:Math.max(ultimo.desde,pagina.agora || 0)});
            });
            resultado.puxados += pagina.itens.length; mais = pagina.mais;
          }
          if (resultado.puxados) sinal('vg-revlog-upd');
        }
        const pendentes = (await serial(() => todos('synced',0))).map(metadados);
        const exclusoes = cursor().apagar;
        while (pendentes.length || exclusoes.length) {
          const itens = pendentes.splice(0,1000), apagar = exclusoes.splice(0,200);
          const body = JSON.stringify({itens,apagar});
          if (opts.beacon) {
            const enviar = deps.sendBeaconFn || browser?.navigator.sendBeacon?.bind(browser.navigator);
            enviar?.(url,new Blob([body],{type:'application/json'})); continue;
          }
          const r = await fetchFn(url,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body});
          if (!r.ok) throw Error('indisponível');
          await serial(async () => {
            await aplicar(itens,'confirmar');
            const c = cursor(); gravar(CURSOR,{...c,apagar:c.apagar.filter(id => !apagar.includes(id))});
          });
          resultado.enviados += itens.length;
        }
        pausado = false;
      } catch (_) { resultado.parado = true; pausado = true; }
      return resultado;
    }
    function sincronizarRevlog(opts = {}) {
      if (!syncEmCurso) syncEmCurso = sincronizar(opts).finally(() => {syncEmCurso = null;});
      return syncEmCurso;
    }
    function iniciarSyncRevlog() {
      if (bloqueado || iniciou || !browser || (deps.emFrame ?? browser.top !== browser)) return;
      iniciou = true; sincronizarRevlog();
      browser.setInterval(() => {if (!pausado) sincronizarRevlog();},30000);
      browser.addEventListener('online',() => sincronizarRevlog());
      browser.addEventListener('pagehide',() => sincronizarRevlog({beacon:true}));
    }
    async function buscarCatalogoPeriodo(n,base = '_tema/') {
      try {
        if (bloqueado) return {ok:false,status:0,dados:null};
        const r = await fetchFn(base+'flash/p'+Number(n)+'.json',{credentials:'same-origin',cache:'no-cache'});
        return {ok:r.ok,status:r.status,dados:r.ok ? await r.json() : null};
      } catch (_) { return {ok:false,status:0,dados:null}; }
    }
    async function buscarBaralho(k,base = '_tema/') {
      if (bloqueado) return motor.lerTextoBaralho('');
      const r = await fetchFn(base+'flash/'+encodeURIComponent(k)+'.txt',{credentials:'same-origin',cache:'no-cache'});
      if (!r.ok) throw Error('Baralho indisponível');
      return motor.lerTextoBaralho(await r.text());
    }
    function contarHojePeriodo(cat,p,agora = Date.now()) {
      let revApr = 0, novas = 0, aulasLiberadas = 0, vistas = 0, extras = 0, revFeitas = 0, extrasRev = 0;
      const contagens = [];
      for (const m of cat.materias) {
        const S = lerEstado(m.k,agora), cont = {...m.cartasPorAula}, porAula = {};
        const aulas = new Set((S.tudo ? Object.keys(cont) : S.lib).filter(id => id in cont));
        aulasLiberadas += aulas.size;
        if (S.custom.length) { aulas.add('_custom'); cont._custom = S.custom.length; }
        if (m.turma && S.lib.includes('_turma')) { aulas.add('_turma'); cont._turma = m.turma; }
        vistas += Object.keys(S.dia.nov || {}).length; extras += S.dia.extraNov || 0;
        revFeitas += Object.keys(S.dia.rev || {}).length; extrasRev += S.dia.extraRev || 0;
        let rev = 0, nov = 0;
        for (const [id,c] of Object.entries(S.s)) {
          const bid = id.split(':')[0];
          if (!aulas.has(bid) || c.fase === 'new') continue;
          porAula[bid] = (porAula[bid] || 0) + 1;
          if (motor.ehCardPendenteHoje(c,S.m[id],agora)) rev++;
        }
        for (const id of aulas) nov += Math.max(0,cont[id] - (porAula[id] || 0));
        revApr += rev; novas += nov; contagens.push({rev,nov});
      }
      if (p.limNov) novas = Math.min(novas,Math.max(0,p.limNov + extras - vistas));
      if (p.limRev) revApr = Math.min(revApr,Math.max(0,p.limRev + extrasRev - revFeitas));
      return {total:revApr+novas,revApr,novas,materiasComPend:contagens.filter(c => c.rev || (novas && c.nov)).length,aulasLiberadas};
    }
    async function exportarBackupV3(periodo,chaves) {
      return {v:3,periodo,perfil:lerPerfil(),materias:Object.fromEntries(chaves.map(k => [k,lerEstado(k)])),
        revlog:(await listarRevlog()).map(metadados)};
    }
    async function importarBackup(b,chaves,agora = Date.now()) {
      const v3 = b?.v === 3 && !!b.materias;
      if (!v3 && (!chaves.includes(b?.chave) || !b.estado)) throw Error('Backup de outra matéria ou período');
      const itens = Object.entries(v3 ? b.materias : {[b.chave]:b.estado}).filter(([k]) => chaves.includes(k));
      const mesclados = itens.map(([k,s]) => {
        if (!s || typeof s !== 'object' || Array.isArray(s)) throw Error('Estado de matéria inválido');
        const atual = ler('vg-flash:'+k);
        return [k,motor.mesclarEstadoBackup(atual,s,agora)];
      });
      for (const [k,s] of mesclados) gravaEstado(k,s);
      if (v3 && b.perfil) gravaPerfil({...lerPerfil(),...b.perfil});
      const revlogAdicionados = await serial(async () => {
        const ids = new Set((await todos()).map(e => e.id));
        const novos = (b.revlog || []).filter(e => { if (!e.id || ids.has(e.id)) return false; ids.add(e.id); return true; });
        await aplicar(novos.map(e => ({...metadados(e),synced:0})),'inserir'); return novos.length;
      });
      agendar(); return {tipo:v3?'v3':'v2',materiasAtualizadas:itens.map(([k]) => k),revlogAdicionados};
    }
    function restaurarPontoFragil(k,key,prev) {
      if (['dic','th4'].includes(k) || !key) return;
      const hab = ler('vg-hab:'+k,{m:{}});
      hab.m = hab.m || {};
      if (prev) hab.m[key] = prev; else delete hab.m[key];
      gravar('vg-hab:'+k,hab); sinal('vg-hab-upd',{chave:k});
    }
    function sincronizarPontoFragil(k,meta,state,nota,agora) {
      const key = 'fc:'+meta.id, prev = ler('vg-hab:'+k).m?.[key] || null;
      const res = {key,prev,mudou:false};
      if (['dic','th4'].includes(k)) return res;
      const {elegivel,taxa} = motor.deveIrParaPontoFragil(state);
      if (!prev && !elegivel || taxa === null) return res;
      const it = motor.montarPontoFragilDeCard(meta,taxa,agora);
      const reabriu = elegivel && nota === 0 && prev?.rec;
      Object.assign(it,{rec:taxa >= 0.7 || !!(prev?.rec && !reabriu), ok:reabriu ? 0 : prev?.ok || 0,
        desN:prev?.desN || 0});
      restaurarPontoFragil(k,key,{...prev,...it});
      return {...res,mudou:true};
    }
    function removerPontoFragil(k,id) { restaurarPontoFragil(k,'fc:'+id,null); }
    function contarPontosFrageisDeFlash(chaves) {
      return chaves.filter(k => k !== 'dic' && k !== 'th4').map(k => ({k,total:
        Object.values(ler('vg-hab:'+k).m || {}).filter(it => it.origem === 'flashcard' && !it.rec).length}));
    }
    // Cartas da turma. Na carta própria: turma 1 = falta enviar, 2 = enviada.
    async function chamarTurma(url,o = {}) {
      if (bloqueado || !fetchFn) return null;
      try { return await fetchFn(url,{credentials:'same-origin',...o}); } catch (_) { return null; }
    }
    function marcarTurma(k,id,valor) {
      const S = lerEstado(k), c = S.custom.find(x => x.id === id);
      if (!c) return false;
      c.turma = valor; gravaEstado(k,S); return true;
    }
    // Carta excluída antes da aprovação: o aviso fica guardado até o servidor receber, senão ela
    // ainda poderia ser aprovada.
    const RETIRAR = 'vg-flash-retirar';
    async function retirarTurma(id) {
      gravar(RETIRAR,[...new Set([...ler(RETIRAR,[]),id])]);
      const r = await chamarTurma('/api/comunidade/'+encodeURIComponent(id),{method:'DELETE'});
      if (r?.ok) gravar(RETIRAR,ler(RETIRAR,[]).filter(x => x !== id));
      return r;
    }
    async function enviarTurma(chaves) {
      const res = {recusa:''};
      for (const id of ler(RETIRAR,[])) await retirarTurma(id);
      for (const k of chaves) for (const c of lerEstado(k).custom.filter(c => c.turma === 1)) {
        const r = await chamarTurma('/api/comunidade',{method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({id:c.id,mat:k,f:c.f,v:c.v,cloze:!!c.cloze,...(c.aula ? {aula:c.aula} : {})})});
        if (r?.ok) {
          if (!marcarTurma(k,c.id,2)) await retirarTurma(c.id); // excluída enquanto enviava
        } else if (r?.status === 400) {
          marcarTurma(k,c.id,0);
          res.recusa = (await r.json().catch(() => ({}))).erro || 'Carta não aceita.';
        } else if (r?.status !== 403) return res; // sem conexão ou sessão: tenta na próxima vez
      }
      return res;
    }
    async function lerTurma(periodo) {
      const r = await chamarTurma('/api/comunidade?per='+Number(periodo),{cache:'no-store'});
      try { return r?.ok ? (await r.json()).cartas || [] : []; } catch (_) { return []; }
    }
    return { enviarTurma,retirarTurma,lerTurma,lerPerfil,gravaPerfil,lerEstado,gravaEstado,registrarRevlog,removerRevlogPorId,listarRevlog,
      contarRevlogGlobal,sincronizarRevlog,iniciarSyncRevlog,buscarCatalogoPeriodo,buscarBaralho,contarHojePeriodo,
      exportarBackupV3,importarBackup,sincronizarPontoFragil,restaurarPontoFragil,removerPontoFragil,contarPontosFrageisDeFlash };
  }
  if (typeof module === 'object' && module.exports) module.exports = {criarDados};
  else browser.VGFlashDados = criarDados();
})();
