// Worker da masterclass: por enquanto responde 404 a tudo. As rotas entram nas próximas tarefas.
export default {
  async fetch(req, env, ctx) {
    return new Response('Não encontrado', { status: 404 });
  },
};
