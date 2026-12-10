-- Fotos dos flashcards de cada aluno. O arquivo fica no R2; "chave" é o endereço dele lá
-- (aleatório, para o site de teste e o dos alunos nunca apagarem o arquivo um do outro).
CREATE TABLE fotos (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  chave TEXT NOT NULL,
  tipo TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, id)
);
