// Falsos mínimos do navegador para testar o _tema/sincronizar.js no node.
class Armazem {
  constructor(o = {}) { this.m = new Map(Object.entries(o)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

function resposta(status, corpo) {
  return { ok: status >= 200 && status < 300, status, json: async () => corpo };
}

export function ambiente({ local = {}, respostas = [] } = {}) {
  const pedidos = [], beacons = [];
  let recargas = 0, t = 1000;
  const fila = [...respostas];
  const env = {
    localStorage: new Armazem(local),
    sessionStorage: new Armazem(),
    fetch: async (url, op = {}) => {
      pedidos.push({ url, metodo: op.method || 'GET', corpo: op.body ? JSON.parse(op.body) : undefined });
      const r = fila.shift() || [200, { ok: true }];
      if (r === 'falha') throw new TypeError('rede');
      return resposta(r[0], r[1]);
    },
    sendBeacon: (url, blob) => { beacons.push({ url, blob }); return true; },
    reload: () => { recargas++; },
    agora: () => ++t,
  };
  return { env, pedidos, beacons, recargas: () => recargas };
}
