import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers';

// A pasta de assets (gerada pela nuvem.py) não existe no repositório; o teste precisa dela vazia.
fs.mkdirSync(path.join(import.meta.dirname, '..', '_site_cf'), { recursive: true });

// Cópia do wrangler.jsonc de verdade com os assets apontando para test/fixture-site/:
// testa o html_handling real com arquivos servidos pelo miniflare (fora do Git).
const CFG_ASSETS = '.wrangler-teste-assets.jsonc';
fs.writeFileSync(path.join(import.meta.dirname, CFG_ASSETS),
  fs.readFileSync(path.join(import.meta.dirname, 'wrangler.jsonc'), 'utf8')
    .replace('"../_site_cf"', '"test/fixture-site"')
    // Este projeto testa o modo sem R2 (mídia nos assets).
    .replace(/^\s*"r2_buckets".*$/m, ''));

const migrations = await readD1Migrations(path.join(import.meta.dirname, 'migrations'));

const projeto = (nome, configPath, include, extra = {}) => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath },
      miniflare: {
        // Só nos testes: o workerd instalado ainda não conhece a data do wrangler.jsonc.
        compatibilityDate: '2026-08-22',
        bindings: { MIGRACOES: migrations },
        // R2 está desligado no wrangler.jsonc; o projeto 'worker' liga para testar o caminho do R2.
        ...extra,
      },
    }),
  ],
  test: { name: nome, setupFiles: ['./test/aplicar-migrations.js'], include },
});

export default defineConfig({
  test: {
    projects: [
      projeto('worker', './wrangler.jsonc', ['test/*.test.js'], { r2Buckets: ['MIDIA'] }),
      projeto('assets', './' + CFG_ASSETS, ['test/assets/*.test.js']),
    ],
  },
});
