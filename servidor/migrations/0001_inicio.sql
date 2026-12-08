-- Banco inicial do site privado. Datas em texto: 'AAAA-MM-DD' ou ISO 8601.
CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY,
  email TEXT UNIQUE NOT NULL COLLATE NOCASE,
  nome TEXT NOT NULL,
  whatsapp TEXT,
  senha_hash TEXT NOT NULL,
  senha_sal TEXT NOT NULL,
  admin INTEGER NOT NULL DEFAULT 0,
  bloqueado INTEGER NOT NULL DEFAULT 0,
  criado TEXT NOT NULL
);

CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  expira TEXT NOT NULL
);

CREATE TABLE semestres (
  id INTEGER PRIMARY KEY,
  nome TEXT UNIQUE NOT NULL,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL
);

-- periodos = JSON [4,5]; tipo 'compra'|'renovacao'; estado 'pendente'|'liberado'|'recusado'
CREATE TABLE pedidos (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  periodos TEXT NOT NULL,
  tipo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendente',
  criado TEXT NOT NULL,
  decidido TEXT,
  decidido_por INTEGER
);

CREATE TABLE acessos (
  usuario_id INTEGER NOT NULL,
  periodo INTEGER NOT NULL,
  semestre_id INTEGER NOT NULL,
  ate_override TEXT,
  cortesia INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, periodo, semestre_id)
);

-- valor NULL = apagado
CREATE TABLE progresso (
  usuario_id INTEGER NOT NULL,
  chave TEXT NOT NULL,
  valor TEXT,
  ts INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, chave)
);

-- 'pix', 'whatsapp', 'preco:4'...
CREATE TABLE config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE tentativas (
  email TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  ate TEXT
);

CREATE TABLE uso (
  dia TEXT PRIMARY KEY,
  chamadas INTEGER NOT NULL
);
