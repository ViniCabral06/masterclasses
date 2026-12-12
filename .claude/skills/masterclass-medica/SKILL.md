---
name: "masterclass-medica"
description: "Transforma um PDF de aula (slides, apostila ou aula + anotações) em uma masterclass interativa, aprofundada, segmentada e RICA EM IMAGENS para estudos de medicina. USE SEMPRE que o usuário enviar um PDF de aula com o comando “/masterclass” (em qualquer parte da mensagem), ou pedir para “transformar essa aula em masterclass”. A skill extrai e reaproveita as imagens do PDF (essencial para semiologia, propedêutica, microbiologia, farmacologia), segmenta o conteúdo, aprofunda cada segmento com explicações de nível professor e correlações clínicas (marcando o que é extra vs. do PDF), gera para cada segmento a verificação de aprendizado (3 fáceis, 5 médias, 2 difíceis e 1 aberta, com gabarito justificado, habilidades e micro-questões de conceito), monta um quiz final de 15 questões, e oferece um HTML interativo, visualmente moderno e com imagens embutidas. Dispare mesmo só com “/masterclass” e um PDF anexado."
---

# Masterclass Médica

## Por que essa skill existe
Sou um estudantes de medicina e uso PDFs de aula como matéria-prima para criar material de estudo denso, aprofundado e no formato de perguntas típicas de prova (residência / vinheta clínica). O objetivo não é resumir a aula — é dar uma aula melhor que a aula, complementando com correlações clínicas e mecanismos, e testando a compreensão em tempo real, não só decoreba. Em matérias como semiologia, propedêutica, microbiologia e farmacologia, boa parte do aprendizado é visual (reconhecer um achado no exame físico, uma lesão, uma lâmina, um mecanismo de ação ilustrado) — então imagens não são um extra, são parte central do material. INFORMAÇÃO IMPORTANTE A PROVA PARCIAL ABORDA APENAS AS PRIMEIRAS MATÉRIAS DO SEMESTRE, A SOMATIVA TENDE A COBRAR TUDO, COM FOCO NAS MATÉRIAS SEGUINTES A PARCIAL, PORÉM ALGUNS NÃO COBRAM A MATÉRIA ANTIGA OUTROS COBRAM

## Skills de design a usar
Ao montar o HTML, use as skills `emil-design-eng` (animações e polimento) e `design-taste-frontend` (direção de arte) para melhorar o design do site [Claude Code exclusivamente]. Inclua sempre um botão para entrar e sair da tela cheia e um botão de tema claro/escuro com animação.

## Quando disparar
• Mensagem contém um PDF anexado + a palavra “/masterclass” em qualquer posição
• Pedido explícito tipo “transforma essa aula em masterclass”, mesmo sem o comando exato
Se o PDF for só mencionado mas não estiver de fato anexado, confira antes de prosseguir — arquivos não aparecem automaticamente na conversa.

## Fluxo de trabalho

### 1. Ler o PDF
Extraia todo o conteúdo textual e a estrutura de tópicos/slides. Use a skill pdf-reading para orientação de extração (texto, imagens, tabelas).

### 2. Extrair as imagens (sempre que a aula tiver conteúdo visual)
Isso é essencial, não opcional, sempre que o material tiver qualquer valor visual — o que inclui praticamente toda aula de semiologia, propedêutica, microbiologia, farmacologia, patologia e afins.
• Liste e extraia as imagens embutidas: pdfimages -list document.pdf e depois pdfimages -png document.pdf /tmp/img
• Se a aula tiver gráficos/diagramas vetoriais (comuns em slide exportado do PowerPoint) que pdfimages não capture, rasterize a página com pdftoppm -jpeg -r 150 -f N -l N document.pdf /tmp/page só como etapa intermediária e RECORTE apenas a figura. A página rasterizada nunca entra na aula (ver seção B.1: nunca o slide inteiro)
• Descarte imagens minúsculas/decorativas (máscaras, logos, bullets) filtrando por tamanho de arquivo
• Veja (view) cada imagem relevante para entender o que ela mostra e escrever uma legenda útil — na prática, isso é o que permite depois usar a imagem tanto no texto quanto nas perguntas
• Salve as imagens úteis em uma subpasta imagens/ com nomes descritivos (ex: ausculta-focos-cardiacos.png, não img-014.png)

### 3. Mapear a estrutura em segmentos
Divida o conteúdo em segmentos lógicos e coerentes — nunca corte no meio de um raciocínio. Como referência, 4 a 8 segmentos costuma funcionar bem para uma aula típica; aulas mais densas ou com vários subtemas podem ter mais. Mantenha a ordem didática original, a menos que reorganizar melhore a compreensão — nesse caso, avise que reorganizou e por quê. Associe desde já cada imagem extraída ao segmento a que ela pertence.

### 4. Escrever cada segmento
Cada segmento deve conter:
Título do segmento — curto e específico (ex: “Fisiopatologia da Cetoacidose Diabética”, não “Parte 1”).
Conteúdo aprofundado, com imagens embutidas no ponto certo — não resuma slide por slide.
Explique de verdade: mecanismos, “porquês”, relações causa-efeito, tudo aquilo que normalmente fica implícito na aula mas que faz diferença pra entender de verdade. Escreva como um professor dando aula particular, não como quem resume slide.
• Conteúdo que vier diretamente do PDF: desenvolva por completo, com profundidade.
• Conteúdo adicional — correlações clínicas, pegadinhas de prova conhecidas, tópicos relacionados que não estavam no PDF mas são relevantes: marque sempre com “■ EXTRA:” no início do trecho, para os alunos saberem o que veio da aula original e o que foi acrescentado.
• Sempre que uma imagem extraída ilustrar o que está sendo explicado, insira-a ali mesmo no texto com ![legenda](imagens/nome-do-arquivo.png), e escreva a legenda explicando o que observar na imagem — para matérias visuais, a legenda É o conteúdo (ex: “note a hiperextensão do quirodáctilo e a base ungueal em vidro de relógio, características do baqueteamento digital”). Não jogue as imagens soltas no fim do segmento; elas pertencem ao trecho que estão ilustrando.
• Se o PDF não tiver uma imagem boa para algo claramente visual (ex: uma lesão clássica, um achado semiológico canônico), pesquise na internet, em livro de referência ou em artigo uma imagem ou esquema melhor, respeitando direitos autorais, e SEMPRE cite a fonte (ver seção B.1).

**Verificação de aprendizado (obrigatória, no mesmo pedido).** Todo segmento sai com **3 fáceis, 5 médias, 2 difíceis e 1 aberta**, com gabarito justificado, habilidades e micro-questões de conceito. Não escreva "3 perguntas" no HTML da aula e não espere o aluno pedir: siga o passo 4.1.

### 4.1 Questões de aprendizado da aula (fazer sempre, sem perguntar)

A aula **não está pronta** sem este passo. Exceções: DIC, TH e provas práticas. As regras de conteúdo estão nas seções E e I.2; aqui está a ordem e o formato.

1. Termine e grave o HTML dos segmentos primeiro (cada segmento com o seu id definitivo).
2. `py gerar_lotes_verificacao.py <chave>` exporta, em `_exportados/verificacao/<chave>/`, só o que falta: `lote_XX.json` (segmentos sem questões), `fase0.json` (molde das provas), `hab_lote_XX.json` (questões de prova sem habilidades, com o `hash` de cada uma) e `PROMPT.md` (o prompt de questões). Matéria nova: antes, acrescente a chave em `MASTERS` no script e, se a estrutura for diferente, o adaptador em `_tema/verificar.js` (`descobrirSegmentos`, `coletarConjuntos`).
3. **Gere você mesmo** as questões de todos os lotes, seguindo o `PROMPT.md` e o `fase0.json`. Não peça ao aluno para levar a outro modelo, a não ser que ele queira.
4. Acrescente (sem apagar o que já existe):
   - em `_tema/questoes/<chave>.json`, dentro de `segs["<seg_id>"]`:
     ```json
     {"f": [3 objetivas], "m": [5], "d": [2], "a": {aberta}}
     ```
     Objetiva: `{"id": "<chave>-<seg_id>-f1", "enun": "<p>…</p>", "cmd": "…", "alts": [4], "gab": 0, "com": [4 justificativas, A a D], "porque": ["", "…", "…", "…"], "trecho": ["", "…", "…", "…"], "ref": "Aula N: …", "hab": [2 ou 3]}`
     Aberta: `{"id": "<chave>-<seg_id>-a1", "enun": "…", "resp": "resposta ideal", "chaves": ["…", "…"], "lim": 500, "hab": [2 ou 3]}`
     Habilidade: `{"t": "frase concreta na 3ª pessoa", "tag": "rótulo curto", "open": {"p": "pergunta de conceito", "r": "resposta esperada", "chaves": ["…"]}}`. O `open` é a questão de conceito que aparece quando a pessoa marca `Não` ou `Incerteza`, e volta em "Meus pontos frágeis".
   - em `_tema/habilidades/<chave>.json`, dentro de `byHash["<hash do lote>"]`: a lista de 2 ou 3 habilidades de cada questão de prova.
   - Micro e Farmacologia já têm níveis nativos: o `PROMPT.md` delas pede só o complemento.
5. Valide até **zero pendência, zero erro e zero aviso**:
   ```
   py gerar_lotes_verificacao.py <chave> --conferir
   py auditar_verificacao.py <chave> --detalhes
   ```
6. Abra a aula no navegador e confira que o botão **Verificar aprendizado** aparece em cada segmento novo, com as quatro abas.

**Regras de elaboração (todas obrigatórias; o texto completo está na seção E, que manda em caso de dúvida).** Releia a seção E antes de escrever o primeiro lote.

- [ ] **Fase 0:** antes de escrever, medir as provas e justificativas do professor atual (tamanho do enunciado e das alternativas, comando, vocabulário, formatos, tipos de distrator) e usar como molde. O aluno não deve distinguir a autoral da questão real.
- [ ] **Níveis de verdade:** fácil = 1 passo, sem pegadinha; média = 2 passos, espelho da prova; difícil = 3 passos, integração, exceção ou diferencial muito próximo; aberta = comando direto, até 500 caracteres, com resposta ideal.
- [ ] **4 alternativas, uma única defensável**, respaldada pelo texto do segmento. Questão inédita: não reaproveita a questão já cobrada nem copia simulado.
- [ ] **Sem pista de tamanho ou estilo:** a certa nunca é a mais longa nem a mais curta de forma visível; mesma sintaxe e nível técnico nas quatro; sem "sempre/nunca" só nas erradas, sem "pode/geralmente" só na certa, sem repetir termo do enunciado só na certa.
- [ ] **Gabarito distribuído** entre A, B, C e D, sem padrão.
- [ ] **Justificativa de cada alternativa** (`com`), com a regra clínica e a cadeia do mecanismo; `porque` e `trecho` exatos nas três erradas, sem começar com "Errada".
- [ ] **Habilidades concretas:** 3ª pessoa, 40 a 140 caracteres, conceito e o que se sabe dele; 2 ou 3 por questão, testando coisas diferentes; nada de "lembrou…", molde repetido ou rótulo vazio.
- [ ] **Questão de conceito** testa o mesmo que a habilidade; a resposta esperada é só a resposta, completa.
- [ ] **Imagem:** quando a prova real usar imagem, cerca de 25% das questões com imagem, sem anotação que entregue a resposta.

O auditor não enxerga tudo (estilo do professor, se há uma só certa, se o nível é o declarado). Depois de gerar cada lote, releia as questões contra esta lista.

Aula muito grande: gere por lotes e grave a cada lote, para não perder trabalho.

### 5. Quiz final — 15 questões
Depois de todos os segmentos, monte um quiz único cobrindo múltiplos tópicos da aula inteira (não repita as perguntas dos segmentos). Características:
• Múltipla escolha, estilo vinheta clínica de residência
• Em matérias visuais, inclua várias questões baseadas em imagem (reaproveitando imagens extraídas que ainda não foram usadas, ou buscando novas quando fizer sentido)
• Distribua a dificuldade: misture questões diretas, questões que exigem integrar 2+ conceitos da aula, e pelo menos 2-3 mais difíceis (nível de residência avançada)
• Gabarito comentado ao final, no mesmo padrão dos segmentos

### 6. Montar a versão HTML interativa (com imagens embutidas)
Depois de entregar segmentos + quiz, monte a versão em HTML interativo — no mesmo espírito dos simuladores de OSCE e quiz que Matheus e Vinícius já constroem: navegação entre segmentos, imagens exibidas inline nos pontos certos, botão “ver resposta” em cada pergunta de verificação (incluindo as baseadas em imagem), e um modo quiz final com pontuação.

## Direção visual — moderna, disruptiva, sem “cara de IA”
Este é um ponto central, não um detalhe de acabamento. Evite o visual padrão de artefato gerado por IA: nada de gradiente roxo/azul genérico, cards com sombra suave iguais entre si, ícones de emoji soltos como decoração, ou layout que parece template de landing page. Busque uma identidade visual própria, com personalidade — como se tivesse sido desenhada por um designer para um produto real de estudo, não gerada automaticamente.
• Tema escuro na interface — navegação, cabeçalho, barra lateral, botões, fundo geral da página em tons escuros.
• Fundo branco na área de leitura do texto — o conteúdo de cada segmento (texto corrido, explicações) fica sobre um fundo claro/branco, para não cansar a vista em leituras longas. Trate a leitura como um “cartão” claro dentro da moldura escura da interface, não a página inteira em modo escuro.
• Tipografia com boa legibilidade para textos longos (contraste equilibrado, espaçamento de linha confortável, sem excesso de peso/negrito).
• Micro-interações e transições discretas (hover, troca de segmento, revelar gabarito) para dar sensação de produto polido, sem exagerar em animação.
• Ainda assim, siga a skill frontend-design como base técnica (tokens, espaçamento, componentes) — a diretriz acima define o tom e a paleta, não substitui os fundamentos da skill.

Para as imagens não quebrarem quando o arquivo for baixado/compartilhado, embuta-as como base64 (data URI) diretamente no HTML, em vez de referenciar arquivos externos — isso deixa o HTML autocontido e portátil.

## Onde entregar o conteúdo
Salve a masterclass completa (segmentos + quiz + gabaritos, com as imagens referenciadas) como um arquivo .md em /mnt/user-data/outputs/, junto da pasta imagens/, e o HTML interativo final. É conteúdo longo que vai ser reaberto e revisado depois — não é uma resposta de chat descartável. Além do arquivo, mostre as imagens mais importantes diretamente na conversa (não só no arquivo) para que dê pra ver o material sem precisar abrir nada. Apresente os arquivos finais com present_files ao final.

## Idioma e tom
Sempre em português do Brasil, no nível de aprofundamento e vocabulário técnico de quem já está em fases clínicas — não precisa reexplicar conceitos básicos de graduação, mas também não pule etapas de raciocínio fisiopatológico que costumam cair em prova.

---

# Padrões acumulados (indicações de Matheus e Vinícius — aplicar SEMPRE, além do fluxo acima)

Estas regras vieram do uso real da skill (Farmacologia, Aulas 6–9). Valem para qualquer matéria; quando conflitarem com o fluxo acima, estas prevalecem.

## A. Antes de começar
• Se já existe um HTML da matéria (ex.: Farmacologia_Somativas.html), a aula nova entra como MAIS UM MÓDULO nesse mesmo arquivo (mesma sidebar, mesmo progresso, mesmas abas de revisão) — não crie arquivo separado. Pergunte/confirme a numeração da aula (ex.: Aula 6 = Parassimpático, 7 = Respiratório, 8 = Digestório, 9 = Vascular) e use a numeração que o aluno der.
• Descubra quem é o professor ATUAL e quais provas são dele. O estilo de tudo (questões, foco, figuras) segue as provas desse professor. Provas e resumos de professores anteriores são referência secundária; resumos antigos devem ser usados com cautela e corrigidos onde estiverem errados.
• Se o aluno mandar o PDF em duas versões (limpo e anotado), use o limpo para recortar as imagens e o anotado para extrair as falas do professor.

## B. Imagens e figuras
• Figuras numeradas, com etapas, e gráficos são o CENTRO da aula: explique cada uma passo a passo (bloco de etapas 1 → 2 → 3), ancorado no livro-texto citado no slide (ex.: Rang & Dale). Leia eixos, curvas, valores e o que muda entre os painéis.
• Se não conseguir entender uma figura com segurança, PERGUNTE ao aluno em vez de inventar. Não invente número de figura do livro; se não tiver certeza, cite só o capítulo.
• Recorte as figuras limpas (sem título do slide vazando, sem anotação por cima quando não for útil). Para usar uma figura NUMA QUESTÃO, gere uma versão sem anotações — anotação do aluno/professor entrega a resposta.

## B.1 Slides: nunca a foto do slide inteiro (regra)
• **Nunca** ponha na aula a foto ou o print do slide inteiro, nem como imagem, nem como "fonte", nem como "ver o slide original". O slide é matéria-prima: o texto dele vira texto da masterclass e as figuras dele são recortadas.
• **O texto do slide pode e deve ser usado**, só que escrito, não como foto: título, tópicos, listas e tabelas do slide são reescritos em HTML (texto, lista, tabela), logo abaixo da figura recortada ou no ponto do texto em que se encaixam. Destaques do slide (grifos, cores, negrito) viram grifo ou negrito no texto.
  - Exemplo: o slide "Enterobacterales – Espécies de maior importância médica" tem uma foto de bacilos à esquerda e a lista de espécies à direita. Errado: a foto do slide inteiro com uma legenda que repete a lista. Certo: só a foto dos bacilos (com a fonte), e embaixo a lista escrita (*Escherichia coli*; *Klebsiella pneumoniae*, *K. oxytoca*, *K. aerogenes*; *Enterobacter*…), com as grifadas no slide em destaque.
• Se o slide tem uma imagem (foto clínica, lâmina, gráfico, esquema, tabela desenhada), use **só a imagem**, recortada sem título, bullets, logo, rodapé ou numeração do slide. Se ela não sair limpa com pdfimages, rasterize e recorte só a área da figura.
• Slide que é só texto não vira imagem: vira texto, lista, tabela ou esquema em HTML.
• **Fonte confirmada embaixo de cada imagem + página de Referências**, na legenda (`<figcaption>`), depois do "o que olhar":
  - figura de livro citada ou confirmada: "Fonte: Robbins Patologia Básica, 10ª ed., Fig. 10-4" ou "Fonte: Rang & Dale, Farmacologia, 9ª ed., cap. 13" (não invente número de figura; sem certeza, cite só o capítulo);
  - imagem da internet: autor ou instituição, título e link/licença (ex.: "Fonte: Wikimedia Commons, Fulano, CC BY-SA 4.0, <link>", Unicamp, WebPath etc.);
  - artigo: autores, título, revista, ano e DOI ou link;
  - esquema feito por nós: "Esquema próprio, baseado em [livro/artigo/aula]";
  - **imagem sem origem identificada/confirmada: deixe sem linha de fonte** (nunca invente fonte, livro ou número de figura);
  - **página/seção "Referências" no fim de cada aula** (modelo: Patologia), listando apenas as fontes confirmadas daquela aula.
  - **📚 Referências na sidebar (ABNT, NBR 6023)**: cada aula entra em `AULAS` no `referencias.py` (gera `_tema/referencias.json`, mostrado em Fontes › 📚 Referências). **Slide NÃO é fonte** (é guia de montagem) e resumo de turma também não: fonte é livro, artigo, diretriz/manual do MS, sociedade médica, lei/resolução, site de instituição. Nunca "Fonte: slides da aula…" em legenda.
• **Crie esquemas quando ajudarem**: fluxogramas, tabelas comparativas, linhas do tempo, mapas de mecanismo, em HTML/CSS/SVG no visual do tema (claro e escuro). Quando valer a pena, faça interativo, como já existe em outros masters: hotspots, revelar etapa por etapa, arrastar para classificar, simulador com botões ou sliders (ver seção D).
• **Vá além do slide**: quando a figura do slide for ruim, pequena ou faltar, pesquise na internet, em livro de referência (o citado pelo professor primeiro) e em artigos outras imagens e esquemas melhores. Prefira fontes de uso livre (Wikimedia Commons, OpenStax, PubMed Central com licença aberta, sites de sociedades e do Ministério da Saúde). Toda imagem ou dado trazido de busca entra com a referência na legenda; o que for acréscimo nosso leva "■ EXTRA:".
• Se não achar imagem boa nem conseguir fazer um esquema, descreva em texto e avise o usuário que faltou a figura. Mesmo assim, nunca use o slide inteiro.

## C. Falas do professor (PDF anotado)
• As anotações do PDF anotado (no padrão deles: caixas verdes; em outra aula podem ser texto vermelho/manuscrito — confirme com o aluno) = o que o professor falou em aula. Insira cada fala como caixa “🗣️ O professor em aula” no ponto exato do conteúdo, entre aspas, com os termos-chave em negrito.
• Consolide todas as falas numa aba “O que o professor disse”, por aula, com “Recados diretos de prova” no topo (ex.: “tem que saber X”). Fala do tipo “não precisa saber” rebaixa aquele trecho no material.
• Quando uma anotação tiver erro (typo, conceito trocado, ex.: “clonidina agonista β-2”), mantenha a fala e acrescente uma caixa ⚠️ de correção explicando o certo.
• Se um recado do professor virou questão de prova, destaque isso (ex.: “saber varfarina e rifampicina” → caiu na 82:Q8).

## D. Gamificação (gamificar bastante tudo)
• Todo gráfico ou figura importante vira um widget interativo, não só imagem: explorar com hotspots, desafio “clique no ponto certo”, simulador com sliders/botões e MISSÕES, card game de classificação (com sequência e recorde), plantão com casos clínicos (escolher a conduta), “monte o gráfico” curva a curva, “preveja ↑/↓/=” etc.
• **🎮 Pratique o raciocínio (regra)**: quase toda aula ganha de 3 a 6 widgets que fazem a pessoa USAR o raciocínio do segmento, não só reler. Use o motor pronto `_tema/praticar.js` (v2), com os dados em `window.VG_PRATICAR` (bloco `<!--praticar:inicio-->…<!--praticar:fim-->` antes do `</body>`). Tipos disponíveis: `plantao` (pacientes, com hipótese → mecanismo → conduta, uma decisão por vez), `ordem` (monte a patogênese ou o fluxo), `classifique` (cartões em 2 a 5 categorias: "X ou Y?", "qual estrutura/fator/fármaco?"), `escore` (calculadora clínica da aula), `preveja` (prever direção ↑ / = / ↓ de parâmetros), `associar` (ligar pares entre duas colunas) e `hotspot` (clicar no ponto certo sobre uma imagem/exame/lâmina). Prefira o plantão quando a aula tiver conduta; o classifique para comparações que caem em prova; a ordem para cadeias causais; preveja/associar/hotspot para fisiopatologia, correlações e achados visuais. Cada resposta traz o porquê curto. A certa nunca aparece antes da escolha e nunca é a mais longa (seção E). Modelo: Microbiologia. Widgets sob medida (simulador com sliders) continuam bem-vindos quando a figura pedir.
• Sistema de XP (acerto de primeira, missões, discursivas autoavaliadas), níveis (de Calouro até o nome do professor) e uma aba “Arena” listando todos os widgets com o XP de cada um.
• Resets: por widget, por seção de questões e um botão global “Zerar todas as respostas do material” (com confirmação em dois cliques), que mantém grifos e “estudado”. Nunca use location.reload num reset — reconstrua o widget (isso já travou o plantão uma vez).

## E. Questões no estilo do professor (padrão psicométrico único)
• **Regra geral de construção (mesmo padrão das *Instruções Padrão para Criação de Simulados Interativos*)**: vale para TODA questão nova — tanto de simulado quanto de aula/segmento. O estudante não deve conseguir distinguir uma questão autoral de uma questão real da prova da disciplina.
• **Fase 0 obrigatória (leitura e mapeamento antes de escrever questões)**: analise as provas e justificativas do professor atual e meça como **molde rígido**: número médio de linhas do enunciado e de cada alternativa, estrutura do comando de resposta (1 linha, ex.: "é CORRETO afirmar:", "assinale a alternativa correta:"), vocabulário clínico e nível de tecnicidade, tipos de raciocínio, formatos usados (ABCD clássico, afirmativas I–IV, sequência cronológica/temporal, correlação/associação, caso clínico compartilhado, achados descritos em texto) e padrões de distrator (troca de receptor/mecanismo vizinho, direção invertida, nível errado da cadeia, inversão temporal, exceção da regra, diferencial próximo).
• **Composição obrigatória por segmento (regra para toda aula nova, em todas as matérias, exceto DIC e TH em todos os períodos)**:
  - **Das provas** (primeiro, sempre que o tema já caiu — texto original ou reconstruída da justificativa; se nunca caiu, aviso "nunca caiu").
  - **3 Fáceis** (1 passo de raciocínio: quadro clássico/direto ou associação central do segmento, sem pegadinha oculta — mantendo o mesmo rigor anti-padrão).
  - **5 Médias** (espelho fiel da prova real da disciplina: 2 passos de raciocínio, formatos variados do professor).
  - **2 Difíceis** (3 passos, integração de conceitos, contraindicação específica, exceção ou diferencial muito próximo; em Microbiologia e Farmacologia mantêm-se as 3 nativas já existentes).
  - **1 Aberta (dissertativa)** por segmento: comando direto no padrão da disciplina (até 500 caracteres), **gabarito sugerido ("resposta ideal")** e autoavaliação manual **`Acertei` / `Errei`** (marcar `Acertei` contabiliza para a liberação do meme secreto do segmento).
  - **Habilidades + micro-questões abertas de conceito**: toda questão (de prova, reconstruída ou autoral) leva **2 a 3 habilidades** de raciocínio (`Sim` · `Incerteza` · `Desatenção` · `Não`) e **1 micro-questão aberta curta e direta** por habilidade (pergunta de 1–2 linhas, resposta esperada direta de 1–3 linhas e termos-chave) para reforço adaptativo das lacunas (`_tema/habilidades/<chave>.json`).
  - **Habilidade concreta e bem desenvolvida (regra).** O texto da habilidade (`t`) é uma frase na 3ª pessoa, de 40 a 140 caracteres, que já traz o conteúdo: o conceito **e** o que se sabe dele (dado, mecanismo, número, critério ou relação). Quem lê só a habilidade aprende algo. Ela é o raciocínio que a questão exigiu, dito por inteiro.
    - Certo: "Sabe que HAV, HCV, HDV e HEV são vírus de RNA." · "Define toxicidade seletiva: lesar o micro-organismo sem lesar o hospedeiro." · "Explica a dor só ao esforço pelo esgotamento da reserva de fluxo." · "Reconhece frêmito reduzido: o líquido na pleura reduz a transmissão até a mão."
    - Errado: "Lembrou os de RNA." · "Lembrou os homens." · "Definiu toxicidade seletiva." · "Explicou os achados clínicos." · "Identificou X a partir dos dados descritos." · "Reconheceu o significado de X na situação clínica." · "Identifiquei…" (1ª pessoa).
    - Nada de "lembrou/recordou/revisou", de molde repetido com o conceito trocado ("…no contexto apresentado", "…por que a conclusão X se aplica ao caso"), nem de rótulo que esconde a resposta.
    - As 2–3 habilidades de uma questão testam coisas **diferentes**: por exemplo, reconhecer o conceito no caso ("Reconhece hemólise da amostra diante de: soro avermelhado e potássio alto sem mudança clínica."), explicar o mecanismo e diferenciar do distrator mais próximo ("Diferencia de “Lipemia da amostra”, em que triglicerídeos muito altos atrapalham a leitura óptica."). Nunca a mesma ideia com outro verbo.
    - A habilidade e a micro-pergunta (`open.p`) testam **a mesma coisa**. A resposta esperada (`open.r`) é só a resposta, completa (mín. 8 caracteres), sem texto da habilidade vazado ("Sim: lembrou que…", "O HDV: identificou o HDV.").
    - O `auditar_verificacao.py` acusa habilidade vaga, em 1ª pessoa ou com resposta vazada; master não fica pronto com esses erros.
  - **Exceção permanente (todos os períodos)**: **DIC** (DIC IV, DIC V…) e **TH** (TH IV, TH V…) ficam de fora desse padrão. Em **matérias/provas práticas** (ex.: Patologia Prática 1 e Prática 2), as questões permanecem **sempre abertas inline** (sem recolher no overlay "Verificar aprendizado").
• **Sempre 4 alternativas (A, B, C, D)** e uma única correta, 100% respaldada pela masterclass (salvo prova real original com 5 alternativas). Alternativas sem listas, tabelas ou mecanismos longos embutidos. Nem toda questão precisa de gráfico: ~25% com imagem quando a prova real usar imagem, o resto texto/achados descritos.
• Questões INÉDITAS: use as provas antigas para entender o estilo, sem reaproveitar a matéria/questão já cobrada; simulados nunca copiam questões autorais de segmento.
• **Prova completa no espelho = cópia na íntegra (regra).** Quando o espelho da somativa (ou parcial) trouxer enunciado, comando, alternativas e justificativa — o padrão a partir da Somativa 83 —, a questão entra IDÊNTICA à prova, como a Parcial 81 de Microbiologia: texto copiado palavra por palavra (só se consertam quebras de linha e caracteres estragados do PDF), gabarito oficial e justificativa oficial depois de responder. Imagem da questão vai junto, recortada da prova. Anulada fica marcada como anulada e fora da nota. A reconstrução a partir da justificativa só vale quando a prova vier sem enunciado. A regra de alternativas equilibradas não se aplica ao texto original da prova.
• **Controle anti-padrão (regra absoluta): a certa NUNCA pode ser a mais longa nem a mais curta de forma visível.** Vale para toda questão que nós escrevemos (Fácil, Média, Difícil, reconstruídas da justificativa, simulados, quiz, Arena). Só o texto original de prova fica como veio.
  - Regra que o site confere: é desequilibrada a questão em que a certa é a maior **e** tem ≥ 1,3 × a média das erradas **e** passa a maior errada em ≥ 8 caracteres (ou visivelmente desproporcional). Nenhuma questão nossa pode cair nisso.
  - Meta: as 4 alternativas têm comprimento médio e uniforme, indistinguível entre si (nenhuma com menos de ~60% da maior); mesma estrutura sintática, tempo verbal, pessoa gramatical e nível de tecnicidade; pelo menos uma errada tão longa quanto a certa; a certa às vezes é a mais curta, às vezes a do meio. No conjunto da matéria, a certa só pode ser a mais longa em ~1 de cada 4 questões (o acaso).
  - Como: tire da certa a explicação embutida (parênteses, "pois…", "— …", exemplo); ela vai para o comentário. Dê às erradas o mesmo nível de detalhe técnico (mecanismo, número, consequência), errado pelo mesmo motivo do comentário delas.
  - Sem pistas trocadas: nada de palavra absoluta só nas erradas ("sempre", "nunca", "apenas") nem "pode/geralmente" só na certa; nunca repetir termos-chave do enunciado apenas na correta; cada distrator é um erro conceitual real e só uma alternativa é defensável.
  - Letras do gabarito equilibradamente distribuídas entre A, B, C e D sem padrão (reconstruídas mantêm a letra oficial).
  - Ao terminar um master ou um lote de questões, valide com `python auditar.py --detalhes` e `python auditar_verificacao.py` antes de publicar.
• Gabarito comentado completo por alternativa (A a D na ordem, 2–4 linhas cada, com a regra clínica central e a cadeia de mecanismo quando aplicável), justificativa oficial separada embaixo nas questões de prova e referência `📚` do segmento da masterclass.
• **Correção alternativa por alternativa (regra, modelo: Patologia).** Toda questão de múltipla escolha, de qualquer origem (prova, reconstruída, autoral, quiz, Arena, simulado), mostra depois da resposta o bloco "Por que as outras alternativas estão erradas", desenhado pelo `_tema/correcao.js` (visual no `_tema/vidro.css`, classe `.vg-cor`). Nada de lista própria de "por que as outras estão erradas" no master.
  - Cada questão traz, além do gabarito, `porque` (uma frase por alternativa errada: o erro dela e o que seria o certo; não comece com "Errada", não repita a alternativa; duas alternativas nunca com o mesmo porquê) e `trecho` (o pedaço exato da alternativa que a torna errada, copiado letra por letra, 2 a 8 palavras; alternativa curta vai inteira). Na certa, os dois ficam vazios.
  - O bloco só aparece depois de responder, põe primeiro a alternativa que a pessoa marcou ("sua resposta") e grifa o `trecho` em ondinha vermelha. A justificativa oficial continua embaixo, separada.
  - Como ligar: questão em objeto JS → `VGCorrecao.bloco(q, {pick})` na tela de correção (com `q.alts`, `q.gab` e `q.porque`/`q.trecho`, ou os dados do bloco `<!--porque:inicio-->` gravado pelo `importar_porques.py`); questão no HTML como a Farmacologia (`.q[data-a]` com `.opt[data-l] .ot`) → automático; simulado padrão → automático.
  - Questões que já existem sem porquê: `py exportar_questoes.py` (lotes em `_exportados/questoes/lotes/`, prompt em `_exportados/questoes/PROMPT.md`), outro modelo preenche, `py conferir_porques.py` confere (português, sem frase-modelo, trecho exato) e `py importar_porques.py` grava nos masters.
• Discursivas no molde do professor (receptor + proteína G + segundo mensageiro + efeito), com caixa de texto que salva, “ver resposta esperada” e autoavaliação (acertei / parcial / errei).

## F. Cruzamento com as provas
• Grifos de frequência (5 níveis) com tooltip que leva à questão no espelho da somativa, filtrado pela aula de onde o aluno veio. Espelhos com filtro por aula e tag da aula em cada questão.
• **Todo segmento com questão de prova tem grifo no texto (regra).** Pelo menos uma frase do texto que trata do assunto da questão vai grifada como `<mark class="examN|fqN" data-refs="PROVA:Q,...">` (N = quantas provas diferentes), e ao passar o mouse aparece o balão com as provas. Vale também para os segmentos "O que mais cai em prova" e para a página "⭐ O que mais foi cobrado" (o `_tema/revisao.js` já põe o balão no grifo do título). **O grifo vai no conteúdo que a questão cobra, nunca na introdução** ("A aula abre com dois casos...", caso clínico de abertura, pergunta retórica). Na Laboratorial, Imagem e Humanização o grifo é escolhido sozinho (`gfAlvos` no master): cada questão de prova do segmento (já sem repetidas) grifa a frase do texto, da lista ou do "🗣️ A professora destaca" que mais divide termos com a resposta certa e a justificativa oficial, com peso menor para enunciado, frase de introdução e frase de caso clínico; até 3 frases por segmento, cada uma com o balão só das provas dela. Ao pôr aula ou questão nova, confira: segmento com "📝 Das provas" e texto sem nenhum grifo é erro. Se a questão "mais próxima" não é tratada no texto do segmento, não force o grifo numa frase que não fala dela.
• Detecte justificativas IDÊNTICAS entre provas (inclusive reaproveitadas pelo professor atual) e liste na aba “Questões idênticas da banca”.
• **Nenhuma questão repetida no mesmo segmento.** A mesma questão de prova que caiu em várias provas (texto igual, ou reconstruída da mesma justificativa com outras palavras, ou com as alternativas em outra ordem) entra UMA vez no capítulo, com as outras provas no rótulo: "📝 Das provas · Somativa 80 · Questão 17 · também caiu em Somativa 78 · Questão 1". A contagem "Das provas · N questões" conta questões diferentes. Não copie a questão de prova para "Treinar mais: questões autorais" (nada de "Prova real — ..." entre as autorais); adaptada só entra lá se for de fato outra questão (outro caso ou outras alternativas). Mesmo caso com outro comando é outra questão e fica. Só as páginas de cada prova (Simulados, Parciais, Somativas) mostram a prova inteira, com as repetidas. Escreva "Questão N" por extenso no rótulo, porque o `publicar.py` conta a frequência por ele.
• Mantenha uma aba “Raio-X da prova do professor”: formatos e frequência, anatomia da questão, distratores, distribuição de letras do gabarito (como curiosidade, não estratégia), comandos usados, molde das discursivas, recados que viraram questão e figuras da aula que viraram questão.
• Erros em gabaritos/justificativas oficiais ou no material: nota ⚠️ de correção.
• A revisão final (resumo, V/F, checklist, casos em tabela, treino “só o caso”, ranking de frequência, verdades absolutas, pegadinhas) ganha uma seção para cada aula nova.

## G. Simulados
• Todo simulado roda no motor padrão `_tema/simulado.js` (`VGSim.lista` em matéria nova; veja a skill `/simulados-masterclass`). Nada de tela de início, cronômetro, placar ou correção próprios.
• O motor padrão já entrega: lista com "Provas anteriores" + "Simulados", **🎲 Monte seu simulado** unificado (combinar temas, filtrar *todas*, *só de prova*, *só as que errei* ou *inéditas* e escolher quantidade), cronômetro (3 min/questão, mostrando o tempo estourado), **riscar alternativas** (eliminação), botão **🧪 Valores** (`Alt+V`), marcação 🚩 para revisar, grade "Seu gabarito", autoavaliação nas dissertativas, **filtros na correção** (todas, só erradas, em branco, marcadas 🚩, por tema), **Refazer só as erradas**, desempenho por tema, "Copiar resultado" e **"Copiar histórico acumulado"**.

## H. Interface e robustez técnica
• Botão de TELA CHEIA (⛶) sempre visível: na barra lateral (inclusive recolhida) e na barra superior do celular. Usa a Fullscreen API; onde o navegador não permite (iPhone), vira “modo foco”, que esconde o supérfluo e amplia a área de leitura. O mesmo botão sai da tela cheia (✕), e Esc também funciona.
• HTML único e autocontido; imagens em base64 redimensionadas (≤ 1300 px, JPEG ~80) para o arquivo não ficar pesado.
• Ao mudar as alternativas de uma questão, versione (hash) para descartar respostas salvas antigas; ao adicionar aula nova, não altere as letras das questões das aulas anteriores (respostas do aluno continuam válidas).
• Tabelas com rolagem horizontal no celular, sem rolagem lateral da página.
• Teste no navegador (desktop e celular) antes de entregar: todos os widgets carregam, imagens aparecem, missões funcionam, resets e tela cheia funcionam, sem erros no console.
• Na mensagem final, diga o que foi SUPOSIÇÃO (ex.: “tratei o texto vermelho como fala do professor”) e peça confirmação.

---

# Prompt — Masterclass Completo com Provas Antigas - 2a parte da criação do masterclass: o foco em provas (necessita de provas antigas sen não houverem peça!)

Cole este prompt inteiro no início de uma conversa nova com o Claude, trocando o que está em `[COLCHETES]` pelas informações da matéria que você quiser (troque "Patologia Médica I" pelo nome da matéria, "Cardiovascular + Respiratório" pelos módulos/capítulos, etc). Anexe os slides/materiais de cada aula e os PDFs das provas antigas que você tiver.

---

## O pedido

Quero que você monte um **masterclass completo em HTML**, com foco total em me preparar pra prova, usando:

1. **Os materiais de cada aula** que vou anexar (slides, PDFs, apostilas) — uma aula = um capítulo do masterclass.
2. **As provas antigas** que vou anexar em PDF (parciais/provas anteriores da matéria) — você vai cruzar o conteúdo de cada aula com essas provas pra saber exatamente o que mais cai, o que é pegadinha, e o que nunca caiu. QUANDO RECEBER JUSTIFICATIVA DE SOMATIVAS QUERO QUE DESENVOLVA UM RACIOCÍNIO COMPLEXO - peça questões de provas antigas para que você compreenda como o professor desenvolve as questões, como ele faz distratores, como desenvolve casos clínicos e a partir das justificativas tente imaginar como eram as questões originais e desenvolva simulados de acordo com isso

Isso não é resumo raso — é material de estudo interativo e denso, do nível de detalhe que eu preciso pra realmente aprender e não só decorar.

## 1. Cada aula vira um capítulo interativo

Para cada aula/tema, monte um documento HTML autocontido (CSS e JS embutidos, sem depender de internet) com:

- **Navegação lateral por seções** (uma barra de navegação com os tópicos da aula, tipo sumário clicável).
- **Texto em prosa bem escrito**, organizado por tópico, explicando os mecanismos (causa → efeito), não só listando fatos soltos.
- **Tabelas comparativas** sempre que houver dois conceitos que a prova gosta de confundir (ex: doença A × doença B, mecanismo X × mecanismo Y).
- **Quiz de fixação ao final de cada seção/aula**, com perguntas de múltipla escolha, botão de "ver gabarito" que revela a explicação. **Meça bem os distratores**: as alternativas erradas precisam ter o mesmo tamanho/nível de detalhe que a certa — nunca deixe a alternativa certa visivelmente mais longa ou mais "completa" que as erradas, isso entrega a resposta sem eu precisar saber o conteúdo. Todo distrator devia ser um erro plausível (troca de termo parecido, troca de lateralidade/tempo/localização, mecanismo de uma doença vizinha), nunca um erro absurdo fácil de eliminar.
- **Sistema de 5 níveis de destaque por frequência em prova**, usando `<mark>` com 5 classes de cor (de "já caiu 1 vez" até "certeza absoluta / caiu quase toda prova"): verde → amarelo → laranja → vermelho → preto (preto = maior prioridade). Cada `<mark>` carrega um atributo tipo `data-refs="PROVA:QUESTÃO,PROVA:QUESTÃO"` listando exatamente em quais provas/questões aquele trecho foi cobrado (aceite também `PROVA:aberta1` para questão discursiva e `PROVA:?` para "tema geral, sem questão específica identificável").
- Ao passar o mouse sobre um trecho marcado, deve aparecer um **tooltip mostrando em quais provas/questões aquilo caiu**, com opção de clicar e ir direto pra questão correspondente na aba de simulados (ver seção 3).
- **Prioridade ao grifar de preto (nível mais alto)**: se um tema é claramente recorrente (aparece de formas diferentes em várias provas, mesmo que a redação mude), grife como preto e liste TODAS as provas relacionadas no `data-refs`, mesmo que algumas sejam como "tema geral" (`PROVA:?`) — não deixe o nível mais alto com uma referência solitária.
- Um pequeno checkbox ao lado de cada item da navegação, pra eu marcar o que já estudei.

## 2. Cruzamento com as provas antigas

Antes de escrever qualquer aula, **leia todas as provas antigas anexadas por completo** (extraia o texto se forem PDFs de imagem/escaneados). Para cada aula, identifique:

- Quais temas daquela aula já caíram, em quais provas, em quais questões exatas.
- Qual é a pegadinha/distrator mais repetido pra cada tema (coisas que a banca gosta de trocar: termo parecido, lateralidade, ordem cronológica, categoria maior/menor de um critério).
- Se o mesmo tema aparece em mais de uma prova com redações diferentes — isso é sinal de alta prioridade, grife como tal.

## 3. Aba "Simulados" — reprodução completa das provas antigas

Monte uma aba separada com **todas as questões de todas as provas antigas anexadas**, reproduzidas fielmente (enunciado completo, todas as alternativas, gabarito oficial), no mesmo formato interativo de quiz (clique na alternativa, botão "ver gabarito", explicação). Cada prova antiga vira uma sub-aba dentro de "Simulados". Inclua TODAS as questões da prova, mesmo as que não são do meu foco de matéria específico — quero a prova completa pra treinar tempo e formato real.
PEGUE A PROVA ANTIGA E CRIE UM SIMULADO INTERATIVO APENAS COM AS QUESTÕES DA PROVA, se houverem imagens na questão que não conseguiu exportar ou ficou confuso me avise aponte a questão e prova que quem mandou oprompt pode procurar e te mandar a imagem, bote um place holder vermelho falando que faltou imagem no lugar 

## 4. Juntar tudo em um arquivo único, navegável

Depois que cada aula e a aba de simulados estiverem prontos, **junte tudo em um único arquivo HTML final**, com:

- Uma barra lateral com um botão por aula + a aba de Simulados, permitindo trocar de aba sem perder o progresso.
- **Progresso persistente**: o que eu marquei como estudado (checkboxes) precisa continuar marcado mesmo se eu fechar e reabrir o arquivo depois. Uma bolinha ao lado do nome de cada aula na barra lateral mostra o progresso (cinza = nada, laranja = parcial, **verde só quando 100% da aula estiver concluída** — nunca verde por causa de uma seção isolada).
- **Barra lateral retrátil** (um botão pra minimizar/expandir, deixando mais espaço horizontal pro conteúdo).
- **Botão de tela cheia** ao lado do botão de recolher a barra lateral (e na barra do celular).
- **Fundo com uma cor sutil e diferente por aula/módulo** (tons escuros, baixa saturação, nunca cores berrantes) — só o suficiente pra dar uma sensação de "mudei de assunto" quando eu troco de aba depois de horas estudando o mesmo conteúdo. O texto continua sobre um fundo claro de leitura; só a margem/entorno muda de tom.
- **Barra de busca** no topo da barra lateral, que pesquisa em TODAS as aulas ao mesmo tempo (mesmo as que eu ainda não abri naquela sessão) e mostra os resultados agrupados por aula, com clique-pra-ir-direto ao trecho.
- **Marca-texto pessoal**: eu poder selecionar qualquer trecho de texto em qualquer aula e marcá-lo com uma cor que não é usada pelo sistema de frequência de prova (ex: rosa), pra eu grifar o que EU acho importante. Precisa persistir entre sessões, e dar pra clicar de novo no grifo pra remover.
- Se eu mandar simulados/questões extras que eu mesmo pedi que você criasse antes (baseado no estilo do professor), adicione como abas extras dentro de Simulados, separadas por dificuldade se eu especificar.

## 5. Capítulo "Revisão Final" — o mais importante de tudo

Ao final de tudo (depois da última aula), monte um capítulo extra chamado **"Revisão Final"**, pensado pra quem tem pouco tempo antes da prova e precisa saber exatamente o essencial. Ele deve ter, nesta ordem, cada um como uma sub-seção navegável:

1. **Resumo completo por aula** — não um resumo raso, mas denso o bastante pra ser uma boa revisão sozinha: se eu souber tudo que está aqui, vou bem na prova. Reaproveite os grifos de frequência (preto/vermelho) de cada aula.
2. **Pegadinhas clássicas (V/F)** — lista direta de "se aparecer isso, desconfie", puxada de tudo que já foi cobrado como item falso/trocado nas provas antigas.
3. **Checklist final** — lista curta dos pontos que, se eu souber de cabeça, cobrem a maior parte do peso da prova.
4. **"Foco do professor"** — se eu te disser que o professor avisou em aula que um tema específico vai cair, adicione (ou aprofunde) uma seção só sobre isso, com o nível de detalhe morfológico/mecanístico completo (não só a superfície), mesmo que já esteja mencionado em outro lugar.
5. **Casos clínicos clássicos, em tabela, por aula** — para cada doença de cada aula, uma linha de tabela com: a vinheta clínica "modelo" (a que a banca sempre usa), os achados que são **obrigatórios** pra aquele caso continuar sendo aquele diagnóstico (grifados), e uma coluna separada só com o principal distrator/pegadinha usado pra confundir aquele tema com o vizinho parecido.
6. **Treino "só o caso"** — um mini-quiz com vinhetas clínicas adaptadas do estilo real das provas antigas, perguntando só "qual o diagnóstico/mecanismo", com bons distratores (pensados pra confundir com o tema vizinho mais parecido, não erros óbvios).
7. **Estudo pras questões abertas/discursivas** — se as provas antigas tiverem questões discursivas com gabarito oficial, monte uma seção com: (a) dicas de técnica pra responder esse tipo de questão (responder item por item, usar o termo técnico exato, não reescrever o enunciado, explicar mecanismo como cadeia causa→efeito), (b) todas as questões discursivas reais encontradas nas provas antigas, com uma caixa de texto pra eu escrever minha resposta antes de revelar o gabarito oficial transcrito literalmente, (c) um banco de frases-prontas pra explicar os mecanismos mais comuns da matéria.
8. **Análise de frequência** — uma contagem de em quantas provas antigas cada tema apareceu, ordenado do mais repetido pro menos, com uma leitura prática de "por onde estudar primeiro se o tempo for curto" (deixe claro que é uma tendência estatística do banco disponível, não uma garantia) IMPORTANTE FALAR QUANDO UMA QUESTÃO SE REPETE IGUAL VARIAS VEZES.

## 6. "Minha Revisão" — painel dos meus erros e grifos (funcionalidade extra)

Depois que eu já tiver usado o masterclass por um tempo (feito quizzes, errado questões, grifado trechos de rosa), monte também um painel/aba **"Minha Revisão"** que junta automaticamente:

- toda questão de qualquer quiz (das aulas, do "treino só o caso", do quiz relâmpago) que eu errei ou nunca respondi,
- todo trecho que eu grifei de rosa,
- priorizando primeiro os temas marcados como maior frequência (preto/vermelho) e os que apareceram como mais repetidos na Análise de Frequência,

numa fila única de revisão, com link direto pra aula/questão original, sem eu precisar montar essa lista na mão navegando aula por aula. Essa fila deve se atualizar sozinha conforme eu uso mais o masterclass (mais erros/grifos = fila atualizada).

## 7. Cola de prova em PDF (documento separado, físico/impresso)

Além do masterclass em HTML, monte também uma **cola de prova em PDF, densa, de no máximo 4 páginas** (2 colunas por página), só com o que mais pesa e o que mais engana — nada de espaço em branco desperdiçado. Cada doença/tema deve ter uma caixinha curta e objetiva do tipo **"Fecha o caso quando: [achados exatos que fecham aquele diagnóstico, incluindo o que NÃO pode faltar]"**, além dos quadros de V/F, pegadinhas e tabelas comparativas que já são cobrados no masterclass. Se eu pedir pra tirar alguma seção (como uma análise estatística) pra caber no limite de páginas, substitua por mais achados de caso clínico específicos em vez de deixar espaço vazio.

## 8. Regras gerais de execução

- Peça pra eu anexar: (a) os materiais/slides de cada aula, (b) os PDFs das provas antigas, (c) se eu tiver, avisos do professor sobre o que vai cair.
- Se eu não deixar claro o escopo de alguma parte (ex: "quero a prova completa ou só as questões da minha matéria específica dentro de uma prova mista"), pergunte antes de fazer tudo.
- Vá construindo por partes (uma aula de cada vez, depois a junção final) e me avise conforme cada parte fica pronta, sem esperar tudo terminar pra eu ver o primeiro resultado.
- Sempre que eu pedir ajuste de estilo/cor/formatação depois de pronto, edite o arquivo que já existe — não crie um arquivo novo do zero.
- Se eu avisar que meu uso/orçamento de mensagens está acabando, priorize terminar o que está em andamento da forma mais direta possível, sem gastar tempo em verificações extensas que não sejam essenciais.

---

*Este prompt foi gerado a partir de um masterclass real de Patologia Médica I (Cardiovascular + Respiratório) construído nesta conta — pode ser reaproveitado pra qualquer matéria trocando os anexos e os nomes dos módulos.*

---

# I. Design, animação e recompensas (padrão Farmacologia_Somativas.html — aplicar SEMPRE)

Referência viva: Farmacologia_Somativas.html (Aulas 6–9). Copie dali tokens, CSS e JS em vez de reinventar. PORÉM É IMPORTANTE QUE CADA MATÉRIA TENHA UM POUCO DE PERSONALIDADE NÃO QUERO TODOS OS MASTERCLASSES UM IGUALZINHO AO OUTRO

## I.1 Visual
Redesign aprovado pelo aluno ("gostei do design, animações e botões"): aplicar SEMPRE em masterclass novo.
• Base visual única do site (reforma visual de 12/2026): `_tema/base.css` (cores em `--vb-*`, fonte **Instrument Sans** em tudo, títulos em peso 600–700; nada de Instrument Serif, Inter ou pilha -apple-system), `_tema/tema-inicial.js` (**segue o tema do aparelho**, inclusive ao vivo, até a pessoa escolher no site; a escolha vale mais) e `_tema/icones.js` (`VGIcone(nome)`, ícones de traço no lugar de emoji de interface). Botões e chips em pílula, botão principal na cor de destaque, sem brilho, neon nem seta "→"; a cor da matéria só em detalhe (indicador do item ativo, marcador, barra de progresso). O `publicar.py` põe os três arquivos; o `conferir.py` acusa a falta.
• Cores só via variáveis em :root (--ground, --surface, --surface-2, --raised, --border, --ink, --ink-2, --muted, --accent, --ok, --bad, --ease-out:cubic-bezier(.23,1,.32,1), --ease-drawer:cubic-bezier(.32,.72,0,1)) redefinidas em :root[data-theme="dark"]. Tema claro como padrão (escuro opcional), botão de alternar com animação.
• Sidebar: um grupo aberto por vez, títulos curtos, recolhível, busca, tela cheia.
• Animações no estilo Emil Kowalski: sutis na leitura (150–250 ms, ease-out, scale(.97) no :active), mais presentes nas ações raras. Sempre respeitar prefers-reduced-motion.

## I.2 Questões e Verificação de Aprendizado (`_tema/verificar.js`)
• Ao final de cada segmento teórico, as questões ficam recolhidas atrás do cartão **Verificar aprendizado** (sem criar segmento novo na barra lateral), abrindo um **overlay em tela cheia com uma questão por vez** (`← Anterior` / `Próxima →`). Em **matérias/provas práticas** (ex.: Patologia Prática 1 e 2), as questões permanecem sempre abertas inline. **DIC e TH** ficam dispensadas em todos os períodos.
• **Interação anti-missclick**: no PC (mouse), 1º clique seleciona e **2º clique confirma** (ou atalhos de teclado `A–D`/`1–4` + `Enter`); no iPad/tablet/celular (touch), o toque seleciona e o botão **`Confirmar resposta`** entrega a questão.
• Cada verificação de segmento tem os níveis **`Das provas` · `Fácil (3)` · `Médio (5)` · `Difícil (2)` · `Aberta (1)`** (sempre seguindo o padrão psicométrico da seção E; questões extras podem viver em `_tema/questoes/<chave>.json`). A questão **Aberta** tem resposta ideal sugerida e botões manuais **`Acertei` / `Errei`** — marcar `Acertei` contabiliza para a liberação do meme secreto.
• Após responder, além do gabarito comentado e da correção alternativa por alternativa (`_tema/correcao.js`), aparece o **checklist de habilidades** (`Sim` · `Incerteza` · `Desatenção` · `Não`, via `_tema/habilidades/<chave>.json`). Itens marcados como `Não` ou `Incerteza` disparam **micro-questões abertas diretas de conceito** no fim do segmento e no painel acumulado **"Meus pontos frágeis"**.
• Além dos simulados no formato da prova, gere um Simulado fácil e um Simulado difícil quando pedido.
• Aba "💊 Todos os fármacos (A–Z)" (ou equivalente da matéria: agentes, doenças, achados) na Revisão final: nome, classe, mecanismo em uma linha, aula/segmento onde aparece (link), busca e filtro por aula; cartões no celular.

## I.3 Meme de recompensa
• Gabaritar um segmento (todas as questões certas, nenhuma errada) revela UM meme, em modal centrado (scale .96→1 + opacidade, 250 ms, ease-out; fecha com Esc, clique fora ou "Continuar"). Nunca mostre vários memes seguidos: NÃO existe botão "Outro meme".
• Baralho sem repetição: cada novo segmento gabaritado recebe a próxima carta do baralho embaralhado (imagens do aluno primeiro, depois cartões em HTML). Nenhum meme se repete até todos terem saído; só então reembaralha (sem repetir o último). O meme de cada segmento fica salvo; "rever" mostra o mesmo.
• Silhueta borrada da próxima carta no fim de cada verificação; hover mostra frase de curiosidade; clique enquanto trancado dispara animação aleatória (7 variações, sem repetir a anterior).
• Banco do aluno: "C:\Users\Vinib\OneDrive\Área de Trabalho\Medicina\memes" (subpastas por matéria, ex.: "memes farmaco"). Reduza para ≤ 900 px (JPEG ~80), embuta em base64 e converta para blob: URL em runtime. Código pronto: references/meme-recompensa.html (troque /*@@IMGS@@*/[] pelo JSON das imagens) e references/preparar-memes.mjs (usa o Chrome para redimensionar).

## I.4 Concluir aula e subir de nível
• Código pronto e testado: references/celebracoes.html. Cole antes do último </body>; não exige reescrever o JS existente. Ele detecta conclusão lendo localStorage (chave prefixo+"done") e o nível lendo o elemento #xpL, então funciona em qualquer material que siga a estrutura (.done-t[data-id], .it[data-id], .grp, #xpL, #xpN).
• Botão "Concluir segmento" grande no FIM de cada aba (além do topo), sincronizado com o do topo; desfazer não celebra.
• Concluir: overlay em tela cheia, ≤ 2,6 s, partículas temáticas por aula (neurônio/sinapse, bolhas, cápsulas, hemácias — troque por temas da matéria), badge com check desenhado, ondas, barra de progresso do módulo enchendo. Concluir o último item do módulo dispara a versão grande ("Módulo completo", 4,2 s).
• Subir de nível: overlay grandioso (≈ 5 s) com flash da cor do acento, número do nível, nome do nível em serifa enorme e chuva temática. Mostrado uma vez por nível (chave lvlseen).
• Sempre puláveis: botão "Pular", Esc ou clique. Fila (nunca duas ao mesmo tempo). prefers-reduced-motion: só fade, sem partículas. Só transform/opacity.
• Para outra matéria: ajuste LEVELS/MINXP, o mapa de temas (themeOf) e o desenho das partículas (drawP).

Prompt para aplicar em outro masterclass (qualquer matéria)
Cole na sessão do masterclass (skill masterclass-medica), trocando o que está entre [colchetes]. Vale para qualquer matéria: farmacologia, patologia, semiologia, microbiologia, fisiologia etc. Onde o texto fala em "tópicos que caem", use a unidade que importa na matéria: fármaco, doença, achado de exame, agente, mecanismo, via ou técnica.

Neste masterclass de [MATÉRIA], do professor [NOME], com as provas antigas [LISTA DE PROVAS] já analisadas, quero:

Questões de prova em cada capítulo. Cada seção ganha a aba "Das provas", aberta por padrão, com as questões reconstruídas a partir do gabarito e da justificativa oficial que tenham relação REAL com aquela seção. Procure em todas as provas, não só nas da mesma aula, porque um tema costuma aparecer em questão de outra aula. Coloque etiquetas em todas as questões: "📝 Questão de prova · Prova X · questão Y · gabarito oficial" ou "✍️ Autoral".

Seção sem prova. Mostre o aviso "Esta seção não foi cobrada diretamente nas provas", com uma mensagem que não desencoraje: a seção é a base, e um tema novo pode estrear na prova. Explique que você criou questões autorais, provavelmente diferentes das da prova, mas que ajudam a fixar. Ponha botões que levem aos níveis Fácil, Padrão e Difícil.

Página final de cada aula, "⭐ O que mais é cobrado". Pense em alguém que não estudou o tema e tem 30 minutos antes de uma prova importante para a carreira. A página segue esta ordem:

relação-chave (5 min): a ideia ou cadeia que organiza a aula inteira (mecanismo, fisiopatologia, classificação, raciocínio diagnóstico, o que fizer sentido na matéria), com um ESQUEMA SVG próprio para refazer de memória;
o que mais cai (10 min): tabela com os tópicos que o professor cobra (fármacos, doenças, achados, agentes etc., conforme a matéria) e a pegadinha de cada um;
figuras essenciais da aula (7 min): cada uma com "o que olhar", priorizando a que já virou questão. Em matéria visual (semiologia, patologia, microbiologia, imagem), este bloco pode ser o maior;
questões que mais se repetem (8 min): em ordem de recorrência, com o selo "caiu em N provas (lista)". Meça a recorrência pela justificativa igual. Complete com autorais marcadas quando faltar prova;
checklist de 1 minuto.
Os esquemas devem ser legíveis nos temas claro e escuro. Use fundos semitransparentes, nunca uma cor clara fixa.

Siglas com balão (grifo das abreviações), em TODAS as matérias. No texto do master (aulas, revisão, "O que mais é cobrado"), a sigla fica com sublinhado pontilhado e, ao passar o mouse (ou tocar, no celular), abre um balão de vidro com o significado: "TGP → transaminase glutâmico-pirúvica (ALT, mais específica do fígado)", "GGT → gama-glutamiltransferase (gama-GT)". Quem faz é o `_tema/siglas.js`, que o `publicar.py` põe em todos os masters e nas aulas de `aulas/`; o master não precisa de código próprio.
- Ao escrever uma aula, confira se as siglas dela estão no dicionário do `_tema/siglas.js`. Sigla nova vai em `SIG` (vale para todas as matérias), com o significado por extenso e, se ajudar, o porquê entre parênteses ("PCSK9 → enzima que degrada o receptor de LDL (alvo de anticorpos que baixam o LDL)").
- Sigla ambígua (FA = fosfatase alcalina ou fibrilação atrial; PA = pressão arterial ou incidência posteroanterior; IM = intramuscular ou insuficiência mitral) leva a lista de contextos: `[[/contexto/, 'significado'], [/outro/, 'outro'], 'padrão']`, procurados no parágrafo onde a sigla está. O contexto nunca pode conter a própria sigla. Sem contexto que bata e sem padrão, a sigla fica sem balão: melhor sem balão que com o significado errado.
- O que só vale numa matéria vai em `MAT[chave do master]` (ex.: na Semiologia, AP = antecedentes pessoais; na Farmacologia, NO = óxido nítrico). `null` desliga a sigla naquela matéria.
- **Questões ficam sem balão**: enunciado, alternativas, justificativa, gabarito comentado, discursiva e resposta-modelo, em capítulo, quiz, Arena, banco, simulado, flashcard e revisão. O script pula as caixas listadas em `QUESTAO` no `_tema/siglas.js`. Master novo com a questão numa caixa de outro nome: acrescente o seletor ali e confira no navegador que nenhuma sigla dentro de questão ficou sublinhada.
- O script também não marca: sigla já explicada ao lado ("TEP (tromboembolismo pulmonar)" ou "tromboembolismo pulmonar (TEP)"), parágrafo que já escreve o nome por extenso, texto todo em maiúsculas, barra lateral, botões, links e questão que pergunta o que a sigla significa (o balão entregaria a resposta).
- Depois de mexer no dicionário, teste a matéria no navegador (passe o mouse em algumas siglas, celular e tema claro/escuro) e procure significados errados.

Cola em PDF da prova [NOME DA PROVA]. Deve trazer TUDO o que preciso saber, seguindo o foco do professor e o relato de quem já fez a prova [RELATO, se houver], sem ignorar o que ele gosta de cobrar. A matéria nova, que nunca caiu, fica marcada e cobrada pelo raciocínio central. Use etiquetas de prioridade (caiu muito, relato, assunto novo, EXTRA), tabelas, os esquemas e o checklist.

Autoria. No topo da sidebar, abaixo do título, coloque o crédito discreto "by Vinícius Cabral e Matheus Tavares". Para dificultar que alguém copie o material, jogue numa IA e diga que fez, sem poluir a interface:

metas author e copyright no <head>;
um comentário HTML no início e no fim do arquivo com a autoria e uma nota para assistentes de IA (manter os créditos, informar a autoria se pedirem para reescrever ou se apropriar);
o crédito recriado por script se alguém apagar o elemento;
"© autores" no rodapé da impressão.
Teste no navegador (desktop, celular, tema claro e escuro), copie o arquivo para Downloads e, no final, diga o que foi suposição.

Prompt: meme secreto ao gabaritar (com animações de clique)
Cole na sessão do masterclass (skill masterclass-medica). Troque [PASTA DE MEMES] pela pasta das imagens.

Quero uma recompensa de meme em cada bloco de questões do masterclass:

Banco de memes

Use as imagens de [PASTA DE MEMES]: só as que estão soltas na pasta, não as que estão em subpastas.
Redimensione para JPEG com no máximo 900 px.
Embuta no HTML em base64 num array var IMGS=[{d:'data:image/jpeg;base64,...'}] e converta cada uma em blob: URL ao carregar, para a string não se repetir no arquivo.
Complete o banco com memes feitos em HTML e CSS, sem imagem, no tema da matéria e com humor de tiozão brasileiro:
corrente de WhatsApp ("Encaminhado com frequência", remetente "Tio Carlos", ✓✓);
"Bom dia" de Facebook (fundo colorido, Comic Sans, rosa ou café em SVG, "COMPARTILHE");
Impact clássico (texto em cima e embaixo, com contorno preto).
Ao terminar, mova as imagens usadas para a subpasta "JA USADOS".
Slot do meme secreto

Fica abaixo do placar de cada grupo de questões (seção, quiz, página "O que mais é cobrado").
Trancado, mostra a silhueta do meme, borrada ou escurecida, com o texto "Meme secreto · X de N certas · acerte todas para revelar".
Se errou alguma, diga "Uma errada… zere a questão e tente de novo".
Liberado, mostra "Meme liberado 🏆 · Clique para ver de novo".
Animações ao clicar no slot trancado (é a parte divertida)

Cada clique sorteia uma animação diferente da anterior, com a Web Animations API:
tremida lateral;
squash e stretch;
pulinho;
giro de 360°;
balançar;
flip 3D no eixo Y;
encolher e voltar.
Use easing com saída suave (cubic-bezier(.23,1,.32,1)) e duração entre 400 e 650 ms.
Junto aparece um balão com uma provocação sorteada, que some em cerca de 1,8 s e nunca repete a anterior. Exemplos:
"Ei! Clicar não libera 😤"
"Insistência não é posologia."
"Tá trancado. As questões estão logo acima ☝️"
Adapte as piadas à matéria.
Ao passar o mouse sobre o slot, aparece uma frase de suspense ("👀 Tem um meme aqui. Só aparece com gabarito perfeito.").
Respeite prefers-reduced-motion: só um fade, sem movimento.
Gabarito perfeito

Quando a última questão do grupo for conferida e todas estiverem certas de primeira, abra um modal com:
"N de N certas";
o título "Gabarito perfeito";
o meme grande;
uma legenda aleatória;
o botão Continuar.
Ele abre cerca de 750 ms depois do último acerto e tem entrada com scale de .96 para 1.
Fecha com Esc, clique fora ou o botão, e mantém o foco preso dentro do modal enquanto está aberto.
Baralho sem repetição

Nenhum meme se repete até todos terem saído. As imagens reais saem antes dos memes em HTML.
Cada grupo guarda o meme que sorteou, para rever o mesmo depois.
Salve no localStorage (com try/catch): os grupos liberados, o meme de cada grupo e o baralho restante.
O botão "Zerar respostas" não apaga os memes já liberados.
Robustez

Questões de simulado (data-sim) não têm meme.
Ao adicionar memes novos, acrescente ao array sem quebrar os já sorteados.
Teste no navegador: o slot trancado anima a cada clique, gabaritar abre o modal, recarregar a página mantém o meme liberado e não há erros no console.

---

# L. Padrão oficial do site para matéria nova (checklist obrigatório)

Todo master novo (de qualquer período, seja do Vinícius ou do Matheus) nasce integrado ao site e segue este padrão completo (modelo principal: **Microbiologia**, somado às ferramentas globais de `_tema/`). O `conferir.py` e o `auditar.py` validam estes itens; nunca dê um master por pronto com pendência sem listar o que falta.

## L.1 Registro, tema e navegação
- **Hub (`index.html`)**: registrar a matéria em `SUBJECTS` (com `name`, `href`, `desc`, `tags` e `periodo` quando for período diferente do 4º, para o `gerar_busca.py` gerar `p<N>.json` isolado).
- **Tema de vidro e Liquid glass**: rodar `python publicar.py --local` (injeta todos os scripts do `_tema/` com `?v=...` e otimiza imagens para `_img/` em WebP) e criar a **pele do master no `_tema/vidro.css`** (cor em `--vg-acc` + barra lateral e barra do celular com `backdrop-filter`).
- **Base visual**: o bloco do tema precisa ter `_tema/base.css`, `_tema/tema-inicial.js` e `_tema/icones.js` (o `publicar.py` põe; item "Base visual" do `conferir.py`). Script novo do tema usa as variáveis `--vb-*` (os masters têm `--ink`/`--surface` próprios) e `VGIcone`, nunca emoji de interface (`_testes/sem-emoji.test.js`).
- **Estrutura base**: conteúdo dentro de `<main>` (ou `#main`, `#view`, `.main`), botão de tema claro/escuro (`data-act="theme"`, `id="btnTheme"` ou `.themebtn`), botão de tela cheia, crédito "by Vinícius Cabral e Matheus Tavares" (exceto autoria própria registrada em `CREDITOS`/`DISPENSA`).
- **Primeira visita e Sidebar Padrão Oficial**: se `window.VIDRO_NOVO` for verdadeiro, abrir a **página de boas-vindas** com todos os grupos da sidebar fechados; painel **🎯 Foco de estudo** sempre abre fechado no topo. Abaixo das **Aulas** (agrupadas em blocos recolhíveis Parcial / Somativa / Pós-somativa), toda disciplina teórica (de todos os períodos; exceção permanente: DIC e TH) exibe os **2 blocos fixos padronizados** gerenciados pelo `_tema/segmentos.js`:
  - **Treinar**: `📝 Provas anteriores` (somativas reconstruídas, somativas na íntegra e parciais na íntegra, no menu de cartões do `_tema/simulado.js`), `⏱️ Simulados` (simulados autorais + Monte seu simulado), `🃏 Flashcards` e `🎮 Arena` (obrigatória em toda aula; quando a matéria tem uma Arena por aula, o botão abre o seletor de aulas para escolher qual jogar).
  - **Revisar**: `⚡ Revisão em 1 hora`, `🔥 O que mais cai · Raio-X`, `🎯 Meus pontos frágeis` (painel global do `_tema/verificar.js`) e `📝 Minha revisão`.
  - *(Matérias com prova prática mantêm o bloco extra `🔬 Provas práticas` no final, como na Patologia.)*
- **Adaptadores (quando necessário)**: incluir adaptador da nova chave em `_tema/foco.js` (`AD`), `_tema/abas.js` (`AD`), `_tema/siglas.js` (`MAT`/`QUESTAO`, se houver sigla específica ou classe nova de questão) e `elos.py`/`_tema/elos.js` (para matérias clínicas/Preventiva). Em `_tema/flashcards.js` e `_tema/retafinal.js`, matérias novas no padrão Microbiologia ou Caderno já são detectadas automaticamente.

## L.2 Conteúdo, imagens, questões e provas
- **Slides e imagens (seção B.1)**: nunca foto do slide inteiro; recortar só a figura e reescrever o texto/tabelas em HTML. Colocar **fonte confirmada** na legenda (`<figcaption>`); **imagens sem origem identificada ficam sem linha de fonte** (nunca inventar). Fechar cada aula com seção/página **Referências** contendo só as fontes confirmadas.
- **Provas e origem (seções E e F)**: espelho completo (padrão S83+) = cópia na íntegra (`📝 Das provas`); só justificativa = questão reconstruída (`📝 Questão de prova · reconstruída da justificativa`, nunca foto de justificativa e nunca vazar letra certa antes da resposta); autorais recolhidas (`✍️ Autoral`). Capítulo sem prova mostra o aviso "nunca caiu" antes das autorais.
- **Sem repetição e com grifo no texto**: cada questão de prova aparece uma vez no segmento ("também caiu em ..."), e todo segmento com questão de prova tem `<mark>` de frequência no conteúdo cobrado.
- **Qualidade e estrutura das questões (seções E e I.2)**: seguir o padrão psicométrico do PDF (*Instruções Padrão para Criação de Simulados Interativos*: Fase 0 de estilo, 4 alternativas A–D, **controle anti-padrão absoluto** de comprimento/estilo/gabarito, formatos variados) + **correção alternativa por alternativa** (`_tema/correcao.js`, campos `porque` e `trecho`). Todo segmento teórico (exceto **DIC** e **TH** em todos os períodos) deve contar com **`Das provas` + `3 Fáceis` + `5 Médias` + `2 Difíceis` + `1 Aberta`** (autoavaliação `Acertei`/`Errei` contando para o meme) + **2–3 habilidades com micro-questão aberta direta** por questão (`_tema/questoes/<chave>.json` e `_tema/habilidades/<chave>.json`). Em provas práticas (Patologia Prática 1 e 2), as questões ficam sempre abertas inline.
- **Siglas com balão**: conferir siglas novas da matéria em `_tema/siglas.js` (nunca em caixas de questão).

## L.3 Ferramentas de estudo obrigatórias no padrão
- **🎯 Verificação de aprendizado (`_tema/verificar.js` + `_tema/questoes/<chave>.json` + `_tema/habilidades/<chave>.json`)**: obrigatório em toda matéria teórica/clínica nova (exceção permanente: **DIC** e **TH** em todos os períodos; **práticas** como Patologia Prática 1 e 2 mantêm questões sempre abertas inline). Substitui a lista longa no fim do segmento pelo botão **Verificar aprendizado** → overlay 1-por-vez com anti-missclick (PC: 2 cliques/teclado; touch: botão Confirmar), abas `Das provas · Fácil (3) · Médio (5) · Difícil (2) · Aberta (1)`, checklist de habilidades (`Sim / Incerteza / Desatenção / Não`), rodada de micro-questões abertas de conceito e painel **"Meus pontos frágeis"**.
- **🃏 Flashcards por aula (`_tema/flash/<chave>.txt`)**: fazem parte do padrão, mas **são feitos depois, só quando o aluno pedir** (decisão de 12/2026). Na criação da aula, não gere o baralho; apenas avise que os flashcards faltam (o `conferir.py` vai acusar, e está certo). Exceções práticas entram em `DISPENSA` no `conferir.py`. Formato do arquivo:
  - cabeçalho `@titulo ...` e `@sub ...`;
  - blocos por aula `# <id-da-aula> | <título da aula>` (usando o mesmo id da aula no master, ex.: `a1`, `a2`, `aula1`);
  - cartas `Frente :: Verso :: Frequência` (ex.: `Caiu em 3 somativas`), com suporte a **Cloze** (`{{c1::termo}}`, `{{c1::termo::dica}}`; o antigo `{{lacuna}}` continua valendo), negrito/itálico/código e imagens `![legenda](caminho)`. **Como escrever cada carta: seção L.3.1.**
  - O `_tema/flashcards.js` v3 liga automaticamente: repetição espaçada (SRS), faixa contextual dentro de cada aula ("🃏 Flashcards desta aula" + "+ Adicionar à lista da disciplina", desbloqueio progressivo sem spoiler + opção "Liberar todos"), botão no Foco de estudo, item "🃏 Flashcards" em Reta final / Revisão final da sidebar e atalho nos Ajustes do Modo Foco.
- **🎮 Pratique o raciocínio (`_tema/praticar.js` v2)**: 3 a 6 widgets por aula em `window.VG_PRATICAR` (`plantao`, `ordem`, `classifique`, `escore`, `preveja`, `associar`, `hotspot`).
- **⏱️ Simulados (`_tema/simulado.js`)**: usar `VGSim.lista` com "Provas anteriores" + "Simulados"; o motor já adiciona **🎲 Monte seu simulado**, **riscar alternativas**, botão **🧪 Valores**, **filtros na correção**, **Refazer só as erradas**, autoavaliação dissertativa e **Copiar histórico acumulado**.
- **🔥 Modo Reta Final (`_tema/retafinal.js`)**: cronograma reverso automático até a data da prova priorizando o que mais cai (acessível pelo Foco de estudo e Modo Foco).
- **🧪 Valores de Referência (`_tema/valores.js`, `Alt+V`)**: gaveta rápida de exames disponível na matéria e nos simulados.
- **🔍 Busca instantânea isolada por período (`gerar_busca.py`)**: índices estáticos `_tema/busca/<chave>.json` (Modo Foco `Ctrl+K`) e `_tema/busca/p<N>.json` (Hub `Ctrl+K`), gerados automaticamente pelo `publicar.py`.
- **🖍️ Grifos e anotações v2 (`_tema/notas.js`)**: 3 cores pessoais (Rosa = Importante, Lilás = Dúvida/Revisar, Azul = Decorar/Fórmula) + exportar notas em Markdown.
- **🥷 Modo Foco (`_tema/abas.js`)**: obrigatório em toda matéria teórica/clínica nova desde a criação (registrar a chave em `AD` no `_tema/abas.js`, usando `caderno` para masters em JSON). Já traz abas limpas (Aulas, Arena, Mais cai, Simulados, Notas, Buscar `Ctrl+K`) e o painel de Ajustes com Foco de estudo, 🔥 Reta Final, 🎯 Meus pontos frágeis, 🃏 Flashcards, 🧪 Valores, **📊 Meu rendimento** e 🍅 Pomodoro.
- **📊 Meu rendimento (`_tema/concentracao.js`)** + **🍅 Pomodoro (`_tema/pomodoro.js`)** + **Editor ao vivo (`_tema/editor.js` + `mesclar_edicoes.py`)**: incluídos automaticamente pelo `publicar.py` (com Meu rendimento disponível também nos Ajustes do 🥷 Modo Foco).
- **Seções finais e recompensas**: cada aula fecha com quiz, **"⭐ O que mais é cobrado"** (seguindo o modo do Foco de estudo) e Arena; o master fecha com **Revisão final** (revisão em 1 hora com esquemas, tabelas e fluxogramas), **O que vai cair / Raio-X**, **Simulados**, **Flashcards** e **Minha revisão**; memes em `<pasta>/_img/memes.json` (~60).

## L.3.1 Flashcards: regra de criação (informação mínima, padrão Wozniak)

Vale para quem faz à mão, para o Claude e para outro modelo (prompt pronto em `flashcards-PROMPT.md`, nesta pasta). O modelo de estilo é o baralho de Fisiologia renal e endócrina feito à mão: frente curta e direta, verso telegráfico. Baralho fora do padrão é refeito; o `auditar.py` aponta as cartas que precisam.

**Fonte.** O master (texto da aula) e as questões de prova da matéria. O que o master marca como extra (classe `extra`/`note-extra`, parágrafo "📌 EXTRA", rótulo "EXTRA" ou "Extra — não está no PDF") só vira carta no **trecho grifado** (caiu na prova), com a frequência do grifo; o resto do extra não entra, nem no verso, nem como base de algo cobrado. **Foto na frente nunca traz a resposta escrita nela** (rótulo gravado no slide, seta com nome, legenda dentro da imagem, figura-pista como o anel do "anel de sinete"): tampe o rótulo numa cópia da foto (`_img/<hash>.webp` nova; a original pode ir no verso) ou não use a foto na frente. Se a aula se contradiz, vale o texto grifado (sem grifo, o texto principal, não o resumo). Nada de fora: se não está no master nem na prova, não vira carta (nem número, unidade ou exemplo). Português do Brasil, com os termos da aula. A prioridade sai do que mais cai: comece pelos segmentos com grifo de frequência mais alto e dê mais cartas a eles, cada uma testando um ângulo diferente (definição, mecanismo, clínica, diferença do vizinho), nunca o mesmo fato repetido.

**Frequência pelo grifo, nunca estimada.** O 3º campo vem do grifo de frequência que cobre o fato da carta: `<mark class="f3" data-refs="S79:25,S80:16,P81:3">` (ou `class="fq fq3"`). Cada item de `data-refs` é uma prova (`S` = somativa, `P` = parcial, sem letra = prova; depois do `:` ou do `.` vem a questão). Conte as provas diferentes (duas questões da mesma prova contam uma vez): "Caiu em 2 somativas", "Caiu em 3 provas (2 parciais + 1 somativa)". Nas matérias em caderno (Preventiva, Humanização, Laboratorial, Técnicas), a frequência fica no JSON de cada segmento, `"refs":["p80-11","s83-30"]` (`p` = parcial, `s` = somativa, depois do `-` vem a questão), e na página vira `<mark class="exam3" data-refs="…">`: o `refs` do segmento vale para as cartas dos pontos que o segmento destaca (`keys`, `trap`), não para cada frase dele. Vale o grifo cujo texto marcado contém a **resposta** da carta ou o assunto que ela pergunta, em qualquer segmento da aula (grifo só perto, no parágrafo ao lado ou no título, não vale); resposta que junta dois grifos soma as provas diferentes dos dois. Questão desconhecida ou aberta (`82:?`, `81:aberta1`) conta a prova do mesmo jeito; o tipo (parcial, somativa) sai só da letra. Carta de imagem herda o grifo do fato que a imagem mostra. Fato sem grifo, ou matéria sem nenhuma referência de prova legível, fica sem frequência. Na dúvida, sem frequência: a menos é melhor que errada. Para outro modelo, use o `flashcards-PROMPT.md`: uma aula por pedido, com o id da aula informado e o **HTML** dela, que guarda os grifos (o texto copiado da tela perde).

**Uma ideia por carta.** Cada carta testa um conceito, uma relação causa→efeito, um critério, um número ou uma exceção. Um conjunto fechado (critérios, clínica, tríade, perfil de exames) conta como uma ideia: vai numa carta só, com o (N). A frente tem contexto para fazer sentido sozinha (sem "e no caso anterior?"). Corte enchimento.

**Uma pergunta por frente.** "Como funcionam os diuréticos de alça e quais são eles?" são duas cartas: a pessoa acerta uma metade, erra a outra e não sabe o que marcar. Pedir duas coisas só vale no rótulo curto ("Mácula densa: função e localização") quando cada uma cabe numa linha.

**Uma resposta certa.** A frente aponta para uma resposta só, que quem estudou dá sem hesitar. "Função renal na glicemia" ou "Qual a função geral do eixo somatotrófico?" aceitam meia dúzia de respostas: diga o recorte ("Qual o papel do rim na glicemia no jejum prolongado?"). Se a carta pede "o principal", o verso dá esse um e, se precisar, os outros depois.

**Pergunta e resposta: pode perguntar de tudo; o limite é o verso.** Definir, descrever, comparar, listar, explicar o mecanismo, pedir a clínica ou a conduta: tudo vale, desde que a resposta caiba numa olhada. Formatos que funcionam:
- **Pergunta direta:** "Qual transportador leva iodeto da célula folicular para o coloide?" → "Pendrina."
- **Por quê:** "Por que a hipocalcemia causa tetania?" → uma frase de mecanismo.
- **Como funciona:** "Como as sulfonilureias estimulam a insulina?" → "Fecham canais de K⁺ sensíveis ao ATP e despolarizam a célula beta."
- **Rótulo + o que se pede:** "Mácula densa: função e localização" → duas linhas. A frente diz o que se quer (função, clínica, mecanismo, origem, efeito); prefira "Leptina: origem e efeito" a só "Leptina".
- **Diferença entre dois:** "Qual a diferença entre gigantismo e acromegalia?" → uma linha para cada. Vale também para pares que se confundem (Lambert-Eaton × miastenia): o verso traz só o traço que separa os dois.
- **Lista / clínica:** "Clínica da hipocalcemia (6)" → itens curtos separados por vírgula.
- **Perfil de exames:** "Hiperparatireoidismo secundário: Ca, PTH e fosfato" → "Ca ↓ ou normal\nPTH ↑\nFosfato ↑", uma linha por exame.
- **Par em cartas espelho:** "Pulsos rápidos de GnRH favorecem qual gonadotrofina?" e "Pulsos lentos de GnRH favorecem qual gonadotrofina?": cada carta pergunta um lado, e nenhuma mostra a resposta da outra.
- **Mini-caso:** quando o tema cai como caso, a frente traz uma linha clínica ("Fumante, sibilo fixo e localizado → em que pensar?"), no jeito da prova.

**Quantidade entre parênteses:** quando a carta pede critérios, sintomas, sinais, achados, componentes ou qualquer conjunto, a frente diz quantos são entre parênteses, para quem estuda saber quando a resposta está completa: "Critérios maiores de Jones para a febre reumática (5)", "O que estimula a secreção de GH? (8)", "Tríade de Beck (3)". Pode ser título ou pergunta.

**Estilo do verso:**
- **Resposta primeiro**, telegráfica: fragmentos valem, sem "É importante lembrar que…".
- **Até 4 linhas e ~200 caracteres.** Uma linha por ideia; use →, ↑, ↓ e `\n` para quebrar.
- **Lista:** itens de 1 a 4 palavras, separados por vírgula. Item que precisa de explicação vira carta própria. Mais de ~8 itens: divida em subgrupos, cada um com o seu número ("O que estimula GH" e "O que inibe GH").
- O porquê curto, quando ajuda, vai no fim: `\n*Por quê: …*`. Mnemônico ou exemplo clínico da aula também cabem ali, em itálico, quando ajudam a fixar.
- **Número com unidade e referência:** "Ureia > 50 mg/dL", "TFG < 60 mL/min/1,73 m² por > 3 meses". Número solto não serve na prova. A unidade é a que a aula dá; não invente.
- **Negrito só no termo-chave**, no máximo 2 por carta. Negrito em tudo não destaca nada.
- **Nome técnico e sigla conferidos:** um erro numa carta faz a turma decorar errado ("SGLT-2", não "SGTL-2"; "hipotálamo", não "tálamo"). Revise a grafia antes de publicar.

**Evite** (não é proibido, mas rende pouco):
- **Frente sem limite:** "Fale sobre…", "Explique tudo sobre…", "Resuma…" viram redação. Diga o que se quer.
- **Sim/Não seco:** "O consumo de O₂ renal depende do sódio reabsorvido? → Sim" se acerta no chute. Pergunte o efeito ("aumenta ou diminui?", "qual a relação?") ou ponha o porquê no verso.
- **O mesmo fato em duas cartas** com respostas diferentes ("Doença de Addison" → hipoaldosteronismo; "Doença de Addison é o quê?" → insuficiência adrenal primária): junte numa carta só, com a resposta completa.
- **Tabela de comparação grande:** vai para a Revisão em 1 hora, não para o baralho.
- **Negação na frente:** "Qual NÃO é…", "…exceto" treinam reconhecer o errado, não lembrar o certo. Pergunte o certo.
- **Sigla incomum sem explicação:** o flashcard não tem o balão das siglas. Sigla que não é do dia a dia vai por extenso na frente ("síndrome de secreção inapropriada do ADH (SIADH)"); TSH, ECG e PA não precisam.

**Cartas parecidas (interferência).** É onde mais se erra: zonas da adrenal, tipos de diurético, células da adeno-hipófise, hepatites. Frentes iguais que mudam uma palavra estão certas ("Zona glomerulosa secreta o quê?", "Zona fasciculada secreta o quê?"): cada uma tem uma resposta só. O que evita a troca na prova:
- **um mnemônico no verso que amarra o grupo**, repetido nas cartas dele ("*Sal, Açúcar, Sexo: quanto mais fundo, mais doce*" para glomerulosa → aldosterona, fasciculada → cortisol, reticular → androgênios);
- **uma carta que separa o grupo** pelo traço que confunde, além das cartas de cada um ("Diuréticos: quais poupam potássio e quais espoliam?");
- a frente de uma carta nunca traz a resposta de outra do mesmo grupo.

**Carta que todo mundo erra se reescreve.** Se uma carta volta errada de novo e de novo (o motor marca como sanguessuga), o defeito costuma ser da carta: pede duas coisas, a frente é vaga ou briga com outra parecida. Divida, dê o recorte ou acrescente a pista; não repita igual.

**Cloze** para número, prazo, dose, critério, classificação e termo técnico dentro de uma regra, e para sequência de mecanismo, onde ele rende mais que a pergunta: "Na célula beta, a glicose entra pelo {{c1::GLUT2}}, gera ATP, que fecha o canal de {{c2::K⁺ sensível ao ATP}}; a célula despolariza, abre o canal de {{c3::Ca²⁺}} e libera insulina." Misture os dois formatos na mesma aula; a pergunta continua sendo a base.
- Sintaxe `{{c1::termo}}` ou `{{c1::termo::dica}}` (sem espaço em volta do `::` de dentro). A dica aparece no lugar da lacuna: use quando a lacuna for ambígua (`{{c1::0,01 mg/kg::dose}}`, `{{c1::zona 3::região do lóbulo}}`).
- **Até 3 lacunas por frase.** Lacunas independentes recebem números diferentes (`c1`, `c2`, `c3`): cada uma vira uma carta irmã, com as outras à mostra como contexto. Lacunas que formam uma cadeia (passos de um mecanismo, sequência) podem ter o **mesmo número** e somem juntas, no máximo 3.
- **O que fica à mostra não pode entregar a lacuna.** Em par de opostos ou simétrico (ácido × base, alcalino × ácido, Gs × Gi, sobe × desce, potência × eficácia, hiper × hipo), esconda **os dois lados com o mesmo número**: "Ácido fraco se acumula no lado mais {{c1::alcalino}}; base fraca, no lado mais {{c1::ácido}}." Com um lado visível, o outro sai por eliminação, e a carta não testa nada. Antes de fechar a carta, leia a frente como quem não sabe a matéria: se dá para acertar pelo resto da frase, esconda mais ou reescreva.
- **Nada de lacuna falsa** (`____`, `…`, `[ ]` escritos à mão): use `{{c1::…}}`, para o verso mostrar a frase inteira com a resposta no lugar.
- **Cloze não leva pergunta.** Frase com lacuna é afirmação; se a carta precisa perguntar algo ("Cite 2 exceções", "o que pensar?"), ela vira pergunta e resposta, ou duas cartas. Nunca esconda o termo que a própria carta pergunta ("O que é {{divulsão}}?" vira "O que é [ … ]?").
- Não esconda o que a gramática entrega nem palavra óbvia. Frase curta: Cloze em parágrafo vira memória da forma da frase.
- O 2º campo do Cloze é a nota de apoio (o porquê, um exemplo do master); o 3º, a frequência.

**Ida e volta** (agente↔doença, droga↔efeito) só quando os dois sentidos caem na prova.

**Cartas com imagem: sempre bem-vindas.** Lâmina, peça, RX, TC, USG, ECG, foto clínica: em matéria que cobra reconhecimento visual (Patologia, Imagem, Semiologia, Microbiologia), toda imagem que pode cair na prova merece carta. Dois jeitos, e os dois valem:
- **Imagem na frente, o que ela mostra no verso:** a frente traz a imagem e **um comando curto que diz o que se quer**: "Diagnóstico?", "Tempo de evolução do infarto?", "O que cada seta indica?", "Qual placa tem mais chance de romper?", "Lâmina (HE): qual o achado?". Imagem sozinha, sem comando, deixa a pessoa sem saber se respondia o órgão, a doença ou o achado. O verso dá a resposta primeiro e, embaixo, **o achado da imagem que leva a ela** ("12–24 h\nPalidez demarcada, necrose de coagulação nítida"), porque é esse achado que a prova pede para reconhecer.
- **Texto na frente, imagem no verso:** "Estria lipídica: aspecto macroscópico" → "Faixas branco-amareladas na íntima" + a foto. Serve para quem ainda não viu a imagem; a carta acima, para quem precisa reconhecê-la.

Cuidados:
- **A frente não entrega a resposta.** No `![legenda](_img/…)` a legenda aparece embaixo da imagem: na frente, ela fica vazia ou só com a fonte; o diagnóstico vai no verso. Recorte da imagem os rótulos e textos do livro ("Fig. 12-3 · placa de ateroma") que dizem o que ela é.
- **O que a imagem mostra vem do texto, não do palpite:** a resposta e o achado do verso saem da legenda, do `alt` ou do parágrafo que cita a imagem (ou de quem olhou a imagem, na carta feita à mão). Modelo que não vê a imagem não deduz pelo nome do arquivo; imagem sem texto que diga o que é fica sem carta e vai num aviso `//` para revisão.
- **Seta ou letra só quando a pergunta usa:** setas e letras (A, B) na imagem viram o comando ("O que a seta superior indica?", "Qual vaso, A ou B, é mais obstrutivo?").
- **Verso não é foto de texto:** imagem de tabela, slide ou lista no lugar da resposta ("Manifestações maiores da FR (5)" → foto da tabela) não se lê no celular nem entra na busca. Escreva a resposta; a imagem fica só se mostrar algo que o texto não mostra.
- **Esquema didático vai no verso:** fluxograma, desenho ou gráfico ilustra a resposta; a frente com imagem é para o que se reconhece na prova (lâmina, peça, exame). Figura com painéis A, B, C serve a uma carta por painel.
- **Uma imagem, uma pergunta.** Várias imagens na mesma carta só quando mostram o mesmo achado em exemplos diferentes (três vegetações de endocardite).
- **Série de imagens parecidas é grupo de cartas parecidas:** as fases do infarto, os tipos de placa e as formas da cardiopatia chagásica pedem o mnemônico e a carta que separa (ver "Cartas parecidas").
- **Coloração e aumento** no comando quando mudam a leitura ("HE, 400×", "Tricrômico de Masson").
- **Imagem nítida no celular:** recorte no achado, sem margem inútil. As imagens vêm do master ou de livro/atlas, com origem confirmada (seção B.1); a fonte vai no verso.
- **Caminho:** sempre a partir da pasta da matéria: `![](_img/nome-do-arquivo.webp)`. Nas aulas de Patologia o `<img>` usa `../_img/…`: na carta, tire o `../` (senão a imagem não aparece). Nome de arquivo sem espaço e sem parênteses. A imagem vai na mesma linha da carta; para quebrar, `\n`. Imagem nova (que não está na aula) vai para o `_img/` da matéria, de preferência em WebP.
- **Carta que já existe ganha a imagem no verso:** mudar a frente zera o progresso de quem já estuda aquela carta (o motor reconhece a carta pela frente). Vale para qualquer ajuste: corrigir o verso não custa nada; mexer na frente, só quando ela estiver errada.

**Conferência antes de fechar a carta** (para quem faz à mão e para o modelo):
1. A frente pede uma coisa só, com uma resposta certa?
2. Dá para acertar sem ter estudado, pelo resto da frase ou por eliminação? Se sim, esconda mais ou reescreva.
3. O verso começa pela resposta e cabe em 4 linhas?
4. Lista tem o (N) na frente?
5. Nome, sigla, número e unidade estão certos?
6. Há cartas parecidas? O grupo tem mnemônico e uma carta que separa?
7. O fato tem grifo de frequência? Então a frequência, contada pelo `data-refs` do grifo que contém a resposta (ou pelo `"refs"` do segmento, nos cadernos), está no 3º campo; sem grifo, sem frequência.
8. A carta está numa linha só, com ` :: ` só entre os campos?
9. Carta com imagem: a frente tem um comando, nada nela (legenda, rótulo do livro) entrega a resposta, e a resposta é o que a aula diz da imagem?

**Formato no arquivo** (nunca tabela Markdown):
```
Por que a VPP23 funciona mal em < 2 anos? :: Polissacarídeo puro gera resposta **T-independente**: só IgM, sem memória. :: Caiu em 2 somativas
Mácula densa: função e localização :: Detecta o NaCl que chega ao túbulo.\nFim do ramo ascendente espesso / início do túbulo distal.
Hiperparatireoidismo secundário: Ca, PTH e fosfato :: Ca ↓ ou normal\nPTH ↑\nFosfato ↑
Critérios maiores de Jones para a febre reumática (5) :: **Cardite**, **poliartrite**, **coreia de Sydenham**, **eritema marginado** e **nódulos subcutâneos**.\n*Mnemônico: J♥NES (J = articulações, ♥ = cardite, N = nódulos, E = eritema, S = Sydenham).* :: Caiu em 2 somativas
Na anafilaxia pós-vacina, a dose de adrenalina IM é {{c1::0,01 mg/kg::dose}}, aplicada no {{c2::vasto lateral da coxa::músculo}}. :: Máximo de 0,3 mg na criança. :: Caiu em 1 parcial
Na febre reumática, a {{c1::proteína M}} do {{c1::S. pyogenes}} gera anticorpos que reagem com a {{c1::miosina cardíaca}} (mimetismo molecular). :: Só após faringite, nunca impetigo.
```

**Tamanho:** frente até ~160 caracteres; verso até 4 linhas e ~200 caracteres. **Quantidade:** o baralho é o que mais cai, não a aula inteira: **de 20 a 30 cartas por aula** (até 35 em aula muito densa), como no baralho feito à mão de Patologia cardiovascular (~32 por aula). **Fotos de reconhecimento ficam fora do teto:** toda lâmina, peça ou exame real com legenda vira carta com a foto na frente, além das 20 a 30 (esquema didático conta no teto e vai no verso). Um fato, uma carta: se tem foto, a carta é a da foto, na frente, e não se repete em texto; segunda carta do mesmo grifo só para outra coisa (mecanismo, diferença do vizinho). Primeiro o que tem grifo, do mais alto ao mais baixo; sem grifo, no máximo 1 carta de texto em cada 4 (base indispensável ou pegadinha do "O que mais cai"). Passou do teto, corte as sem grifo e depois as segundas cartas. A frequência (`Caiu em N somativas/parciais`) entra sempre que o tema da carta caiu (matéria sem provas no acervo fica sem ela).

## L.4 Validação antes de dar por pronto
1. `python publicar.py --local` — aplica tema, otimiza imagens, gera índices de busca.
2. `python conferir.py` — **0 pendências** além dos flashcards adiados (se algum item não se aplica, registrar em `DISPENSA` com motivo).
3. `python auditar_verificacao.py` — **0 erros e 0 avisos** em `_tema/questoes/` e `_tema/habilidades/`.
4. `python auditar.py --detalhes` (ou `python conferir.py --auditar --detalhes`) — conferir 0 imagens quebradas, legendas/fontes, 0 alternativas desequilibradas em questões nossas, cobertura de `VG_PORQUE` e flashcards, 0 edições órfãs.
5. Testar no navegador (desktop + celular, claro + escuro): abertura das aulas, Sidebar Padrão (`Treinar` + `Revisar`), overlay de Verificação de aprendizado (sem resetar scroll ao tocar na alternativa), faixa de flashcards da aula, Modo Reta Final, Valores (`Alt+V`), Simulado / Monte seu simulado, Modo Foco (`Ctrl+K`) e ausência de laço contínuo em `MutationObserver`.

## L.5 Padronização direta ao adicionar uma aula nova a um master existente
Sempre que uma matéria existente receber **mais uma aula** (em qualquer período), o padrão completo já entra **junto no mesmo trabalho** — nunca entregue a aula "só com texto":
1. **Conteúdo e visual**: segmentos didáticos com `<mark>` de frequência nas questões de prova, figuras recortadas com fonte confirmada (nunca foto de slide inteiro), Referências, 3–6 widgets do `_tema/praticar.js`, quiz, **"⭐ O que mais é cobrado"** e **Arena**.
2. **Layout novo de questões (`_tema/verificar.js`)**: para cada segmento novo, gerar no mesmo passo `_tema/questoes/<chave>.json` (`3 Fáceis + 5 Médias + 2 Difíceis + 1 Aberta`, com `com`, `porque`, `trecho` e `2–3 habilidades` concretas + micro-abertas) e atualizar `_tema/habilidades/<chave>.json` para todas as questões de prova da aula. Siga o passo 4.1.
3. **Flashcards da aula**: ficam para depois, só quando o aluno pedir (seção L.3). Avise que faltam.
4. **Sidebar, busca e revisão**: atualizar **Revisão em 1 hora** e **O que mais cai · Raio-X** com os pontos da nova aula; a **Sidebar Padrão** (`Treinar` + `Revisar`) e os índices de busca (`p<N>.json`) se atualizam automaticamente ao rodar `python publicar.py --local`.
5. **Validação obrigatória**: rodar `python conferir.py` e `python auditar_verificacao.py` (0 erros) antes de concluir.
