import { env, applyD1Migrations } from 'cloudflare:test';

// Aplica as migrations no D1 de teste antes de cada arquivo de teste.
await applyD1Migrations(env.DB, env.MIGRACOES);
