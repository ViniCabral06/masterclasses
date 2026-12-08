import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-pool-workers';

// A pasta de assets (gerada pela nuvem.py) não existe no repositório; o teste precisa dela vazia.
fs.mkdirSync(path.join(import.meta.dirname, '..', '_site_cf'), { recursive: true });

const migrations = await readD1Migrations(path.join(import.meta.dirname, 'migrations'));

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // Só nos testes: o workerd instalado ainda não conhece a data do wrangler.jsonc.
        compatibilityDate: '2026-08-22',
        bindings: { MIGRACOES: migrations },
      },
    }),
  ],
  test: { setupFiles: ['./test/aplicar-migrations.js'], include: ['test/*.test.js'] },
});
