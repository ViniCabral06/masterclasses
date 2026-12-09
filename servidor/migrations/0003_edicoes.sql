-- Edições da caneta (editor ao vivo), por página. Substitui a gravação no GitHub com token.
-- dados = {t:[...], b:[...], i:[...]} da página; '{}' quer dizer "sem edições" (vence o _tema/edicoes.json estático).
CREATE TABLE edicoes (
  pagina TEXT PRIMARY KEY,
  dados TEXT NOT NULL,
  atualizado TEXT NOT NULL,
  por INTEGER
);
