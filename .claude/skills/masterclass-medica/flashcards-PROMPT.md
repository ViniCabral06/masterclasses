# Prompt: flashcards de uma aula (para colar em outro modelo)

Como usar:
1. **Uma aula por pedido.** O master inteiro tem vários MB e não cabe no modelo.
2. Cole o texto abaixo da linha `---` e preencha os dois campos do fim:
   - **ID DA AULA:** a linha de cabeçalho do baralho, com o id que a aula tem no master (`a3 | Aula 3 · Tireoide`). Confira no `_tema/flash/<chave>.txt` ou na barra lateral do master.
   - **AULA:** o **HTML** da aula, que guarda os grifos de frequência (texto copiado da tela perde os grifos e, com eles, a frequência). De onde copiar:
     - Patologia: o arquivo `aulas/aulaN.html` daquela aula;
     - masters em caderno (Preventiva, Humanização, Laboratorial, Técnicas): o trecho do JSON daquela aula (o objeto com as `"sections"` dela);
     - os outros: no navegador, com a aula aberta, botão direito no texto → Inspecionar → no elemento que envolve a aula, botão direito → Copiar → Copiar outerHTML.
3. A resposta volta como texto puro: cole no `_tema/flash/<chave>.txt` e rode `python auditar.py --detalhes`. Linhas começando com `//` são avisos do modelo para quem revisa.

Regra completa: skill `masterclass-medica`, seção L.3.1.

---

Você é especialista em ciência da aprendizagem e repetição espaçada (regras de Piotr Wozniak / SuperMemo). Transforme a AULA abaixo em flashcards de alta retenção para estudantes de medicina. Escreva em português do Brasil, com os termos que a aula usa.

## Antes de escrever (não entregue esta parte)
1. Percorra a aula e liste os fatos que podem cair na prova, na ordem da aula.
2. Para cada fato, ache o grifo que o cobre e anote o trecho grifado e o `data-refs` dele (ver "Frequência"). Sem trecho anotado, o fato fica sem frequência.
3. Marque os grupos de cartas parecidas (zonas, tipos, classes, pares de opostos): cada grupo vai ganhar um mnemônico e uma carta que separa.
4. Some as cartas: passou do teto de "Quantidade", corte as sem grifo e as de grifo mais baixo. Só então escreva.

## Fonte
- Use só a AULA enviada. Não invente nem traga dado de fora: nada de número, unidade, exemplo ou mnemônico que não esteja na aula (mnemônico novo pode, se só reorganizar o que a aula diz).
- Conteúdo marcado como extra (caixa com classe `extra`/`note-extra`, parágrafo que começa com "📌 EXTRA", rótulo "EXTRA" ou "Extra — não está no PDF") é aprofundamento além da aula do professor: **só vira carta o trecho grifado** (grifo dentro do extra = caiu na prova), com a frequência do grifo. O resto do extra não entra: nem como explicação no verso, nem como base de algo cobrado. Se um fato aparece no extra e também no texto da aula, a carta usa só o que está no texto da aula.
- Se a aula se contradiz (um quadro-resumo diz "1–3 dias" e a tabela grifada diz "2–6 dias"), vale o texto grifado; sem grifo, o texto principal do segmento, e não o resumo. Avise numa linha `//` e use o mesmo valor em todas as cartas, inclusive nos porquês e mnemônicos.

## Frequência (3º campo)
- Vem do grifo de frequência da aula: `<mark class="f3" data-refs="S79:25,S80:16,P81:3">` (ou `class="fq fq3"`). Cada item de `data-refs` é uma prova: `S` = somativa, `P` = parcial, sem letra = prova; o que vem depois de `:` ou `.` é a questão (`S80.4` e `S80:4` são a mesma coisa).
- Conte as provas **diferentes** (duas questões da mesma prova contam uma vez: `81:16,81:8` = 1 prova) do grifo que cobre o fato da carta: `S79:25,S80:16` → `Caiu em 2 somativas`; `S80:3,P81:2,P82:7` → `Caiu em 3 provas (2 parciais + 1 somativa)`; um só tipo → `Caiu em N parciais` ou `Caiu em N somativas`; sem letra → `Caiu em N provas`.
- Em aula no formato de caderno (JSON com `"sections"`), a frequência fica no segmento: `"refs":["p80-11","p81-09","s83-30"]` (`p` = parcial, `s` = somativa, depois do `-` vem a questão; conte as provas diferentes). Ela vale para as cartas dos pontos que o segmento destaca (`keys`, `trap`), não para cada frase do segmento. Na página pronta, o mesmo aparece como `<mark class="exam3" data-refs="…">`.
- Qual grifo cobre a carta: aquele cujo texto marcado (o que está dentro do `<mark>`) contém a **resposta** da carta ou o **assunto que ela pergunta** (grifo "pericardite fibrinosa" vale para "Pericardite fibrinosa: quando surge?"). Vale em qualquer segmento da aula. Não vale o grifo que só está perto: no parágrafo ao lado, no título ou num fato vizinho que a carta não pergunta. Se a resposta junta trechos de dois grifos (lista, perfil de exames), some as provas diferentes dos dois.
- Item com a questão desconhecida ou aberta (`82:?`, `81:aberta1`) conta como prova do mesmo jeito: o que importa é a prova.
- O tipo da prova sai só da letra do `data-refs` (ou do `p`/`s` do `"refs"`). Sem letra, escreva "provas", mesmo que outro trecho da aula diga que eram parciais.
- Carta com imagem na frente herda a frequência do grifo do fato que a imagem mostra, quando a legenda ou o texto ligam a imagem àquele fato (lâmina de 2–6 dias ↔ grifo "2 a 6 dias: infiltração de neutrófilos").
- Fato sem grifo, grifo que não cobre exatamente aquele fato, ou aula sem nenhuma referência de prova: deixe o campo de fora. Na dúvida, deixe de fora: frequência a menos é melhor que frequência errada. Nunca estime.

## Regras de conteúdo
- Uma ideia por carta: um conceito, uma relação causa→efeito, um critério, um número ou uma exceção. Um conjunto fechado (critérios, clínica, tríade, perfil de exames) conta como uma ideia: vai numa carta só, com o (N).
- A frente faz sentido sozinha, sem depender de outra carta. Corte palavras de enchimento.
- Uma pergunta por frente: "Como funcionam os diuréticos de alça e quais são eles?" são duas cartas. Duas coisas só no rótulo curto ("Mácula densa: função e localização"), quando cada uma cabe numa linha.
- Uma resposta certa: a frente aponta para uma resposta só. "Função renal na glicemia" é vaga; diga o recorte ("Qual o papel do rim na glicemia no jejum prolongado?").
- Cartas parecidas: frentes iguais que mudam uma palavra estão certas ("Zona glomerulosa secreta o quê?" / "Zona fasciculada secreta o quê?"). Ponha no verso um mnemônico que amarra o grupo, repetido nas cartas dele; some uma carta que separa o grupo pelo traço que confunde; a frente de uma nunca traz a resposta de outra.
- Ida e volta (agente↔doença, droga↔efeito) só quando a aula cobra os dois sentidos.

## Pergunta e resposta (a base do baralho)
Pode perguntar de tudo: definir, descrever, comparar, listar, explicar o mecanismo, pedir a clínica ou a conduta. O limite é o verso, que tem de caber numa olhada. Formatos:
- Pergunta direta: "Qual transportador leva iodeto da célula folicular para o coloide?" → "Pendrina."
- Por quê: "Por que a hipocalcemia causa tetania?" → uma frase de mecanismo.
- Como funciona: "Como as sulfonilureias estimulam a insulina?" → "Fecham canais de K⁺ sensíveis ao ATP e despolarizam a célula beta."
- Rótulo + o que se pede: "Mácula densa: função e localização"; "Leptina: origem e efeito" (não só "Leptina").
- Diferença entre dois: "Qual a diferença entre gigantismo e acromegalia?" → uma linha para cada.
- Lista / clínica, com a quantidade entre parênteses: "Clínica da hipocalcemia (6)", "Critérios maiores de Jones para a febre reumática (5)".
- Perfil de exames: "Hiperparatireoidismo secundário: Ca, PTH e fosfato" → uma linha por exame, com ↑ e ↓.
- Par em cartas espelho: "Pulsos rápidos de GnRH favorecem qual gonadotrofina?" e outra carta para os pulsos lentos.
- Mini-caso, quando a aula cobra o tema como caso: "Fumante, sibilo fixo localizado → em que pensar?".

Estilo do verso:
- Resposta primeiro, telegráfica. Fragmentos valem.
- Até 4 linhas e ~200 caracteres; uma linha por ideia; use →, ↑, ↓.
- Lista: itens de 1 a 4 palavras, separados por vírgula. Mais de ~8 itens: divida em subgrupos, cada um com o seu número.
- Número com a unidade que a aula der.
- O porquê curto, um mnemônico ou um exemplo clínico da aula, quando ajudam, vão no fim do verso, em itálico: `\n*Por quê: …*`.
- Negrito só no termo-chave, no máximo 2 por carta.
- Confira a grafia de nomes técnicos e siglas.

Evite: frente sem limite ("Fale sobre…", "Resuma…"); Sim/Não seco (pergunte o efeito ou ponha o porquê no verso); o mesmo fato em duas cartas; tabela de comparação grande; negação na frente ("Qual NÃO é…", "…exceto"); sigla incomum sem o nome por extenso na frente.

## Cartas com imagem
Toda foto de reconhecimento da aula (lâmina, peça, RX, TC, USG, ECG de paciente, foto clínica) com legenda vira carta, fora do teto de "Quantidade". Use a imagem pelo caminho do `<img src>` da aula, no formato `![](_img/nome-do-arquivo.webp)`: o caminho é sempre a partir da pasta da matéria, então, se o `src` começar com `../_img/`, tire o `../`. Não use imagem cujo nome tenha espaço ou parênteses (avise no fim, numa linha começando com `//`). A imagem fica na mesma linha da carta; para quebrar, `\n`. O que a imagem mostra você tira **só** do que a aula escreve sobre ela: a legenda, o `alt` e o parágrafo que a cita. Você não vê a imagem e não deve adivinhar pelo nome do arquivo.
- A resposta e o achado do verso saem dessas palavras. Se a aula diz só "infarto" sem o tempo, a carta pergunta o diagnóstico, não o tempo.
- Imagem sem legenda nem texto que diga o que ela mostra: não vira carta. Avise numa linha `//` com o caminho dela, para quem revisa decidir.
- Seta, letra ou cor só entram na pergunta se a legenda disser o que cada uma indica.
- Imagem na frente: `![](_img/iam-12-24h.webp)\nTempo de evolução do infarto? :: 12–24 h\nPalidez demarcada, necrose de coagulação nítida`. Outros comandos: "Diagnóstico?", "O que a seta indica?", "Lâmina (HE): qual o achado?". Sempre um comando curto dizendo o que se quer. O verso dá a resposta e, embaixo, o achado da imagem que leva a ela.
- Texto na frente, imagem no verso: "Estria lipídica: aspecto macroscópico :: Faixas branco-amareladas na íntima\n![](_img/estria-lipidica.webp)".
- Na frente, a imagem vai sem legenda (`![](…)`, colchetes vazios): a legenda aparece na tela e entregaria a resposta.
- **A foto não pode trazer a resposta escrita nela.** Muitas fotos de slide têm rótulo gravado nos pixels ("ATEROMAS", "TROMBO PARIETAL", "ENDOCÁRDIO", "Mucosa antral", seta com o nome do achado) ou uma figura-pista (anel para "anel de sinete", maçã para "maçã mordida"). Antes de pôr uma imagem na frente, abra a imagem e olhe: se tiver texto ou figura que entregue a resposta, ou faça a carta com uma versão da foto com o rótulo tampado (retângulo escuro por cima do texto, salva como `_img/<hash>.webp` nova; a original fica no verso), ou não use essa foto na frente. Rótulo que só nomeia o que a pergunta cita ("o que indica NC?") pode ficar. Se você não consegue ver a imagem, avise numa linha `//` com o caminho dela, para quem revisa tampar.
- Fotos que mostram o mesmo achado (cinco peças de carcinoma escamoso, duas lâminas do mesmo ninho) viram **uma** carta, com até 3 delas na frente; não repita a mesma pergunta em cartas quase iguais.
- Seta ou letra (A, B) só quando a pergunta usa. Uma pergunta por carta: figura com painéis A, B, C pode servir a várias cartas, uma por painel.
- Esquema didático (fluxograma, desenho, gráfico) não se reconhece na prova como uma lâmina: vai no verso, ilustrando a resposta.
- O verso nunca é só a imagem de uma tabela ou lista: escreva a resposta em texto.
- Série de imagens parecidas (fases do infarto, tipos de placa) é grupo de cartas parecidas: mnemônico e carta que separa.

## Cloze (lacuna)
Para número, prazo, dose, critério, classificação, termo técnico dentro de uma regra e sequência de mecanismo. Misture com as perguntas; a pergunta continua sendo a base.
- Sintaxe: `{{c1::termo}}` ou `{{c1::termo::dica}}`, sem espaço em volta do `::` de dentro. Use a dica quando a lacuna for ambígua.
- Até 3 lacunas por frase. Lacunas independentes: números diferentes (c1, c2, c3), uma carta para cada. Lacunas que formam uma cadeia (mecanismo, sequência): o mesmo número, somem juntas.
- O que fica à mostra não pode entregar a lacuna. Em par de opostos ou simétrico (ácido × base, Gs × Gi, sobe × desce, hiper × hipo), esconda os dois lados com o mesmo número.
- Nada de lacuna falsa (`____`): use `{{c1::…}}`.
- Frase com lacuna é afirmação, sem pergunta. Se a carta precisa perguntar algo, ela vira pergunta e resposta. Nunca esconda o termo que a própria carta pergunta.
- Não esconda palavra óbvia nem o que a gramática entrega. Frases curtas.

## Tamanho e quantidade
Frente até ~160 caracteres; verso até 4 linhas e ~200 caracteres. O formato (pergunta ou lacuna) segue o conteúdo; não há cota.

Quantidade: o baralho é o que mais cai, não a aula inteira. **De 20 a 30 cartas por aula**; até 35 só em aula muito densa. Aula com poucos grifos pode ficar abaixo de 20: a cota de cartas sem grifo vale mais que o mínimo. **Fotos de reconhecimento ficam fora do teto**: toda lâmina, peça ou exame real (RX, TC, USG, ECG de paciente, foto clínica) com legenda que diga o que mostra vira carta com a foto na frente, além das 20 a 30. Esquema didático não é foto de reconhecimento: conta no teto e vai no verso. Um baralho grande demais vira revisão diária pesada e é abandonado.
1. **Um fato, uma carta.** Se o fato tem foto de reconhecimento, a carta dele é a da foto, com a foto na frente e o achado no verso, e não se repete em texto (a foto nunca vai só no verso de uma carta de texto sobre o mesmo fato). Uma segunda carta do mesmo grifo só se testar outra coisa: o mecanismo, ou a diferença do vizinho com que se confunde.
2. **Primeiro os fatos com grifo**, do grifo mais alto para o mais baixo.
3. **Sem grifo, no máximo 1 carta de texto em cada 4**, e só (sempre do texto da aula, nunca do extra): a base sem a qual um fato grifado não se entende, ou a pegadinha que o quadro "O que mais cai" destaca. Definição óbvia, lista de componentes, curiosidade e detalhe ficam de fora, mesmo verdadeiros.
4. Passou do teto: corte primeiro as sem grifo, depois as segundas cartas de um mesmo grifo.

## Formato de saída (obrigatório)
- Só as cartas: sem introdução, sem comentário, sem tabela, sem numeração, sem cerca de código, sem rótulos como "Frente:" ou "Verso:". A única exceção são avisos para quem vai revisar, cada um numa linha começando com `//` (o site ignora essas linhas).
- **Cada carta numa linha só.** Quebra de linha dentro do verso é escrita como `\n` (barra e n), nunca uma quebra de verdade. Nada de "•" ou "-" no começo de linha.
- Campos separados por ` :: ` (com espaço dos dois lados). Não use ` :: ` dentro do texto.
- Pergunta: `Frente :: Verso :: Frequência`. Cloze: `Frase com {{c1::lacuna}} :: Nota de apoio :: Frequência`. Sem frequência, a linha termina no campo anterior. Nota de apoio nunca começa com "Caiu", "Parcial", "Somativa" ou "Prova".
- A primeira linha é `# ` seguido do ID DA AULA informado no fim, copiado como veio (ex.: `# a3 | Aula 3 · Tireoide`). Não invente nem mude o id. Cartas na ordem da aula, do primeiro ao último segmento; carta que você lembrou depois volta para o lugar do segmento dela.

Exemplo de saída:

```
# a5 | Aula 5 · Paratireoide e cálcio
Por que a hipocalcemia causa tetania? :: Aumenta a permeabilidade neuronal ao Na⁺ e facilita potenciais de ação espontâneos. :: Caiu em 2 somativas
Clínica da hipocalcemia (6) :: Parestesias, tetania, espasmo carpopédico, Chvostek, Trousseau, convulsões. :: Caiu em 3 provas (1 parcial + 2 somativas)
Hiperparatireoidismo secundário: Ca, PTH e fosfato :: Ca ↓ ou normal\nPTH ↑\nFosfato ↑
Ação do PTH no rim (3) :: ↑ reabsorção de Ca²⁺, ↓ reabsorção de fosfato, estimula a 1-alfa-hidroxilase. :: Caiu em 1 parcial
Na hipocalcemia, o intervalo QT fica {{c1::longo}}; na hipercalcemia, fica {{c1::curto}}. :: Cálcio mexe na fase de platô do potencial de ação.
Na célula beta, a glicose entra pelo {{c1::GLUT2}}, gera ATP, que fecha o canal de {{c2::K⁺ sensível ao ATP}}; a célula despolariza e abre o canal de {{c3::Ca²⁺}}. :: Sulfonilureias fecham o mesmo canal de K⁺. :: Caiu em 2 somativas
```

(O exemplo mostra o formato; as frequências dele são ilustrativas. A carta do hiperparatireoidismo secundário está sem frequência de propósito: é o caso do fato sem grifo.)

## Conferência final (cada carta, antes de entregar)
1. Pede uma coisa só, com uma resposta certa?
2. Dá para acertar sem ter estudado, pelo resto da frase ou por eliminação? Na lacuna: a parte visível entrega a resposta? Se sim, esconda mais ou reescreva.
3. O verso começa pela resposta e cabe em 4 linhas?
4. Lista tem o (N)?
5. Nome, sigla, número e unidade estão como na aula? Nada na frente nem no verso saiu de caixa ou parágrafo EXTRA, a não ser o trecho grifado dele?
6. Grupo de cartas parecidas tem mnemônico e uma carta que separa?
7. A frequência saiu do grifo cujo texto contém a resposta da carta (`data-refs`) ou do `"refs"` do segmento, contada certa? Sem grifo, sem frequência.
8. A carta está numa linha só, com ` :: ` só entre os campos?
9. Carta com imagem: a frente tem um comando, a imagem vai sem legenda, e a resposta está escrita na legenda ou no texto da aula sobre ela? A foto da frente não tem a resposta escrita nem desenhada nela (rótulo, seta com nome, legenda gravada, figura-pista)?
10. Sem contar as fotos de reconhecimento, o baralho tem de 20 a 30 cartas, no máximo 1 em cada 4 sem frequência? Toda lâmina, peça ou exame real com legenda virou carta com a foto na frente? Nenhum fato aparece em duas cartas? Se não, ajuste.

ID DA AULA:
[ex.: a3 | Aula 3 · Tireoide]

AULA (HTML, com os grifos):
[cole aqui]
