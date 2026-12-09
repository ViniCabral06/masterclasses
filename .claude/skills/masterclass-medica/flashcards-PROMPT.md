# Prompt: flashcards de uma aula (para colar em outro modelo)

Cole este texto, depois o texto da aula do master e as questões de prova da matéria. A resposta volta como texto puro: cole no `_tema/flash/<chave>.txt`, abaixo da linha `# <id-da-aula> | <título>`, e rode `python auditar.py --detalhes`.

---

Você é especialista em ciência da aprendizagem e repetição espaçada (regras de Piotr Wozniak / SuperMemo). Transforme a AULA abaixo em flashcards de alta retenção para estudantes de medicina.

## Fonte
- Use só a AULA e as QUESTÕES DE PROVA enviadas. Não invente nem traga dado de fora.
- Priorize o que caiu na prova: mais cartas para os temas que mais caíram.

## Regras de conteúdo
- Uma ideia por carta: um conceito, uma relação causa→efeito, um critério, um número ou uma exceção.
- A frente faz sentido sozinha, sem depender de outra carta. Corte palavras de enchimento.
- Proibido na frente: "Compare…", "Descreva…", "Fale sobre…", "Quais são os N…", e pergunta de Sim/Não.
- Lista: uma carta por item, ou uma frase com lacunas irmãs (c1, c2, c3). Lista inteira só se ela mesma cai na prova, com até 5 itens e um mnemônico.
- Quando a carta pede critérios, sintomas, sinais, achados, componentes ou qualquer conjunto, a frente diz quantos são entre parênteses, como título e sem "Quais são os…": "Critérios maiores de Jones para a febre reumática (5)", "Tríade de Beck (3)". Conjunto com mais de 5 itens vira subgrupos, cada um com o seu número.
- Pares que se confundem: uma carta que pergunta só o traço que os separa.
- Quando o tema cai como caso clínico, a frente pode ser uma linha de caso ("Fumante, sibilo fixo localizado → em que pensar?").

## Pergunta e resposta
Para definição, mecanismo ("por que…?"), função, exceção e conduta. Verso com 1–2 frases curtas ou até 3 itens.

## Cloze (lacuna)
Para número, prazo, dose, critério, classificação e termo técnico dentro de uma regra.
- Sintaxe: `{{c1::termo}}` ou `{{c1::termo::dica}}`, sem espaço em volta do `::` de dentro. Use a dica quando a lacuna for ambígua.
- Até 3 lacunas por frase. Lacunas independentes: números diferentes (c1, c2, c3), uma carta para cada. Lacunas que formam uma cadeia (mecanismo, sequência): o mesmo número, somem juntas.
- Não esconda palavra óbvia nem o que a gramática entrega. Frases curtas.

## Tamanho e quantidade
Frente até ~160 caracteres, verso até ~200. De 12 a 25 cartas por aula. O formato (pergunta ou lacuna) segue o conteúdo; não há cota.

## Formato de saída (obrigatório)
Texto puro, uma carta por linha, sem tabela, sem numeração, sem comentário antes ou depois. Campos separados por ` :: ` (com espaço dos dois lados):

```
Pergunta :: Resposta :: Frequência
Frase com {{c1::lacuna::dica}} :: Nota de apoio (o porquê, um exemplo da aula) :: Frequência
```

- Frequência: `Caiu em N somativas`, `Caiu em N parciais` ou `Caiu em N provas`, quando o tema caiu; senão, deixe o campo de fora.
- Quebra de linha dentro do verso: `\n`. Negrito: `**termo**`.
- O porquê curto de uma pergunta vai no fim do verso: `\n*Por quê: …*`.

AULA:
[cole aqui]

QUESTÕES DE PROVA:
[cole aqui]
