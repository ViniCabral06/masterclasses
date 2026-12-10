const test = require('node:test'), assert = require('node:assert/strict');
const path = require('path'), zlib = require('zlib');
const {ler} = require('./util');
const A = require('../_tema/flash-anki');
const initSqlJs = require('../_tema/vendor/sql-wasm.js');
const zstd = require('../_tema/vendor/fzstd.js');

let SQL;
test.before(async () => {
  SQL = await initSqlJs({locateFile:f => path.resolve(__dirname,'../_tema/vendor',f)});
});
const texto = s => new TextEncoder().encode(s);
const abrir = async bytes => new SQL.Database(await A.zipLer(bytes).get('collection.anki2')());
const linhas = (db,sql) => db.exec(sql)[0]?.values || [];

test('zip: o que entra sai igual, inclusive comprimido por outro programa', async () => {
  const zip = A.zipLer(A.zipCriar([{nome:'a.txt',dados:texto('olá')},{nome:'0',dados:new Uint8Array([1,2,3])}]));
  assert.deepEqual([...zip.keys()],['a.txt','0']);
  assert.equal(new TextDecoder().decode(await zip.get('a.txt')()),'olá');
  // zip com deflate (método 8), como o que o Anki gera
  const original = texto('repetido '.repeat(50)), comp = zlib.deflateRawSync(original);
  const base = Buffer.from(A.zipCriar([{nome:'x',dados:comp}]));
  const central = base.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));
  base.writeUInt16LE(8,8); base.writeUInt16LE(8,central+10);
  assert.deepEqual(Buffer.from(await A.zipLer(new Uint8Array(base)).get('x')()),Buffer.from(original));
});
test('zip: arquivo que não é zip é recusado com mensagem clara', () => {
  assert.throws(() => A.zipLer(texto('isto não é um zip')),/não é um baralho do Anki/);
});

const CARTAS = [
  {baralho:'Masterclasses::Farmacologia::Aula 1',tags:'farmaco',f:'O que faz a **atropina**?',v:'Bloqueia receptor M\nTaquicardia: FC > 100'},
  {baralho:'Masterclasses::Farmacologia::Aula 1',tags:'farmaco',f:'{{c1::Adrenalina}} age em {{c2::alfa e beta::receptores}}',v:'Catecolamina',cloze:true,n:1},
  {baralho:'Masterclasses::Farmacologia::Aula 1',tags:'farmaco',f:'{{c1::Adrenalina}} age em {{c2::alfa e beta::receptores}}',v:'Catecolamina',cloze:true,n:2},
  {baralho:'Masterclasses::Imagem::Meus flashcards',tags:'img',f:'Que achado?\n![foto](/api/fotos/abc)',v:'Pneumotórax'},
];
const MIDIAS = new Map([['/api/fotos/abc',{nome:'mc-abc.webp',dados:new Uint8Array([9,8,7])}]]);

test('exporta um .apkg no formato que o Anki abre', async () => {
  const bytes = await A.criarApkg(SQL,CARTAS,MIDIAS,1700000000000);
  const zip = A.zipLer(bytes);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(await zip.get('media')())),{'0':'mc-abc.webp'});
  assert.deepEqual([...(await zip.get('0')())],[9,8,7]);
  const db = await abrir(bytes);
  assert.equal(linhas(db,'select ver from col')[0][0],11);
  assert.equal(linhas(db,'select count(*) from notes')[0][0],3); // as duas lacunas são uma nota só
  assert.equal(linhas(db,'select count(*) from cards')[0][0],4);
  assert.deepEqual(linhas(db,'select c.ord from cards c join notes n on n.id=c.nid where n.flds like \'%Adrenalina%\' order by c.ord'),[[0],[1]]);
  const baralhos = Object.values(JSON.parse(linhas(db,'select decks from col')[0][0])).map(d => d.name);
  assert.ok(baralhos.includes('Masterclasses::Farmacologia::Aula 1'));
  assert.ok(baralhos.includes('Masterclasses::Imagem::Meus flashcards'));
  const campos = linhas(db,'select flds from notes').map(l => l[0]).join('|');
  assert.match(campos,/<b>atropina<\/b>/); assert.match(campos,/FC &gt; 100/);
  assert.match(campos,/<img src="mc-abc\.webp">/);
});
test('lacuna sem número vira c1, que é o que o Anki entende', async () => {
  const db = await abrir(await A.criarApkg(SQL,[{baralho:'M::X',f:'A capital é {{Brasília}}',v:'',cloze:true}],new Map(),1));
  assert.match(linhas(db,'select flds from notes')[0][0],/\{\{c1::Brasília\}\}/);
});
test('o que o site exporta, o site importa de volta', async () => {
  const r = await A.lerApkg(SQL,zstd,await A.criarApkg(SQL,CARTAS,MIDIAS,1700000000000));
  assert.equal(r.cartas.length,4); assert.equal(r.puladas,0);
  const [basica] = r.cartas.filter(c => c.f.includes('atropina'));
  assert.equal(basica.f,'O que faz a **atropina**?'); assert.equal(basica.v,'Bloqueia receptor M\nTaquicardia: FC > 100');
  assert.equal(basica.cloze,false);
  const lacunas = r.cartas.filter(c => c.cloze);
  assert.deepEqual(lacunas.map(c => c.n),[1,2]);
  assert.equal(lacunas[0].f,CARTAS[1].f); assert.equal(lacunas[0].v,'Catecolamina');
  const foto = r.cartas.find(c => c.f.includes('anki-media:'));
  assert.equal(foto.f,'Que achado?\n![foto](anki-media:mc-abc.webp)');
  assert.deepEqual([...(await r.midia('mc-abc.webp'))],[9,8,7]);
  assert.equal(new Set(r.cartas.map(c => c.chave)).size,4);
});

test('HTML do Anki vira o texto das cartas do site', () => {
  assert.equal(A.htmlParaCarta('<div>Linha 1</div><div>PA &lt; 90&nbsp;mmHg</div>'),'Linha 1\nPA < 90 mmHg');
  assert.equal(A.htmlParaCarta('<style>.x{}</style><b>forte</b> e <i>leve</i><br>[sound:a.mp3]'),'**forte** e *leve*');
  assert.equal(A.htmlParaCarta('Veja <img class="a" src="rx torax (1).jpg">'),'Veja\n![foto](anki-media:rx%20torax%20%281%29.jpg)');
  assert.equal(A.htmlParaCarta('<ul><li>um</li><li>dois</li></ul>'),'• um\n• dois');
});

// Monta o banco como o Anki usa: modelos em JSON (antigo) ou em tabelas com protobuf (novo).
function bancoAnki(sql) {
  const db = new SQL.Database();
  db.run(`create table col (id integer primary key, models text);
    create table notes (id integer primary key, guid text, mid integer, flds text);
    create table cards (id integer primary key, nid integer, ord integer);`);
  db.run(sql);
  return db;
}
test('importa modelo com vários campos, condicionais e cartão invertido', async () => {
  const modelos = {'7':{type:0,flds:[{name:'Termo',ord:0},{name:'Definição',ord:1},{name:'Dica',ord:2}],tmpls:[
    {ord:0,qfmt:'{{Termo}}{{#Dica}}<br>({{Dica}}){{/Dica}}',afmt:'{{FrontSide}}<hr id=answer>{{Definição}}'},
    {ord:1,qfmt:'{{Definição}}',afmt:'{{FrontSide}}<hr id="answer">{{Termo}}'}]}};
  const db = bancoAnki(`insert into col values (1,'${JSON.stringify(modelos)}');
    insert into notes values (1,'g1',7,'Dispneia'||char(31)||'Falta de ar'||char(31)||'');
    insert into cards values (1,1,0); insert into cards values (2,1,1);`);
  const r = await A.lerApkg(SQL,zstd,A.zipCriar([{nome:'collection.anki2',dados:db.export()},{nome:'media',dados:texto('{}')}]));
  assert.deepEqual(r.cartas.map(c => [c.f,c.v]),[['Dispneia','Falta de ar'],['Falta de ar','Dispneia']]);
});
test('oclusão de imagem é pulada e contada', async () => {
  const modelos = {'7':{type:1,flds:[{name:'Occlusion',ord:0}],tmpls:[{ord:0,qfmt:'{{cloze:Occlusion}}',afmt:'{{cloze:Occlusion}}'}]}};
  const db = bancoAnki(`insert into col values (1,'${JSON.stringify(modelos)}');
    insert into notes values (1,'g1',7,'{{c1::image-occlusion:rect:left=.1}}'); insert into cards values (1,1,0);`);
  const r = await A.lerApkg(SQL,zstd,A.zipCriar([{nome:'collection.anki2',dados:db.export()},{nome:'media',dados:texto('{}')}]));
  assert.equal(r.cartas.length,0); assert.equal(r.puladas,1);
});
test('importa o formato novo do Anki (zstd + tabelas)', async () => {
  const varint = n => { const o=[]; do {let b=n&127; n>>>=7; if (n) b|=128; o.push(b);} while (n); return o; };
  const campo = (num,bytes) => [...varint(num*8+2),...varint(bytes.length),...bytes];
  const hex = a => "X'"+Buffer.from(a).toString('hex')+"'";
  const modelo = campo(1,texto('{{Front}}')).concat(campo(2,texto('{{FrontSide}}<hr id=answer>{{Back}}')));
  let db = new SQL.Database();
  db.run(`create table col (id integer primary key, models text);
    create table notes (id integer primary key, guid text, mid integer, flds text);
    create table cards (id integer primary key, nid integer, ord integer);
    create table notetypes (id integer primary key, name text not null collate nocase, config blob);
    create table fields (ntid integer, ord integer, name text not null collate nocase, config blob, primary key (ntid,ord)) without rowid;
    create table templates (ntid integer, ord integer, name text not null collate nocase, config blob, primary key (ntid,ord)) without rowid;
    create unique index idx_fields_name_ntid on fields (name,ntid);
    create unique index idx_templates_name_ntid on templates (name,ntid);
    insert into col values (1,'');
    insert into notetypes values (7,'Básico',X'');
    insert into fields values (7,1,'Back',X''); insert into fields values (7,0,'Front',X'');
    insert into templates values (7,0,'Card 1',${hex(modelo)});
    insert into notes values (1,'g1',7,'Pergunta <img src="a.png">'||char(31)||'Resposta');
    insert into cards values (1,1,0);`);
  // O Anki usa uma ordenação própria ("unicase") que o SQLite comum não tem.
  db.run("pragma writable_schema=on");
  db.run("update sqlite_master set sql=replace(sql,'collate nocase','collate unicase')");
  const bytesDb = db.export(); db.close();
  const entrada = campo(1,texto('a.png'));
  const apkg = A.zipCriar([
    {nome:'collection.anki2',dados:texto('arquivo de aviso, ignorado')},
    {nome:'collection.anki21b',dados:zlib.zstdCompressSync(bytesDb)},
    {nome:'media',dados:zlib.zstdCompressSync(Buffer.from(campo(1,entrada)))},
    {nome:'0',dados:zlib.zstdCompressSync(Buffer.from([5,6]))}]);
  const r = await A.lerApkg(SQL,zstd,apkg);
  assert.deepEqual(r.cartas.map(c => [c.f,c.v]),[['Pergunta\n![foto](anki-media:a.png)','Resposta']]);
  assert.deepEqual([...(await r.midia('a.png'))],[5,6]);
});

test('importar de novo o mesmo baralho atualiza em vez de duplicar', () => {
  const um = A.juntarImportadas([{id:'minha',f:'a',v:'b'}],[{chave:'g1:0',f:'p',v:'r',cloze:false}],1);
  assert.equal(um.novas,1); assert.equal(um.custom.length,2);
  const dois = A.juntarImportadas(um.custom,[{chave:'g1:0',f:'p corrigida',v:'r',cloze:false}],2);
  assert.equal(dois.novas,0); assert.equal(dois.atualizadas,1); assert.equal(dois.custom.length,2);
  assert.equal(dois.custom[1].f,'p corrigida'); assert.equal(dois.custom[1].id,um.custom[1].id);
});
test('importação respeita o limite de cartas por matéria', () => {
  const muitas = Array.from({length:A.MAX_CARTAS+5},(_,i) => ({chave:'g'+i,f:'p'+i,v:'r',cloze:false}));
  const r = A.juntarImportadas([],muitas,1);
  assert.equal(r.custom.length,A.MAX_CARTAS); assert.equal(r.fora,5);
  const pesadas = Array.from({length:100},(_,i) => ({chave:'h'+i,f:'x'.repeat(20000),v:'r',cloze:false}));
  const p = A.juntarImportadas([],pesadas,1);
  assert.ok(JSON.stringify(p.custom).length <= A.MAX_TEXTO); assert.ok(p.fora > 0);
});
test('a Central oferece importar e exportar .apkg e carrega o módulo', () => {
  const html=ler('flashcards.html'), js=ler('_tema/flash-central.js');
  assert.ok(html.indexOf('_tema/flash-anki.js')>0);
  assert.ok(html.indexOf('_tema/flash-anki.js')<html.indexOf('_tema/flash-central.js'));
  assert.match(js,/Importar do Anki/); assert.match(js,/Exportar para o Anki/); assert.match(js,/accept="\.apkg"/);
});
test('a aula vai nas cartas importadas e não se perde ao reimportar sem escolher', () => {
  const carta = {chave:'1',f:'P',v:'R',cloze:false};
  const um = A.juntarImportadas([],[{...carta,aula:'a3'}],1).custom;
  assert.equal(um[0].aula,'a3');
  assert.equal(A.juntarImportadas(um,[carta],2).custom[0].aula,'a3');
  assert.equal(A.juntarImportadas(um,[{...carta,aula:'a5'}],2).custom[0].aula,'a5');
  assert.equal('aula' in A.juntarImportadas([],[carta],1).custom[0],false);
});
