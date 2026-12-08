import { env } from 'cloudflare:test';
import { test, expect } from 'vitest';

const TABELAS = ['usuarios', 'sessoes', 'semestres', 'pedidos', 'acessos', 'progresso', 'config', 'tentativas', 'uso'];

test('migration cria as tabelas', async () => {
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  const nomes = results.map((r) => r.name);
  for (const t of TABELAS) expect(nomes).toContain(t);
});

test('email é único sem diferenciar maiúsculas', async () => {
  const ins = (email) => env.DB.prepare(
    "INSERT INTO usuarios (email, nome, senha_hash, senha_sal, criado) VALUES (?, 'N', 'h', 's', '2026-12-08')"
  ).bind(email).run();
  await ins('A@x.com');
  await expect(ins('a@x.com')).rejects.toThrow(/UNIQUE/);
});
