// Assets de verdade (miniflare servindo test/fixture-site/ com o wrangler.jsonc real):
// garante que o html_handling não redireciona index.html nem X.html (laço e 404 em produção).
import { env } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker from '../../src/index.js';

async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

describe('assets reais', () => {
  it('o binding ASSETS entrega index.html e X.html direto, sem 307', async () => {
    // No miniflare o fetch do Worker segue o 307 e mascararia o problema; aqui o redirect é manual.
    for (const u of ['https://x/index.html', 'https://x/Pasta%20%C3%83/x.html']) {
      const r = await env.ASSETS.fetch(u, { redirect: 'manual' });
      expect([u, r.status, r.headers.get('location')]).toEqual([u, 200, null]);
    }
  });

  it('serve / e a página com acento sem redirecionar', async () => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO semestres VALUES (1,'2026.2','2026-08-01','2099-12-31')"),
      env.DB.prepare("INSERT INTO usuarios (id, email, nome, whatsapp, senha_hash, senha_sal, criado) VALUES (1,'a@a.com','Ana','','h','s','2026-01-01')"),
      env.DB.prepare("INSERT INTO sessoes (token_hash, usuario_id, expira) VALUES (?, 1, '2099-01-01T00:00:00.000Z')").bind(await sha('tok')),
      env.DB.prepare('INSERT INTO acessos (usuario_id, periodo, semestre_id) VALUES (1, 4, 1)'),
    ]);
    const chamar = (c) => worker.fetch(new Request('https://site.test' + c, {
      headers: { cookie: 'vg_sessao=tok', accept: 'text/html' }, redirect: 'manual' }), env, { waitUntil() {} });
    const raiz = await chamar('/');
    expect(raiz.status).toBe(200);
    expect(await raiz.text()).toContain('hub');
    const m = await chamar('/Pasta%20%C3%83/x.html');
    expect(m.status).toBe(200);
    expect(m.headers.get('location')).toBeNull();
    expect(await m.text()).toContain('master');
    // Sem R2 (plano sem cartão), a imagem vem dos assets, com o mesmo cache de mídia.
    const img = await chamar('/Pasta%20%C3%83/_img/a.webp');
    expect(img.status).toBe(200);
    expect(img.headers.get('cache-control')).toBe('private, max-age=604800');
    expect(await env.MIDIA).toBeUndefined();
  });
});
