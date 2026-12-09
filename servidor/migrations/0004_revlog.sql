CREATE TABLE revlog (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  per INTEGER NOT NULL,
  mat TEXT NOT NULL,
  cid TEXT NOT NULL,
  rating INTEGER NOT NULL,
  state_antes TEXT NOT NULL,
  due_antes INTEGER NOT NULL DEFAULT 0,
  elapsed_dias REAL NOT NULL DEFAULT 0,
  sched_dias INTEGER NOT NULL DEFAULT 0,
  r_prevista REAL NOT NULL DEFAULT 0,
  ret_alvo REAL NOT NULL DEFAULT 0.9,
  apagado INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id,id)
);
CREATE INDEX idx_revlog_usuario_seq ON revlog(usuario_id,seq);
CREATE INDEX idx_revlog_usuario_per_ts ON revlog(usuario_id,per,ts);
