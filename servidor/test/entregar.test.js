import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

const MAPA = {
  periodos: [4, 5],
  publico: ['index.html', 'entrar.html', 'faltando.html', 'vai', 'mal'],
  pastas: { 'Patologia médica/': 4 },
  tema: ['_tema/'],
  arquivos: { 'flashcards.html': 'tema', '_tema/flash/p4.json': 4, '_tema/flash/micro.txt': 4,
    '_tema/flash/p5.json': 5, '_tema/flash/to.txt': 5 },
  admin: ['_tema/calendario-provas.json'],
};
// ASSETS falso: guarda as URLs pedidas e devolve um texto simples (404 para 'faltando').
const pedidas = [];
const ENV = {
  ...env,
  ASSETS: {
    fetch: async (url) => {
      const u = new URL(url);
      pedidas.push(u.pathname + u.search);
      if (u.pathname === '/acesso.json') return new Response(JSON.stringify(MAPA));
      if (u.pathname === '/mal') return new Response(null, { status: 307, headers: { location: 'https://x//evil.com/' } });
      if (u.pathname === '/vai') return new Response(null, { status: 307, headers: { location: 'https://x/foo/' } });
      if (u.pathname.endsWith('faltando.html')) return new Response('x', { status: 404 });
      return new Response('conteudo', { headers: { 'content-type': 'text/html' } });
    },
  },
};
const ORIGEM = 'https://site.test';

async function chamar(caminho, { cookie, accept, range, ctx = { waitUntil() {} } } = {}) {
  const h = {};
  if (cookie) h.cookie = cookie;
  if (accept) h.accept = accept;
  if (range) h.range = range;
  return worker.fetch(new Request(ORIGEM + caminho, { headers: h }), ENV, ctx);
}

async function alunoDo4() {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO semestres VALUES (1,'2026.2','2026-08-01','2099-12-31')"),
    env.DB.prepare("INSERT INTO usuarios (id, email, nome, whatsapp, senha_hash, senha_sal, criado) VALUES (1,'a@a.com','Ana','','h','s','2026-01-01')"),
    env.DB.prepare("INSERT INTO sessoes (token_hash, usuario_id, expira) VALUES (?, 1, '2099-01-01T00:00:00.000Z')")
      .bind(await sha('tok')),
    env.DB.prepare('INSERT INTO acessos (usuario_id, periodo, semestre_id) VALUES (1, 4, 1)'),
  ]);
  return 'vg_sessao=tok';
}
async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

beforeEach(async () => {
  pedidas.length = 0;
  for (const t of ['usuarios', 'sessoes', 'acessos', 'semestres', 'uso']) {
    await env.DB.prepare(`DELETE FROM ${t}`).run();
  }
});

describe('entregar', () => {
  it('entrega a Central, catálogo e baralho apenas conforme o acesso do aluno', async () => {
    const anon = await chamar('/flashcards.html');
    expect(anon.status).toBe(302);
    expect(anon.headers.get('location')).toBe('/entrar.html?volta=%2Fflashcards.html');
    const cookie = await alunoDo4();
    for (const url of ['/flashcards.html', '/_tema/flash/p4.json', '/_tema/flash/micro.txt']) {
      expect((await chamar(url, {cookie})).status).toBe(200);
    }
    for (const url of ['/_tema/flash/p5.json', '/_tema/flash/to.txt']) {
      expect((await chamar(url, {cookie})).status).toBe(403);
    }
    // O Worker oculta recursos exclusivos de admin com 404.
    expect((await chamar('/_tema/calendario-provas.json', {cookie})).status).toBe(404);
    await env.DB.prepare('DELETE FROM acessos').run();
    const semPeriodo = await chamar('/flashcards.html', {cookie});
    expect(semPeriodo.status).toBe(302);
    expect(semPeriodo.headers.get('location')).toBe('/conta.html?periodo=');
  });
  it('sem login: HTML vai para a tela de entrada, com a volta', async () => {
    const r = await chamar('/Patologia%20m%C3%A9dica/x.html');
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe(
      '/entrar.html?volta=' + encodeURIComponent('/Patologia%20m%C3%A9dica/x.html'));
  });

  it('sem login: imagem dá 401', async () => {
    const r = await chamar('/Patologia%20m%C3%A9dica/_img/a.webp');
    expect(r.status).toBe(401);
  });

  it('aluno do 4º recebe a imagem do R2 com tipo e cache', async () => {
    const c = await alunoDo4();
    await env.MIDIA.put('Patologia médica/_img/a.webp', 'imgdados');
    const r = await chamar('/Patologia%20m%C3%A9dica/_img/a.webp', { cookie: c });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/webp');
    expect(r.headers.get('cache-control')).toBe('private, max-age=604800');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await r.text()).toBe('imgdados');
  });

  it('mídia que falta no R2 dá 404', async () => {
    const c = await alunoDo4();
    const r = await chamar('/Patologia%20m%C3%A9dica/_img/nao.webp', { cookie: c });
    expect(r.status).toBe(404);
  });

  it('aluno do 5º não vê pasta do 4º: HTML vai para a conta, outros dão 403', async () => {
    const c = await alunoDo4();
    await env.DB.prepare('UPDATE acessos SET periodo = 5').run();
    const h = await chamar('/Patologia%20m%C3%A9dica/x.html', { cookie: c });
    expect(h.status).toBe(302);
    expect(h.headers.get('location')).toBe('/conta.html?periodo=4');
    expect((await chamar('/Patologia%20m%C3%A9dica/_img/a.webp', { cookie: c })).status).toBe(403);
  });

  it('usuário bloqueado vai para entrar.html?bloqueado=1', async () => {
    const c = await alunoDo4();
    await env.DB.prepare('UPDATE usuarios SET bloqueado = 1').run();
    const r = await chamar('/Patologia%20m%C3%A9dica/x.html', { cookie: c });
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('/entrar.html?bloqueado=1');
  });

  it('?v= vira immutable; HTML público fica no-cache', async () => {
    const a = await chamar('/_tema/vidro.js?v=abc');
    expect(a.status).toBe(401);
    const c = await alunoDo4();
    const b = await chamar('/_tema/vidro.js?v=abc', { cookie: c });
    expect(b.headers.get('cache-control')).toBe('private, max-age=2592000, immutable');
    expect(pedidas.at(-1)).toBe('/_tema/vidro.js'); // a consulta não vai para os assets
    const p = await chamar('/entrar.html');
    expect(p.headers.get('cache-control')).toBe('private, no-cache');
  });

  it('fontes ficam 7 dias', async () => {
    const c = await alunoDo4();
    const r = await chamar('/_tema/fontes/a.woff2', { cookie: c });
    expect(r.headers.get('cache-control')).toBe('private, max-age=604800');
  });

  it('caminho fora do mapa dá 404 e raiz serve index.html', async () => {
    const c = await alunoDo4();
    expect((await chamar('/publicar.py', { cookie: c })).status).toBe(404);
    const r = await chamar('/');
    expect(r.status).toBe(200);
    expect(pedidas.at(-1)).toBe('/index.html');
  });

  it('404 dos assets continua 404', async () => {
    const r = await chamar('/faltando.html');
    expect(r.status).toBe(404);
  });

  it('Range em mp3 do R2 devolve 206 com Content-Range', async () => {
    const c = await alunoDo4();
    await env.MIDIA.put('Patologia médica/a.mp3', '0123456789');
    const r = await chamar('/Patologia%20m%C3%A9dica/a.mp3', { cookie: c, range: 'bytes=2-5' });
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(r.headers.get('accept-ranges')).toBe('bytes');
    expect(r.headers.get('content-type')).toBe('audio/mpeg');
    expect(await r.text()).toBe('2345');
  });

  it('mídia dentro de _tema/ vem dos assets, não do R2', async () => {
    const c = await alunoDo4();
    const r = await chamar('/_tema/sapo.webp', { cookie: c });
    expect(r.status).toBe(200);
    expect(pedidas.at(-1)).toBe('/_tema/sapo.webp');
  });

  it('conta o uso com probabilidade 1/50 (dia de Brasília)', async () => {
    const esperas = [];
    const orig = Math.random;
    Math.random = () => 0;
    try {
      await chamar('/entrar.html', { ctx: { waitUntil: (p) => esperas.push(p) } });
    } finally { Math.random = orig; }
    await Promise.all(esperas);
    const l = await env.DB.prepare('SELECT dia, chamadas FROM uso').first();
    expect(l.chamadas).toBe(50);
    expect(l.dia).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('?v= em 404 dos assets não vira immutable', async () => {
    const r = await chamar('/faltando.html?v=abc');
    expect(r.status).toBe(404);
    expect(r.headers.get('cache-control')).toBe('no-store');
  });

  it('redirecionamento dos assets sai com Location relativo', async () => {
    const r = await chamar('/vai');
    expect(r.status).toBe(307);
    expect(r.headers.get('location')).toBe('/foo/');
  });

  it('Range de sufixo (bytes=-3) devolve 206 com os últimos bytes', async () => {
    const c = await alunoDo4();
    await env.MIDIA.put('Patologia médica/b.mp3', '0123456789');
    const r = await chamar('/Patologia%20m%C3%A9dica/b.mp3', { cookie: c, range: 'bytes=-3' });
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 7-9/10');
    expect(await r.text()).toBe('789');
  });

  it('Location com barras extras não vira protocol-relative', async () => {
    const r = await chamar('/mal');
    expect(r.headers.get('location')).toBe('/evil.com/');
  });

  it('Range de sufixo maior que o objeto devolve o objeto inteiro', async () => {
    const c = await alunoDo4();
    await env.MIDIA.put('Patologia médica/c.mp3', '0123456789');
    const r = await chamar('/Patologia%20m%C3%A9dica/c.mp3', { cookie: c, range: 'bytes=-100' });
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 0-9/10');
    expect(r.headers.get('content-length')).toBe('10');
    expect(await r.text()).toBe('0123456789');
  });
  it('bloqueado pedindo não-HTML dá 403; toda recusa sai com no-store', async () => {
    const c = await alunoDo4();
    await env.DB.prepare('UPDATE usuarios SET bloqueado = 1').run();
    const img = await chamar('/Patologia%20m%C3%A9dica/_img/a.webp', { cookie: c });
    expect(img.status).toBe(403);
    expect(img.headers.get('cache-control')).toBe('no-store');
    const h = await chamar('/Patologia%20m%C3%A9dica/x.html', { cookie: c });
    expect(h.status).toBe(302);
    expect(h.headers.get('cache-control')).toBe('no-store');
    expect((await chamar('/Patologia%20m%C3%A9dica/_img/a.webp')).headers.get('cache-control')).toBe('no-store'); // 401
    expect((await chamar('/Patologia%20m%C3%A9dica/x.html')).headers.get('cache-control')).toBe('no-store'); // 302
    await env.DB.prepare('UPDATE usuarios SET bloqueado = 0').run();
    await env.DB.prepare('UPDATE acessos SET periodo = 5').run();
    expect((await chamar('/Patologia%20m%C3%A9dica/_img/a.webp', { cookie: c })).headers.get('cache-control')).toBe('no-store'); // 403
    expect((await chamar('/publicar.py', { cookie: c })).headers.get('cache-control')).toBe('no-store'); // 404
  });

  it('erro síncrono ao contar o uso não derruba a entrega', async () => {
    const orig = Math.random;
    Math.random = () => 0;
    try {
      const r = await chamar('/entrar.html', { ctx: { waitUntil() { throw new Error('boom'); } } });
      expect(r.status).toBe(200);
    } finally { Math.random = orig; }
  });
});
