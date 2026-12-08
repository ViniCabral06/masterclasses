// Worker da masterclass: só roteamento. A lógica fica nos módulos.
import { cadastro, entrar, sair, eu, pedidos, exigirOrigem } from './contas.js';

const ROTAS = {
  'POST /api/cadastro': cadastro,
  'POST /api/entrar': entrar,
  'POST /api/sair': sair,
  'GET /api/eu': eu,
  'POST /api/pedidos': pedidos,
};

export default {
  async fetch(req, env, ctx) {
    const proibido = exigirOrigem(req);
    if (proibido) return proibido;
    const rota = ROTAS[`${req.method} ${new URL(req.url).pathname}`];
    if (rota) return rota(req, env, ctx);
    return new Response('Não encontrado', { status: 404 });
  },
};
