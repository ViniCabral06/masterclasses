# Masterclasses de Medicina

Site de estudo para medicina. Cada matéria tem uma masterclass: um HTML interativo com aulas em segmentos, questões de provas anteriores, simulados, flashcards e revisão para a prova.

Feito por **Matheus Tavares e Vinícius Cabral**.

- Site: https://vinicabral06.github.io/masterclasses/
- O site está mudando para a Cloudflare (site privado, com conta de aluno e acesso por período). Até a virada, o endereço acima continua valendo.

## Matérias

| Período | Matéria |
|---|---|
| 4º | Farmacologia |
| 4º | Humanização |
| 4º | Medicina Preventiva |
| 4º | Microbiologia |
| 4º | Patologia Médica I |
| 4º | Propedêutica de Imagem |
| 4º | Propedêutica Laboratorial |
| 4º | Português Aplicado à Saúde II |
| 4º | Semiologia Médica I |
| 4º | DIC IV · Integração Curricular (feito pelo Thiaginho) |
| 4º | Treinamento de Habilidades IV (OSCE) |
| 5º | Técnicas Operatórias |

## O que tem em cada masterclass

- **Aulas em segmentos** numa barra lateral padrão (Aulas, Treinar, Revisar e Fontes), com o progresso salvo.
- **Questões de prova**: copiadas da prova ou reconstruídas da justificativa oficial, sempre com a origem marcada, e correção alternativa por alternativa.
- **Verificar aprendizado** ao fim de cada segmento: questões fácil, média, difícil e aberta, checklist de habilidades e um painel de pontos frágeis.
- **Simulados** com provas anteriores e "Monte seu simulado".
- **Flashcards** por aula, com repetição espaçada e lacunas (Cloze).
- **Foco de estudo**: grifo do que mais cai nas parciais e somativas.
- **Revisão em 1 hora**, **O que mais cai · Raio-X**, **Modo Reta Final** (cronograma até a prova) e **Valores de referência**.
- **Extras**: grifos e anotações pessoais, ligações entre matérias (🔗), busca, Modo Foco, Pomodoro, tema claro e escuro e visual de vidro (liquid glass).

## Como o projeto é organizado

| Caminho | O que é |
|---|---|
| `index.html` | Hub: períodos e matérias. |
| `<Matéria>/` | O master de cada matéria e a mídia dele (`_img/`, `audios/`, `aulas/`). |
| `_tema/` | Tema e ferramentas compartilhadas por todos os masters (scripts, CSS, questões, flashcards, índices de busca). |
| `servidor/` | Site privado na Cloudflare: Worker, banco D1, páginas de conta e admin, testes. |
| `Resumos/` | Resumões e colas em PDF. |
| `publicar.py` | Aplica o tema, otimiza as imagens, gera os índices e publica. |
| `conferir.py`, `auditar.py` | Conferem se cada master segue o padrão do site. |
| `referencias.py`, `elos.py`, `gerar_busca.py` | Geram as referências ABNT, as ligações entre matérias e a busca. |
| `CLAUDE.md`, `AGENTS.md`, `.claude/skills/` | Regras do projeto e skills para os assistentes de IA. |

## Começar (em cada computador)

1. Instale o [Git](https://git-scm.com) e o [Python](https://www.python.org) 3.10 ou mais novo.
2. Instale o Pillow:

   ```bash
   pip install pillow
   ```

3. Baixe o projeto:

   ```bash
   git clone https://github.com/ViniCabral06/masterclasses.git "Criação de masterclasses"
   ```

4. Para o site privado (opcional), instale o [Node](https://nodejs.org) e rode:

   ```bash
   cd servidor
   npm ci
   npx wrangler login
   ```

## Ver no computador

```bash
python publicar.py --local
python -m http.server 8765
```

Depois abra http://localhost:8765.

## Publicar

```bash
python publicar.py "o que mudou"
```

O script puxa as mudanças do outro, aplica o tema, tira as imagens de dentro dos HTMLs, faz o commit e envia ao GitHub. Se a Cloudflare estiver configurada no PC, também envia a mídia e faz o deploy. Não faça `git add` à mão: o que é site entra pelo script.

## Site de teste (branch `dev`)

O `main` é o site dos alunos. O branch `dev` publica num site de teste, com banco de contas próprio:

```bash
git switch dev
python publicar.py --teste "o que mudou"
```

Site de teste: https://masterclasses-teste.masterclasses-med.workers.dev/. Passo a passo no [`LEIAME.md`](LEIAME.md).

## Testes

```bash
node --test _testes/
cd servidor && npm test
```

## Mais detalhes

- [`LEIAME.md`](LEIAME.md): passo a passo de publicação e de masterclass nova.
- [`CLAUDE.md`](CLAUDE.md): todas as regras do projeto e o padrão que todo master segue.
