const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler} = require('./util');
const fonte = ler('_tema/flashcards.js');
function carregar() {
  const window = {VGFsrsMotor:require('../_tema/fsrs-motor'), VGFlashDados:require('../_tema/flash-dados').criarDados()};
  const document = {documentElement:{dataset:{vidro:'pato'}},currentScript:{src:'https://site.com/masterclasses/_tema/flashcards.js'},
    readyState:'loading',addEventListener(){}};
  vm.runInNewContext(fonte,{window,document,URL,matchMedia:()=>({matches:false})});
  return window.VGFlash;
}
test('overlay usa FSRS e o atalho da Patologia abre a Central na raiz e no topo', () => {
  const api = carregar();
  assert.equal(api._anki.proxSrs(null,3,12345678).card.algo,'fsrs6');
  assert.equal(api.urlCentral(4,'https://site.com/masterclasses/_tema/'),'https://site.com/masterclasses/flashcards.html#p4');
  assert.match(fonte,/target="_top"/);
});
test('atualiza perfil entre abas e preserva revisão sem métricas', () => {
  assert.match(fonte,/e.key === 'vg-fsrs-perfil'/);
  assert.doesNotMatch(fonte,/Instrument Serif/);
  const tela = fonte.slice(fonte.indexOf('function cartao()'),fonte.indexOf('function statsHtml'));
  assert.doesNotMatch(tela,/Estab\.|Dificuldade|Chance/);
});
