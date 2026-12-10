// Tarefas 10 e 11: ferramentas sem emoji de interface (ícones de traço ou texto no lugar).
const test = require('node:test');
const assert = require('node:assert');
const { ler } = require('./util.js');

const LISTA = [
  '_tema/fsrs-motor.js', '_tema/flash-dados.js', '_tema/flash-central.js', 'flashcards.html',
  '_tema/simulado.js', '_tema/verificar.js', '_tema/correcao.js', '_tema/praticar.js', '_tema/revisao.js',
  '_tema/memes.js', '_tema/flashcards.js',
  '_tema/foco.js', '_tema/abas.js', '_tema/retafinal.js', '_tema/valores.js', '_tema/pomodoro.js', '_tema/concentracao.js',
  '_tema/notas.js', '_tema/extras.js', '_tema/segmentos.js',
];

/* Ficam: itens da Sidebar Padrão, rótulos de origem de questão, títulos de seção exigidos pelo CLAUDE.md,
   o 🔗 das ligações e o meme secreto. Emoji dentro de regex que reconhece título antigo também fica. */
const PERMITIDOS = [
  // Sidebar Padrão
  '📝 Provas anteriores', '⏱️ Simulados', '🃏 Flashcards', '🎮 Arena', '⚡ Revisão em 1 hora', '🔥 O que mais cai',
  '🎯 Meus pontos frágeis', '🎯 Pontos frágeis', '📝 Minha revisão', '🔬 Provas práticas',
  // origem da questão
  '📝 Das provas', '📝 Questão de prova', '📝 Só de prova', '✍️ Autorais', '✍️ Autoral', '✍️ Questão aberta', '✍️ Fácil', '✍️ Médio',
  '✍️ Difícil', '✍️ Aberta', 'autorais (✍️)', 'Questões autorais ✍️',
  // títulos e botões citados pelo CLAUDE.md
  '🎲 Monte seu simulado', '🎮 Pratique o raciocínio', '⭐ O que mais é cobrado', '🔁 Questões que se repetem',
  '🃏 Flashcards desta aula', '🧪 Valores', '🔗',
  // meme secreto
  'Clicar não libera 😤', 'logo acima ☝️', '👀 Tem um meme aqui', 'Gabarito perfeito 🏆', 'Meme liberado 🏆', '🏆 Meme liberado',
  'Meme Secreto 🏆', 'Ver meme de novo 🏆', '<span class="no">🃏</span>', '🏆 Meme secreto deste segmento liberado!', '🏆 Quase lá!', '<div class="vgq-mm-trophy">🏆</div>',
  // regex que reconhece títulos antigos
  '[←-⯿☀-➿️‍]', '(?:🔁\\s*)?', '/^⭐?\\s*O que mais', '/^⭐\\s*/', '/⭐|o que mais', '(🍅|☕|⏸)( ⏸)?',
  // Sidebar Padrão em segmentos.js (ícone e nome separados) e a ⭐ do "O que mais cai"
  "ic: '📝', lb: 'Provas anteriores'", "ic: '⏱️', lb: 'Simulados'", "ic: '🃏', lb: 'Flashcards'", "ic: '🎮', lb: 'Arena'",
  "ic: '⚡', lb: 'Revisão em 1 hora'", "ic: '🔥', lb: 'O que mais cai · Raio-X'", "ic: '🎯', lb: 'Meus pontos frágeis'",
  "ic: '📝', lb: 'Minha revisão'", "const STAR = '⭐'", "ic: '📚', lb: 'Referências'", '<h2>📚 Referências</h2>', '⭐ O que mais cai',
  // título da aba do navegador durante o Pomodoro ("🍅 12:30 · …")
  "const ic = st.e.fase === 'foco' ? '🍅' : '☕', pausa = st.e.fim == null ? ' ⏸' : ''",
];

const semComentario = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function sobras(arq) {
  let s = semComentario(ler(arq));
  for (const p of PERMITIDOS) s = s.split(p).join('');
  const out = [];
  s.split('\n').forEach((l, i) => {
    const m = l.match(/\p{Extended_Pictographic}/gu);
    if (m) out.push(m.join('') + '  …' + l.trim().slice(0, 80));
  });
  return out;
}

for (const arq of LISTA) {
  test(arq + ' não tem emoji de interface', () => {
    const r = sobras(arq);
    assert.deepStrictEqual(r, [], arq + ':\n' + r.join('\n'));
  });
}

// Botões sem seta "→"/"←" colada no rótulo (regra do visual novo).
for (const arq of LISTA) {
  test(arq + ' não tem seta no rótulo de botão', () => {
    const s = semComentario(ler(arq));
    const m = s.match(/[A-Za-zÀ-ú)0-9]+ →(?=['"<`])|(?<=[>'"`])← [A-Za-zÀ-ú]+/g) || [];
    assert.deepStrictEqual(m, []);
  });
}
