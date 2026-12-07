/* 🍅 Pomodoro dos masters (opcional: liga no painel Personalização do vidro.js).
   - Escondido enquanto roda: um tomatinho discreto acima do botão Personalização chama o cartão.
   - Foco com tomate 2D (SVG) que começa verde e amadurece até vermelho conforme a contagem; pausa com o sapo cochilando.
   - Fim de fase: despertador (WebAudio), cartão aparece e notificação do Chrome.
   - Tempo pela hora real (motor em pomodoro-motor.js), salvo em localStorage "vg-pomo":
     segue certo com a aba escondida, ao trocar de master e ao recarregar.
   TH IV e aulas abertas dentro do master (iframe) ficam de fora. */
(function () {
const html = document.documentElement;
if (!html.dataset.vidro || html.dataset.vidro === 'th4') return;
try { if (window.top !== window) return; } catch (_) { return; }

const SELF = (document.currentScript && document.currentScript.src) || location.href;
const BASE = new URL('.', SELF), VER = new URL(SELF).search;
const K = 'vg-pomo';
const motor = () => window.VGPomoMotor;
let M = null;

/* ---------- estado ---------- */
function ler() {
  let st = null;
  try { st = JSON.parse(localStorage.getItem(K)); } catch (_) { }
  st = st && typeof st === 'object' ? st : {};
  // no 🥷 modo foco, o tomatinho já aparece (parado) para quem nunca mexeu; desligar fica gravado
  if (typeof st.on !== 'boolean') { try { st.on = localStorage.getItem('vidro-modo-foco') === 'true'; } catch (_) { st.on = false; } }
  return { on: !!st.on, cfg: M.limpar(st.cfg), e: st.e && st.e.fase ? st.e : M.parar(), pediu: !!st.pediu };
}
function gravar(st) { try { localStorage.setItem(K, JSON.stringify(st)); } catch (_) { } }
/* uma aba por vez lê-muda-grava (assim só uma toca o alarme) */
function comTrava(fn) {
  if (navigator.locks && navigator.locks.request) return navigator.locks.request(K, () => fn()).catch(() => fn());
  return Promise.resolve(fn());
}
function mudar(fn) {
  return comTrava(() => { const st = ler(); const r = fn(st) || {}; gravar(st); return { st, ...r }; })
    .then(r => { sincronizarRelogio(r.st); pintar(r.st); avisarMudanca(r.st); return r; });
}

/* ---------- som ---------- */
let ac = null;
function audio() {
  try {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  } catch (_) { return null; }
  return ac;
}
function tocarAgora(a, nome, vol) {
  try {
    const t0 = a.currentTime + .05, g = a.createGain(); g.gain.value = vol * .32; g.connect(a.destination);
    const nota = (f, t, d, tipo, pico) => {
      const o = a.createOscillator(), e = a.createGain(); o.type = tipo; o.frequency.value = f;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(pico, t + .01); e.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(e); e.connect(g); o.start(t); o.stop(t + d + .05);
    };
    if (nome === 'sino') { for (const k of [0, 1.1]) { nota(1318.5, t0 + k, 1.6, 'sine', .8); nota(1975.5, t0 + k, 1.1, 'sine', .3); nota(659.3, t0 + k, 1.8, 'sine', .3); } }
    else if (nome === 'suave') { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, t0 + i * .22, 1.2, 'triangle', .6)); }
    else { for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) nota(i % 2 ? 660 : 880, t0 + r * .75 + i * .14, .11, 'square', .35); }
  } catch (_) { }
}
function tocar(nome, vol) {
  const a = audio(); if (!a || !(vol > 0)) return;
  if (a.state === 'running') { tocarAgora(a, nome, vol); return; }
  const ts = Date.now();
  try {
    a.resume().then(() => { if (a.state === 'running' && Date.now() - ts < 4000) tocarAgora(a, nome, vol); }).catch(() => {});
  } catch (_) {}
}
function destravarAudio() {
  if (!ler().on) return;
  const a = audio();
  if (a && a.state === 'running') {
    removeEventListener('pointerdown', destravarAudio, true);
    removeEventListener('keydown', destravarAudio, true);
  }
}
addEventListener('pointerdown', destravarAudio, { capture: true, passive: true });
addEventListener('keydown', destravarAudio, true);

/* ---------- notificação ---------- */
function notificar(titulo, corpo) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const n = new Notification(titulo, { body: corpo, tag: 'vg-pomo', renotify: true });
    n.onclick = () => { try { window.focus(); } catch (_) { } n.close(); abrir('fixo'); };
  } catch (_) { }
}

/* ---------- tela ---------- */
const NOME = { foco: 'Foco', curta: 'Pausa curta', longa: 'Pausa longa', parado: 'Pomodoro' };
const mmss = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const TOMATE_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><path class="vgp-corpo" d="M32 22.5C27 18.5 19.5 18.5 14 22.5 8.5 26.5 7 33.5 8 41c1.5 10 11 16.5 24 16.5S54.5 51 56 41c1-7.5-.5-14.5-6-18.5-5.5-4-13-4-18 0z"/><path class="vgp-brilho" d="M15.8 34c.8-4.2 3.2-7.2 6.6-8.6" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="3.4" stroke-linecap="round"/><path fill="#2f7a2d" d="M32 22.5c-3-3.5-8-5-12.5-3.5 3.5 1.3 5.7 2.8 6.5 4.5-4.2-.7-8 .5-10.2 3.3 4.2-1 8.4-.8 11.2.8-.4 2-1.2 3.6-2.5 4.9 3.5-.9 6.1-2.5 7.5-4.7 1.4 2.2 4 3.8 7.5 4.7-1.3-1.3-2.1-2.9-2.5-4.9 2.8-1.6 7-1.8 11.2-.8-2.2-2.8-6-4-10.2-3.3.8-1.7 3-3.2 6.5-4.5-4.5-1.5-9.5 0-12.5 3.5z"/><path fill="none" stroke="#215920" stroke-width="3.6" stroke-linecap="round" d="M32 21.5Q32 14 36.5 11"/></svg>`;

const chama = document.createElement('button');
chama.id = 'vg-pomo-chama'; chama.type = 'button'; chama.hidden = true; chama.setAttribute('data-liquido', '');
chama.setAttribute('aria-label', 'Pomodoro: mostrar o tempo'); chama.setAttribute('aria-haspopup', 'dialog');
chama.innerHTML = `<svg class="vgp-anel" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16"/><circle class="vgp-prog" cx="18" cy="18" r="16" pathLength="100"/></svg>${TOMATE_SVG}`;

const card = document.createElement('div');
card.id = 'vg-pomo'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Pomodoro'); card.setAttribute('data-liquido', '');
card.innerHTML = `<div class="vgp-top"><b class="vgp-fase">Pomodoro</b><span class="vgp-ciclo"></span><button type="button" class="vgp-ic" data-a="ajustes" aria-label="Ajustes do Pomodoro" title="Ajustes">${window.VGIcone ? window.VGIcone('engrenagem') : ''}</button><button type="button" class="vgp-ic" data-a="fechar" aria-label="Fechar">✕</button></div>
  <div class="vgp-vista">
    <div class="vgp-palco"><div class="vgp-plano">${TOMATE_SVG}</div><img class="vgp-sapo" alt="Sapo cochilando na pausa" hidden decoding="async"></div>
    <div class="vgp-tempo">20:00</div>
    <div class="vgp-msg" aria-live="polite"></div>
    <div class="vgp-ctl"><button type="button" data-a="play" class="vgp-pri">Começar</button><button type="button" data-a="pular">Pular</button><button type="button" data-a="parar">Parar</button></div>
  </div>
  <form class="vgp-aj" hidden>
    <label>Foco <span><input type="number" name="foco" min="1" max="180" inputmode="numeric"> min</span></label>
    <label>Pausa curta <span><input type="number" name="curta" min="1" max="180" inputmode="numeric"> min</span></label>
    <label>Pausa longa <span><input type="number" name="longa" min="1" max="180" inputmode="numeric"> min</span></label>
    <label>Pausa longa a cada <span><input type="number" name="cada" min="2" max="12" inputmode="numeric"> focos</span></label>
    <label class="vgp-chk"><input type="checkbox" name="auto"> Começar a próxima fase sozinho</label>
    <label>Som <span><select name="som"><option value="despertador">Despertador</option><option value="sino">Sino</option><option value="suave">Suave</option></select><button type="button" data-a="testar" class="vgp-ic" aria-label="Testar o som" title="Testar o som">${window.VGIcone ? window.VGIcone('play') : ''}</button></span></label>
    <label>Volume <input type="range" name="vol" min="0" max="1" step="0.05"></label>
    <div class="vgp-ctl"><button type="button" data-a="padrao">Restaurar padrão</button><button type="button" data-a="voltar" class="vgp-pri">Pronto</button></div>
    <small>Mudanças valem a partir da próxima fase.</small>
  </form>`;

const $ = s => card.querySelector(s);
let modo = null, fechaT = 0;

function abrir(m) {
  clearTimeout(fechaT);
  if (m === 'hover' && modo && modo !== 'hover') return;
  modo = m; card.hidden = false; chama.setAttribute('aria-expanded', 'true');
  pintar(ler());
  if (m === 'aviso') fechaT = setTimeout(() => { if (modo === 'aviso' && !card.matches(':hover')) fechar(); }, 20000);
}
function fechar() {
  clearTimeout(fechaT); modo = null; card.hidden = true; chama.setAttribute('aria-expanded', 'false');
  $('.vgp-aj').hidden = true; $('.vgp-vista').hidden = false;
}
function msg(t) { $('.vgp-msg').textContent = t || ''; }

function progresso(st, agora) {
  const e = st.e; if (e.fase === 'parado') return 0;
  const tot = (st.cfg[e.fase] || 1) * M.MIN;
  return Math.min(1, Math.max(0, 1 - M.restante(e, agora) / tot));
}

/* título da aba: "🍅 12:30 · Microbiologia" */
let tituloBase = document.title;
const PREF = /^(🍅|☕|⏸)( ⏸)? \d+:\d\d · /;
const tituloEl = document.querySelector('title');
if (tituloEl) new MutationObserver(() => { if (!PREF.test(document.title)) tituloBase = document.title; }).observe(tituloEl, { childList: true, characterData: true, subtree: true });
function titulo(st, agora) {
  if (!st.on || st.e.fase === 'parado') { if (PREF.test(document.title)) document.title = tituloBase; return; }
  const ic = st.e.fase === 'foco' ? '🍅' : '☕', pausa = st.e.fim == null ? ' ⏸' : '';
  const t = `${ic}${pausa} ${mmss(M.restante(st.e, agora))} · ${tituloBase}`;
  if (document.title !== t) document.title = t;
}

function pintar(st) {
  if (!M) return;
  const agora = Date.now(), e = st.e;
  chama.hidden = !st.on;
  titulo(st, agora);
  if (!st.on) { if (!card.hidden) fechar(); return; }
  const p = progresso(st, agora), pausa = e.fase === 'curta' || e.fase === 'longa';
  const cor = corTomate(e.fase === 'foco' ? p : 1);
  chama.style.setProperty('--p', String(Math.round(p * 100)));
  chama.style.setProperty('--cor', cor);
  chama.classList.toggle('vgp-pausa', pausa);
  chama.querySelector('.vgp-corpo').style.fill = cor;
  chama.title = e.fase === 'parado' ? 'Pomodoro' : `${NOME[e.fase]}: ${mmss(M.restante(e, agora))}`;
  if (card.hidden) return;
  card.dataset.fase = e.fase;
  $('.vgp-fase').textContent = NOME[e.fase];
  // foco: número do foco atual; pausa: quantos focos já foram nesta rodada
  const n = e.fase === 'foco' ? e.ciclo % st.cfg.cada + 1 : e.fase === 'longa' ? st.cfg.cada : ((e.ciclo % st.cfg.cada) || st.cfg.cada);
  $('.vgp-ciclo').textContent = e.fase === 'parado' ? '' : `Foco ${n}/${st.cfg.cada}`;
  $('.vgp-tempo').textContent = mmss(e.fase === 'parado' ? st.cfg.foco * M.MIN : M.restante(e, agora));
  const play = $('[data-a="play"]');
  play.textContent = e.fase === 'parado' ? 'Começar' : e.fim == null ? (p === 0 ? `Começar ${e.fase === 'foco' ? 'foco' : 'pausa'}` : 'Continuar') : 'Pausar';
  $('[data-a="pular"]').hidden = $('[data-a="parar"]').hidden = e.fase === 'parado';
  const sapo = $('.vgp-sapo');
  if (pausa && !sapo.src) sapo.src = new URL('sapo-pausa.webp' + VER, BASE).href;
  sapo.hidden = !pausa;
  $('.vgp-plano').hidden = pausa;
  $('.vgp-plano .vgp-corpo').style.fill = cor;
  if (!$('.vgp-msg').textContent && e.fase === 'foco' && e.saidas) msg(`Você saiu da aba ${e.saidas} ${e.saidas === 1 ? 'vez' : 'vezes'} neste foco.`);
}

/* amadurecimento 2D: verde #6ab04c → verde-amarelado → amarelo → laranja → vermelho #e02828 */
const CORES_TOMATE = [
  [0x6a, 0xb0, 0x4c],
  [0x9d, 0xc3, 0x3b],
  [0xe2, 0xb9, 0x2b],
  [0xee, 0x6c, 0x24],
  [0xe0, 0x28, 0x28],
];
function corTomate(p) {
  const t = Math.min(1, Math.max(0, p)) * (CORES_TOMATE.length - 1);
  const i = Math.min(CORES_TOMATE.length - 2, Math.floor(t)), f = t - i;
  const a = CORES_TOMATE[i], b = CORES_TOMATE[i + 1];
  return 'rgb(' + a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',') + ')';
}

/* ---------- relógio ---------- */
let relogio = null, ultimoFim = 0;
const ESPERA_OCULTA = 2000;
function tique() {
  comTrava(() => {
    const st = ler(); if (!st.on) return { st };
    // aba escondida espera 2 s: se houver uma aba visível do site, ela avança primeiro e toca onde a pessoa está
    if (document.hidden && st.e.fim && Date.now() < st.e.fim + ESPERA_OCULTA) return { st };
    const r = M.avancar(st.e, st.cfg, Date.now());
    if (r.alarmes) { const antes = st.e; st.e = r.estado; gravar(st); return { st, antes, fim: true }; }
    return { st };
  }).then(({ st, antes, fim }) => { sincronizarRelogio(st); pintar(st); if (fim) fimDeFase(st, antes); });
}
function fimDeFase(st, antes) {
  const e = st.e, pausada = e.fim == null;
  tocar(st.cfg.som, st.cfg.vol);
  let tit, corpo;
  if (e.fase === 'foco') { tit = 'Pausa acabou! Bora focar'; corpo = `Foco de ${st.cfg.foco} min${pausada ? '. Toque em Começar.' : ' já começou.'}`; }
  else {
    tit = 'Foco concluído!'; corpo = `Hora da ${e.fase === 'longa' ? 'pausa longa' : 'pausa'}: ${st.cfg[e.fase]} min${pausada ? '. Toque em Começar.' : '.'}`;
    if (antes && antes.saidas) corpo += ` Você saiu da aba ${antes.saidas} ${antes.saidas === 1 ? 'vez' : 'vezes'} nesse foco.`;
  }
  notificar(tit, corpo);
  abrir('aviso'); msg(tit + ' ' + corpo);
  const pl = $('.vgp-plano');
  if (pl && !pl.hidden) { pl.classList.remove('vgp-pulo'); void pl.offsetWidth; pl.classList.add('vgp-pulo'); }
  avisarMudanca(st, true);
}
function ligarRelogio() {
  if (relogio) return;
  try {
    // timers de Worker não sofrem o atraso das abas escondidas do Chrome
    const url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},1000)'], { type: 'text/javascript' }));
    const w = new Worker(url); w.onmessage = tique; relogio = { parar() { w.terminate(); URL.revokeObjectURL(url); } };
  } catch (_) { const id = setInterval(tique, 1000); relogio = { parar() { clearInterval(id); } }; }
}
function desligarRelogio() { if (relogio) relogio.parar(); relogio = null; }
function sincronizarRelogio(st) {
  if (st && st.on && st.e && st.e.fase !== 'parado' && st.e.fim != null) ligarRelogio();
  else desligarRelogio();
}
/* ao esconder a aba, um timer avulso exatamente no fim da fase (reserva do Worker) */
let reserva = 0;
function agendarReserva() {
  clearTimeout(reserva); const st = ler();
  if (st.on && st.e.fim) reserva = setTimeout(tique, Math.max(0, st.e.fim - Date.now()) + ESPERA_OCULTA + 50);
}

/* saídas da aba durante o foco (sem punir: só conta) */
let saindo = false;
addEventListener('pagehide', () => { saindo = true; });
addEventListener('beforeunload', () => { saindo = true; });
document.addEventListener('visibilitychange', () => {
  if (!M) return;
  if (document.hidden) {
    agendarReserva();
    if (!saindo && ler().on) mudar(st => { st.e = M.registrarSaida(st.e); });
  } else {
    saindo = false; tique();
    const st = ler();
    if (st.on && st.e.fase === 'foco' && st.e.fim != null && st.e.saidas > ultimoFim) {
      ultimoFim = st.e.saidas;
      msg(`Você saiu da aba ${st.e.saidas} ${st.e.saidas === 1 ? 'vez' : 'vezes'} neste foco. Bora voltar`);
      abrir('aviso'); clearTimeout(fechaT); fechaT = setTimeout(() => { if (modo === 'aviso' && !card.matches(':hover')) fechar(); }, 5000);
    }
  }
});

/* ---------- ações ---------- */
function avisarMudanca(st, concluiu) {
  if (st.e.fase === 'foco' && st.e.saidas === 0) ultimoFim = 0;
  window.dispatchEvent(new CustomEvent('vgpomo', { detail: { ligado: st.on, fase: st.e.fase, restante: M.restante(st.e, Date.now()), concluiu: !!concluiu, alarmeEm: st.e.alarmeEm || null } }));
}
function ligar() {
  if (!M) return;
  audio();
  const st0 = ler();
  let pedirNotif = false;
  if (!st0.pediu && 'Notification' in window && Notification.permission === 'default') {
    pedirNotif = true;
    try { Notification.requestPermission(); } catch (_) { }
  }
  mudar(st => {
    st.on = true; st.e = M.iniciar(st.cfg, Date.now());
    if (pedirNotif) st.pediu = true;
  }).then(() => { msg(''); abrir('fixo'); });
}
function desligar() {
  if (!M) return;
  mudar(st => { st.on = false; st.e = M.parar(); }).then(() => { desligarRelogio(); fechar(); });
}
function preencherAjustes(cfg) {
  const f = $('.vgp-aj');
  for (const k of ['foco', 'curta', 'longa', 'cada', 'som', 'vol']) f.elements[k].value = cfg[k];
  f.elements.auto.checked = cfg.auto;
}
card.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, agora = Date.now();
  if (a === 'fechar') return fechar();
  if (a === 'ajustes' || a === 'voltar') {
    const aj = $('.vgp-aj'), abrirAj = a === 'ajustes' && aj.hidden;
    if (abrirAj) preencherAjustes(ler().cfg);
    aj.hidden = !abrirAj; $('.vgp-vista').hidden = abrirAj; modo = 'fixo'; clearTimeout(fechaT); return;
  }
  if (a === 'testar') { audio(); tocar($('.vgp-aj').elements.som.value, Number($('.vgp-aj').elements.vol.value)); return; }
  if (a === 'padrao') { mudar(st => { const n = M.padrao(); st.e = M.reajustar(st.e, st.cfg, n); st.cfg = n; }).then(r => preencherAjustes(r.st.cfg)); return; }
  modo = 'fixo'; clearTimeout(fechaT); msg('');
  if (a === 'play') mudar(st => { const e = st.e; st.e = e.fase === 'parado' ? M.iniciar(st.cfg, agora) : e.fim == null ? M.retomar(e, agora) : M.pausar(e, agora); });
  else if (a === 'pular') mudar(st => { st.e = M.pular(st.e, st.cfg, agora); });
  else if (a === 'parar') mudar(st => { st.e = M.parar(); });
});
$('.vgp-aj').addEventListener('input', ev => {
  const f = ev.currentTarget, el = ev.target;
  if (el.type === 'number' && el.value === '') return; // espera a pessoa terminar de digitar
  const v = { foco: f.elements.foco.value, curta: f.elements.curta.value, longa: f.elements.longa.value, cada: f.elements.cada.value, auto: f.elements.auto.checked, som: f.elements.som.value, vol: f.elements.vol.value };
  msg('');
  gravandoAj = mudar(st => { const n = M.limpar(v); st.e = M.reajustar(st.e, st.cfg, n); st.cfg = n; });
});
let gravandoAj = null;
// ao sair do campo, mostra o valor já limitado (espera a gravação terminar)
$('.vgp-aj').addEventListener('change', () => Promise.resolve(gravandoAj).then(() => preencherAjustes(ler().cfg)));
$('.vgp-aj').addEventListener('submit', ev => ev.preventDefault());

const toque = matchMedia('(pointer:coarse)').matches;
chama.addEventListener('click', () => { if (card.hidden || modo !== 'fixo') abrir('fixo'); else fechar(); });
if (!toque) {
  chama.addEventListener('pointerenter', () => { if (card.hidden) abrir('hover'); });
  const sair = () => { if (modo === 'hover') fechaT = setTimeout(() => { if (modo === 'hover' && !card.matches(':hover') && !chama.matches(':hover')) fechar(); }, 450); };
  chama.addEventListener('pointerleave', sair); card.addEventListener('pointerleave', sair);
  card.addEventListener('pointerenter', () => clearTimeout(fechaT));
}
document.addEventListener('pointerdown', ev => { if (!card.hidden && !card.contains(ev.target) && !chama.contains(ev.target)) fechar(); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !card.hidden) { fechar(); chama.focus(); } });
addEventListener('storage', ev => {
  if (ev.key !== K || !M) return;
  const st = ler(); sincronizarRelogio(st); pintar(st); avisarMudanca(st);
});

window.VGPomo = { ligar, desligar, ligado: () => !!(M && ler().on), abrir: () => abrir('fixo') };

function iniciarTela() {
  M = motor(); if (!M) return;
  document.body.append(chama, card);
  const st = ler();
  sincronizarRelogio(st);
  if (st.on && st.e && st.e.fim != null) tique();
  pintar(st);
  window.dispatchEvent(new CustomEvent('vgpomo', { detail: { ligado: st.on, fase: st.e.fase } }));
}
function quandoPronto(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }
quandoPronto(() => {
  if (motor()) return iniciarTela();
  const s = document.createElement('script'); s.src = new URL('pomodoro-motor.js' + VER, BASE).href; s.onload = iniciarTela; document.head.append(s);
});
})();
