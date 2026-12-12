import {json, usuarioDaSessao} from './contas.js';

const limiteCorpo = 1500000;
const erro = (texto,status) => json({erro:texto},status);
async function autenticar(req,env) {
  const u = await usuarioDaSessao(req,env);
  if (!u) return erro('Entre na sua conta.',401);
  if (u.bloqueado) return erro('Conta bloqueada.',403);
  return u;
}
export async function lerRevlog(req,env) {
  const u = await autenticar(req,env);
  if (u instanceof Response) return u;
  const p = new URL(req.url).searchParams;
  const desde = Math.max(0,parseInt(p.get('desde'),10) || 0);
  const limite = Math.max(1,Math.min(2000,parseInt(p.get('limite') ?? 1000,10) || 1));
  const {results} = await env.DB.prepare(
    'SELECT id,seq,ts,per,mat,cid,rating,state_antes AS stateAntes,due_antes AS dueAntes,'+
    'elapsed_dias AS elapsedDias,sched_dias AS schedDias,r_prevista AS rPrevista,ret_alvo AS retAlvo,ms,apagado '+
    'FROM revlog WHERE usuario_id=? AND seq>? ORDER BY seq LIMIT ?').bind(u.id,desde,limite+1).all();
  const itens = results.slice(0,limite);
  return json({itens,mais:results.length > limite,agora:itens.length ? itens[itens.length-1].seq : desde});
}
const texto = (s,max) => typeof s === 'string' && s.length > 0 && s.length <= max;
function valido(e) {
  return e && texto(e.id,80) && texto(e.mat,40) && texto(e.cid,120) &&
    Number.isSafeInteger(e.ts) && Number.isInteger(e.per) && e.per >= 1 && e.per <= 12 &&
    [1,2,3,4].includes(e.rating) && ['new','learn','rev','relearn'].includes(e.stateAntes) &&
    ['dueAntes','elapsedDias','schedDias','rPrevista','retAlvo','ms'].every(k => e[k] === undefined || Number.isFinite(e[k]));
}
export async function gravarRevlog(req,env) {
  const u = await autenticar(req,env);
  if (u instanceof Response) return u;
  if (Number(req.headers.get('content-length')) > limiteCorpo) return erro('Lote grande demais.',413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > limiteCorpo) return erro('Lote grande demais.',413);
  let b;
  try { b = JSON.parse(new TextDecoder().decode(bytes)); } catch { return erro('JSON inválido.',400); }
  if (!b || (!Array.isArray(b.itens) && !Array.isArray(b.apagar))) return erro('Lote inválido.',400);
  const {itens = [],apagar = []} = b;
  if (!Array.isArray(itens) || itens.length > 1000 || !itens.every(valido) ||
      !Array.isArray(apagar) || apagar.length > 200 || !apagar.every(id => texto(id,80))) return erro('Lote inválido.',400);
  const seq = '(SELECT coalesce(max(seq),0)+1 FROM revlog WHERE usuario_id=?)';
  const inserir = env.DB.prepare('INSERT INTO revlog (usuario_id,id,seq,ts,per,mat,cid,rating,state_antes,'+
    'due_antes,elapsed_dias,sched_dias,r_prevista,ret_alvo,ms) VALUES (?,?,'+seq+',?,?,?,?,?,?,?,?,?,?,?,?) '+
    'ON CONFLICT(usuario_id,id) DO NOTHING');
  const remover = env.DB.prepare('UPDATE revlog SET apagado=1,seq='+seq+' WHERE usuario_id=? AND id=? AND apagado=0');
  const ops = itens.map(e => inserir.bind(u.id,e.id,u.id,e.ts,e.per,e.mat,e.cid,e.rating,e.stateAntes,
    e.dueAntes ?? 0,e.elapsedDias ?? 0,e.schedDias ?? 0,e.rPrevista ?? 0,e.retAlvo ?? 0.9,Math.round(Math.min(60000,Math.max(0,e.ms ?? 0)))));
  ops.push(...apagar.map(id => remover.bind(u.id,u.id,id)));
  if (ops.length) await env.DB.batch(ops);
  return json({ok:true});
}
