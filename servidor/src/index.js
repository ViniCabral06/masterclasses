// Worker da masterclass: só roteamento. A lógica fica nos módulos.
import { entregar } from './entregar.js';
import { cadastro, entrar, sair, eu, pedidos, exigirOrigem } from './contas.js';

import { admin } from './admin.js';
import { lerProgresso, gravarProgresso } from './progresso.js';
import { lerEdicoes, lerImagem } from './edicoes.js';
import { lerRevlog, gravarRevlog } from './revlog.js';
import { subirFoto, lerFoto, apagarFoto } from './fotos.js';
import { compartilhar, retirar, lerComunidade } from './comunidade.js';

const ROTAS = {
  'POST /api/cadastro': cadastro,
  'POST /api/entrar': entrar,
  'POST /api/sair': sair,
  'GET /api/eu': eu,
  'POST /api/pedidos': pedidos,
  'GET /api/progresso': lerProgresso,
  'POST /api/progresso': gravarProgresso,
  'GET /api/edicoes': lerEdicoes,
  'GET /api/revlog': lerRevlog,
  'POST /api/revlog': gravarRevlog,
  'POST /api/fotos': subirFoto,
  'GET /api/comunidade': lerComunidade,
  'POST /api/comunidade': compartilhar,
};

export default {
  async fetch(req, env, ctx) {
    const proibido = exigirOrigem(req);
    if (proibido) return proibido;
    const { pathname } = new URL(req.url);
    if (pathname.startsWith('/api/admin/')) return admin(req, env);
    if (req.method === 'GET' && pathname.startsWith('/api/edicoes/img/')) return lerImagem(req, env);
    if (pathname.startsWith('/api/fotos/')) {
      if (req.method === 'GET') return lerFoto(req, env);
      if (req.method === 'DELETE') return apagarFoto(req, env);
    }
    if (req.method === 'DELETE' && pathname.startsWith('/api/comunidade/')) return retirar(req, env);
    const rota = ROTAS[`${req.method} ${pathname}`];
    if (rota) return rota(req, env, ctx);
    if (pathname.startsWith('/api/')) return new Response('Não encontrado', { status: 404 });
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Método não permitido', { status: 405 });
    return entregar(req, env, ctx);
  },
};
