/* Anki: lê e gera arquivos .apkg no navegador.
   .apkg = zip com um banco SQLite e as mídias. Exporta no formato antigo (collection.anki2), que
   qualquer Anki abre; importa o antigo e o novo (collection.anki21b, comprimido com zstd).
   As bibliotecas de _tema/vendor/ (sql.js e fzstd) só carregam quando a pessoa importa ou exporta. */
(function () {
  'use strict';
  // As cartas da pessoa vão no progresso da conta, que tem limite de tamanho por matéria.
  const MAX_CARTAS = 1500, MAX_TEXTO = 600000;
  const NAO_E = 'Esse arquivo não é um baralho do Anki (.apkg).';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const SEP = '\x1f';

  /* ---------- zip ---------- */
  const TABELA = Array.from({length:256},(_,n) => {
    for (let i=0;i<8;i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(b) {
    let c = 0xffffffff;
    for (let i=0;i<b.length;i++) c = TABELA[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function juntar(partes) {
    const out = new Uint8Array(partes.reduce((n,p) => n+p.length,0));
    let i = 0;
    for (const p of partes) {out.set(p,i); i += p.length;}
    return out;
  }
  function cabecalho(tam,campos) {
    const b = new Uint8Array(tam), v = new DataView(b.buffer);
    for (const [pos,bytes,valor] of campos) bytes === 2 ? v.setUint16(pos,valor,true) : v.setUint32(pos,valor,true);
    return b;
  }
  function zipCriar(arquivos) {
    const corpo = [], indice = [];
    let pos = 0;
    for (const {nome,dados} of arquivos) {
      const n = enc.encode(nome), crc = crc32(dados), t = dados.length;
      // 0x0800 = nome em UTF-8; 0x21 = data mínima do zip; método 0 (imagens já são comprimidas).
      const local = cabecalho(30,[[0,4,0x04034b50],[4,2,20],[6,2,0x0800],[12,2,0x21],[14,4,crc],[18,4,t],[22,4,t],[26,2,n.length]]);
      indice.push(cabecalho(46,[[0,4,0x02014b50],[4,2,20],[6,2,20],[8,2,0x0800],[14,2,0x21],[16,4,crc],[20,4,t],[24,4,t],[28,2,n.length],[42,4,pos]]),n);
      corpo.push(local,n,dados); pos += 30+n.length+t;
    }
    const central = juntar(indice);
    const fim = cabecalho(22,[[0,4,0x06054b50],[8,2,arquivos.length],[10,2,arquivos.length],[12,4,central.length],[16,4,pos]]);
    return juntar([...corpo,central,fim]);
  }
  async function inflar(b) {
    const fluxo = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }
  // Devolve Map(nome -> função que lê o arquivo): só descomprime o que for usado.
  function zipLer(bytes) {
    const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let fim = bytes.length-22;
    while (fim >= 0 && fim > bytes.length-65600 && v.getUint32(fim,true) !== 0x06054b50) fim--;
    if (fim < 0 || v.getUint32(fim,true) !== 0x06054b50) throw Error(NAO_E);
    const total = v.getUint16(fim+10,true);
    let p = v.getUint32(fim+16,true);
    if (total === 0xffff || p === 0xffffffff) throw Error('Baralho grande demais para importar pelo site.');
    const out = new Map();
    for (let i=0;i<total;i++) {
      if (v.getUint32(p,true) !== 0x02014b50) throw Error(NAO_E);
      const metodo = v.getUint16(p+10,true), tam = v.getUint32(p+20,true);
      const nNome = v.getUint16(p+28,true), nExtra = v.getUint16(p+30,true), nComent = v.getUint16(p+32,true);
      const local = v.getUint32(p+42,true), nome = dec.decode(bytes.subarray(p+46,p+46+nNome));
      out.set(nome,async () => {
        const ini = local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
        const dados = bytes.subarray(ini,ini+tam);
        if (metodo === 0) return dados.slice();
        if (metodo === 8) return inflar(dados);
        throw Error(NAO_E);
      });
      p += 46+nNome+nExtra+nComent;
    }
    return out;
  }

  /* ---------- texto das cartas <-> HTML do Anki ---------- */
  const esc = s => String(s).replace(/[&<>"]/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const IMAGEM = /(!\[[^\]]*\]\([^\s)]+\))/g;
  function paraHtml(texto,imagem) {
    return String(texto || '').split(IMAGEM).map(t => {
      const m = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(t);
      if (m) {const nome = imagem(m[2]); return nome ? '<img src="'+esc(nome)+'">' : esc(m[1]);}
      return esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*([^*\n]+)\*/g,'<i>$1</i>')
        .replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\r?\n/g,'<br>');
    }).join('');
  }
  const NOMEADAS = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  function entidades(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(tudo,e) => {
      if (e[0] !== '#') return NOMEADAS[e.toLowerCase()] ?? tudo;
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2),16) : Number(e.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : tudo;
    });
  }
  const codNome = n => encodeURIComponent(n).replace(/\(/g,'%28').replace(/\)/g,'%29');
  function marcar(x,marca) {
    if (!x.trim() || /<br|<div|<img|\*/i.test(x)) return x;
    const [,antes,meio,depois] = /^(\s*)([\s\S]*?)(\s*)$/.exec(x);
    return antes+marca+meio+marca+depois;
  }
  function htmlParaCarta(html) {
    const s = String(html || '')
      .replace(/<!--[\s\S]*?-->/g,'').replace(/<(style|script)\b[\s\S]*?<\/\1>/gi,'')
      .replace(/\[sound:[^\]]*\]/g,'').replace(/\r?\n/g,' ')
      .replace(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi,(_,a,b,c) => {
        const src = entidades(a ?? b ?? c);
        return '\n![foto]('+(/^https?:/i.test(src) ? src.replace(/\s/g,'%20').replace(/\)/g,'%29') : 'anki-media:'+codNome(src))+')\n';
      })
      .replace(/<(b|strong)\b[^>]*>([\s\S]*?)<\/\1>/gi,(_,t,x) => marcar(x,'**'))
      .replace(/<(i|em)\b[^>]*>([\s\S]*?)<\/\1>/gi,(_,t,x) => marcar(x,'*'))
      .replace(/<li\b[^>]*>/gi,'\n• ')
      .replace(/<br\s*\/?>|<hr\b[^>]*>|<\/?(?:div|p|ul|ol|table|tr|h[1-6])\b[^>]*>|<\/li>/gi,'\n')
      .replace(/<\/t[dh]>/gi,' ').replace(/<\/?[a-z][^>]*>/gi,'');
    return entidades(s).split('\n').map(l => l.replace(/[ \t\u00a0]+/g,' ').trim()).filter(Boolean).join('\n');
  }

  /* ---------- exportar ---------- */
  const ESQUEMA = `
    create table col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null,
      dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null,
      dconf text not null, tags text not null);
    create table notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null,
      tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
    create table cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null,
      usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null,
      reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null,
      flags integer not null, data text not null);
    create table revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null,
      lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
    create table graves (usn integer not null, oid integer not null, type integer not null);
    create index ix_notes_usn on notes (usn); create index ix_cards_usn on cards (usn); create index ix_revlog_usn on revlog (usn);
    create index ix_cards_nid on cards (nid); create index ix_cards_sched on cards (did, queue, due);
    create index ix_revlog_cid on revlog (cid); create index ix_notes_csum on notes (csum);`;
  const MID_BASICO = 1700000000001, MID_LACUNA = 1700000000002;
  const CSS = '.card{font-family:arial;font-size:20px;text-align:center;color:black;background-color:white}img{max-width:100%}.cloze{font-weight:bold;color:blue}';
  function modelo(id,nome,tipo,campos,qfmt,afmt,seg) {
    return {id,name:nome,type:tipo,mod:seg,usn:-1,sortf:0,did:1,css:CSS,tags:[],vers:[],
      latexPre:'\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',
      latexPost:'\\end{document}',
      flds:campos.map((name,ord) => ({name,ord,sticky:false,rtl:false,font:'Arial',size:20,media:[]})),
      tmpls:[{name:'Carta 1',ord:0,qfmt,afmt,bqfmt:'',bafmt:'',did:null}],
      ...(tipo === 0 ? {req:[[0,'any',[0]]]} : {})};
  }
  function baralhoAnki(id,name,seg) {
    return {id,name,mod:seg,usn:-1,desc:'',dyn:0,conf:1,extendNew:10,extendRev:50,collapsed:false,
      newToday:[0,0],revToday:[0,0],lrnToday:[0,0],timeToday:[0,0]};
  }
  // O Anki exige lacunas numeradas: as sem número entram na primeira (c1 se nenhuma tiver).
  function numerar(f) {
    const nums = [...f.matchAll(/\{\{c(\d+)::/gi)].map(m => Number(m[1]));
    const base = nums.length ? Math.min(...nums) : 1;
    return {texto:f.replace(/\{\{(?!c\d+::)([^}]+)\}\}/gi,'{{c'+base+'::$1}}'),
      ords:[...new Set(nums.length ? nums : [1])].sort((a,b) => a-b).map(n => n-1)};
  }
  async function sha1(s) {
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1',enc.encode(s)))].map(x => x.toString(16).padStart(2,'0')).join('');
  }
  // cartas: [{baralho,tags,f,v,cloze}]  midias: Map(endereço na carta -> {nome,dados})
  async function criarApkg(SQL,cartas,midias,agora = Date.now()) {
    const seg = Math.floor(agora/1000);
    const db = new SQL.Database();
    try {
      db.run(ESQUEMA);
      const baralhos = {'1':baralhoAnki(1,'Default',seg)}, ids = new Map(), usadas = new Map(), feitas = new Set();
      function baralho(nome) {
        if (!ids.has(nome)) {const id = agora+ids.size+1; ids.set(nome,id); baralhos[id] = baralhoAnki(id,nome,seg);}
        return ids.get(nome);
      }
      function imagem(src) {
        const m = midias.get(src);
        if (!m) return null;
        usadas.set(m.nome,m.dados); return m.nome;
      }
      let nota = 0, carta = 0;
      for (const c of cartas) {
        const lac = c.cloze ? numerar(c.f) : null;
        const frente = paraHtml(lac ? lac.texto : c.f,imagem), verso = paraHtml(c.v,imagem);
        // Identificador pelo conteúdo: importar de novo no Anki atualiza em vez de duplicar.
        const guid = 'mc'+(await sha1(c.f+SEP+(c.v || ''))).slice(0,16);
        if (feitas.has(guid)) continue;
        feitas.add(guid);
        const nid = agora+(++nota);
        db.run('insert into notes values (?,?,?,?,-1,?,?,?,?,0,\'\')',[nid,guid,lac?MID_LACUNA:MID_BASICO,seg,
          c.tags ? ' '+c.tags+' ' : '',frente+SEP+verso,frente,parseInt((await sha1(frente.replace(/<[^>]*>/g,''))).slice(0,8),16)]);
        const did = baralho(c.baralho);
        for (const ord of lac ? lac.ords : [0]) {
          carta++;
          db.run('insert into cards values (?,?,?,?,?,-1,0,0,?,0,0,0,0,0,0,0,0,\'\')',[agora+100000+carta,nid,did,ord,seg,carta]);
        }
      }
      const modelos = {
        [MID_BASICO]:modelo(MID_BASICO,'Masterclasses (frente e verso)',0,['Frente','Verso'],'{{Frente}}','{{FrontSide}}<hr id=answer>{{Verso}}',seg),
        [MID_LACUNA]:modelo(MID_LACUNA,'Masterclasses (lacuna)',1,['Texto','Extra'],'{{cloze:Texto}}','{{cloze:Texto}}<br>{{Extra}}',seg),
      };
      const conf = {activeDecks:[1],curDeck:1,newSpread:0,collapseTime:1200,timeLim:0,estTimes:true,dueCounts:true,curModel:null,
        nextPos:carta+1,sortType:'noteFld',sortBackwards:false,addToCur:true};
      const dconf = {'1':{id:1,name:'Default',mod:0,usn:0,maxTaken:60,autoplay:true,timer:0,replayq:true,dyn:false,
        new:{delays:[1,10],ints:[1,4,7],initialFactor:2500,order:1,perDay:20,bury:false,separate:true},
        rev:{perDay:200,ease4:1.3,fuzz:0.05,minSpace:1,ivlFct:1,maxIvl:36500,bury:false},
        lapse:{delays:[10],mult:0,minInt:1,leechFails:8,leechAction:0}}};
      db.run('insert into col values (1,?,?,?,11,0,0,0,?,?,?,?,\'{}\')',
        [seg,agora,agora,JSON.stringify(conf),JSON.stringify(modelos),JSON.stringify(baralhos),JSON.stringify(dconf)]);
      const nomes = [...usadas.keys()];
      return zipCriar([
        {nome:'collection.anki2',dados:db.export()},
        {nome:'media',dados:enc.encode(JSON.stringify(Object.fromEntries(nomes.map((n,i) => [i,n]))))},
        ...nomes.map((n,i) => ({nome:String(i),dados:usadas.get(n)})),
      ]);
    } finally { db.close(); }
  }

  /* ---------- importar ---------- */
  // Protobuf do formato novo: devolve {número do campo: [valores]}.
  function protobuf(b) {
    const out = {};
    let i = 0;
    function varint() {
      let n = 0, mult = 1, x;
      do {x = b[i++]; n += (x & 127)*mult; mult *= 128;} while (x & 128);
      return n;
    }
    while (i < b.length) {
      const chave = varint(), num = Math.floor(chave/8), tipo = chave % 8;
      let valor;
      if (tipo === 0) valor = varint();
      else if (tipo === 2) {const n = varint(); valor = b.subarray(i,i+n); i += n;}
      else if (tipo === 1) i += 8;
      else if (tipo === 5) i += 4;
      else break;
      (out[num] = out[num] || []).push(valor);
    }
    return out;
  }
  const linhas = (db,sql) => db.exec(sql)[0]?.values || [];
  // Modelos de nota: {id: {cloze, campos:[nomes], cartas:{ord: {q,a}}}}
  function lerModelos(db) {
    const out = {};
    if (linhas(db,"select 1 from sqlite_master where type='table' and name='notetypes'").length) {
      // As tabelas novas usam a ordenação "unicase", que só o Anki tem: sem tirá-la do esquema
      // (só nesta cópia em memória), o SQLite não consegue ler as tabelas.
      db.run('pragma writable_schema=on');
      db.run("update sqlite_master set sql = replace(replace(sql,'COLLATE unicase',''),'collate unicase','')");
      db.run('pragma writable_schema=reset');
      for (const [id,,config] of linhas(db,'select id, name, config from notetypes')) {
        out[id] = {cloze:protobuf(config || new Uint8Array())[1]?.[0] === 1,campos:[],cartas:{}};
      }
      for (const [ntid,ord,nome] of linhas(db,'select ntid, ord, name, config from fields')) if (out[ntid]) out[ntid].campos[ord] = nome;
      for (const [ntid,ord,,config] of linhas(db,'select ntid, ord, name, config from templates')) {
        const p = protobuf(config);
        if (out[ntid]) out[ntid].cartas[ord] = {q:dec.decode(p[1]?.[0] || new Uint8Array()),a:dec.decode(p[2]?.[0] || new Uint8Array())};
      }
      return out;
    }
    for (const [id,m] of Object.entries(JSON.parse(linhas(db,'select models from col')[0]?.[0] || '{}'))) {
      out[id] = {cloze:m.type === 1,campos:[...m.flds].sort((a,b) => a.ord-b.ord).map(f => f.name),
        cartas:Object.fromEntries(m.tmpls.map(t => [t.ord,{q:t.qfmt,a:t.afmt}]))};
    }
    return out;
  }
  const temConteudo = v => !!String(v || '').replace(/<(?!img)[^>]*>/gi,'').trim();
  function render(tmpl,campos,{verso = false,semLacuna = false} = {}) {
    let s = tmpl, antes;
    do {
      antes = s;
      s = s.replace(/\{\{([#^])([^}]+)\}\}((?:(?!\{\{[#^])[\s\S])*?)\{\{\/\2\}\}/g,
        (_,tipo,nome,miolo) => temConteudo(campos[nome.trim()]) === (tipo === '#') ? miolo : '');
    } while (s !== antes);
    return s.replace(/\{\{([^}]+)\}\}/g,(_,expr) => {
      const filtros = expr.split(':'), nome = filtros.pop().trim();
      if (nome === 'FrontSide' || (filtros.includes('type') && !verso) || (filtros.includes('cloze') && semLacuna)) return '';
      return campos[nome] ?? '';
    });
  }
  async function lerApkg(SQL,zstd,bytes) {
    const zip = zipLer(bytes);
    const novo = zip.has('collection.anki21b');
    const arquivo = ['collection.anki21b','collection.anki21','collection.anki2'].find(n => zip.has(n));
    if (!arquivo) throw Error(NAO_E);
    const bruto = await zip.get(arquivo)();
    const db = new SQL.Database(novo ? zstd.decompress(bruto) : bruto);
    const cartas = [];
    let puladas = 0;
    try {
      const modelos = lerModelos(db);
      for (const [guid,mid,flds,ord] of linhas(db,'select n.guid, n.mid, n.flds, c.ord from cards c join notes n on n.id = c.nid order by n.id, c.ord')) {
        const m = modelos[mid], t = m && (m.cartas[m.cloze ? 0 : ord]);
        // Oclusão de imagem depende de um desenho que só o Anki faz.
        if (!t || String(flds).includes('image-occlusion:')) {puladas++; continue;}
        const campos = Object.fromEntries(String(flds).split(SEP).map((v,i) => [m.campos[i],v]));
        const resposta = t.a.split(/<hr[^>]*\bid=["']?answer["']?[^>]*>/i);
        const f = htmlParaCarta(render(t.q,campos));
        const v = htmlParaCarta(render(resposta[resposta.length-1],campos,{verso:true,semLacuna:m.cloze}));
        const n = ord+1;
        if (!f || (m.cloze ? !f.includes('{{c'+n+'::') : !v)) {puladas++; continue;}
        cartas.push({chave:guid+':'+ord,f,v,cloze:m.cloze,...(m.cloze ? {n} : {})});
      }
    } finally { db.close(); }
    const nomes = new Map();
    if (zip.has('media')) {
      const media = await zip.get('media')();
      if (novo) (protobuf(zstd.decompress(media))[1] || []).forEach((e,i) => {
        const p = protobuf(e);
        nomes.set(dec.decode(p[1]?.[0] || new Uint8Array()),String(p[255]?.[0] ?? i));
      });
      else for (const [i,nome] of Object.entries(JSON.parse(dec.decode(media) || '{}'))) nomes.set(nome,i);
    }
    async function midia(nome) {
      const ler = zip.get(nomes.get(nome));
      if (!ler) return null;
      const dados = await ler();
      return novo ? zstd.decompress(dados) : dados;
    }
    return {cartas,puladas,midia};
  }
  function hash(s) {
    let a = 0x811c9dc5, b = 5381;
    for (let i=0;i<s.length;i++) {
      a = Math.imul(a ^ s.charCodeAt(i),0x01000193);
      b = Math.imul(b,33) ^ s.charCodeAt(i);
    }
    return (a >>> 0).toString(36)+(b >>> 0).toString(36);
  }
  const idImportada = chave => 'anki-'+hash(chave);
  // Junta as cartas do Anki às da pessoa. A mesma carta importada de novo é atualizada (mantém o histórico).
  function juntarImportadas(custom,cartas,agora = Date.now()) {
    const out = custom.slice(), posicao = new Map(out.map((c,i) => [c.id,i]));
    let tamanho = JSON.stringify(out).length, novas = 0, atualizadas = 0, fora = 0;
    for (const c of cartas) {
      const id = idImportada(c.chave), i = posicao.get(id);
      // Reimportar sem escolher aula mantém a que a carta já tinha.
      const aula = c.aula || (i === undefined ? '' : out[i].aula);
      const item = {id,f:c.f,v:c.v,cloze:c.cloze,...(c.n ? {n:c.n} : {}),...(aula ? {aula} : {}),ts:agora};
      const extra = JSON.stringify(item).length+1-(i === undefined ? 0 : JSON.stringify(out[i]).length+1);
      if (tamanho+extra > MAX_TEXTO || (i === undefined && out.length >= MAX_CARTAS)) {fora++; continue;}
      tamanho += extra;
      if (i === undefined) {posicao.set(id,out.length); out.push(item); novas++;}
      else {out[i] = item; atualizadas++;}
    }
    return {custom:out,novas,atualizadas,fora};
  }

  let bibliotecas;
  function script(src) {
    return new Promise((ok,falha) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => {s.remove(); falha(Error('Sem conexão: não consegui carregar o leitor do Anki.'));};
      document.head.appendChild(s);
    });
  }
  function carregar(base = '_tema/vendor/') {
    if (!bibliotecas) bibliotecas = (async () => {
      await script(base+'sql-wasm.js'); await script(base+'fzstd.js');
      return {SQL:await window.initSqlJs({locateFile:f => base+f}),zstd:window.fzstd};
    })().catch(e => {bibliotecas = null; throw e;});
    return bibliotecas;
  }

  const api = {MAX_CARTAS,MAX_TEXTO,zipCriar,zipLer,paraHtml,htmlParaCarta,criarApkg,lerApkg,juntarImportadas,idImportada,carregar};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.VGAnki = api;
})();
