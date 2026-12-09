# Regras para o Codex (e qualquer outro agente) neste repositório

Este repositório é o site "Masterclasses de Medicina" (GitHub Pages publica o `main`).
Vinícius e Matheus mexem nele, cada um com o seu Claude Code, e também com o Codex.
Responda sempre em português (Brasil).

## Leia antes de qualquer tarefa
1. `CLAUDE.md`: regras oficiais do projeto. Valem para você igual valem para o Claude.
   Se algo aqui contradizer o CLAUDE.md, o CLAUDE.md ganha, e você avisa a diferença.
2. `.claude/skills/masterclass-medica/SKILL.md`: a skill que define o padrão das masterclasses
   (o Claude Code lê esse mesmo arquivo). É a ÚNICA cópia oficial da skill.
3. `.claude/skills/simulados-masterclass/SKILL.md` (e o `instrucoes.html` ao lado): o padrão de todo
   simulado, de qualquer matéria e período. Leia antes de criar ou mudar qualquer simulado.

## Skill compartilhada (sincronia automática)
- Existem duas skills, uma cópia de cada: `.claude/skills/masterclass-medica/SKILL.md` e
  `.claude/skills/simulados-masterclass/SKILL.md`. Claude e Codex leem os mesmos arquivos,
  então uma mudança feita por qualquer um vale para os dois depois do `git pull`.
- Não crie cópia da skill em outra pasta (`~/.codex/skills`, `.agents/skills` etc.). Cópia = versões divergentes.
- Mudou a skill? Diga o que mudou e publique com `python publicar.py "Skill: ..."`, só quando pedirem.
- Antes de usar a skill, rode `git pull --rebase --autostash` para pegar a versão mais nova.

## Ao começar
1. `git pull --rebase --autostash` antes de editar qualquer arquivo.
2. Conflito no pull: PARE e explique o que conflitou. Não resolva sozinho.
3. `git log -10 --stat`: se houver commit recente na mesma matéria ou arquivo (`_tema/`, `index.html`,
   HTML de um master, a skill), pergunte antes de continuar. Ninguém edita o mesmo master ao mesmo tempo.
4. Mexa só no que a tarefa pede. Nada de reformatar ou "limpar" outros arquivos.

## Rodando na nuvem (tarefa no GitHub)
- Nunca faça push direto no `main`. Use o ramo `codex/<descricao-curta>` e abra um Pull Request.
- Não faça merge do PR. Antes de abrir, `git fetch origin && git rebase origin/main`; conflito = descreva no PR.
- Na nuvem não há Cloudflare: o PR só chega ao site depois do merge **e** de um `publicar.py` num PC configurado.
  Diga isso no PR.

## Rodando no PC
- Publique só com `python publicar.py "mensagem"` e só quando pedirem. No Windows, se `python` não existir, use `py`
  (`py publicar.py "mensagem"`).
- Ver sem enviar: `python publicar.py --local` e `python -m http.server 8765`.

### Site de teste (branch `dev`)
`dev` publica no site de teste (https://masterclasses-teste.masterclasses-med.workers.dev/, banco D1 próprio) com
`py publicar.py --teste "mensagem"`; `main` é o site dos alunos. O `publicar.py` recusa `--teste` fora do `dev` e o
modo normal fora do `main`. Detalhes em "Site de teste" no CLAUDE.md.

### Publicar direto no site (Cloudflare)
O site de verdade é https://masterclasses.masterclasses-med.workers.dev/ (Worker da Cloudflare). O `publicar.py` envia
ao GitHub **e** faz o deploy na Cloudflare, na mesma chamada, quando o PC está configurado. Faça sempre assim:
1. Antes de publicar, confira se este PC publica na Cloudflare:
   `py -c "import nuvem; print(nuvem.pronto())"` (ou `python -c ...`).
   - `True`: siga. A publicação vai para o GitHub e para o site.
   - `False`: avise o usuário em uma linha ("este PC só publica no GitHub; a Cloudflare só recebe no próximo
     publicar de um PC configurado") e pergunte se publica mesmo assim. Para configurar o PC:
     `cd servidor && npm ci && npx wrangler login` (o login é a pessoa que faz, no navegador).
2. Publique com `py publicar.py "mensagem"`, **sem** `--sem-nuvem` (só use se o usuário pedir).
   Nunca publique com `git push` direto: o push sozinho não chega à Cloudflare.
3. Leia o fim da saída:
   - "Publicado!": deu certo nos dois.
   - Falha antes de "Enviando para o GitHub" (montar `_site_cf/` ou R2): nada foi enviado; diga o erro.
   - Falha em "Publicando o Worker na Cloudflare": o GitHub já está atualizado; rode `py publicar.py` de novo
     (sem mensagem nova) para repetir o deploy.
   - Comando demorado: rode em segundo plano e espere terminar; não rode dois `publicar.py` ao mesmo tempo.
4. Confira no ar: `curl -s -o NUL -w "%{http_code}" https://masterclasses.masterclasses-med.workers.dev/` deve
   dar `200`. Enquanto o GitHub Pages existir, confira também
   `gh api repos/ViniCabral06/masterclasses/pages/builds/latest`.
- Nunca ponha segredo em arquivo (token, senha, chave, ID de conta). Detalhes na seção "Site privado (Cloudflare)"
  do `CLAUDE.md`.
- A caneta (editor ao vivo) salva direto no site, no D1 da Cloudflare; não existe mais token da caneta.

## Proibido
- `git push --force`, `--force-with-lease`, `git reset --hard` sobre trabalho enviado, amend/rebase do que já foi enviado.
- `git add` manual (ou `-f`) de PDFs, prompts, rascunhos, `_originais/`, `_site/`, `_cache_otimizado/`.
- Editar à mão os blocos `<!--vidro:...-->` ou as versões `?v=...` do tema: quem gera é o `publicar.py`.
- Editar `CLAUDE.md`, `publicar.py` ou `conferir.py` sem pedido explícito.
- Embutir imagem em base64 sem passar pelo script.

## Commits
- Pequenos, um assunto por commit, no padrão "Matéria: o que mudou". Termine com a linha `[codex]`.

## Padrão dos masters
Siga o modelo de Microbiologia descrito no CLAUDE.md e na skill. Rode `python conferir.py` e nunca dê como pronto
um master com pendência: diga com todas as letras o que falta.
Visual: base única em `_tema/base.css` (variáveis `--vb-*`, Instrument Sans, tema do aparelho até a pessoa escolher, pelo `_tema/tema-inicial.js`)
e ícones de traço do `_tema/icones.js` (`VGIcone`) no lugar de emoji de interface.

## Ao terminar
Diga quais arquivos mudou, se fez commit/push/PR (e em qual ramo), o que não testou e o que falta.
