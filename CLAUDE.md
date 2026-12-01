# Regras do projeto Masterclasses de Medicina

Este projeto é feito por duas pessoas, Vinícius e Matheus, cada um no seu computador e com o seu Claude.
O repositório https://github.com/ViniCabral06/masterclasses **é** o site: o GitHub Pages publica o ramo `main`.
Site: https://vinicabral06.github.io/masterclasses/

Responda sempre em português (Brasil).

## Ao começar qualquer trabalho

1. Rode `git pull --rebase --autostash` na pasta do projeto antes de editar qualquer arquivo. O outro pode ter publicado algo.
2. Se o pull der conflito, pare e explique ao usuário o que conflitou, antes de resolver.
3. Pergunte, ou confira no histórico (`git log -5`), se o outro está mexendo na mesma matéria. Os dois não devem editar o mesmo master ao mesmo tempo.

## Publicar

- Publique **sempre** com `python publicar.py "mensagem"`. O script faz, em ordem:
  1. puxa as mudanças do outro;
  2. aplica o tema;
  3. tira as imagens embutidas dos HTMLs (vão para `_img/` como WebP);
  4. barra arquivos acima de 50 MB;
  5. faz o commit e envia.
- Só publique quando o usuário pedir.
- **Nunca** use `git push --force`, `git reset --hard` sobre trabalho enviado, nem reescreva o histórico do `main`.
- **Nunca** faça `git add` manual de PDFs, prompts, rascunhos, `_originais/`, `_site/` ou `_cache_otimizado/`. O `.gitignore` deixa tudo de fora de propósito: o que é site entra pelo script.
- O script põe uma versão no endereço dos arquivos do tema nos masters (ex.: `vidro.css?v=1a2b3c4d`, tirada do conteúdo). Assim, quem abre o site recebe o tema novo na hora, sem depender de Ctrl+F5. Não edite essas versões à mão.
- Para ver no PC, sem enviar, rode `python publicar.py --local` e depois `python -m http.server 8765`.
- Depois de publicar, confira o build com `gh api repos/ViniCabral06/masterclasses/pages/builds/latest` e abra a página alterada.

## Masterclass nova

1. Ponha o HTML na pasta da matéria. Pode ser o arquivo gigante, com as imagens em base64.
2. Acrescente a matéria em `SUBJECTS` no `index.html`, seguindo as entradas que já existem.
3. Rode o script. Ele otimiza o arquivo e guarda o original em `_originais/`, que fica só naquele PC.
4. Masters com `DOCS["x"]="<base64>"` (como o de Patologia) têm as aulas separadas pelo script em `<pasta>/aulas/`.
5. Sidebar: o master **sempre abre com a sidebar o mais recolhida possível**, com todos os grupos fechados na primeira visita. Se a pessoa já estava num capítulo, ele volta para onde ela parou, com só aquele grupo aberto.
   - O tema cuida disso para masters que navegam por `#hash`: o `<head>` restaura o hash salvo e define `window.VIDRO_NOVO` (`true` na primeira visita); o `vidro.js` salva o hash.
   - No código de abertura do master novo, quando `window.VIDRO_NOVO` for verdadeiro, feche todos os grupos (ver Farmacologia: `focusActive`; Microbiologia: `openGrp`).
   - Master sem hash (Patologia) guarda a posição por conta própria (`pato-pos`).
6. Teste a mudança no tamanho de celular e o tema claro e escuro.
7. **Regra: todo master entra com o design integrado e comparado com os outros**, seja do Vinícius ou do Matheus. Rode `python conferir.py` e `python auditar.py --detalhes` (o `publicar.py` também roda o `conferir.py` e mostra os avisos). Eles comparam o master com o padrão da skill `masterclass-medica` (seção L) e com os outros masters, e apontam o que falta:
   - tema de vidro, editor ao vivo (`_tema/editor.js`), botão de tema, texto em `<main>`;
   - primeira visita com boas-vindas e sidebar fechada (painel do Foco de estudo sempre recolhido);
   - blocos parcial / somativa / pós-somativa;
   - em cada capítulo, só questões de prova, ou o aviso "nunca caiu" mais as autorais recolhidas;
   - página "O que mais cai" (seguindo o modo do Foco de estudo);
   - liquid glass (`_tema/liquido.js`) **e** a pele do master no `_tema/vidro.css` (barra lateral de vidro);
   - provas como questões (nada de foto de justificativa), cada questão com a origem marcada;
   - correção alternativa por alternativa (`_tema/correcao.js`) e alternativas equilibradas (`auditar.py`);
   - **🎯 verificação de aprendizado por segmento (`_tema/verificar.js`)**: botão "Verificar aprendizado" abrindo overlay 1-por-vez com anti-missclick (PC: 2 cliques/teclado; touch: confirmar), níveis **`Das provas` + `3 Fáceis` + `5 Médias` + `2 Difíceis` + `1 Aberta`** (padrão psicométrico da skill `/simulados-masterclass`; aberta com `Acertei`/`Errei` contando para o meme) + **habilidades (`Sim / Incerteza / Desatenção / Não`) e micro-questões abertas de conceito** (`_tema/questoes/<chave>.json` e `_tema/habilidades/<chave>.json`). **Exceção permanente para todos os períodos:** DIC e TH ficam de fora; **matérias práticas** (Patologia Prática 1 e 2) mantêm as questões sempre abertas inline;
   - **Habilidades concretas e bem desenvolvidas (regra)**: cada habilidade (`t`) é uma frase na 3ª pessoa, de 40 a 140 caracteres, que já traz o conteúdo: o conceito **e** o que se sabe dele (dado, mecanismo, número, critério ou relação). Lida sozinha, ela ensina. Certo: "Sabe que HAV, HCV, HDV e HEV são vírus de RNA."; "Associa o adenoma em homens ao uso de anabolizantes." Errado: "Lembrou os de RNA."; "Lembrou os homens."; "Definiu toxicidade seletiva."; "Identificou X a partir dos dados descritos."; "Reconheceu o significado de X na situação clínica."; "Identifiquei…". Nada de "lembrou/recordou/revisou", de molde repetido nem de rótulo sem conteúdo. As 2–3 habilidades de uma questão testam coisas **diferentes** (por exemplo: reconhecer o conceito no caso, explicar o mecanismo, diferenciar do distrator mais próximo), nunca a mesma ideia com outro verbo. A habilidade e a micro-pergunta (`open.p`) testam a mesma coisa, e a resposta esperada (`open.r`) é só a resposta, completa, sem texto da habilidade vazado ("Sim: lembrou que…"). O `auditar_verificacao.py` acusa habilidade vaga, em 1ª pessoa ou com resposta vazada;
   - imagens com fonte confirmada (sem inventar fonte quando a origem não for identificada) e página/seção de **Referências** no fim de cada aula;
   - **🃏 flashcards por aula** (`_tema/flash/<chave>.txt`, com desbloqueio progressivo, Cloze e atalho na sidebar);
   - **🔥 Modo Reta Final** (`_tema/retafinal.js`), **🧪 Valores de Referência** (`_tema/valores.js`), **⏱️ simulado padrão** (`_tema/simulado.js`) e **🔍 busca estática por período** (`gerar_busca.py`);
   - **Sidebar Padrão Oficial (`_tema/segmentos.js`)**: em todas as disciplinas teóricas de todos os períodos (exceção permanente: DIC e TH), abaixo das **Aulas** (sempre recolhidas na primeira visita, com o painel Foco de estudo fechado), a barra lateral exibe sempre os mesmos **2 blocos fixos**: **Treinar** (`📝 Provas anteriores`, `⏱️ Simulados`, `🃏 Flashcards`, `🎮 Arena`) e **Revisar** (`⚡ Revisão em 1 hora`, `🔥 O que mais cai · Raio-X`, `🎯 Meus pontos frágeis`, `📝 Minha revisão`). Matérias práticas mantêm o bloco extra `🔬 Provas práticas` no final.
   - **Padronização direta (matéria nova ou aula nova)**: ao criar qualquer matéria nova ou **adicionar uma aula nova** a uma matéria existente, tudo já nasce embutido no mesmo trabalho (seção L.5 da skill): Sidebar Padrão, **🥷 Modo Foco (`_tema/abas.js` + adaptador em `AD`)**, layout novo de questões (`_tema/verificar.js` + `_tema/questoes/<chave>.json` + `_tema/habilidades/<chave>.json` com `3F + 5M + 2D + 1A`, `porque`/`trecho`, **habilidades concretas `Sim/Incerteza/Desatenção/Não` e micro-perguntas abertas de conceito**), flashcards da aula em `_tema/flash/<chave>.txt`, widgets do `_tema/praticar.js`, `Revisão em 1 hora` e `O que mais cai · Raio-X`.
   - seções finais: revisão em 1 hora, o que mais cai / raio-x, provas anteriores, simulados, flashcards, arena, meus pontos frágeis, minha revisão;
   - memes (`<pasta>/_img/memes.json`, ~60, revisados);
   - crédito "Vinícius e Matheus".

   Corrija tudo antes de dar o master por pronto. Se um item não se aplica (ex.: TH IV é prova prática), ponha o master em `DISPENSA` no `conferir.py`, com o motivo. Item novo no padrão entra em `ITENS` no `conferir.py` **e** na seção L da skill.

8. **Regra: Modelo: Microbiologia.** Todo master segue o que foi feito no de Microbiologia, seja do Vinícius ou do Matheus:
   - **Liquid glass de verdade.** O `liquido.js` só põe a lente onde o tema já põe vidro. Master novo precisa da sua pele no `_tema/vidro.css` (cor da matéria em `--vg-acc`, barra lateral e barra do celular com `backdrop-filter`); veja o bloco "MASTERS NOVOS". Sem ela a barra fica sólida, fora do tema.
   - **Prova completa no espelho = cópia na íntegra.** A partir da Somativa 83, os espelhos das somativas vêm completos (situação-problema, comando, alternativas e justificativa). Nesse caso a questão entra **idêntica à prova**, como na Parcial 81: enunciado, comando e alternativas copiados palavra por palavra (só corrigir quebra de linha e caractere estragado do PDF; erro de digitação da banca fica), gabarito oficial e justificativa oficial embaixo. Se a questão tiver imagem, recorte a imagem da prova e ponha na questão. Rótulo `📝 Das provas`. Questão anulada entra marcada como anulada, sem contar na nota. Só se reconstrói questão quando a prova vier só com a justificativa.
   - **Questões, não fotos.** Prova que chegou só como justificativa de gabarito vira **questão reconstruída**: enunciado e alternativas imaginados no padrão da prova, gabarito na mesma letra e justificativa oficial embaixo. Foto ou recorte da justificativa não conta como questão e não entra no master (o OCR serve de matéria-prima). **Nunca mostre qual é a alternativa certa antes de a pessoa responder**: nada de letra no aviso, no rótulo, no título ou no botão da justificativa; a justificativa oficial (que entrega a resposta) só aparece depois de conferir.
   - **Origem de cada questão marcada**, sempre visível:
     - `📝 Das provas`: texto original da prova;
     - `📝 Questão de prova · reconstruída da justificativa`: com o aviso "Enunciado e alternativas reconstruídos a partir da justificativa oficial; o gabarito é o oficial";
     - `✍️ Autoral`: feita por nós, num bloco recolhível, nunca misturada com as de prova.
   - **Se o tema caiu na prova**: o capítulo diz quantas vezes caiu (grifo de frequência, "Caiu em N provas"); se nunca caiu, o aviso "nunca caiu" antes das autorais.
   - **Ordem em cada capítulo de aula, em todos os masters: primeiro as questões de prova**, incluindo as reconstruídas das justificativas (que contam como questão de prova e vão no capítulo do tema delas). Só depois, recolhidas, as autorais. Se o tema nunca caiu, o capítulo mostra o aviso "Este tema nunca caiu nas provas do acervo" e as autorais logo abaixo, como na Microbiologia. Toda justificativa nova que chegar vira questão reconstruída e entra no capítulo e na seção da prova.
   - **Nunca a foto do slide inteiro**: do slide sai só a imagem que ele tem, recortada, e o texto do slide (título, tópicos, tabelas) é escrito embaixo, em HTML; slide só de texto vira texto, tabela ou esquema (pode ser interativo). Toda imagem com origem confirmada leva a fonte na legenda (livro com capítulo/figura confirmada, artigo, link ou instituição); **imagens sem origem identificada ficam sem linha de fonte** (nunca invente fonte nem número de figura). Cada aula fecha com uma seção/página de **Referências** contendo apenas as fontes confirmadas (modelo: Patologia). Imagens e esquemas melhores podem vir da internet, de livro de referência ou de artigo, sempre com a referência. Detalhes na skill (seção B.1).
   - **Correção alternativa por alternativa** (modelo: Patologia): toda questão, depois de respondida, mostra "Por que as outras alternativas estão erradas" pelo `_tema/correcao.js`, com o porquê de cada errada e o trecho errado grifado. Questão nova já entra com `porque` e `trecho`. Regras e fluxo (exportar → outro modelo → `conferir_porques.py` → `importar_porques.py`) na skill (seção E).
   - **Alternativas equilibradas**: em toda questão nossa (autoral, reconstruída, simulado, quiz, Arena), a certa nunca é a mais longa por folga. Confira com `python auditar.py --detalhes`. Regra e jeito de corrigir na skill (seção E).
   - **Sem questão repetida no segmento**: a mesma questão que caiu em várias provas (ou reconstruída da mesma justificativa) aparece uma vez, com "também caiu em ..." no rótulo; nada de cópia "Prova real — ..." nas autorais. Na Laboratorial, Imagem, Preventiva e Humanização o código já junta (`pvUnicas`); nos outros, confira ao pôr questão nova. Detalhes na skill (seção F).
   - **🎮 Pratique o raciocínio**: quase toda aula tem 3 a 6 widgets do `_tema/praticar.js` (`plantao`, `ordem`, `classifique`, `escore`, `preveja` ↑/=/↓, `associar` colunas e `hotspot` sobre imagem) que põem em prática o raciocínio do segmento. A resposta certa só aparece depois de escolher, e as alternativas seguem a regra de equilíbrio.
   - **🃏 Flashcards por aula**: toda matéria nova (exceto prática OSCE/exceções em `DISPENSA`) entra com o baralho em `_tema/flash/<chave>.txt` (organizado aula por aula, no formato `@titulo`, `@sub`, `# <id> | <título>`, `Frente :: Verso :: Frequência`, usando `{{lacuna}}` Cloze quando fizer sentido). O `_tema/flashcards.js` injeta a faixa de prática/desbloqueio progressivo em cada aula, o item na sidebar em Reta final / Revisão final e o acesso no Foco de estudo e no Modo Foco.
   - **Cada aula** fecha com quiz, "⭐ O que mais é cobrado" e Arena.
   - **Seções finais**, como em Microbiologia: Revisão final (revisão em 1 hora **com esquemas**: tabelas, fluxogramas, comparações), O que vai cair, Simulados (com as provas anteriores em questões e **🎲 Monte seu simulado**), Flashcards, Raio-X da prova e Minha revisão.
   - **Sempre avise o que falta.** Pode adicionar ou publicar um master incompleto se o usuário pedir, mas diga com todas as letras o que ainda falta ("ainda falta: questões reconstruídas da Somativa 81; revisão final sem esquemas"). Nunca dê como pronto um master com pendência no `conferir.py` ou erro crítico no `auditar.py`.

## Onde fica cada coisa

| Caminho | O que é |
|---|---|
| `index.html` | Hub: períodos, matérias, fundo 3D. |
| `_tema/` | Tema de vidro compartilhado pelos masters. |
| `_tema/vidro.css` | Visual dos masters: claro/escuro, caixas de vidro grosso, celular e tablet. |
| `_tema/vidro.js` | Fundo 3D, lâmpada de cordinha do tema, monitor cardíaco (TH IV) e o botão "Personalização" (canto de baixo): tema claro/escuro, fundo degradê ou liso (clicar em Liso abre a escolha do tom: `#121413` ou `#000` no escuro; `#f7f8f7` ou creme `#fffaef` no claro), cor de destaque e liga/desliga dos efeitos 3D. Fica salvo para todos os masters em `vidro-fundo`, `vidro-cor` e `vidro-calmo`; as aulas em `aulas/` seguem pelo `extras.js`. |
| `_tema/modelos.js` | Modelos 3D. |
| `_tema/palco.js` | Palco 3D, com qualidade adaptativa. |
| `_tema/liquido.js` | Liquid glass real: refração do fundo na borda do vidro, com leve aumento (lente). Ver "Liquid glass". |
| `_tema/notas.js` | "Grifar com anotação" v2: 3 cores pessoais que nunca colidem com os 5 grifos de frequência de prova (Rosa = Importante, Lilás = Dúvida/Revisar, Azul = Decorar/Fórmula), troca de cor na caixinha e botão **⬇ Exportar notas** (Markdown consolidado da matéria inteira, juntando todas as aulas na Patologia). O `publicar.py` inclui. Detalhes em "Grifos e anotações". |
| `_tema/editor.js` + `_tema/edicoes.json` | Editor ao vivo (caneta) no site: permite editar trechos, balões e imagens direto no navegador e salvar no repositório. Use `mesclar_edicoes.py` periodicamente para incorporar edições nos HTMLs reais. O `publicar.py` inclui. |
| `_tema/segmentos.js` | Barra lateral v2 (uma linha com o nome curto; o item aberto mostra o título inteiro), **Sidebar Padrão Oficial** (`Aulas → Treinar [Provas anteriores, Simulados, Flashcards, Arena] → Revisar [Revisão em 1 hora, O que mais cai · Raio-X, Meus pontos frágeis, Minha revisão]` em todas as matérias teóricas, exceto DIC e TH), migalha "Aula › N. título", "Segmento X / Y" sob o título e ⭐ em "O que mais cai" (continua com concluir). O `publicar.py` inclui. Fonte padrão dos masters: Instrument Sans + Instrument Serif. |
| `_tema/extras.js` | Visualizador de imagem ao clicar nas imagens do conteúdo (tela cheia, slider de zoom até 1000%, roda do mouse, pinça, arrastar até os cantos, mini-mapa, duplo clique; nas aulas em iframe abre no master pelo `window.VGZoom`) e crédito no canto (o `publicar.py` inclui). |
| `_tema/memes.js` | Meme secreto ao gabaritar um grupo de questões. Lê `<pasta>/_img/memes.json`; respeita masters com sistema próprio (Farmacologia, Microbiologia, TH IV). |
| `_tema/foco.js` | Painel "🎯 Foco de estudo" no topo da barra lateral (**sempre abre fechado** na barra lateral): grifo de frequência nas aulas e segmentos (parciais / somativas / todas / desligado), divisão das aulas escolhida pela pessoa ("a parcial da minha turma vai até a aula N"), grupo "✅ Já estudadas" e atalhos para **🔥 Reta Final**, **🃏 Flashcards**, **🧪 Valores** e **📊 Meu rendimento**. Fica salvo por master em `vg-foco:<chave>`. Cada master tem um adaptador em `AD`; master novo precisa do seu. Na Patologia (aulas em `aulas/`, abertas em iframe), a frequência de cada segmento é contada pelo `publicar.py` nas aulas e gravada no master no bloco `vidro:foco` (`window.VG_FOCO`): aula ou questão nova entra sozinha ao publicar. TH IV fica de fora de propósito. **O "⭐ O que mais é cobrado" segue o modo do Foco**: em Somativas mostra só o que caiu em somativas, em Parciais só parciais, em Todas tudo, e muda na hora (evento `vgfoco`; Semiologia em `pCob`, Preventiva/Laboratorial/Imagem no `revisao.js`, Humanização em `maisCobrado`). Master novo com parciais e somativas faz o mesmo. O `publicar.py` inclui. |
| `_tema/simulado.js` | Simulado padrão do site, igual em todas as matérias: lista de provas e simulados, **🎲 Monte seu simulado** unificado (combinar temas, filtrar todas / só de prova / só as que errei / inéditas e escolher quantidade), tela "Como você quer fazer?" (simular a prova ou entregar por questão; prova inteira ou uma questão por vez), **riscar alternativas** (eliminação), botão **🧪 Valores**, cronômetro de 3 min por questão, dissertativa com contador e autoavaliação, nota, grade "Seu gabarito" (letra marcada, verde ou vermelho, toque leva à correção), **filtros na correção** (todas, só erradas, em branco, marcadas 🚩, por tema), **Refazer só as erradas**, desempenho por tema, "Copiar resultado", **"Copiar histórico acumulado"** e correção comentada. Fica salvo por master em `vg-sim:<chave>`. O `publicar.py` inclui. Ver "Simulados". |
| `_tema/flashcards.js` + `_tema/flash/<chave>.txt` | **🃏 Flashcards padrão v3** com repetição espaçada leve (SRS: Errei / Difícil / Bom / Fácil), suporte a **Cloze** (`{{lacuna}}`), imagens, grifos de frequência de prova e **desbloqueio progressivo por aula**: faixa automática dentro de cada aula ("🃏 Flashcards desta aula" + "+ Adicionar à lista da disciplina", sem spoiler das próximas, com botão para liberar todos de uma vez), item automático "🃏 Flashcards" na aba Reta final / Revisão final da sidebar, botão no Foco de estudo e atalho nos Ajustes do Modo Foco. Salvo por matéria em `vg-flash:<chave>`. TH IV e DIC IV ficam de fora de propósito. Matérias novas no padrão Microbiologia ou Caderno são detectadas automaticamente; outra estrutura entra em `aulaAtual()`/`alvoFaixaAula()`. O `publicar.py` inclui. |
| `_tema/retafinal.js` | **🔥 Modo Reta Final**: cronograma reverso automático até o dia da prova. Lê da barra lateral os segmentos concluídos e o grifo de frequência (`vgf-g5 → g1`), prioriza do que mais cai para o menos cobrado e divide em metas diárias até a véspera (revisão expressa + simulado). Salvo em `vg-reta:<chave>`. Acessível no painel do Foco de estudo e nos Ajustes do Modo Foco. TH IV e DIC IV ficam de fora. Matérias novas no padrão Microbiologia ou Caderno entram automaticamente; outra estrutura entra em `coletar()`. O `publicar.py` inclui. |
| `_tema/valores.js` | **🧪 Gaveta de Valores de Referência** (estilo UWorld/USMLE, atalho `Alt+V`): busca instantânea e abas (Hemograma/Coag., Eletrólitos/Rim, Gasometria, Hepática/Inflam., Cardio/Lípides/DM, Tireoide/Líquidos + Light/GASA). Acessível em qualquer matéria, nos simulados, no Foco de estudo e nos Ajustes do Modo Foco. TH IV e DIC IV ficam de fora. O `publicar.py` inclui. |
| `_tema/abas.js` | **🥷 Modo foco** (opcional: só liga pelo botão na Personalização do `vidro.js`, salvo em `vidro-modo-foco` para todos os masters; recarrega a página). Modo direto ao ponto, no lugar da barra lateral: abas embaixo (📖 Aulas, 🎮 Arena e ⭐ Mais cai da aula aberta, ⏱️ Simulados, 📝 Notas, 🔍 Buscar com `Ctrl+K`, ⚙️ Ajustes com Foco de estudo, 🔥 Reta Final, 🃏 Flashcards, 🧪 Valores e 🍅 Pomodoro). A barra encaixa embaixo, em cima ou nas laterais (vertical). A 🔍 Buscar usa primeiro o índice estático pré-gerado `_tema/busca/<chave>.json` (instantâneo) e só cai para cópia escondida (`?vgindice`) se não houver JSON; na Patologia lê o JSON ou `aulas/*.html`. Aulas e Simulados abrem uma lista limpa (aula: número, título, segmentos, x/N, verde quando concluída, cor de frequência do Foco). No segmento: ← Anterior · Concluir segmento · Próximo → no início e no fim. Sem fundo 3D, lâmpada nem painel do Foco. A barra lateral fica no DOM, escondida: o script lê as aulas dela e navega por ela. Um adaptador por master em `AD` (todos menos TH IV, de propósito). Barra de abas com ícones de traço; os botões Anterior · Concluir · Próximo e os do canto têm o mesmo acabamento da barra; no celular a barra de abas fica encaixada embaixo e opaca (o tema tira o desfoque no celular) e a casinha e a tela cheia viram uma barra fina no topo. O `publicar.py` inclui. |
| `_tema/revisao.js` | Revisão final nova dos masters em formato de caderno (Medicina Preventiva, Propedêutica laboratorial e de imagem): chave Parcial / Somativa (salva em `vg-revx:<matéria>`), ranking do que mais voltou, esquema e cartões por aula (pontos-chave `keys` e pegadinha `trap` de cada segmento, questão de prova para testar), "⭐ O que mais é cobrado" por aula e "🔁 Questões que se repetem" no Raio-X (agrupa por enunciado, alternativas ou justificativa oficial iguais). As divisões ficam em `CFG` no arquivo. O `publicar.py` inclui. |
| `_tema/praticar.js` | **🎮 Pratique o raciocínio** v2: widgets no meio da aula, no espírito dos da Farmacologia e da Patologia TGI. Tipos: `plantao` (pacientes com decisões passo a passo), `ordem` (monte a sequência), `classifique` (cartões em categorias, com sequência e recorde), `escore` (calculadora), `preveja` (↑ / = / ↓), `associar` (ligar colunas) e `hotspot` (clicar no ponto certo sobre imagem). O master declara os dados em `window.VG_PRATICAR` num bloco `<!--praticar:inicio-->…<!--praticar:fim-->` antes do `</body>` (`seg` = hash do segmento, ex.: `"a3/s2"`; `apos` opcional = regex sem acento do título h2/h3). Dá 15 XP uma vez por widget pelo `window.addXp` do master. Visual no `_tema/vidro.css` (`.vg-wg`). Modelo: Microbiologia (31 widgets). O `publicar.py` inclui. |
| `_tema/concentracao.js` | **📊 Meu rendimento** (protótipo, sem IA): botão no painel do Foco de estudo **e nos Ajustes do 🥷 Modo Foco** (`_tema/abas.js`). Mede sozinho o tempo ativo (inclusive leitura/rolagem), as saídas da aba e os segmentos concluídos; integra automaticamente com o 🍅 Pomodoro (marca a sessão e conta focos concluídos) e mostra o tempo estudado por matéria. No fim da sessão (30 min parado ou "Encerrar sessão") pergunta nota, fatores do dia e local. O painel cruza por faixa de horário e fator com × sem (mínimo 3 sessões de cada lado) e avisa que é associação, não causa. Fica só no navegador em `vg-conc`, para todas as matérias; TH IV fica de fora. O `publicar.py` inclui. |
| `_tema/pomodoro.js` + `_tema/pomodoro-motor.js` | **🍅 Pomodoro** (opcional: liga no painel Personalização do `vidro.js` ou nos Ajustes do Modo Foco). Fica escondido: um tomatinho discreto acima do botão Personalização chama o cartão, que também abre sozinho no fim de cada fase. Foco com o tomate 3D (`_tema/tomate.glb`, feito no Blender, malhas `Corpo`/`Talo`) que amadurece de verde a vermelho; pausa com o sapo cochilando (`_tema/sapo-pausa.webp`). Despertador por WebAudio, notificação do Chrome e o tempo no título da aba ("🍅 12:30 · …"). Padrão 20/5 com pausa longa de 15 a cada 4, tudo ajustável. Tempo pela hora real (motor puro, testes em `_testes/pomodoro-motor.test.js`, rode `node --test _testes/`), salvo em `vg-pomo` para todos os masters; só uma aba toca o alarme (`navigator.locks`). Conta as saídas da aba no foco, sem punir. TH IV e aulas em iframe ficam de fora. Modo calmo/PC fraco usa tomate SVG plano. O `publicar.py` inclui nos masters. |
| `_tema/elos.js` + `_tema/elos.json` | 🔗 Ligações entre matérias: depois da frase que cita um tema explicado em outra matéria, um 🔗 abre a caixinha escura com o que a outra matéria ensina e "Ir para o conteúdo" (nova guia, no segmento, piscando no trecho). Os dados vêm do `elos.py`. O `publicar.py` inclui. Ver "Ligações entre matérias". |
| `_tema/siglas.js` | Grifo das abreviações em todas as matérias: sigla com sublinhado pontilhado e balão de vidro com o significado ao passar o mouse ou tocar ("TGP → transaminase glutâmico-pirúvica", "GGT → gama-glutamiltransferase"). Dicionário único em `SIG` (sigla ambígua escolhe o significado pelo contexto do parágrafo) e o que muda por matéria em `MAT`. Questões nunca têm balão (enunciado, alternativas, justificativa, discursiva, simulado, Arena, flashcard): as caixas de questão de cada master estão em `QUESTAO`; master novo com outro nome de caixa entra ali. Também pula sigla já explicada ao lado, texto em maiúsculas e barra lateral. Sigla nova: acrescente lá e publique. O `publicar.py` inclui nos masters e nas aulas. Ver a skill `masterclass-medica`. |
| `_tema/correcao.js` | Correção alternativa por alternativa ("Por que as outras alternativas estão erradas", modelo: Patologia): `VGCorrecao.bloco(q, {pick})` nas telas de correção; questões no HTML (Farmacologia) e o simulado padrão entram sozinhos. Os porquês ficam no bloco `<!--porque:inicio-->` de cada master, gravado pelo `importar_porques.py`. O `publicar.py` inclui (sem defer, para valer já no primeiro desenho). |
| `_tema/verificar.js` + `_tema/questoes/<chave>.json` + `_tema/habilidades/<chave>.json` | **🎯 Verificação de aprendizado por segmento**: recolhe as questões do fim de cada segmento teórico atrás do botão **Verificar aprendizado** (sem criar segmento novo na sidebar), abrindo overlay 1-por-vez com `← Anterior` / `Próxima →`, anti-missclick adaptativo (PC: 2 cliques com o mouse ou teclado `A–D`+`Enter`; iPad/tablet/celular: toque seleciona + botão `Confirmar resposta`), níveis `Das provas · Fácil (3) · Médio (5) · Difícil (2) · Aberta (1)` (aberta com resposta ideal e `Acertei`/`Errei` contando para o meme secreto), checklist de habilidades (`Sim / Incerteza / Desatenção / Não`), rodada de micro-questões abertas de conceito para itens marcados como `Não`/`Incerteza` e painel acumulado **"Meus pontos frágeis"** (no Foco de estudo e nos Ajustes do Modo Foco). Salvo por matéria em `vg-verif:<chave>` e `vg-hab:<chave>`. **Exceção permanente (todos os períodos):** DIC e TH ficam de fora; **provas práticas** (`pratica1.html`, `pratica2.html`) mantêm sempre as questões abertas inline. O `publicar.py` inclui nos masters e nas aulas. |
| `exportar_questoes.py`, `conferir_porques.py`, `importar_porques.py` | Fluxo dos porquês: exporta as questões em lotes (`_exportados/questoes/`, com o `PROMPT.md` para outro modelo), confere os lotes que voltaram (pasta `Prontos` da Área de Trabalho) e grava nos masters. |
| `gerar_busca.py` + `_tema/busca/` | Gera índices estáticos de busca isolados por matéria (`<chave>.json`, usado pelo Modo Foco) e por período (`p4.json`, usado pela busca `Ctrl+K` do Hub — isolamento comercial: períodos futuros ganham `p5.json` etc., sem cruzar conteúdo). O `publicar.py` roda automaticamente. |
| `auditar.py` | Auditoria automatizada (`python auditar.py` ou `python conferir.py --auditar`, `--detalhes`): verifica equilíbrio das alternativas (regra da seção E), imagens quebradas e `<figure>` sem legenda, edições órfãs em `_tema/edicoes.json`, cobertura de `VG_PORQUE` e de flashcards (`_tema/flash/<k>.txt`). |
| `mesclar_edicoes.py` | Mescla nos HTMLs reais as edições feitas pela caneta ao vivo (`_tema/edicoes.json`). Roda em modo simulação por padrão; `--aplicar` grava nos HTMLs e limpa o JSON. |
| `elos.py` | Monta o `_tema/elos.json`: catálogo de conceitos, regras de ligação e descrições. Corpus local em `_elos/` (fora do Git). |
| `AGENTS.md` | Regras para o Codex (lê o CLAUDE.md e a skill). O `publicar.py` envia. |
| `.claude/skills/masterclass-medica/` | Cópia única da skill, usada pelo Claude Code e pelo Codex. Edite só aqui; o `publicar.py` envia. |
| `.claude/skills/simulados-masterclass/` | Skill dos simulados (`/simulados-masterclass`) e o texto completo do padrão (`instrucoes.html`). Cópia única, como a outra. |
| `conferir.py` | Confere se cada master tem o padrão do site e diz o que falta (`--auditar` roda também o `auditar.py`). |
| `publicar.py` | Tema, otimização, índices de busca, vitrine 83B e publicação. Os blocos entre `<!--vidro:...-->` nos masters são gerados por ele: não edite à mão. |

## Simulados

**Regra: todo simulado roda no simulado padrão (`_tema/simulado.js`).** Nada de tela de início, cronômetro, placar ou correção próprios num master.

- **Simulado novo, de qualquer matéria e período: use a skill `/simulados-masterclass`** (`.claude/skills/simulados-masterclass/`). Ela tem o fluxo, as regras das questões e onde pôr em cada master. O texto completo do padrão é o `instrucoes.html` da pasta da skill (fonte do PDF *Instruções Padrão para Criação de Simulados Interativos*). Mudou o padrão? Edite lá e gere o PDF de novo.
- Aba "Simulados" de um master: `VGSim.lista(host, {chave, grupos, aoFim})`, com o grupo "Provas anteriores" (cada prova inteira é um simulado), abaixo "Simulados" (os nossos) e o bloco automático **🎲 Monte seu simulado** (banco unificado deduplicado, com filtros por tema, só de prova, só as que errei e inéditas). Modelo: `vgSimMontar` em Humanização.
- Simulado em página ou painel próprio (Patologia, Farmacologia): `VGSim.um(host, {chave, item, livre})`. Modelo: `aulas/simulado4.html`.
- **Toda matéria tem a página "Simulados" com a grade de cartões** (Provas anteriores + Simulados + Monte seu simulado), no modo normal e no 🥷 modo foco (a aba ⏱️ Simulados abre direto nela). Simulado que mora em outra página do master entra na grade com `ir()` no item: o cartão leva até ele. Modelos: `pane-sim-grade` na Farmacologia, `aulas/simgrade.html` na Patologia, `vgListaMontar` na Microbiologia.
- Durante a prova, o motor já oferece **riscar alternativas** (eliminação) e o botão **🧪 Valores** (`Alt+V`). Na correção, oferece filtros (*Todas*, *Só erradas*, *Em branco*, *Marcadas 🚩*, por tema), **Refazer só as erradas**, autoavaliação nas dissertativas e **Copiar histórico acumulado**.
- Cada questão: `{id, tag (origem), enun, alts, gab, com, grupo (tema)}`. Dissertativa: sem `alts` e sem `gab`; `com` é a resposta ideal.
- O tema (`grupo`) nunca aparece antes de a questão ser entregue; o motor já cuida disso.
- Se faltar algo, mude o `simulado.js`, para valer em todas as matérias.
- Ainda no gerador próprio: "Monte sua prova" da Farmacologia.

## Grifos e anotações

- Ao selecionar texto, o `_tema/notas.js` mostra a paleta de **3 cores pessoais** (Rosa = Importante, Lilás = Dúvida/Revisar, Azul = Decorar/Fórmula — nenhuma colide com os 5 grifos de frequência de prova) e "💬 Anotar" (se o master já tiver botão de grifar próprio como `#hlbtn`/`.hlbtn`, aparece só "💬 Anotar" ao lado; se não tiver, aparecem "🖍 Grifar" e "💬 Anotar").
- A anotação abre na mesma caixinha escura das questões ("Caiu em X somativas"), com troca de cor, Editar, **⬇ Exportar notas** (Markdown da matéria inteira) e Remover.
- Fica no navegador de cada pessoa (`localStorage`, chave `vidro-notas:<caminho da página>`), ancorada pelo texto do trecho, então não depende da estrutura do master.
- **Grifar já salva**: nada de botão "guardar seleção" ou parecido. Cada grifo guarda também o `#hash` de onde foi feito (`h`). Humanização, Preventiva, Imagem e Laboratorial listam os grifos em "Minha revisão › Trechos guardados" pelo `window.VGNotas` (`lista()`, `remover(id)`) e pelo evento `vg-notas` (`meusGrifos()` no master; grifo antigo sem `h` acha o segmento pelo texto).
- Master ou aula nova não precisa de nada: o `publicar.py` põe o `notas.js` no bloco do tema, inclusive nas aulas separadas em `aulas/` (também nas que já existiam).
- O texto do master deve ficar dentro de `<main>` (ou `#main`, `#view`, `.main`); barra lateral, menus e botões ficam de fora de propósito.

## Liquid glass

**Regra: o site inteiro usa o tema liquid glass.** Hub, masters, aulas e qualquer página nova entram com ele; nada de vidro próprio ou visual à parte.

- O `_tema/liquido.js` dá a cada peça de vidro um mapa de refração feito do tamanho e do raio dela. O `publicar.py` inclui o arquivo nos masters e nas aulas; o hub carrega direto.
- Vale para barras, botões, cartões do hub e janelas flutuantes. Peça flutuante nova: ponha `data-liquido` nela (ou acrescente o seletor em `SEL`, no `liquido.js`) e dê a ela um `backdrop-filter` de vidro fosco, que é o que fica quando a lente não liga.
- Caixas de conteúdo (questões, cards de texto) não recebem a lente: seguem "Cuidados de desempenho".
- A lente só liga em Chrome/Edge no PC. Safari, Firefox, celular e PC fraco ficam com o vidro fosco: é de propósito, não "conserte".
- O `conferir.py` acusa master sem o `liquido.js`.

## Ligações entre matérias (🔗)

Entram as matérias de conteúdo clínico e a Preventiva (epidemiologia): Microbiologia, Patologia, Farmacologia, Laboratório, Imagem, Semiologia, Preventiva e DIC IV. Humanização, Português e TH IV ficam de fora de propósito.

- O 🔗 fica no fim da frase que cita o tema. Ao passar o mouse (ou tocar, no celular), abre a caixinha escura, no mesmo visual das anotações, com a matéria, a aula e o segmento, uma descrição curta e "Ir para o conteúdo". Toda ligação vale nos dois sentidos.
- O 🔗 é desenhado pelo CSS (`.vg-elo::after`), sem texto no DOM: não mexe na 🔍 Buscar nem na âncora dos grifos. Nunca entra em questões, títulos, legendas nem botões.
- "Ir para o conteúdo" abre `<master>?elo=<conceito>&seg=<segmento>`. O `elos.js` do destino abre o segmento, rola até o trecho e pisca nele (`mark.vg-elo-alvo`). Na Patologia ele roda no master e trabalha dentro do iframe da aula.
- Equilíbrio: só liga quando a outra matéria explica de verdade (tem um segmento "casa" do tema). Até 4 🔗 por segmento, e até 3 segmentos de uma matéria apontando para o mesmo tema na mesma matéria.
- **Aula nova ou segmento novo:** colete o corpus de novo (`python elos.py --js` mostra o código de coleta; os arquivos vão para `_elos/corpus/`) e rode `python elos.py --faltam`. Escreva as descrições que faltarem em `_elos/descricoes.json` (uma por conceito × matéria de destino, tirada do segmento-casa da matéria de destino), rode `python elos.py` e publique.
- Tema novo que cruza matérias: acrescente em `C` no `elos.py` (rótulo e sinônimos em regex sem acento; com `=` no início, diferencia maiúsculas). Se a palavra tiver outro sentido numa matéria, use `SEM_CASA` ou `SEM_ORIGEM`. Se a contagem escolher a casa errada, corrija em `CASA`.
- Master novo nas ligações: acrescente em `ORD`/`MATS` no `elos.py` e um adaptador em `AD` no `_tema/elos.js` (segmento aberto, raiz do texto, como abrir um segmento).

### Caixas "🔗 LIGA COM O SEGMENTO / A AULA" (dentro da mesma matéria)

- Mostram, no meio do texto, que um tema já foi (ou vai ser) explicado em outro segmento da mesma matéria, e por que isso importa ali. É o mesmo formato das caixas feitas à mão na Patologia e na Farmacologia. Só texto, sem botão.
- Entram em todas as matérias com aulas, menos TH IV. No máximo 1 por segmento, e nunca em segmento que já tem uma caixa "LIGA COM" feita à mão.
- O `elos.js` põe a caixa logo depois do parágrafo, da lista ou da tabela que cita o tema, num `<aside class="vg-liga">`. O `notas.js` ignora `aside`, então a caixa não mexe nos grifos. O estilo está no `_tema/vidro.css`, com claro e escuro.
- Os dados ficam no campo `i` do `_tema/elos.json`: `{matéria: {segmento: {r: rótulo, p: [regex da âncora, sem acento], t: texto}}}`. O `elos.py` preserva esse campo ao recalcular as ligações. Caixa nova vai em `_elos/caixas.json` (mesmo formato) e entra ao rodar `python elos.py`.

## Cuidados de desempenho

O site é usado em celular e PC fraco.

- Não ponha `backdrop-filter` em caixas de conteúdo, só em barras fixas.
- Não embuta imagens em base64 sem passar pelo script.
- Teste no tamanho de celular antes de publicar uma mudança visual.
- **`MutationObserver` sempre idempotente**: toda função chamada por um `MutationObserver` só deve escrever no DOM (`innerHTML`, `textContent`, `className`, `setAttribute`, `appendChild`) se o valor for diferente do atual (compare antes ou guarde o último valor em `data-*`). Prefira observar um alvo menor que `document.documentElement` e use debounce quando couber.
- **Teste no navegador após mexer em `_tema/`**: depois de alterar qualquer script em `_tema/`, abra um master no navegador e confirme que a página responde normalmente (aulas abrem) e que não há mutações contínuas com a página parada.

## Créditos

Mantenha "Feito por: Matheus Tavares e Vinícius Cabral" no hub e na tela de carregamento (igual aos masters).

Exceção: o master de **DIC IV é do Thiaginho** e diz só "Made by Thiaginho" (barra lateral, rodapé e tela de carregamento). A tela de carregamento vem de `CREDITOS` no `publicar.py`; o `data-credito-proprio` no master impede o selo do `extras.js`; o `conferir.py` dispensa o item do crédito em `DISPENSA`. Master de outra autoria segue o mesmo caminho. O DIC IV é editado direto no HTML: não rode de novo o `_planos/montar_dic.py`.

## Vitrine 83B (cópia separada)

- A vitrine da turma 83B (propaganda, só 6 matérias) mora em `83b/` e é **gerada** por `python gerar_83b.py`, a partir dos masters já processados. A propaganda (`_83b/propaganda.js`) existe **só** nessa cópia.
- **Regra: nada da vitrine pode entrar no site normal** (hub, masters, `_tema/`, `publicar.py` sem propaganda ou filtro). Atualizou os masters? Pode rodar o `gerar_83b.py` de novo para a vitrine acompanhar; o contrário nunca.
- **Regra: toda atualização das aulas que já estão na vitrine vale para os dois** (site completo e vitrine). O `publicar.py` roda o `gerar_83b.py` sozinho antes de cada envio (e no `--local`), então a vitrine acompanha sem passo extra. Se o gerador falhar, o envio é cancelado. Matéria nova na vitrine: acrescente em `MASTERS` e `MANTER` no `gerar_83b.py`.
- Contatos, matérias do 5º período e textos: topo de `_83b/propaganda.js`; ajustes do hub e do master de Patologia: constantes do `gerar_83b.py`.
