// Torna uma conta já criada pelo site em administrador.
// Uso (na pasta servidor/): node scripts/tornar-admin.mjs <email> [--local | --teste]
// Sem --local, altera o banco de verdade na Cloudflare. --teste: o banco do site de teste (masterclasses-teste).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const local = args.includes('--local');
const teste = args.includes('--teste');
const email = (args.find((a) => !a.startsWith('--')) || '').trim().toLowerCase();

// Só letras, números e . _ + - antes do @: nada que quebre o SQL.
if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
  console.error('E-mail inválido. Uso: node scripts/tornar-admin.mjs <email> [--local | --teste]');
  process.exit(1);
}

// Chama o wrangler instalado direto pelo node (sem shell: o SQL vai inteiro como um argumento).
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const d1 = (sql) => JSON.parse(execFileSync(process.execPath, [wrangler, 'd1', 'execute', teste ? 'masterclasses-teste' : 'masterclasses',
  local ? '--local' : '--remote', ...(teste ? ['--env', 'teste'] : []), '--command', sql, '--json'],
  { encoding: 'utf8', cwd: fileURLToPath(new URL('..', import.meta.url)) }));
d1(`UPDATE usuarios SET admin=1 WHERE email='${email}'`);
// O wrangler local nem sempre informa quantas linhas mudou: confere lendo de volta.
const mudou = d1(`SELECT admin FROM usuarios WHERE email='${email}'`)?.[0]?.results?.[0]?.admin === 1;
if (!mudou) {
  console.error(`Nenhuma conta com o e-mail ${email}. Crie a conta pelo site antes.`);
  process.exit(1);
}
console.log(`${email} agora é admin${local ? ' (banco local)' : teste ? ' (site de teste)' : ''}. Saia e entre de novo no site.`);
