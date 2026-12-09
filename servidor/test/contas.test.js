import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';
import { conferirSenha, hashSenha } from '../src/contas.js';

// Mapa de acesso de teste servido por um ASSETS falso (não depende de _site_cf/).
const MAPA = { periodos: [4, 5], publico: ['index.html'] };
const ENV = {
  ...env,
  ASSETS: { fetch: async () => new Response(JSON.stringify(MAPA)) },
};
const ORIGEM = 'https://site.test';

async function chamar(caminho, { metodo = 'GET', corpo, cookie, origem = ORIGEM } = {}) {
  const h = {};
  if (corpo !== undefined) h['content-type'] = 'application/json';
  if (cookie) h.cookie = cookie;
  if (origem) h.origin = origem;
  const req = new Request(ORIGEM + caminho, {
    method: metodo,
    headers: h,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return worker.fetch(req, ENV, {});
}

function cookies(res) {
  return res.headers.getSetCookie();
}
function sessaoDe(res) {
  const c = cookies(res).find((x) => x.startsWith('vg_sessao='));
  return c ? c.split(';')[0] : null;
}

const NOVO = { nome: 'Ana', email: 'Ana@Teste.com ', whatsapp: '31999', senha: 'segredo123', periodos: [4] };

beforeEach(async () => {
  for (const t of ['usuarios', 'sessoes', 'pedidos', 'tentativas', 'acessos', 'config', 'semestres']) {
    await env.DB.prepare(`DELETE FROM ${t}`).run();
  }
});

describe('senhas', () => {
  it('conferirSenha aceita a certa e recusa a errada', async () => {
    const { hash, sal } = await hashSenha('minhasenha');
    expect(await conferirSenha('minhasenha', hash, sal)).toBe(true);
    expect(await conferirSenha('outrasenha', hash, sal)).toBe(false);
  });
});

describe('contas', () => {
  it('cadastro abre sessão e /api/eu mostra pedido pendente', async () => {
    const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true });
    const c = sessaoDe(r);
    expect(c).toBeTruthy();
    expect(cookies(r).join('\n')).toMatch(/HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=2592000/);
    expect(cookies(r).some((x) => x.startsWith('vg_admin=1'))).toBe(false);
    const eu = await (await chamar('/api/eu', { cookie: c })).json();
    expect(eu.email).toBe('ana@teste.com');
    expect(eu.periodos).toEqual([]);
    expect(eu.pedidos).toHaveLength(1);
    expect(eu.pedidos[0]).toMatchObject({ periodos: [4], estado: 'pendente', tipo: 'compra' });
    expect(eu.periodosDisponiveis).toEqual([4, 5]);
  });

  it('cadastro repetido com outra caixa dá 409', async () => {
    await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { ...NOVO, email: 'ANA@teste.COM' } });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toBe('Este e-mail já tem conta. Entre com ele.');
  });

  it('período fora do mapa dá 400', async () => {
    const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { ...NOVO, periodos: [9] } });
    expect(r.status).toBe(400);
  });

  it('10 senhas erradas bloqueiam a 11ª tentativa', async () => {
    await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    for (let i = 0; i < 10; i++) {
      const r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: 'errada000' } });
      expect(r.status).toBe(401);
      expect((await r.json()).erro).toBe('E-mail ou senha incorretos.');
    }
    const r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: NOVO.senha } });
    expect(r.status).toBe(429);
    expect((await r.json()).erro).toBe('Muitas tentativas. Tente de novo em 15 minutos.');
  });

  it('rajada paralela de senhas erradas também bloqueia', async () => {
    await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    await Promise.all(Array.from({ length: 15 }, () =>
      chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: 'errada000' } })));
    const r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: NOVO.senha } });
    expect(r.status).toBe(429);
  });

  it('POST sem Origin igual dá 403', async () => {
    expect((await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO, origem: null })).status).toBe(403);
    expect((await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO, origem: 'https://mau.test' })).status).toBe(403);
  });

  it('vg_admin=1 só para admin', async () => {
    await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    let r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: NOVO.senha } });
    expect(r.status).toBe(200);
    expect(cookies(r).some((x) => x.startsWith('vg_admin=1'))).toBe(false);
    await env.DB.prepare('UPDATE usuarios SET admin=1').run();
    r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: NOVO.senha } });
    expect(cookies(r).some((x) => x.startsWith('vg_admin=1'))).toBe(true);
  });

  it('conta bloqueada não entra', async () => {
    await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO });
    await env.DB.prepare('UPDATE usuarios SET bloqueado=1').run();
    const r = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: NOVO.senha } });
    expect(r.status).toBe(403);
  });

  it('/api/sair faz o /api/eu seguinte dar 401', async () => {
    const c = sessaoDe(await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO }));
    const s = await chamar('/api/sair', { metodo: 'POST', cookie: c });
    expect(s.status).toBe(200);
    expect(cookies(s).join('\n')).toMatch(/vg_sessao=;.*Max-Age=0/);
    expect((await chamar('/api/eu', { cookie: c })).status).toBe(401);
  });

  it('/api/pedidos cria pedido e /api/eu mostra acessos e config', async () => {
    const c = sessaoDe(await chamar('/api/cadastro', { metodo: 'POST', corpo: NOVO }));
    await env.DB.batch([
      env.DB.prepare("INSERT INTO config VALUES ('pix','chave'),('whatsapp','319'),('preco:4','50')"),
      env.DB.prepare("INSERT INTO semestres VALUES (1,'2026.2','2026-08-01','2099-12-31')"),
      env.DB.prepare('INSERT INTO acessos (usuario_id, periodo, semestre_id) SELECT id, 4, 1 FROM usuarios'),
    ]);
    const r = await chamar('/api/pedidos', { metodo: 'POST', cookie: c, corpo: { periodos: [5], tipo: 'renovacao' } });
    expect(r.status).toBe(201);
    const eu = await (await chamar('/api/eu', { cookie: c })).json();
    expect(eu.periodos).toEqual([{ periodo: 4, ate: '2099-12-31' }]);
    expect(eu.pedidos).toHaveLength(2);
    expect(eu.config).toEqual({ pix: 'chave', whatsapp: '319', precos: { 4: 50 } });
  });
  it('campos grandes demais dão 400 no cadastro e no entrar', async () => {
    const casos = [{ nome: 'a'.repeat(201) }, { email: 'a'.repeat(195) + '@x.com' },
      { whatsapp: '9'.repeat(41) }, { senha: 's'.repeat(1025) }];
    for (const extra of casos) {
      const r = await chamar('/api/cadastro', { metodo: 'POST', corpo: { ...NOVO, ...extra } });
      expect(r.status).toBe(400);
      expect((await r.json()).erro).toBe('Algum campo está grande demais.');
    }
    const n = await env.DB.prepare('SELECT count(*) AS n FROM usuarios').first();
    expect(n.n).toBe(0);
    const e = await chamar('/api/entrar', { metodo: 'POST', corpo: { email: 'ana@teste.com', senha: 's'.repeat(1025) } });
    expect(e.status).toBe(400);
  });
});
