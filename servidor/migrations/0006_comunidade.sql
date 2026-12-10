-- Cartas que os alunos compartilham com a turma. Só aparecem para os outros depois de aprovadas.
CREATE TABLE comunidade (
  id INTEGER PRIMARY KEY,
  autor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  carta_id TEXT NOT NULL,
  per INTEGER NOT NULL,
  mat TEXT NOT NULL,
  f TEXT NOT NULL,
  v TEXT NOT NULL,
  cloze INTEGER NOT NULL DEFAULT 0,
  aula TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'pendente',
  UNIQUE (autor_id, carta_id)
);
CREATE INDEX idx_comunidade_estado ON comunidade(estado, per);

-- Fotos que passaram a ser do site (carta aprovada): não contam mais na conta de ninguém.
CREATE TABLE comunidade_fotos (
  id TEXT NOT NULL,
  per INTEGER NOT NULL,
  chave TEXT NOT NULL,
  tipo TEXT NOT NULL,
  PRIMARY KEY (id, per)
);
