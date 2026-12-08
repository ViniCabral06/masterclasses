-- Cursor do progresso dado pelo servidor: cresce a cada gravação vencedora.
-- O ts do cliente fica só para decidir o conflito de cada chave.
ALTER TABLE progresso ADD COLUMN seq INTEGER NOT NULL DEFAULT 0;
CREATE INDEX progresso_usuario_seq ON progresso (usuario_id, seq);
