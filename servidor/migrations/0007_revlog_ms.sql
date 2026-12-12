-- Tempo gasto em cada resposta (ms), para o painel Revisões.
ALTER TABLE revlog ADD COLUMN ms INTEGER NOT NULL DEFAULT 0;
