/* Modelos 3D compartilhados (hub + masterclasses).
   Cada modelo é um THREE.Group com userData.tick(t, dt, I), onde I é o ponteiro:
   I.world (Vector3 no plano do modelo), I.has, I.vx, I.vy (velocidade), I.speed, I.clicks. */
(function () {
window.VidroModelos = function (THREE) {

const COL = { hub: 0x4ff3ff, farmaco: 0xff4d6d, micro: 0x9a5bff, th4: 0x38f5a3, pato: 0xff6fb5, prev: 0xffb547, huma: 0x5aa9ff, port: 0xff8a5b, img: 0x9fd3ff, lab: 0x4fe0cf, semio: 0xffd93d, dic: 0xb8f35a, to: 0x6f86ff };
const V = () => new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);
const _a = V(), _b = V(), _c = V(), _d = V();

function glassMat(color, cheap, extra = {}) {
  const base = { color, metalness: 0, roughness: .07, clearcoat: 1, clearcoatRoughness: .05, iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [120, 520], envMapIntensity: 1.4 };
  if (cheap) Object.assign(base, { transparent: true, opacity: .62, roughness: .12 });
  else Object.assign(base, { transmission: 1, thickness: 1.2, ior: 1.45 });
  const o = { ...base, ...extra };
  if (cheap) { delete o.transmission; delete o.thickness; delete o.attenuationColor; delete o.attenuationDistance; }
  return new THREE.MeshPhysicalMaterial(o);
}

/* mola amortecida: x persegue alvo */
function spring(st, target, k, c, dt) { st.v += (target - st.x) * k * dt; st.v *= Math.exp(-c * dt); st.x += st.v * dt; return st.x; }
const S = (x = 0) => ({ x, v: 0 });
function localPointer(obj, I) { return I && I.has ? obj.worldToLocal(_d.copy(I.world)).clone() : null; }
function clicked(state, I) { if (!I) return false; if (state.c == null) { state.c = I.clicks; return false; } if (I.clicks !== state.c) { state.c = I.clicks; return true; } return false; }

function numTex(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 96px system-ui,-apple-system,"Segoe UI",sans-serif';
  x.shadowColor = 'rgba(255,255,255,.55)'; x.shadowBlur = 10; x.fillText(String(n), 64, 70); x.shadowBlur = 0; x.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* ======================= DNA com peças soltas ======================= */
function makeHelix(o = {}) {
  const cheap = !!o.cheap;
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.rotation.z = .35;
  const N = 40, R = 1.1, step = .17, twist = .42, M = N * 2, L = 36;
  const pal = [COL.hub, COL.farmaco, COL.micro, COL.th4].map(c => new THREE.Color(c));
  const beadGeo = new THREE.SphereGeometry(.2, 28, 20), coreGeo = new THREE.SphereGeometry(.075, 10, 8);
  const rungGeo = new THREE.CylinderGeometry(.035, .035, 1, 8); rungGeo.translate(0, .5, 0);
  const beadMat = glassMat(0xffffff, cheap), coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const rungMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .25, roughness: .3 });
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, M), cores = new THREE.InstancedMesh(coreGeo, coreMat, M), rungs = new THREE.InstancedMesh(rungGeo, rungMat, M);
  const lBeads = new THREE.InstancedMesh(beadGeo, beadMat, L), lCores = new THREE.InstancedMesh(coreGeo, coreMat, L), lStub = new THREE.InstancedMesh(rungGeo, rungMat, L);
  [beads, cores, rungs, lBeads, lCores, lStub].forEach(x => x.instanceMatrix.setUsage(THREE.DynamicDrawUsage));
  const home = [], off = [], vel = [], white = new THREE.Color(0xffffff);
  for (let i = 0; i < N; i++) {
    const a = i * twist, y = (i - N / 2) * step;
    home.push(new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R), new THREE.Vector3(Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R));
    off.push(V(), V()); vel.push(V(), V());
    for (let k = 0; k < 2; k++) {
      const c = pal[(i + k * 2) % 4];
      cores.setColorAt(i * 2 + k, c); beads.setColorAt(i * 2 + k, c.clone().lerp(white, .35)); rungs.setColorAt(i * 2 + k, pal[(i * 3 + k) % 4]);
    }
  }
  const lp = [], lv = [], lq = [], ls = [];
  for (let j = 0; j < L; j++) {
    const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 1.6;
    lp.push(new THREE.Vector3(Math.cos(a) * r, (Math.random() - .5) * 6.5, Math.sin(a) * r));
    lv.push(V()); lq.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)));
    ls.push(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), .02 + Math.random() * .03));
    const c = pal[j % 4]; lCores.setColorAt(j, c); lBeads.setColorAt(j, c.clone().lerp(white, .35)); lStub.setColorAt(j, pal[(j + 1) % 4]);
  }
  inner.add(beads, cores, rungs, lBeads, lCores, lStub);
  const swZ = S(), swX = S(), ck = {};
  const pos = i => _a.copy(home[i]).add(off[i]);
  g.userData.tick = (t, dt, I) => {
    inner.rotation.y = t * .25;
    const P = localPointer(inner, I), burst = clicked(ck, I);
    // balanço do corpo inteiro guiado pela velocidade do mouse
    g.rotation.z = spring(swZ, I && I.has ? THREE.MathUtils.clamp(-I.vx * .05, -.5, .5) : 0, 30, 3.2, dt);
    g.rotation.x = spring(swX, I && I.has ? THREE.MathUtils.clamp(I.vy * .04, -.35, .35) : 0, 30, 3.2, dt);
    for (let i = 0; i < M; i++) {
      const p = _b.copy(home[i]).add(off[i]), v = vel[i];
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.5) v.addScaledVector(_c.normalize(), Math.pow(1 - d / 1.5, 2) * (burst ? 260 : 42) * dt * (burst ? 8 : 1));
      }
      v.addScaledVector(off[i], -38 * dt); v.multiplyScalar(Math.exp(-5.5 * dt)); off[i].addScaledVector(v, dt);
      _m.compose(_b.copy(home[i]).add(off[i]), _q.identity(), _s); beads.setMatrixAt(i, _m); cores.setMatrixAt(i, _m);
    }
    for (let i = 0; i < N; i++) {
      const A = _b.copy(home[i * 2]).add(off[i * 2]), B = _c.copy(home[i * 2 + 1]).add(off[i * 2 + 1]), mid = _a.addVectors(A, B).multiplyScalar(.5);
      [[A, 0], [B, 1]].forEach(([from, k]) => {
        _d.subVectors(mid, from); const len = _d.length(); _q.setFromUnitVectors(_up, _d.normalize());
        _m.compose(from, _q, new THREE.Vector3(1, len, 1)); rungs.setMatrixAt(i * 2 + k, _m);
      });
    }
    // nucleotídeos soltos: orbitam, são atraídos pelo cursor e arremessados quando ele passa rápido
    for (let j = 0; j < L; j++) {
      const p = lp[j], v = lv[j], r = Math.hypot(p.x, p.z) || 1;
      v.x += ((2.7 - r) * p.x / r * .7 - p.z / r * .5) * dt;
      v.z += ((2.7 - r) * p.z / r * .7 + p.x / r * .5) * dt;
      if (Math.abs(p.y) > 3.4) v.y -= Math.sign(p.y) * 1.5 * dt;
      if (P) {
        _c.subVectors(P, p); const d = _c.length();
        if (d < 3.2) {
          const n = _c.normalize();
          if (d > .7) v.addScaledVector(n, (1 - d / 3.2) * 7 * dt); else v.addScaledVector(n, -9 * dt);
          v.x += -n.z * 3 * dt; v.z += n.x * 3 * dt;
          if (I.speed > 9 && d < 1.6) v.addScaledVector(n, -I.speed * .08);
          if (burst && d < 3) v.addScaledVector(n, -6);
        }
      }
      v.multiplyScalar(Math.exp(-1.1 * dt)); if (v.length() > 5) v.setLength(5);
      p.addScaledVector(v, dt); lq[j].multiply(ls[j]);
      _m.compose(p, lq[j], _s); lBeads.setMatrixAt(j, _m); lCores.setMatrixAt(j, _m);
      _m.compose(p, lq[j], new THREE.Vector3(1, .5, 1)); lStub.setMatrixAt(j, _m);
    }
    [beads, cores, rungs, lBeads, lCores, lStub].forEach(x => x.instanceMatrix.needsUpdate = true);
  };
  return g;
}

/* ======================= anel de 8 células (períodos) ======================= */
function makeRing(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), cells = [];
  for (let i = 0; i < 8; i++) {
    const live = i === 3 || i === 4, a = i / 8 * Math.PI * 2;
    const cell = new THREE.Mesh(new THREE.IcosahedronGeometry(live ? .62 : .42, 4), glassMat(live ? 0xbfffff : 0xffffff, cheap, { thickness: live ? 2 : 1 }));
    // número do período dentro da bolha (desenhado depois do vidro para não sumir na refração)
    const esc = typeof document === 'undefined' || document.documentElement.dataset.theme === 'dark';
    const nuc = new THREE.Sprite(new THREE.SpriteMaterial({ map: numTex(i + 1), color: live ? (esc ? COL.th4 : COL.hub) : (esc ? 0xdde6ec : 0x2c3e22), transparent: true, depthTest: false, depthWrite: false, opacity: .92 })); nuc.renderOrder = 5;
    const ns = live ? .9 : .62; nuc.scale.setScalar(ns);
    cell.add(nuc); cell.userData = { a, live, nuc, ns, home: new THREE.Vector3(Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0), off: V(), vel: V(), sc: S(1) };
    cell.position.copy(cell.userData.home); g.add(cell); cells.push(cell);
  }
  g.add(new THREE.Mesh(new THREE.TorusGeometry(2.4, .012, 8, 160), new THREE.MeshBasicMaterial({ color: COL.hub, transparent: true, opacity: .5 })));
  g.rotation.x = -.9; g.userData.offset = new THREE.Vector3(.6, 0, 0);
  const spin = S(), ck = {};
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    g.rotation.z += (0.18 + spring(spin, I && I.has ? THREE.MathUtils.clamp(I.vx * .08, -1.5, 1.5) : 0, 8, 3, dt)) * dt;
    cells.forEach(c => {
      const u = c.userData; let near = 0;
      if (P) {
        _c.subVectors(_b.copy(u.home).add(u.off), P); const d = _c.length();
        near = Math.max(0, 1 - d / 1.4);
        if (d < 1.6) u.vel.addScaledVector(_c.normalize(), (1 - d / 1.6) * (burst ? 60 : 14) * dt);
      }
      u.vel.addScaledVector(u.off, -30 * dt); u.vel.multiplyScalar(Math.exp(-4 * dt)); u.off.addScaledVector(u.vel, dt);
      c.position.copy(u.home).add(u.off);
      c.scale.setScalar(spring(u.sc, 1 + near * .45, 60, 7, dt));
      u.nuc.scale.setScalar(u.ns * (u.live ? 1 + Math.sin(t * 4) * .06 + near * .2 : 1 + near * .3));
      const isDark = typeof document === 'undefined' || document.documentElement.dataset.theme === 'dark';
      u.nuc.material.color.set(u.live ? (isDark ? COL.th4 : COL.hub) : (near > .3 ? COL.hub : (isDark ? 0xdde6ec : 0x2c3e22)));
      c.rotation.y = t + near * 3;
    });
  };
  return g;
}

/* ======================= cápsulas (farmacologia) ======================= */
function capsuleHalf(r, h, seg = 40) {
  const pts = [new THREE.Vector2(r, 0)];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(.001, Math.cos(a) * r), h + Math.sin(a) * r)); }
  return new THREE.LatheGeometry(pts, seg);
}
function makePills(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const geo = new THREE.CapsuleGeometry(.28, .7, 12, 32), pos = geo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) { const c = new THREE.Color(pos.getY(i) > 0 ? COL.farmaco : 0xffffff); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = glassMat(0xffffff, cheap, { vertexColors: true, thickness: .8 });
  const tab = new THREE.CylinderGeometry(.42, .42, .16, 40), tabMat = new THREE.MeshPhysicalMaterial({ color: 0xf5f7fa, roughness: .35, clearcoat: 1, sheen: 1 });
  for (let i = 0; i < 16; i++) {
    const isTab = i % 4 === 3, m = new THREE.Mesh(isTab ? tab : geo, isTab ? tabMat : mat);
    const r = 1.6 + Math.random() * 1.6, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .8), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }
  // cápsula principal que abre quando o cursor chega perto e solta os grânulos
  const hero = new THREE.Group(), hr = .62, hh = .78;
  const top = new THREE.Mesh(capsuleHalf(hr, hh), glassMat(COL.farmaco, cheap, { side: THREE.DoubleSide, thickness: .6 }));
  const bot = new THREE.Mesh(capsuleHalf(hr * .97, hh), glassMat(0xffffff, cheap, { side: THREE.DoubleSide, thickness: .6 })); bot.rotation.x = Math.PI;
  hero.add(top, bot);
  const GN = 46, gr = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshStandardMaterial({ roughness: .4, emissive: 0x220008 }), GN);
  const gHome = [], gOff = [], gCols = [0xffffff, 0xffd166, COL.farmaco, 0xffb3c1].map(c => new THREE.Color(c));
  for (let i = 0; i < GN; i++) {
    gHome.push(new THREE.Vector3((Math.random() - .5) * .8, (Math.random() - .5) * 1.4, (Math.random() - .5) * .8));
    gOff.push(new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5) * 3, (Math.random() - .5) * 2.4)); gr.setColorAt(i, gCols[i % 4]);
  }
  hero.add(gr); hero.rotation.z = .8; g.add(hero);
  const sep = S(), tiltZ = S(.8), tiltX = S(), ck = {};
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = t * .1;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; u.w.x += I.sv * dt * 1.6; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    let near = 0;
    if (P) { const d = P.distanceTo(hero.position); near = THREE.MathUtils.clamp(1 - (d - .6) / 1.6, 0, 1); }
    const s = spring(sep, near * .95, 40, 6, dt);
    top.position.y = s * .9; bot.position.y = -s * .9;
    hero.rotation.z = spring(tiltZ, P ? .8 + THREE.MathUtils.clamp(-P.x * .2, -.6, .6) : .8, 20, 4, dt);
    hero.rotation.x = spring(tiltX, P ? THREE.MathUtils.clamp(P.y * .15, -.5, .5) : 0, 20, 4, dt);
    hero.rotation.y = t * .5; hero.position.y = Math.sin(t * 1.2) * .15;
    for (let i = 0; i < GN; i++) {
      _b.copy(gHome[i]).lerp(gOff[i], s).multiplyScalar(1).add(_c.set(Math.sin(t * 2 + i) * .05 * s, Math.cos(t * 1.7 + i) * .05 * s, 0));
      _m.compose(_b, _q.identity(), _s.setScalar(s < .05 ? .0001 : Math.min(1, s * 1.5))); gr.setMatrixAt(i, _m);
    }
    _s.set(1, 1, 1); gr.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/* ======================= bactérias (microbiologia) ======================= */
function makeBugs(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group();
  const rod = new THREE.CapsuleGeometry(.22, .9, 10, 24), coc = new THREE.SphereGeometry(.24, 28, 20);
  const pink = glassMat(0xff8fc0, cheap, { thickness: 1 }), violet = glassMat(0xb88cff, cheap, { thickness: 1 });
  const coreP = new THREE.MeshBasicMaterial({ color: 0xff4d9a }), coreV = new THREE.MeshBasicMaterial({ color: COL.micro });
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xffc0de, transparent: true, opacity: .75 });
  const rods = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group(); b.add(new THREE.Mesh(rod, pink), new THREE.Mesh(new THREE.CapsuleGeometry(.09, .7, 6, 12), coreP));
    const pts = []; for (let k = 0; k < 30; k++) pts.push(new THREE.Vector3(Math.sin(k * .6) * .12, -.68 - k * .05, Math.cos(k * .6) * .12));
    const fl = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .014, 6), flagMat); b.add(fl);
    const a = i / 9 * Math.PI * 2; b.position.set(Math.cos(a) * 2.2, (Math.random() - .5) * 3, Math.sin(a) * 1.2);
    b.userData = { fl, dir: new THREE.Vector3(Math.random() - .5, Math.random() - .5, (Math.random() - .5) * .4).normalize(), next: Math.random() * 2, sp: .5 };
    g.add(b); rods.push(b);
  }
  // estafilococos em cacho
  const cluster = new THREE.Group(), cocci = [];
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(coc, violet); c.add(new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), coreV));
    c.userData = { home: new THREE.Vector3((Math.random() - .5) * .9, (Math.random() - .5) * .9, (Math.random() - .5) * .9), off: V(), vel: V() };
    c.position.copy(c.userData.home); cluster.add(c); cocci.push(c);
  }
  cluster.position.set(-.4, .6, 0); g.add(cluster);
  // estreptococos em cadeia (segue o líder)
  const chain = [];
  for (let i = 0; i < 10; i++) { const c = new THREE.Mesh(coc, violet); c.add(new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), coreV)); c.position.set(i * .44 - 2, -1.9, .4); g.add(c); chain.push(c); }
  const ck = {}; let flee = 0;
  const tmpQ = new THREE.Quaternion();
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .2) * .25;
    const P = localPointer(g, I);
    if (clicked(ck, I)) flee = 1.6;
    flee = Math.max(0, flee - dt);
    rods.forEach(b => {
      const u = b.userData; u.next -= dt;
      if (u.next < 0) { u.dir.set(Math.random() - .5, Math.random() - .5, (Math.random() - .5) * .4).normalize(); u.next = 1 + Math.random() * 2; } // "tumble"
      let sp = .5;
      if (P) {
        _c.subVectors(P, b.position); const d = _c.length(); _c.normalize();
        if (flee > 0 && d < 5) { u.dir.lerp(_c.negate(), Math.min(1, 8 * dt)).normalize(); sp = 3.2; }
        else if (d > .55) { u.dir.lerp(_c, Math.min(1, 1.6 * dt)).normalize(); sp = 1.3; } // quimiotaxia
        else { u.dir.lerp(_c.negate(), Math.min(1, 3 * dt)).normalize(); sp = .4; }
      }
      if (b.position.length() > 3.6) u.dir.lerp(_c.copy(b.position).negate().normalize(), Math.min(1, 2 * dt)).normalize();
      u.sp += (sp - u.sp) * Math.min(1, 3 * dt);
      b.position.addScaledVector(u.dir, u.sp * dt);
      tmpQ.setFromUnitVectors(_up, u.dir); b.quaternion.slerp(tmpQ, Math.min(1, 5 * dt));
      u.fl.rotation.y += (8 + u.sp * 14) * dt;
    });
    const Pc = P ? P.clone().sub(cluster.position) : null;
    cluster.rotation.y = t * .3;
    const Pcl = P ? cluster.worldToLocal(_d.copy(I.world)).clone() : null;
    cocci.forEach(c => {
      const u = c.userData;
      if (Pcl) { _c.subVectors(_b.copy(u.home).add(u.off), Pcl); const d = _c.length(); if (d < 1.4) u.vel.addScaledVector(_c.normalize(), (1 - d / 1.4) * (flee > 1.5 ? 90 : 18) * dt); }
      if (I && I.sv) u.vel.y += I.sv * dt * 6;
      u.vel.addScaledVector(u.off, -26 * dt); u.vel.multiplyScalar(Math.exp(-4 * dt)); u.off.addScaledVector(u.vel, dt);
      c.position.copy(u.home).add(u.off).multiplyScalar(1 + Math.sin(t * 2) * .04);
    });
    const head = chain[0], target = P ? P : _b.set(Math.sin(t * .5) * 2.6, -1.6 + Math.sin(t * 1.1) * .8, Math.cos(t * .4) * .6);
    _c.subVectors(target, head.position); if (_c.length() > .3) head.position.addScaledVector(_c.normalize(), (P ? 1.4 : .8) * dt);
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1].position, b = chain[i].position; _c.subVectors(b, a); const d = _c.length();
      if (d > .44) b.copy(a).addScaledVector(_c.normalize(), .44);
    }
  };
  return g;
}

/* ======================= hemácias (fundo de TH) ======================= */
function makeCells(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group();
  const prof = []; for (let i = 0; i <= 24; i++) { const r = i / 24 * .62; const h = .14 + .32 * Math.pow(r / .62, 2) - .3 * Math.pow(r / .62, 4); prof.push(new THREE.Vector2(r, h)); }
  prof.push(new THREE.Vector2(.62, 0));
  const half = new THREE.LatheGeometry(prof, 36);
  const mat = glassMat(0xff5a6e, cheap, { thickness: .8, attenuationColor: new THREE.Color(0xff2040), attenuationDistance: 1, side: THREE.DoubleSide });
  const cells = [];
  const N = o.n || 22, SPAN = o.span || 12, SZ = o.size || 1;
  for (let i = 0; i < N; i++) {
    const c = new THREE.Group(); const a = new THREE.Mesh(half, mat), b = new THREE.Mesh(half, mat); b.rotation.x = Math.PI; c.add(a, b);
    c.userData = { u: Math.random(), lane: (Math.random() - .5) * 3.4, z: (Math.random() - .5) * 2, sp: .05 + Math.random() * .05, off: V(), vel: V(), w: new THREE.Vector3(Math.random(), Math.random(), Math.random()) };
    c.scale.setScalar((.7 + Math.random() * .5) * SZ); g.add(c); cells.push(c);
  }
  const ck = {};
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    cells.forEach(c => {
      const u = c.userData; u.u = (u.u + u.sp * dt) % 1;
      const x = (u.u - .5) * SPAN, base = _b.set(x, u.lane + Math.sin(x * .6 + t * .8) * .6, u.z);
      if (P) { _c.subVectors(_a.copy(base).add(u.off), P); const d = _c.length(); if (d < 1.8) u.vel.addScaledVector(_c.normalize(), (1 - d / 1.8) * (burst ? 160 : 24) * dt); }
      if (I && I.sv) { u.vel.y += I.sv * dt * 3; u.u = (u.u + Math.abs(I.sv) * .012 * dt) % 1; c.rotation.z += I.sv * dt * .8; }
      u.vel.addScaledVector(u.off, -10 * dt); u.vel.multiplyScalar(Math.exp(-3 * dt)); u.off.addScaledVector(u.vel, dt);
      c.position.copy(base).add(u.off);
      c.rotation.x += u.w.x * dt; c.rotation.y += u.w.y * dt * .6;
    });
  };
  return g;
}

/* ======================= tecido em H&E (patologia) =======================
   Um epitélio de vidro: citoplasma em eosina, núcleos em hematoxilina.
   Mouse perto: as células incham (degeneração hidrópica) e o núcleo encolhe (picnose).
   Clique: a célula mais próxima entra em apoptose, solta corpos apoptóticos e depois se regenera.
   Neutrófilos passeiam pelo tecido e seguem o mouse (quimiotaxia). */
function makeTissue(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group();
  const cellGeo = new THREE.IcosahedronGeometry(.4, cheap ? 2 : 3);
  const nucGeo = new THREE.IcosahedronGeometry(.15, 2), bodyGeo = new THREE.IcosahedronGeometry(.07, 1);
  const cyto = glassMat(0xff8cc6, cheap, { thickness: .9, attenuationColor: new THREE.Color(0xff4fa3), attenuationDistance: 1.2 });
  const hema = () => new THREE.MeshStandardMaterial({ color: 0x5b3fd6, roughness: .35, metalness: .1, emissive: 0x2a1a7a, emissiveIntensity: .25 });
  const cells = [], bodies = [], neut = [];
  const COLS = 8, ROWS = 6, DX = .86, DY = .76;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const home = new THREE.Vector3((c - (COLS - 1) / 2) * DX + (r % 2) * DX / 2, (r - (ROWS - 1) / 2) * DY, 0);
    home.z = -.08 * (home.x * home.x + home.y * home.y);                       // folha levemente curva
    const cell = new THREE.Mesh(cellGeo, cyto), nuc = new THREE.Mesh(nucGeo, hema());
    cell.scale.set(1, 1, .62); cell.add(nuc);
    cell.userData = { home, ph: Math.random() * 6.28, sw: S(0), sc: S(1), apo: -1, nuc, off: V(), vel: V() };
    cell.position.copy(home); g.add(cell); cells.push(cell);
  }
  const bodyMat = hema();
  for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(bodyGeo, bodyMat); b.visible = false; b.userData = { v: V(), life: 0 }; g.add(b); bodies.push(b); }
  // neutrófilos: esfera de vidro clara com núcleo em 3 lobos
  const neuMat = glassMat(0xeef2ff, cheap, { thickness: .6 }), lobeGeo = new THREE.IcosahedronGeometry(.07, 1);
  for (let i = 0; i < 4; i++) {
    const n = new THREE.Mesh(new THREE.IcosahedronGeometry(.24, 2), neuMat), lm = hema();
    [[-.08, .03], [0, -.05], [.08, .03]].forEach(([x, y]) => { const l = new THREE.Mesh(lobeGeo, lm); l.position.set(x, y, 0); n.add(l); });
    n.userData = { p: new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 4, .55), v: V(), w: Math.random() * 6.28 };
    n.position.copy(n.userData.p); g.add(n); neut.push(n);
  }
  g.rotation.x = -.35; g.userData.offset = new THREE.Vector3(.4, 0, 0);
  const ck = {}, spin = S();
  const apoptose = c => {
    const u = c.userData; if (u.apo >= 0) return; u.apo = 0;
    let k = 0; for (const b of bodies) { if (b.userData.life > 0) continue; b.visible = true; b.userData.life = 1;
      b.position.copy(c.position); b.userData.v.set((Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6, .6 + Math.random() * .8);
      b.scale.setScalar(.7 + Math.random() * .8); if (++k >= 5) break; }
  };
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    g.rotation.z = Math.sin(t * .07) * .12 + spring(spin, I && I.has ? THREE.MathUtils.clamp(I.vx * .03, -.4, .4) : 0, 6, 3, dt);
    const sv = (I && I.sv) || 0;
    let near = null, nd = 1.4;
    cells.forEach(c => {
      const u = c.userData;
      let d = 9; if (P) { d = _c.subVectors(c.position, P).setZ(0).length(); if (d < nd) { nd = d; near = c; } }
      const swell = P ? Math.max(0, 1 - d / 1.7) : 0;
      const sw = spring(u.sw, swell, 30, 7, dt);
      let s = 1 + sw * .3;
      if (u.apo >= 0) {                                                        // apoptose: encolhe, some, volta crescendo
        u.apo += dt; const a = u.apo;
        s = a < .9 ? 1 - .7 * (a / .9) : a < 1.6 ? .3 * (1 - (a - .9) / .7) : a < 3 ? 0.001 : Math.min(1, (a - 3) / 1.2);
        if (a > 4.4) { u.apo = -1; u.sc.x = s; }
      }
      const sc = spring(u.sc, s, 70, 9, dt);
      c.scale.set(sc, sc, sc * .62);
      u.nuc.scale.setScalar(1 - sw * .35);                                      // picnose
      u.nuc.material.emissiveIntensity = .25 + sw * .5;
      // onda do tecido (respira) e vento do scroll
      u.vel.y += sv * dt * 1.4; u.vel.addScaledVector(u.off, -14 * dt); u.vel.multiplyScalar(Math.exp(-4 * dt)); u.off.addScaledVector(u.vel, dt);
      c.position.copy(u.home).add(u.off);
      c.position.z += Math.sin(t * 1.1 + u.home.x * .9 + u.home.y * .6) * (.07 + Math.min(.25, Math.abs(sv) * .02));
      c.rotation.y = Math.sin(t * .5 + u.ph) * .25;
    });
    if (burst && near) apoptose(near);
    bodies.forEach(b => { const u = b.userData; if (u.life <= 0) return; u.life -= dt * .45; b.position.addScaledVector(u.v, dt); u.v.multiplyScalar(Math.exp(-1.6 * dt));
      b.scale.multiplyScalar(u.life < .3 ? Math.exp(-4 * dt) : 1); if (u.life <= 0) b.visible = false; });
    neut.forEach((n, i) => {                                                    // quimiotaxia: vão até o mouse; sem mouse, passeiam
      const u = n.userData;
      if (P) _a.copy(P).setZ(.55); else _a.set(Math.sin(t * .13 + i * 1.7) * 3, Math.cos(t * .11 + i * 2.3) * 2, .55);
      _b.subVectors(_a, u.p); const d = _b.length();
      if (d > .35) u.v.addScaledVector(_b.normalize(), (P ? 2.4 : 1) * dt);
      neut.forEach(m => { if (m !== n) { _c.subVectors(u.p, m.userData.p); const dd = _c.length(); if (dd < .5) u.v.addScaledVector(_c.normalize(), (.5 - dd) * 6 * dt); } });
      u.v.multiplyScalar(Math.exp(-2.2 * dt)); u.p.addScaledVector(u.v, dt); u.p.y += sv * dt * .2;
      n.position.copy(u.p); n.rotation.z += dt * .8;
      const wob = 1 + Math.sin(t * 5 + u.w) * .06; n.scale.set(wob, 2 - wob, 1);  // forma ameboide
    });
  };
  return g;
}

/* ======================= microscópio (patologia) =======================
   Microscópio óptico binocular: base com fonte de luz e interruptor, braço curvo, macro e micrométrico
   serrilhados, estágio com charriot (presilhas e botões X/Y) e lâmina corada em H&E, condensador com
   diafragma, revólver com 4 objetivas coloridas, cabeça binocular inclinada e oculares com anel rosa.
   Em volta flutuam células (rosa/roxo). Mouse: acompanha de leve. Clique: o revólver gira para a
   próxima objetiva, a luz pisca e a lâmina desliza no charriot. */
function makeMicroscope(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const COR = COL.pato, SEG = cheap ? 18 : 32;
  const corpo = new THREE.MeshPhysicalMaterial({ color: 0x5d6b7a, roughness: .38, metalness: .35, clearcoat: cheap ? 0 : .8, envMapIntensity: .7 });
  const claro = new THREE.MeshPhysicalMaterial({ color: 0xc9d2db, roughness: .3, metalness: .2, clearcoat: cheap ? 0 : .8, envMapIntensity: .7 });
  const escuro = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: .45, metalness: .5 });
  const borracha = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: .85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: .7, roughness: .45, envMapIntensity: .5 });
  const acento = new THREE.MeshStandardMaterial({ color: COR, emissive: COR, emissiveIntensity: .08, roughness: .5 });
  const vidro = glassMat(0xffffff, cheap, { thickness: .3 });
  const box = (mat, w, h, d, p, par = mic) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(...p); par.add(m); return m; };
  const cil = (mat, r1, r2, h, p, par = mic, seg = SEG) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(...p); par.add(m); return m; };
  const rbox = (mat, w, h, d, r, p, par = mic) => {   // caixa de cantos arredondados (extrusão)
    const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: !cheap, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 6 });
    geo.rotateX(Math.PI / 2); geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, mat); m.position.set(...p); par.add(m); return m;
  };
  const botao = (r, w, p, serr, par = mic) => {   // botão lateral serrilhado
    const b = new THREE.Group(); b.position.set(...p); par.add(b);
    const c = cil(escuro, r, r, w, [0, 0, 0], b); c.rotation.z = Math.PI / 2;
    if (serr) for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const d = box(borracha, w * .9, .025, .025, [0, Math.cos(a) * r, Math.sin(a) * r], b); d.rotation.x = a; }
    return b;
  };
  const mic = new THREE.Group();
  // base com pés, fonte de luz e interruptor
  rbox(corpo, 1.7, .26, 1.3, .2, [0, -1.5, .1]);
  box(acento, 1.72, .025, 1.32, [0, -1.37, .1]);
  for (const x of [-.65, .65]) for (const z of [-.4, .6]) cil(borracha, .06, .07, .05, [x, -1.6, z]);
  const luzMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xfff1d6, emissiveIntensity: .4 });
  cil(metal, .17, .17, .04, [0, -1.36, .28]); cil(luzMat, .13, .13, .05, [0, -1.34, .28]);
  const lente = new THREE.Mesh(new THREE.SphereGeometry(.12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), vidro); lente.position.set(0, -1.33, .28); lente.scale.y = .4; mic.add(lente);
  const brilho = cil(acento, .05, .05, .06, [.68, -1.46, .45]); brilho.rotation.z = Math.PI / 2;   // interruptor
  const dimmer = botao(.1, .08, [-.8, -1.46, .1], true);
  // cabo
  mic.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -1.5, -.5], [0, -1.6, -.9], [.3, -1.62, -1.3], [.9, -1.62, -1.4]].map(p => new THREE.Vector3(...p))), 20, .025, 6), borracha));
  // braço curvo
  const curva = new THREE.CatmullRomCurve3([[0, -1.4, -.38], [0, -.5, -.55], [0, .3, -.5], [0, .95, -.18]].map(p => new THREE.Vector3(...p)));
  mic.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 36, .25, 18), corpo));
  box(claro, .16, 1.2, .06, [0, -.2, -.3]);   // trilho de foco
  // macro e micrométrico, dos dois lados
  const focos = [];
  for (const L of [-1, 1]) { focos.push(botao(.2, .1, [L * .26, -.68, -.48], true)); focos.push(botao(.11, .09, [L * .36, -.68, -.48], true)); cil(metal, .035, .035, .04, [L * .42, -.68, -.48]).rotation.z = Math.PI / 2; }
  // estágio com charriot e lâmina
  const estagio = new THREE.Group(); estagio.position.set(0, -.55, .22); mic.add(estagio);
  rbox(escuro, 1.12, .1, .9, .06, [0, 0, 0], estagio);
  const furo = new THREE.Mesh(new THREE.CircleGeometry(.07, 24), luzMat); furo.rotation.x = -Math.PI / 2; furo.position.set(0, .041, .03); estagio.add(furo);
  const charriot = new THREE.Group(); charriot.position.y = .045; estagio.add(charriot);
  box(metal, .62, .025, .06, [-.02, 0, -.15], charriot); box(metal, .06, .025, .3, [.3, 0, 0], charriot);
  const braco = box(metal, .04, .03, .16, [-.36, .005, .03], charriot); braco.rotation.y = .4;
  box(vidro, .72, .018, .25, [0, .01, .03], charriot);
  const amostraMat = new THREE.MeshBasicMaterial({ color: 0xff7fbf, transparent: true, opacity: .9 });
  const amostra = new THREE.Mesh(new THREE.CircleGeometry(.09, 24), amostraMat); amostra.rotation.x = -Math.PI / 2; amostra.position.set(0, .021, .03); charriot.add(amostra);
  const lamin = new THREE.Mesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 })); lamin.rotation.x = -Math.PI / 2; lamin.position.set(-.28, .021, .03); charriot.add(lamin);
  for (const L of [-1, 1]) { const c = box(metal, .2, .015, .04, [L * .2, .03, .14], charriot); c.rotation.y = L * .25; }
  for (const [y, r] of [[-.1, .06], [-.2, .05]]) { const b = botao(r, .07, [.52, y, .3], true, estagio); }
  // condensador com diafragma
  cil(claro, .12, .1, .16, [0, -.72, .25]); cil(escuro, .14, .14, .03, [0, -.82, .25]);
  const alav = box(acento, .2, .015, .02, [.15, -.82, .25]);
  // feixe
  const feixeMat = new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false });
  cil(feixeMat, .06, .12, .48, [0, -1.08, .27], mic, 20);
  // cabeça: corpo, revólver, cabeça binocular
  const cabeca = new THREE.Group(); cabeca.position.set(0, .55, .1); mic.add(cabeca);
  rbox(corpo, .56, .46, .62, .1, [0, .35, -.12], cabeca);
  box(acento, .57, .02, .63, [0, .13, -.12], cabeca);
  const rev = new THREE.Group(); rev.position.set(0, .1, .15); cabeca.add(rev);
  cil(metal, .22, .27, .12, [0, 0, 0], rev, 40);
  const cores = [0xff4d6d, 0xffd84d, 0x4dd47a, 0x4da6ff], objs = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2, ob = new THREE.Group();
    ob.position.set(Math.cos(a) * .14, -.06, Math.sin(a) * .14); ob.rotation.set(Math.sin(a) * .28, 0, -Math.cos(a) * .28);
    cil(metal, .07, .055, .22 + i * .04, [0, -.14 - i * .02, 0], ob, 20);
    cil(new THREE.MeshStandardMaterial({ color: cores[i], roughness: .4 }), .073, .073, .028, [0, -.08, 0], ob, 20);
    cil(escuro, .045, .03, .06, [0, -.28 - i * .04, 0], ob, 16);
    rev.add(ob); objs.push(ob);
  }
  // cabeça binocular inclinada
  const bino = new THREE.Group(); bino.position.set(0, .62, .02); bino.rotation.x = -.55; cabeca.add(bino);
  rbox(claro, .5, .22, .3, .08, [0, 0, 0], bino);
  cil(metal, .1, .1, .06, [0, -.14, 0], bino);
  const oculares = [];
  for (const L of [-1, 1]) {
    const oc = new THREE.Group(); oc.position.set(L * .13, .1, .12); bino.add(oc);
    cil(corpo, .07, .08, .34, [0, .17, 0], oc);
    cil(escuro, .065, .065, .14, [0, .4, 0], oc);
    const an = new THREE.Mesh(new THREE.TorusGeometry(.066, .014, 8, 24), acento); an.rotation.x = Math.PI / 2; an.position.y = .47; oc.add(an);
    cil(borracha, .075, .07, .05, [0, .5, 0], oc);
    oculares.push(oc);
  }
  mic.scale.setScalar(1.3);
  g.add(mic);
  // células H&E flutuando
  const cyto = new THREE.MeshStandardMaterial({ color: 0xff9fcf, roughness: .5, transparent: true, opacity: .85 });
  const nucM = new THREE.MeshStandardMaterial({ color: 0x5b2a8c, roughness: .45 });
  const cg = new THREE.SphereGeometry(.2, cheap ? 12 : 20, cheap ? 10 : 16), ng = new THREE.SphereGeometry(.08, 12, 10);
  for (let i = 0; i < (cheap ? 9 : 14); i++) {
    const m = new THREE.Mesh(cg, cyto), n = new THREE.Mesh(ng, nucM); n.position.set(.04, 0, .1); m.add(n);
    m.scale.set(1, 1, .6).multiplyScalar(.7 + Math.random() * .6);
    const r = 2.3 + Math.random() * 1.3, a = Math.random() * Math.PI * 2;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, (Math.random() - .5) * 4, Math.sin(a) * r * .5 - .6), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5), ph: Math.random() * 6 };
    g.add(m); items.push(m);
  }
  const ck = {}, rv = S(0), ry = S(-1.1), rx = S(0), sx = S(0); let alvoRev = 0, flash = 0, alvoX = 0;
  g.userData.offset = new THREE.Vector3(1.3, 0, 0);
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    if (burst) { alvoRev += Math.PI / 2; flash = 1; alvoX = alvoX ? 0 : .12; }
    flash = Math.max(0, flash - dt * 1.5);
    rev.rotation.y = spring(rv, alvoRev, 40, 9, dt);
    charriot.position.x = spring(sx, alvoX, 20, 7, dt);
    mic.rotation.y = spring(ry, -1.1 + Math.sin(t * .3) * .3 + (P ? THREE.MathUtils.clamp(P.x * .12, -.4, .4) : 0), 10, 5, dt);
    mic.rotation.x = spring(rx, P ? THREE.MathUtils.clamp(-P.y * .05, -.15, .15) : 0, 10, 5, dt);
    focos.forEach((f, i) => { f.rotation.x = t * (i % 2 ? 1.4 : .6); });
    dimmer.rotation.x = Math.sin(t * .5) * .8;
    alav.rotation.y = Math.sin(t * .8) * .5;
    feixeMat.opacity = .06 + Math.sin(t * 3) * .02 + flash * .25;
    luzMat.emissiveIntensity = .4 + flash * .8;
    amostraMat.color.setRGB(1, .5 + flash * .4, .75 + flash * .2);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) { _c.subVectors(p, P); const d = _c.length(); if (d < 1.6) u.vel.addScaledVector(_c.normalize(), (1 - d / 1.6) * 30 * dt); if (burst && d < 3.5) u.vel.addScaledVector(_c.normalize(), 8 * (1 - d / 3.5)); }
      if (I && I.sv) u.vel.y += I.sv * dt * 2.5;
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt;
    });
    mic.position.y = Math.sin(t * 1.1) * .08;
  };
  return g;
}

/* ======================= vacina (medicina preventiva) =======================
   Seringa de vidro com a dose âmbar, frascos e anticorpos (Y) flutuando em volta.
   Mouse perto: o êmbolo desce e a vacina sai pela agulha em gotas.
   Clique: aplica a dose de uma vez (jato) e espalha os frascos e anticorpos. */
function makeVaccine(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const AMB = COL.prev || 0xffb547;
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe9edf2, metalness: 1, roughness: .2 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: .35 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: .6 });
  const dose = new THREE.MeshPhysicalMaterial({ color: AMB, emissive: AMB, emissiveIntensity: .35, roughness: .15, clearcoat: 1, transparent: true, opacity: .9 });

  /* frascos (vidro + tampa âmbar) e anticorpos em Y, soltos em volta */
  const vialGeo = new THREE.CylinderGeometry(.2, .2, .55, 28), capGeo = new THREE.CylinderGeometry(.21, .21, .14, 28), fillGeo = new THREE.CylinderGeometry(.17, .17, .32, 24);
  const vialMat = glassMat(0xffffff, cheap, { thickness: .5 });
  const abMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: AMB, emissiveIntensity: .25, roughness: .3 });
  const armGeo = new THREE.CapsuleGeometry(.05, .32, 6, 12);
  function anticorpo() {
    const y = new THREE.Group();
    const tronco = new THREE.Mesh(armGeo, abMat); tronco.position.y = -.2; y.add(tronco);
    [-1, 1].forEach(s => { const b = new THREE.Mesh(armGeo, abMat); b.position.set(s * .14, .13, 0); b.rotation.z = -s * .62; y.add(b); });
    return y;
  }
  for (let i = 0; i < 16; i++) {
    let m;
    if (i % 2) { m = anticorpo(); }
    else {
      m = new THREE.Group();
      m.add(new THREE.Mesh(vialGeo, vialMat));
      const cap = new THREE.Mesh(capGeo, dose); cap.position.y = .34; m.add(cap);
      const f = new THREE.Mesh(fillGeo, dose); f.position.y = -.1; m.add(f);
    }
    const r = 1.7 + Math.random() * 1.6, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .8), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  /* seringa: eixo em y, agulha para baixo */
  const hero = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 2.6, 48, 1, true), glassMat(0xffffff, cheap, { side: THREE.DoubleSide, thickness: .4 }));
  hero.add(barrel);
  // marcas de graduação no vidro
  for (let i = 0; i < 9; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(i % 2 ? .1 : .18, .015, .01), white); k.position.set(-.3, -1 + i * .25, .41); hero.add(k); }
  const flange = new THREE.Mesh(new THREE.BoxGeometry(1.35, .08, .5), white); flange.position.y = 1.32; hero.add(flange);
  const fundo = new THREE.Mesh(new THREE.CylinderGeometry(.42, .2, .18, 40), white); fundo.position.y = -1.39; hero.add(fundo);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.09, .14, .26, 24), new THREE.MeshStandardMaterial({ color: AMB, roughness: .4 })); hub.position.y = -1.6; hero.add(hub);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.2, 10), chrome); needle.position.y = -2.32; hero.add(needle);
  const TIP_Y = -2.92;
  // dose: cilindro com a base fixa no fundo, a altura acompanha o êmbolo
  const liqGeo = new THREE.CylinderGeometry(.37, .37, 1, 40); liqGeo.translate(0, .5, 0);
  const liq = new THREE.Mesh(liqGeo, dose); liq.position.y = -1.28; hero.add(liq);
  // êmbolo: borracha + haste em cruz + apoio do polegar
  const plunger = new THREE.Group();
  const stopper = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .18, 40), rubber); plunger.add(stopper);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.9, .12), white); rod.position.y = 1.04; plunger.add(rod);
  const rod2 = rod.clone(); rod2.rotation.y = Math.PI / 2; plunger.add(rod2);
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .07, 40), white); thumb.position.y = 2.0; plunger.add(thumb);
  hero.add(plunger);
  hero.scale.setScalar(.72); hero.rotation.z = .55; g.add(hero);

  /* gotas da vacina saindo pela agulha */
  const DN = 60, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 10, 8), dose, DN);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dp = [], dv = [], dl = new Float32Array(DN); for (let i = 0; i < DN; i++) { dp.push(V()); dv.push(V()); }
  g.add(drops);
  let nextDrop = 0, acc = 0;
  const solta = (n, forca) => {
    hero.updateMatrix();
    const tip = _a.set(0, TIP_Y, 0).applyMatrix4(hero.matrix), dir = _b.set(0, -1, 0).applyQuaternion(hero.quaternion);
    for (let k = 0; k < n; k++) {
      const i = nextDrop = (nextDrop + 1) % DN;
      dp[i].copy(tip); dv[i].copy(dir).multiplyScalar(forca * (.7 + Math.random() * .6)).add(_c.set((Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .6));
      dl[i] = 1;
    }
  };

  const press = S(), tiltZ = S(.55), tiltX = S(), ck = {};
  const REST = 1.05, STROKE = 1.9;
  g.userData.offset = new THREE.Vector3(.3, .2, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .25) * .35;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    // êmbolo desce com o mouse perto; o clique aplica a dose de uma vez
    let near = 0;
    if (P) { const d = P.distanceTo(hero.position); near = THREE.MathUtils.clamp(1 - (d - .8) / 1.8, 0, 1); }
    if (burst) { press.v += 9; solta(26, 3.2); }
    const s = THREE.MathUtils.clamp(spring(press, near * .85, 30, 7, dt), 0, 1);
    const y = REST - s * STROKE;
    plunger.position.y = y;
    liq.scale.y = Math.max(.02, y - .09 - liq.position.y);
    if (s > .12) { acc += dt * (4 + s * 26); while (acc > 1) { acc -= 1; solta(1, 1.2 + s * 1.6); } }
    hero.rotation.z = spring(tiltZ, P ? .55 + THREE.MathUtils.clamp(-P.x * .15, -.4, .4) : .55, 20, 4, dt);
    hero.rotation.x = spring(tiltX, P ? THREE.MathUtils.clamp(P.y * .12, -.4, .4) : 0, 20, 4, dt);
    hero.position.y = Math.sin(t * 1.1) * .12;
    for (let i = 0; i < DN; i++) {
      if (dl[i] > 0) {
        dl[i] -= dt * .9; dv[i].y -= 4.5 * dt; dv[i].multiplyScalar(Math.exp(-.8 * dt)); dp[i].addScaledVector(dv[i], dt);
        _m.compose(dp[i], _q.identity(), _s.setScalar(Math.max(.0001, dl[i] * 1.3)));
      } else _m.compose(dp[i], _q.identity(), _s.setScalar(.0001));
      drops.setMatrixAt(i, _m);
    }
    _s.set(1, 1, 1); drops.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/* ======================= aperto de mãos (humanização) =======================
   Duas mãos direitas se cumprimentam: palmas frente a frente, os dedos de cada uma abraçam o dorso
   da outra e os polegares cruzam por cima. Dedos são tubos curvos que afinam até a ponta, com volume
   nas articulações; palma arredondada; punho mais fino que o antebraço; manga com punho dobrado.
   Uma mão é de vidro azul, a outra de vidro claro. Corações flutuam em volta.
   Mouse perto: o aperto balança e solta corações. Clique: aperto firme e revoada de corações. */
function makeHandshake(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const AZUL = COL.huma || 0x5aa9ff, ROSA = 0xff7aa8;

  /* ---------- corações ---------- */
  const hs = new THREE.Shape();
  hs.moveTo(0, -.5); hs.bezierCurveTo(-.15, -.35, -.55, -.12, -.55, .18); hs.bezierCurveTo(-.55, .45, -.3, .58, -.12, .5);
  hs.bezierCurveTo(-.05, .47, 0, .4, 0, .34); hs.bezierCurveTo(0, .4, .05, .47, .12, .5); hs.bezierCurveTo(.3, .58, .55, .45, .55, .18);
  hs.bezierCurveTo(.55, -.12, .15, -.35, 0, -.5);
  const heartGeo = new THREE.ExtrudeGeometry(hs, { depth: .22, bevelEnabled: true, bevelThickness: .08, bevelSize: .07, bevelSegments: 4, curveSegments: 18 });
  heartGeo.center();
  const fofo = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: cheap ? 0 : .7, clearcoatRoughness: .25, sheen: cheap ? 0 : .6, sheenColor: new THREE.Color(0xffffff), emissive: c, emissiveIntensity: .12 });
  const hMats = [fofo(ROSA), fofo(0x7fb9ff)];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(heartGeo, hMats[i % 2]); m.scale.setScalar(.38 + Math.random() * .22);
    const r = 2.5 + Math.random() * 1.3, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4.2;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .8), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  /* ---------- peças orgânicas ---------- */
  // tubo que segue uma curva e afina de r0 até r1, com leve volume nas articulações
  function tubo(pts, r0, r1, mat, juntas = 2) {
    const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const T = 48, R = 16, geo = new THREE.TubeGeometry(curva, T, 1, R, false), pos = geo.attributes.position;
    const c = V(), v = V();
    for (let i = 0; i <= T; i++) {
      const t = i / T; curva.getPointAt(t, c);
      let r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, .9));
      r *= 1 + .07 * Math.pow(Math.max(0, Math.sin(t * Math.PI * juntas)), 6);   // nós dos dedos
      for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    geo.computeVertexNormals();
    const grupo = new THREE.Group(); grupo.add(new THREE.Mesh(geo, mat));
    const ponta = new THREE.Mesh(new THREE.SphereGeometry(r1, 16, 12), mat); ponta.position.copy(curva.getPointAt(1)); grupo.add(ponta);
    const base = new THREE.Mesh(new THREE.SphereGeometry(r0, 16, 12), mat); base.position.copy(curva.getPointAt(0)); grupo.add(base);
    return grupo;
  }
  // corpo de revolução ao longo de x (antebraço, punho, manga), com seção levemente achatada
  function revolucao(perfil, mat, achata = .82) {
    const geo = new THREE.LatheGeometry(perfil.map(([x, r]) => new THREE.Vector2(r, x)), 40);
    geo.rotateZ(-Math.PI / 2); geo.scale(1, 1, achata);
    return new THREE.Mesh(geo, mat);
  }
  // palma: esfera deformada em "almofada" (mais grossa perto do punho, afinando nos dedos)
  function palma(mat) {
    const geo = new THREE.SphereGeometry(1, 40, 28), p = geo.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const x = v.x * .5, y = v.y * .52;
      const grossura = .3 - (v.x + 1) * .04;            // afina em direção aos dedos
      let z = v.z * grossura;
      z += -Math.pow(v.x, 2) * .05 * Math.sign(v.z || 1) * (v.z > 0 ? 1 : 0);  // palma levemente côncava
      p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }

  /* uma mão direita que vem da esquerda (-x), no estilo do emoji 3D 🤝: gordinha, macia, sem antebraço.
     Palma voltada para trás (-z), no plano z≈.15; o dorso estufado fica de frente para a câmera.
     Os dedos curtos e grossos passam pela frente da outra palma e dão a volta no dorso dela (z<0).
     A outra mão é esta mesma, girada 180° em y. */
  function mao(pele) {
    const h = new THREE.Group();
    // punho curto e arredondado (só o começo do pulso, como no emoji)
    h.add(revolucao([[-.46, 0], [-.48, .2], [-.6, .27], [-.74, .285], [-.86, .26], [-.94, .19], [-.98, .1], [-.99, 0]], pele, .8));
    // dorso/palma bem estufados
    const p = palma(pele); p.position.set(-.26, -.01, .15); p.rotation.set(0, .1, -.06); h.add(p);
    // dedos: curtos e grossos, encostados uns nos outros
    const dedos = [
      { y: .27, L: .96, r: .118 },  // indicador
      { y: .05, L: 1, r: .122 },    // médio
      { y: -.17, L: .96, r: .116 }, // anelar
      { y: -.37, L: .84, r: .1 },   // mínimo
    ];
    dedos.forEach(d => {
      const k = d.L, y = d.y;
      const pts = [
        V().set(.02, y, .2),
        V().set(.26 * k, y, .19),
        V().set(.46 * k, y - .02, .04),
        V().set(.48 * k, y - .05, -.18),
        V().set(.34 * k, y - .07, -.34),
      ];
      h.add(tubo(pts, d.r, d.r * .9, pele, 2));
    });
    // polegar gordinho deitado por cima do dorso da outra mão
    h.add(tubo([V().set(-.5, .26, .24), V().set(-.3, .46, .28), V().set(-.06, .56, .22), V().set(.14, .56, .12), V().set(.26, .5, .04)], .155, .13, pele, 1.4));
    return h;
  }
  // pele fosca e aveludada, como o emoji 3D: sem verniz, sombra suave
  const pele = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .72, metalness: 0, sheen: cheap ? 0 : 1, sheenColor: new THREE.Color(0xffd6c2), sheenRoughness: .6, emissive: c, emissiveIntensity: .1, envMapIntensity: .55 });
  const peleA = pele(0xc98f6d), peleB = pele(0xdfa983);
  const aperto = new THREE.Group();
  const maoA = mao(peleA), maoB = mao(peleB);
  maoB.rotation.y = Math.PI; maoB.position.z = .02;
  aperto.add(maoA, maoB);
  aperto.scale.setScalar(1.85); aperto.rotation.set(.3, -.28, -.42); g.add(aperto);
  const brilho = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 16), new THREE.MeshBasicMaterial({ color: ROSA, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  aperto.add(brilho);

  /* ---------- corações que sobem do aperto ---------- */
  const CN = 36, sobe = new THREE.InstancedMesh(heartGeo, hMats[0], CN); sobe.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const cp = [], cv = [], cl = new Float32Array(CN); for (let i = 0; i < CN; i++) { cp.push(V()); cv.push(V()); }
  g.add(sobe);
  let prox = 0, acc = 0;
  const solta = (n, forca) => {
    for (let k = 0; k < n; k++) {
      const i = prox = (prox + 1) % CN;
      cp[i].set((Math.random() - .5) * .5, .45, (Math.random() - .5) * .4).applyMatrix4(aperto.matrix);
      cv[i].set((Math.random() - .5) * 1.4 * forca, (1.2 + Math.random()) * forca, (Math.random() - .5) * forca); cl[i] = 1;
    }
  };

  const amp = S(.05), ck = {}; let fase = 0, firme = 0;
  const RX = .3, RY = -.28;
  g.userData.offset = new THREE.Vector3(.2, .1, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .3) * .3;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    // balanço do aperto (sobe e desce como num cumprimento), mais forte com o mouse perto e no clique
    let near = 0;
    if (P) { const d = P.length(); near = THREE.MathUtils.clamp(1 - (d - .6) / 1.8, 0, 1); }
    if (burst) { firme = 1; solta(18, 1.5); }
    firme = Math.max(0, firme - dt * 1.4);
    const a = spring(amp, .04 + near * .08 + firme * .18, 20, 6, dt);
    fase += dt * (2 + near * 3 + firme * 6);
    aperto.rotation.set(RX, RY, -.42 + Math.sin(fase) * a);
    aperto.position.y = Math.sin(fase) * a * .7 + Math.sin(t * 1.1) * .07;
    brilho.material.opacity = Math.min(.3, near * .15 + firme * .3);
    brilho.scale.setScalar(1 + firme * .6);
    aperto.updateMatrix();
    if (near > .2) { acc += dt * near * 5; while (acc > 1) { acc -= 1; solta(1, .8); } }
    for (let i = 0; i < CN; i++) {
      if (cl[i] > 0) {
        cl[i] -= dt * .55; cv[i].multiplyScalar(Math.exp(-.9 * dt)); cv[i].y += .25 * dt; cp[i].addScaledVector(cv[i], dt);
        _q.setFromEuler(new THREE.Euler(0, t * 2 + i, Math.sin(t * 3 + i) * .3));
        _m.compose(cp[i], _q, _s.setScalar(Math.max(.0001, Math.sin(Math.min(1, cl[i]) * Math.PI) * .2)));
      } else _m.compose(cp[i], _q.identity(), _s.setScalar(.0001));
      sobe.setMatrixAt(i, _m);
    }
    _s.set(1, 1, 1); _q.identity(); sobe.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/* ======================= balões de diálogo (Humanização) =======================
   Dois balões de conversa de vidro, um azul e um claro, que se revezam: quem "fala" cresce um pouco
   e as reticências pulam nele. Balõezinhos e corações flutuam em volta.
   Mouse perto: os balões viram para o mouse e a conversa acelera. Clique: os dois pulam e soltam corações. */
function makeDialogo(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const AZUL = COL.huma || 0x5aa9ff, ROSA = 0xff7aa8;

  // balão: retângulo arredondado com o rabinho embaixo, de um lado ou do outro
  function balaoGeo(w, h, r, lado, prof = .34) {
    const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
    const ta = lado < 0 ? x0 + r + .05 : x1 - r - .45, tb = ta + .4, tp = lado < 0 ? x0 + .08 : x1 - .08;
    s.moveTo(x0 + r, y0);
    if (lado < 0) { s.lineTo(ta, y0); s.quadraticCurveTo(ta - .02, y0 - .22, tp, y0 - .42); s.quadraticCurveTo(ta + .2, y0 - .14, tb, y0); }
    s.lineTo(lado > 0 ? ta : x1 - r, y0);
    if (lado > 0) { s.quadraticCurveTo(ta + .2, y0 - .14, tp, y0 - .42); s.quadraticCurveTo(tb + .02, y0 - .22, tb, y0); s.lineTo(x1 - r, y0); }
    s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelThickness: .1, bevelSize: .09, bevelSegments: cheap ? 2 : 4, curveSegments: cheap ? 8 : 14 });
    geo.translate(0, 0, -prof / 2); return geo;
  }
  const dotGeo = new THREE.SphereGeometry(.1, 16, 12);
  function balao(cor, lado, w, h) {
    const b = new THREE.Group();
    const corpo = new THREE.Mesh(balaoGeo(w, h, .42, lado), glassMat(cor, cheap, { thickness: .8 }));
    b.add(corpo);
    const dm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .3 });
    const dots = [-1, 0, 1].map(k => { const d = new THREE.Mesh(dotGeo, dm); d.position.set(k * .32, 0, .33); b.add(d); return d; });
    b.userData = { dots, dm, fala: S(0), pulo: S(0), olha: S(0), olhaX: S(0) };
    return b;
  }
  const A = balao(AZUL, -1, 1.9, 1.15), B = balao(0xffffff, 1, 1.6, 1);
  A.position.set(-.62, .5, 0); B.position.set(.72, -.62, .35);
  const par = new THREE.Group(); par.add(A, B); g.add(par);

  /* em volta: balõezinhos e corações */
  const hs = new THREE.Shape();
  hs.moveTo(0, -.5); hs.bezierCurveTo(-.15, -.35, -.55, -.12, -.55, .18); hs.bezierCurveTo(-.55, .45, -.3, .58, -.12, .5);
  hs.bezierCurveTo(-.05, .47, 0, .4, 0, .34); hs.bezierCurveTo(0, .4, .05, .47, .12, .5); hs.bezierCurveTo(.3, .58, .55, .45, .55, .18);
  hs.bezierCurveTo(.55, -.12, .15, -.35, 0, -.5);
  const heartGeo = new THREE.ExtrudeGeometry(hs, { depth: .2, bevelEnabled: true, bevelThickness: .07, bevelSize: .06, bevelSegments: 3, curveSegments: 12 });
  heartGeo.center();
  const miniGeo = balaoGeo(1, .66, .26, 1, .2);
  const fofo = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: cheap ? 0 : .7, clearcoatRoughness: .25, emissive: c, emissiveIntensity: .12 });
  const mats = [fofo(ROSA), fofo(0x7fb9ff), fofo(0xffffff)];
  for (let i = 0; i < 14; i++) {
    const coracao = i % 3 === 0;
    const m = new THREE.Mesh(coracao ? heartGeo : miniGeo, mats[i % 3]); m.scale.setScalar(coracao ? .34 + Math.random() * .2 : .4 + Math.random() * .25);
    const r = 2.5 + Math.random() * 1.3, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4.2;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .8), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.1), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  /* corações que sobem no clique */
  const CN = 18, sobe = new THREE.InstancedMesh(heartGeo, mats[0], CN), cp = [], cv = [], cl = new Float32Array(CN);
  for (let i = 0; i < CN; i++) { cp.push(V()); cv.push(V()); _m.compose(cp[i], _q.identity(), _s.setScalar(.0001)); sobe.setMatrixAt(i, _m); }
  _s.set(1, 1, 1); sobe.frustumCulled = false; g.add(sobe);
  let prox = 0;
  const solta = (n, forca, de) => {
    for (let k = 0; k < n; k++) {
      const i = prox = (prox + 1) % CN;
      cp[i].copy(de.position).add(par.position); cp[i].z += .4; cp[i].x += (Math.random() - .5) * .8;
      cv[i].set((Math.random() - .5) * 1.4 * forca, (1.2 + Math.random()) * forca, (Math.random() - .5) * forca); cl[i] = 1;
    }
  };

  const ck = {}; let vez = 0, relogio = 0, acc = 0;
  g.userData.offset = new THREE.Vector3(.2, .1, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .3) * .28;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    // conversa: os dois se revezam; com o mouse perto ela acelera
    let near = 0;
    if (P) { const d = P.length(); near = THREE.MathUtils.clamp(1 - (d - .6) / 2, 0, 1); }
    relogio += dt * (1 + near * 1.2);
    if (relogio > 2.6) { relogio = 0; vez = 1 - vez; }
    if (burst) { A.userData.pulo.v += 5; B.userData.pulo.v += 5; solta(7, 1.4, A); solta(7, 1.4, B); }
    [A, B].forEach((b, i) => {
      const u = b.userData, falando = vez === i;
      const f = spring(u.fala, falando ? 1 : 0, 30, 8, dt);
      const pl = spring(u.pulo, 0, 40, 7, dt);
      b.scale.setScalar(.92 + f * .1);
      const base = i ? -.62 : .5;
      b.position.y = base + Math.sin(t * 1.3 + i * 2) * .07 + pl * .25;
      // vira para o mouse
      const alvoY = P ? THREE.MathUtils.clamp((P.x - b.position.x) * .18, -.4, .4) : 0, alvoX = P ? THREE.MathUtils.clamp(-(P.y - b.position.y) * .15, -.3, .3) : 0;
      b.rotation.y = spring(u.olha, alvoY, 14, 6, dt); b.rotation.x = spring(u.olhaX, alvoX, 14, 6, dt);
      b.rotation.z = (i ? -.07 : .08) + Math.sin(t * .9 + i) * .03 - pl * .12 * (i ? -1 : 1);
      u.dots.forEach((d, k) => {
        const onda = falando ? Math.max(0, Math.sin(t * (7 + near * 4) - k * .9)) : 0;
        d.position.y = onda * .14; d.scale.setScalar(.8 + onda * .35);
      });
      u.dm.emissiveIntensity = .2 + f * .55;
    });
    if (near > .3) { acc += dt * near * 2; while (acc > 1) { acc -= 1; solta(1, .8, vez ? B : A); } }
    for (let i = 0; i < CN; i++) {
      if (cl[i] > 0) {
        cl[i] -= dt * .55; cv[i].multiplyScalar(Math.exp(-.9 * dt)); cv[i].y += .25 * dt; cp[i].addScaledVector(cv[i], dt);
        _q.setFromEuler(new THREE.Euler(0, t * 2 + i, Math.sin(t * 3 + i) * .3));
        _m.compose(cp[i], _q, _s.setScalar(Math.max(.0001, Math.sin(Math.min(1, cl[i]) * Math.PI) * .2)));
      } else _m.compose(cp[i], _q.identity(), _s.setScalar(.0001));
      sobe.setMatrixAt(i, _m);
    }
    _s.set(1, 1, 1); _q.identity(); sobe.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/* ======================= livro se abrindo (português) =======================
   Livro de capa coral aberto em V, com os dois blocos de páginas e folhas que viram de um lado
   para o outro. Mini livros e folhas soltas flutuam em volta.
   Mouse perto: o livro se abre mais e as folhas viram mais rápido. Clique: uma rajada de folhas vira de uma vez. */
function makeBook(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const CORAL = COL.port || 0xff8a5b;
  const capa = new THREE.MeshPhysicalMaterial({ color: CORAL, roughness: .45, clearcoat: cheap ? 0 : .6, clearcoatRoughness: .3, sheen: cheap ? 0 : .6, sheenColor: new THREE.Color(0xffd0bd), emissive: CORAL, emissiveIntensity: .03, envMapIntensity: .6 });
  const capaInt = new THREE.MeshStandardMaterial({ color: 0xc8553a, roughness: .7 });
  // papel creme e fosco, sem brilho próprio: no hub o bloom acendia o branco puro
  const papel = new THREE.MeshStandardMaterial({ color: 0xcdbd9f, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .35 });
  const bordaPag = new THREE.MeshStandardMaterial({ color: 0xb9a88a, roughness: 1, envMapIntensity: .35 });
  const linha = new THREE.MeshBasicMaterial({ color: 0x6f6658, transparent: true, opacity: .6 });
  const W = 1.4, H = 1.9;

  /* metade do livro: capa + bloco de páginas + linhas de texto, articulada na lombada (x = 0) */
  function metade(lado) {
    const h = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(W + .08, H + .12, .06), [capa, capa, capa, capa, lado > 0 ? capaInt : capa, lado > 0 ? capa : capaInt]);
    c.position.set(lado * (W + .08) / 2, 0, -.05); h.add(c);
    const bloco = new THREE.Mesh(new THREE.BoxGeometry(W, H, .12), [bordaPag, bordaPag, bordaPag, bordaPag, papel, papel]);
    bloco.position.set(lado * W / 2, 0, .04); h.add(bloco);
    // "texto": linhas finas na página de cima
    for (let i = 0; i < 9; i++) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(i % 4 === 3 ? W * .45 : W * .72, .022), linha);
      l.position.set(lado * W / 2 + (i % 4 === 3 ? -lado * W * .12 : 0), H * .36 - i * .18, .101); h.add(l);
    }
    return h;
  }
  const livro = new THREE.Group();
  const esq = metade(-1), dir = metade(1);
  livro.add(esq, dir);
  // lombada arredondada
  const lomb = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, H + .12, 20, 1, false, Math.PI / 2, Math.PI), capa);
  lomb.position.z = -.09; livro.add(lomb);

  /* folhas que viram: plano articulado na lombada, que se curva no meio da virada */
  const NF = 6, folhas = [];
  for (let i = 0; i < NF; i++) {
    const geo = new THREE.PlaneGeometry(W * .98, H * .97, 16, 1); geo.translate(W * .49, 0, 0);
    const f = new THREE.Mesh(geo, papel); f.userData = { base: geo.attributes.position.array.slice(), t: i / NF };
    livro.add(f); folhas.push(f);
  }
  const abertura = S(.9);   // ângulo de cada metade em relação ao plano (0 = fechado, PI/2 = plano)
  function poseFolha(f, p, a) {
    // p de 0 (deitada na página da direita) a 1 (deitada na da esquerda)
    const ang = THREE.MathUtils.lerp(-a, a - Math.PI, p);   // gira em torno da lombada, passando pela frente (por dentro do V)
    const curva = Math.sin(p * Math.PI) * .35;
    const pos = f.geometry.attributes.position, b = f.userData.base;
    for (let k = 0; k < pos.count; k++) {
      const x = b[k * 3], u = x / W;                       // 0 na lombada, 1 na borda
      const dz = -Math.sin(u * Math.PI * .9) * curva;      // a folha "barriga" enquanto vira
      pos.setXYZ(k, x, b[k * 3 + 1], dz);
    }
    pos.needsUpdate = true; f.geometry.computeVertexNormals();
    f.rotation.y = ang; f.position.z = .1;
  }
  livro.rotation.set(-.42, 0, 0); livro.scale.setScalar(1.25);
  g.add(livro);

  /* mini livros e folhas soltas flutuando em volta */
  const cores = [CORAL, 0x5aa9ff, 0x38f5a3, 0xffb547, 0x9a5bff];
  for (let i = 0; i < 14; i++) {
    let m;
    if (i % 3 === 2) { m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .56), papel); }
    else {
      const cor = new THREE.MeshStandardMaterial({ color: new THREE.Color(cores[i % cores.length]).multiplyScalar(.7), roughness: .75, envMapIntensity: .4 });
      m = new THREE.Group();
      const cv = new THREE.Mesh(new THREE.BoxGeometry(.5, .66, .12), [bordaPag, cor, cor, cor, cor, cor]); m.add(cv);
    }
    const r = 2.3 + Math.random() * 1.4, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4.2;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .5 - .6), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  const ck = {}; let rajada = 0, vel = .22;
  g.userData.offset = new THREE.Vector3(.2, 0, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .3) * .25;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    let near = 0;
    if (P) { const d = P.length(); near = THREE.MathUtils.clamp(1 - (d - .8) / 2, 0, 1); }
    if (burst) rajada = 1;
    rajada = Math.max(0, rajada - dt * .8);
    // abre mais com o mouse perto (de ~60° a quase plano)
    const a = spring(abertura, .9 - near * .45 - rajada * .25, 16, 6, dt);
    esq.rotation.y = a; dir.rotation.y = -a;
    vel = .2 + near * .45 + rajada * 1.6;
    folhas.forEach((f, i) => {
      f.userData.t = (f.userData.t + dt * vel / NF * (1 + i * .04)) % 1;
      const p = THREE.MathUtils.smootherstep(f.userData.t, .08, .92);
      poseFolha(f, p, a);
    });
    livro.position.y = Math.sin(t * 1.1) * .08;
  };
  return g;
}

/* ======================= negatoscópio com RX de tórax (Propedêutica de imagem) =======================
   Painel de luz com uma radiografia estilizada: coluna, costelas, clavículas, coração e cúpulas.
   Uma faixa de "varredura" desce o filme; com o mouse perto ela segue o cursor; clique dá um flash. */
function makeRaiox(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const COR = COL.img || 0x9fd3ff;
  const caixa = new THREE.MeshPhysicalMaterial({ color: 0x1b2633, roughness: .35, metalness: .4, clearcoat: cheap ? 0 : .7, envMapIntensity: .8 });
  const luz = new THREE.MeshBasicMaterial({ color: 0x0d1a26 });
  const osso = new THREE.MeshBasicMaterial({ color: 0xdcecff, transparent: true, opacity: .82 });
  const tecido = new THREE.MeshBasicMaterial({ color: 0x8fb4d6, transparent: true, opacity: .35 });
  const W = 2.2, H = 2.6;
  const painel = new THREE.Group();
  const moldura = new THREE.Mesh(new THREE.BoxGeometry(W + .22, H + .22, .16), caixa); moldura.position.z = -.1; painel.add(moldura);
  const filme = new THREE.Mesh(new THREE.PlaneGeometry(W, H), luz); filme.position.z = -.015; painel.add(filme);
  const tubo = (pts, r, mat) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 24, r, 6), mat); painel.add(m); return m; };
  // coluna
  for (let i = 0; i < 11; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(.13, .15, .02), osso); v.position.set(0, .95 - i * .19, 0); painel.add(v); }
  // costelas: arcos dos dois lados
  for (let i = 0; i < 8; i++) {
    const y = .78 - i * .2, w = .55 + Math.sin((i + 1) / 9 * Math.PI) * .38;
    for (const L of [-1, 1]) tubo([[L * .08, y], [L * w * .7, y + .1], [L * w, y - .08], [L * w * .82, y - .32]], .018, osso);
  }
  for (const L of [-1, 1]) tubo([[L * .1, 1.02], [L * .5, 1.08], [L * .9, 1.0]], .03, osso);          // clavículas
  const cor = new THREE.Mesh(new THREE.CircleGeometry(.42, 32), tecido); cor.scale.set(1.1, .9, 1); cor.position.set(.12, -.48, .005); painel.add(cor);
  for (const L of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(.5, 32, 0, Math.PI), tecido); d.scale.set(1.15, .35, 1); d.position.set(L * .5, -1.05, .004); painel.add(d); }
  // faixa de varredura
  const scanMat = new THREE.MeshBasicMaterial({ color: COR, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(W, .12), scanMat); scan.position.z = .02; painel.add(scan);
  painel.rotation.set(-.12, 0, 0); painel.scale.setScalar(1.15);
  g.add(painel);
  // pequenos "filmes" e cruzes de medida flutuando
  for (let i = 0; i < 12; i++) {
    const m = i % 2 ? new THREE.Mesh(new THREE.PlaneGeometry(.42, .52), new THREE.MeshBasicMaterial({ color: 0x23384d, transparent: true, opacity: .8, side: THREE.DoubleSide }))
                    : new THREE.Mesh(new THREE.TorusGeometry(.14, .025, 8, 24), new THREE.MeshStandardMaterial({ color: COR, emissive: COR, emissiveIntensity: .25, roughness: .4 }));
    const r = 2.4 + Math.random() * 1.3, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4.2;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .5 - .6), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5), ph: Math.random() * 6 };
    g.add(m); items.push(m);
  }
  const ck = {}, sy = S(0); let flash = 0;
  g.userData.offset = new THREE.Vector3(.2, 0, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .3) * .3;
    const P = localPointer(g, I), burst = clicked(ck, I);
    if (burst) flash = 1;
    flash = Math.max(0, flash - dt * 1.4);
    const alvo = P && Math.abs(P.x) < 2 ? THREE.MathUtils.clamp(P.y / 1.15, -H / 2, H / 2) : Math.sin(t * .7) * H * .45;
    scan.position.y = spring(sy, alvo, 18, 7, dt);
    scanMat.opacity = .35 + Math.sin(t * 6) * .08 + flash * .5;
    luz.color.setRGB(.05 + flash * .5, .1 + flash * .55, .15 + flash * .6);
    osso.opacity = .7 + flash * .3;
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) { _c.subVectors(p, P); const d = _c.length(); if (d < 1.6) u.vel.addScaledVector(_c.normalize(), (1 - d / 1.6) * 30 * dt); if (burst && d < 3.5) u.vel.addScaledVector(_c.normalize(), 8 * (1 - d / 3.5)); }
      if (I && I.sv) u.vel.y += I.sv * dt * 2.5;
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    painel.position.y = Math.sin(t * 1.1) * .08;
  };
  return g;
}

/* ======================= sapão de jaleco (página inicial) =======================
   Mascote nosso, inspirado no "Sapão" da atlética (sem nenhuma logo): sapo verde vivo musculoso,
   tronco esculpido em V com peitoral e tanquinho no mesmo verde da pele, trapézio alto, braços
   enormes cruzados com mãos de 4 dedos, pernas grossas em base larga com pés largos de 4 dedos,
   calção preto, jaleco branco aberto com gola estruturada, lapelas chanfradas, bolsos, caneta e
   mangas dobradas, estetoscópio completo no tronco, olhos brancos grandes com pupila preta em V
   que seguem o cursor e piscam pelas pálpebras, e sorriso cerrado com dentes brancos. Em volta
   flutuam bolhas e vitórias-régias (sempre atrás dele). Clique: pulo + coaxar (papo infla). */
function makeFrog(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];

  /* ---------- texturas procedurais leves (cores vivas e limpas) ---------- */
  function makeSkinTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#3ab43f'); grd.addColorStop(.5, '#48c74c'); grd.addColorStop(1, '#339e38');
    x.fillStyle = grd; x.fillRect(0, 0, 256, 256);
    let seed = 42;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 28; i++) {
      const px = rnd() * 256, py = rnd() * 256, rx = 8 + rnd() * 16, ry = 6 + rnd() * 12, rot = rnd() * Math.PI;
      x.save(); x.translate(px, py); x.rotate(rot);
      x.fillStyle = `rgba(24, 86, 29, ${.42 + rnd() * .26})`;
      x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    for (let i = 0; i < 110; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = .8 + rnd() * 2.0;
      x.fillStyle = i % 3 === 0 ? 'rgba(145, 240, 125, .12)' : 'rgba(18, 66, 22, .12)';
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  function makeCleanSkinTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, '#40bc45'); grd.addColorStop(.55, '#4cc950'); grd.addColorStop(1, '#37a43c');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function makeEyeTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d');
    x.fillStyle = '#f5f8f6'; x.fillRect(0, 0, 256, 256);
    x.save(); x.translate(128, 128); x.scale(.5, 1); // compensa projeção 2:1 da esfera UV
    const rim = x.createRadialGradient(0, 0, 60, 0, 0, 128);
    rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(130,148,142,.40)');
    x.fillStyle = rim; x.beginPath(); x.arc(0, 0, 128, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#06080a';
    x.beginPath(); x.ellipse(0, 2, 24, 29, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(-9, -9, 7.5, 0, Math.PI * 2); x.fill();
    x.restore();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function makePadTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    const grd = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    grd.addColorStop(0, '#58be56'); grd.addColorStop(.75, '#36913c'); grd.addColorStop(1, '#236629');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(170, 235, 130, .28)'; x.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); x.stroke();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  const skinTex = makeSkinTex(), cleanSkinTex = makeCleanSkinTex(), eyeTex = makeEyeTex(), padTex = makePadTex();

  /* ---------- materiais vivos e nítidos (fog:false evita o véu escuro do palco a z=12) ---------- */
  const pele = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: skinTex, roughness: .54, metalness: 0, fog: false,
    sheen: cheap ? 0 : .25, sheenColor: new THREE.Color(0x90f082), sheenRoughness: .7, envMapIntensity: .75
  });
  const peleLisa = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: cleanSkinTex, roughness: .56, metalness: 0, fog: false,
    sheen: cheap ? 0 : .22, sheenColor: new THREE.Color(0x98f28a), sheenRoughness: .7, envMapIntensity: .72
  });
  const papoM = new THREE.MeshPhysicalMaterial({
    color: 0x54c656, roughness: .58, fog: false,
    sheen: cheap ? 0 : .2, sheenColor: new THREE.Color(0xa6f596), sheenRoughness: .75, envMapIntensity: .68
  });
  const jaleco = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fb, roughness: .72, fog: false, sheen: cheap ? 0 : .28, sheenColor: new THREE.Color(0xffffff),
    sheenRoughness: .78, envMapIntensity: .7, side: THREE.DoubleSide
  });
  const jalecoBorda = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0, roughness: .7, fog: false, sheen: cheap ? 0 : .24, sheenColor: new THREE.Color(0xffffff),
    sheenRoughness: .78, envMapIntensity: .68
  });
  const shortM = new THREE.MeshPhysicalMaterial({ color: 0x1a2027, roughness: .8, fog: false, sheen: cheap ? 0 : .2, sheenColor: new THREE.Color(0x475569), envMapIntensity: .45 });
  const denteM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .26, fog: false, envMapIntensity: .75 });
  const bocaM = new THREE.MeshStandardMaterial({ color: 0x0a0d0b, roughness: .92, fog: false, envMapIntensity: .12 });
  const olhoM = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: eyeTex, roughness: .14, fog: false, clearcoat: cheap ? 0 : .6, clearcoatRoughness: .1, envMapIntensity: .8
  });
  const metalM = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: .88, roughness: .24, fog: false, envMapIntensity: .95 });
  const tuboM = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: .48, fog: false, envMapIntensity: .45 });
  const acentoHub = new THREE.MeshStandardMaterial({ color: 0xd8ff3d, emissive: 0x455808, emissiveIntensity: .25, roughness: .4, fog: false });

  /* ---------- helpers geométricos ---------- */
  const sculpt = (geo, fn) => {
    const p = geo.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals(); return geo;
  };
  const bola = (mat, p, s, r = [0, 0, 0], seg = [28, 20]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, cheap ? Math.min(18, seg[0]) : seg[0], cheap ? Math.min(14, seg[1]) : seg[1]), mat);
    m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); return m;
  };
  // membro contínuo com raio variável e seção levemente oval/muscular
  const membro = (mat, pts, rs, oval = [1, 1], segT = 36, segR = 18) => {
    const curva = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const T = cheap ? Math.min(24, segT) : segT, R = cheap ? Math.min(12, segR) : segR;
    const geo = new THREE.TubeGeometry(curva, T, 1, R, false), pos = geo.attributes.position, c = V(), v = V();
    const raio = t => {
      const x = t * (rs.length - 1), i = Math.min(rs.length - 2, Math.floor(x)), f = x - i;
      const k = f * f * (3 - 2 * f); return rs[i] + (rs[i + 1] - rs[i]) * k;
    };
    for (let i = 0; i <= T; i++) {
      curva.getPointAt(i / T, c); const r = raio(i / T);
      for (let j = 0; j <= R; j++) {
        const n = i * (R + 1) + j, a = (j / R) * Math.PI * 2;
        const aniso = Math.hypot(Math.cos(a) * oval[0], Math.sin(a) * oval[1]);
        v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(r * aniso).add(c);
        pos.setXYZ(n, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    const gr = new THREE.Group(); gr.add(new THREE.Mesh(geo, mat));
    [[0, rs[0]], [1, rs[rs.length - 1]]].forEach(([t, r]) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, cheap ? 12 : 16, cheap ? 10 : 12), mat);
      e.position.copy(curva.getPointAt(t)); gr.add(e);
    });
    return gr;
  };

  const sapo = new THREE.Group();

  /* ---------- tronco esculpido em V (mesmo verde vivo no peitoral e tanquinho) ---------- */
  const tronco = new THREE.Group(); sapo.add(tronco);
  const torsoGeo = sculpt(new THREE.SphereGeometry(1, cheap ? 30 : 48, cheap ? 22 : 36), v => {
    const x = v.x, y = v.y, z = v.z;
    const vTaper = y > -.15
      ? 1.02 + .33 * Math.exp(-Math.pow((y - .38) / .42, 2))
      : .74 + .26 * Math.exp(-Math.pow((y + .15) / .52, 2));
    let depth = .68 + .16 * Math.exp(-Math.pow((y - .25) / .48, 2));
    if (z > 0 && y > -.15 && y < .72) {
      const pecY = Math.exp(-Math.pow((y - .30) / .28, 2));
      const pecX = Math.exp(-Math.pow((Math.abs(x) - .44) / .34, 2));
      const sternal = 1 - .36 * Math.exp(-Math.pow(x / .12, 2));
      depth += .22 * pecY * pecX * sternal * z;
    }
    if (z < 0 && y > -.2 && y < .7) {
      const backY = Math.exp(-Math.pow((y - .32) / .38, 2));
      const spine = Math.exp(-Math.pow(x / .16, 2));
      depth += (.14 * backY - .09 * spine * backY) * (-z);
    }
    const trap = y > .55 ? .16 * Math.exp(-Math.pow((Math.abs(x) - .34) / .28, 2)) * (y - .55) : 0;
    v.x = x * vTaper; v.y = y * 1.12 + .06 + trap * .9; v.z = z * depth;
  });
  tronco.add(new THREE.Mesh(torsoGeo, peleLisa));
  [-1, 1].forEach(s => {
    tronco.add(bola(peleLisa, [s * .48, .88, -.06], [.48, .28, .38], [0, 0, s * -.46], [22, 16]));
    [
      { y: -.12, z: .765, sx: .178, sy: .092, ox: .168 },
      { y: -.34, z: .705, sx: .165, sy: .088, ox: .156 },
      { y: -.55, z: .615, sx: .148, sy: .084, ox: .142 }
    ].forEach(ab => {
      tronco.add(bola(peleLisa, [s * ab.ox, ab.y, ab.z], [ab.sx, ab.sy, .082], [0, s * .18, s * -.06], [18, 14]));
    });
    for (let k = 0; k < 2; k++) tronco.add(bola(peleLisa, [s * .72, -.06 - k * .17, .38 - k * .04], [.16, .07, .14], [0, s * .5, s * -.25], [14, 10]));
  });

  /* ---------- calção preto limpo ---------- */
  const calcao = new THREE.Group(); sapo.add(calcao);
  calcao.add(bola(shortM, [0, -.92, 0], [.78, .38, .62], [0, 0, 0], [26, 18]));
  const cos = new THREE.Mesh(new THREE.TorusGeometry(.68, .062, 10, 32), shortM);
  cos.rotation.x = Math.PI / 2; cos.scale.set(1.06, .84, 1); cos.position.y = -.70; calcao.add(cos);
  [-1, 1].forEach(s => {
    const pernaShort = new THREE.Mesh(new THREE.CylinderGeometry(.42, .48, .52, 24), shortM);
    pernaShort.position.set(s * .44, -1.10, .03); pernaShort.rotation.z = s * .22; calcao.add(pernaShort);
  });

  /* ---------- jaleco branco aberto (gola estruturada, lapelas chanfradas, bolsos e caneta) ---------- */
  const jalecoGrp = new THREE.Group(); tronco.add(jalecoGrp);
  const coatGeo = sculpt(new THREE.CylinderGeometry(1.18, 1.52, 2.55, cheap ? 32 : 48, cheap ? 14 : 22, true, Math.PI * .26, Math.PI * 1.48), v => {
    const ny = (v.y + 1.275) / 2.55, ang = Math.atan2(v.x, v.z);
    const waist = 1 - .12 * Math.exp(-Math.pow((ny - .52) / .22, 2));
    const shoulder = ny > .84 ? 1 - .13 * Math.pow((ny - .84) / .16, 1.5) : 1;
    const flare = Math.pow(Math.max(0, 1 - ny * 1.65), 1.6) * .22 * Math.abs(Math.sin(ang));
    const fold = (1 - ny) * .055 * Math.sin(ang * 6.0);
    v.x *= (waist * shoulder + flare + fold) * 1.07;
    v.z *= (waist * shoulder + fold * .7) * .85;
    if (ny < .15) v.y -= (1 - ny / .15) * .08 * Math.max(0, -Math.cos(ang));
  });
  const coatMesh = new THREE.Mesh(coatGeo, jaleco); coatMesh.position.y = -.62; jalecoGrp.add(coatMesh);

  const collarGeo = sculpt(new THREE.CylinderGeometry(.82, .74, .48, cheap ? 24 : 36, 8, true, Math.PI * .28, Math.PI * 1.44), v => {
    const ny = (v.y + .24) / .48, ang = Math.atan2(v.x, v.z);
    v.x *= (1 + ny * .18) * 1.04; v.z *= (1 + ny * .12) * .88; v.y += ny * .08 * Math.abs(Math.sin(ang));
  });
  const collarMesh = new THREE.Mesh(collarGeo, jaleco); collarMesh.position.set(0, .92, -.12); jalecoGrp.add(collarMesh);

  const makeLapelGeo = s => {
    const pts = [[0, 0], [.26, .08], [.21, .28], [.31, .34], [.18, .72], [-.04, .66], [-.04, 0]];
    const sh = new THREE.Shape();
    pts.forEach(([px, py], i) => { if (i === 0) sh.moveTo(s * px, py); else sh.lineTo(s * px, py); });
    return new THREE.ExtrudeGeometry(sh, { depth: .045, bevelEnabled: !cheap, bevelSize: .007, bevelThickness: .007, bevelSegments: 2 });
  };
  const pktOpts = { depth: .035, bevelEnabled: !cheap, bevelSize: .005, bevelThickness: .005, bevelSegments: 2 };
  [-1, 1].forEach(s => {
    const lap = new THREE.Mesh(makeLapelGeo(s), jaleco);
    lap.position.set(s * .72, .08, .74); lap.scale.set(1, 1.04, 1); lap.rotation.set(-.14, s * -.52, s * .14); jalecoGrp.add(lap);

    const hemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * .78, .62, .64), new THREE.Vector3(s * .85, -.10, .68),
      new THREE.Vector3(s * 1.00, -.95, .74), new THREE.Vector3(s * 1.24, -1.82, .80)
    ]);
    jalecoGrp.add(new THREE.Mesh(new THREE.TubeGeometry(hemCurve, 24, .035, 8, false), jalecoBorda));

    const pShape = new THREE.Shape().moveTo(-.22, -.22).lineTo(.22, -.22).lineTo(.22, .22).lineTo(-.22, .22);
    const pkt = new THREE.Mesh(new THREE.ExtrudeGeometry(pShape, pktOpts), jalecoBorda);
    pkt.position.set(s * 1.12, -1.02, .48); pkt.rotation.set(.05, s * 1.02, s * -.08); jalecoGrp.add(pkt);
  });

  // bolso superior esquerdo + caneta com detalhe verde marca-texto
  const chestPktShape = new THREE.Shape().moveTo(-.14, -.16).lineTo(.14, -.16).lineTo(.14, .14).lineTo(-.14, .14);
  const chestPkt = new THREE.Mesh(new THREE.ExtrudeGeometry(chestPktShape, { depth: .028, bevelEnabled: !cheap, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }), jalecoBorda);
  chestPkt.position.set(.86, .18, .48); chestPkt.rotation.set(-.05, 1.05, .06); jalecoGrp.add(chestPkt);
  const caneta = new THREE.Mesh(new THREE.CylinderGeometry(.018, .016, .22, 10), metalM);
  caneta.position.set(.87, .32, .50); caneta.rotation.set(.1, 0, -.12); jalecoGrp.add(caneta);
  const tampaCaneta = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .06, 10), acentoHub);
  tampaCaneta.position.set(.885, .41, .51); tampaCaneta.rotation.set(.1, 0, -.12); jalecoGrp.add(tampaCaneta);

  for (let i = 0; i < 3; i++) {
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .02, 14), jalecoBorda);
    bt.rotation.set(Math.PI / 2, 0, -.4); bt.position.set(-.88 - i * .08, -.12 - i * .42, .70 + i * .03); jalecoGrp.add(bt);
  }

  /* ---------- estetoscópio completo (preso ao tronco, acompanha a respiração) ---------- */
  const steto = new THREE.Group(); tronco.add(steto);
  const stCur = new THREE.CatmullRomCurve3([
    [-.46, .20, .93], [-.62, .58, .82], [-.54, .95, .32], [0, 1.08, -.16], [.54, .95, .32], [.62, .56, .84], [.46, .12, .96]
  ].map(p => new THREE.Vector3(...p)));
  steto.add(new THREE.Mesh(new THREE.TubeGeometry(stCur, 52, .038, 10, false), tuboM));
  const ySplit = new THREE.Mesh(new THREE.CylinderGeometry(.044, .038, .12, 12), metalM);
  ySplit.position.set(-.46, .16, .94); ySplit.rotation.z = .22; steto.add(ySplit);
  [-1, 1].forEach(s => {
    const hCur = new THREE.CatmullRomCurve3([
      [-.46, .12, .94], [-.46 + s * .09, -.01, .96], [-.44 + s * .07, -.11, .97]
    ].map(p => new THREE.Vector3(...p)));
    steto.add(new THREE.Mesh(new THREE.TubeGeometry(hCur, 14, .016, 8, false), metalM));
    steto.add(bola(tuboM, [-.44 + s * .07, -.13, .97], [.032, .04, .032], [0, 0, 0], [10, 8]));
  });
  const chestPiece = new THREE.Group();
  chestPiece.position.set(.46, .06, .99); chestPiece.rotation.set(.12, -.32, 0);
  const diafRim = new THREE.Mesh(new THREE.CylinderGeometry(.155, .155, .048, 26), metalM); diafRim.rotation.x = Math.PI / 2; chestPiece.add(diafRim);
  const chillRing = new THREE.Mesh(new THREE.TorusGeometry(.152, .022, 10, 26), tuboM); chillRing.position.z = .024; chestPiece.add(chillRing);
  const membrana = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .012, 24), jaleco); membrana.rotation.x = Math.PI / 2; membrana.position.z = .024; chestPiece.add(membrana);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(.065, .09, .055, 20), metalM); bell.rotation.x = Math.PI / 2; bell.position.z = -.04; chestPiece.add(bell);
  steto.add(chestPiece);

  /* ---------- braços cruzados + mãos robustas de 4 dedos ---------- */
  const bracos = new THREE.Group(); sapo.add(bracos);
  [-1, 1].forEach(s => {
    bracos.add(bola(jaleco, [s * 1.32, .48, .02], [.58, .48, .54], [0, 0, s * -.26], [24, 18]));
    for (let d = 0; d < 2; d++) {
      const punho = new THREE.Mesh(new THREE.TorusGeometry(.39 - d * .02, .078, 12, 30), d === 0 ? jaleco : jalecoBorda);
      punho.position.set(s * (1.30 + d * .02), .22 - d * .08, .18 + d * .06);
      punho.rotation.set(Math.PI / 2 - .42, s * .24, 0); bracos.add(punho);
    }
    bracos.add(membro(pele, [[s * 1.32, .34, .10], [s * 1.38, -.04, .38], [s * 1.18, -.40, .60]], [.35, .49, .36], [1.06, .94]));
  });
  bracos.add(membro(pele, [[-1.18, -.40, .60], [-.58, -.32, .88], [.12, -.20, .94], [.62, -.12, .86]], [.36, .43, .34, .27], [1.08, .92]));
  bracos.add(membro(pele, [[1.18, -.40, .64], [.58, -.28, 1.04], [-.12, -.12, 1.12], [-.64, -.04, 1.04]], [.36, .44, .35, .27], [1.08, .92]));

  const maoDir = new THREE.Group(); maoDir.position.set(-.72, -.02, 1.03); maoDir.rotation.set(.1, .35, .15); bracos.add(maoDir);
  maoDir.add(bola(peleLisa, [0, 0, 0], [.23, .21, .19], [0, 0, 0], [18, 14]));
  [-.15, -.05, .05, .15].forEach((dy, idx) => {
    const len = idx === 1 || idx === 2 ? .28 : .23;
    maoDir.add(membro(peleLisa, [[-.08, dy, .06], [-.20, dy + .02, .02], [-.24 - len * .18, dy, -.10]], [.076, .068, .070], [1, 1], 14, 10));
  });
  maoDir.add(membro(peleLisa, [[.02, .14, .02], [-.06, .24, -.04], [-.14, .26, -.12]], [.076, .068, .070], [1, 1], 12, 10));

  const maoEsq = new THREE.Group(); maoEsq.position.set(.70, -.12, .84); maoEsq.rotation.set(-.1, -.35, -.15); bracos.add(maoEsq);
  maoEsq.add(bola(peleLisa, [0, 0, 0], [.22, .20, .18], [0, 0, 0], [16, 12]));
  [-.12, -.03, .06, .14].forEach(dy => {
    maoEsq.add(membro(peleLisa, [[.06, dy, .04], [.18, dy, .02], [.24, dy - .02, -.08]], [.070, .062, .066], [1, 1], 12, 10));
  });

  /* ---------- pernas grossas em base larga + pés largos de 4 dedos grossos ---------- */
  [-1, 1].forEach(s => {
    sapo.add(membro(pele, [[s * .50, -1.04, .04], [s * .76, -1.46, .18], [s * .92, -1.84, .12], [s * .98, -2.14, .24]], [.46, .59, .39, .43, .28], [1.06, .95]));
    const pe = new THREE.Group(); pe.position.set(s * .98, -2.22, .36); pe.rotation.y = s * -.34; sapo.add(pe);
    pe.add(bola(peleLisa, [0, .02, .04], [.42, .16, .42], [0, 0, 0], [20, 14]));
    [-.28, -.095, .095, .28].forEach((tx, idx) => {
      const len = idx === 1 || idx === 2 ? .32 : .26;
      const d = new THREE.Mesh(new THREE.CapsuleGeometry(.096, len, 6, 12), peleLisa);
      d.rotation.x = Math.PI / 2; d.scale.set(.96, 1, .82); d.position.set(tx, -.02, .34 + (idx === 1 || idx === 2 ? .04 : 0)); pe.add(d);
    });
  });

  /* ---------- cabeça larga esculpida, olhos brancos em V e sorriso cerrado ---------- */
  const cabeca = new THREE.Group(); cabeca.position.set(0, 1.28, .20); sapo.add(cabeca);
  const skullGeo = sculpt(new THREE.SphereGeometry(1, cheap ? 30 : 46, cheap ? 22 : 34), v => {
    const x = v.x, y = v.y, z = v.z;
    let sx = 1.06, sy = .56, sz = .88;
    if (y < .1) { const jaw = Math.exp(-Math.pow((y + .26) / .38, 2)); sx += .12 * jaw; if (z > 0) sz += .14 * jaw * z; }
    if (z > .3 && y > -.2 && y < .35) sz += .08 * Math.exp(-Math.pow(x / .55, 2));
    let mouthDip = 0;
    if (z > .45 && y > -.58 && y < .02 && Math.abs(x) < .78) {
      mouthDip = .24 * Math.exp(-Math.pow((y + .34) / .22, 2)) * Math.exp(-Math.pow(x / .58, 2));
    }
    const furrow = (z > .5 && y > .12 && y < .55) ? .06 * Math.exp(-Math.pow(x / .12, 2)) : 0;
    v.x = x * sx; v.y = y * sy; v.z = z * sz - mouthDip - furrow;
  });
  cabeca.add(new THREE.Mesh(skullGeo, pele));

  const lipSupCur = new THREE.CatmullRomCurve3([[-.76, -.02, .56], [-.46, -.09, .89], [0, -.11, .99], [.46, -.09, .89], [.76, -.02, .56]].map(p => new THREE.Vector3(...p)));
  cabeca.add(new THREE.Mesh(new THREE.TubeGeometry(lipSupCur, 32, .062, 10, false), peleLisa));
  const lipInfCur = new THREE.CatmullRomCurve3([[-.72, -.11, .54], [-.44, -.32, .85], [0, -.37, .95], [.44, -.32, .85], [.72, -.11, .54]].map(p => new THREE.Vector3(...p)));
  cabeca.add(new THREE.Mesh(new THREE.TubeGeometry(lipInfCur, 32, .068, 10, false), peleLisa));

  cabeca.add(bola(bocaM, [0, -.21, .52], [.68, .16, .31], [0, 0, 0], [20, 14]));
  for (let i = -4; i <= 4; i++) {
    const u = i / 4, x = i * .135, z = .945 - u * u * .19, sobe = u * u * .14, rotY = u * .65;
    const isCanine = Math.abs(i) === 3;
    const dSup = new THREE.Mesh(new THREE.CapsuleGeometry(.062, isCanine ? .06 : .04, 4, 10), denteM);
    dSup.scale.set(1.08, 1, .52); dSup.position.set(x, -.17 + sobe, z); dSup.rotation.y = rotY; cabeca.add(dSup);
    const dInf = new THREE.Mesh(new THREE.CapsuleGeometry(.058, .034, 4, 10), denteM);
    dInf.scale.set(1.06, 1, .50); dInf.position.set(x * .97, -.285 + sobe, z - .012); dInf.rotation.y = rotY; cabeca.add(dInf);
  }

  const papo = bola(papoM, [0, -.46, .30], [.52, .20, .38], [.18, 0, 0], [22, 16]);
  cabeca.add(papo);

  const eyeBalls = [], upperLids = [], brows = [];
  [-1, 1].forEach(s => {
    cabeca.add(bola(pele, [s * .44, .36, .36], [.37, .31, .39], [0, s * .14, s * -.12], [22, 16]));
    cabeca.add(bola(bocaM, [s * .43, .34, .54], [.23, .21, .19], [0, 0, 0], [16, 12]));

    const eyePivot = new THREE.Group(); eyePivot.position.set(s * .43, .34, .58); cabeca.add(eyePivot);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.212, 24, 18), olhoM); ball.rotation.y = -Math.PI / 2; eyePivot.add(ball);
    eyeBalls.push(eyePivot);

    const lidPivot = new THREE.Group(); lidPivot.position.set(s * .43, .34, .58); lidPivot.rotation.z = s * .44; cabeca.add(lidPivot);
    const upLid = new THREE.Mesh(new THREE.SphereGeometry(.232, 22, 14, 0, Math.PI * 2, 0, Math.PI * .52), peleLisa);
    upLid.rotation.x = -.28; lidPivot.add(upLid); upperLids.push(upLid);

    const loLid = new THREE.Mesh(new THREE.SphereGeometry(.226, 18, 10, 0, Math.PI * 2, Math.PI * .70, Math.PI * .30), peleLisa);
    loLid.position.set(s * .43, .34, .58); cabeca.add(loLid);

    const browCur = new THREE.CatmullRomCurve3([[s * .12, .34, .76], [s * .41, .51, .74], [s * .71, .50, .48]].map(p => new THREE.Vector3(...p)));
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCur, 16, .086, 10, false), peleLisa);
    cabeca.add(brow); brows.push(brow);

    cabeca.add(bola(bocaM, [s * .13, .13, .925], [.032, .016, .02], [0, s * .18, s * .42], [10, 8]));
  });

  const ESC = 1.14, BASE = .28;
  sapo.scale.setScalar(ESC); sapo.position.y = BASE; g.add(sapo);

  /* ---------- iluminação de estúdio dedicada ao sapão (some junto com ele ao trocar de cena) ---------- */
  const frogKey = new THREE.PointLight(0xfffdf8, 58, 18, 1.5); frogKey.position.set(.8, 2.4, 6.2); g.add(frogKey);
  const frogFill = new THREE.PointLight(0xdcf0ff, 30, 18, 1.5); frogFill.position.set(-3.4, .4, 5.0); g.add(frogFill);

  /* ---------- em volta: bolhas e vitórias-régias (sempre atrás dele) ---------- */
  const bolha = new THREE.MeshPhysicalMaterial({ color: 0xbef0c6, roughness: .1, fog: false, clearcoat: cheap ? 0 : .6, clearcoatRoughness: .1, transparent: true, opacity: .32, envMapIntensity: .85 });
  const folha = new THREE.MeshStandardMaterial({ color: 0xffffff, map: padTex, roughness: .6, fog: false, envMapIntensity: .6, side: THREE.DoubleSide });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2a7630, roughness: .62, fog: false, envMapIntensity: .5 });
  for (let i = 0; i < 14; i++) {
    let m;
    if (i % 2) m = new THREE.Mesh(new THREE.SphereGeometry(.17 + Math.random() * .11, 20, 14), bolha);
    else {
      m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(.35, .33, .034, 28, 1, false, .32, Math.PI * 2 - .64), folha));
      const borda = new THREE.Mesh(new THREE.TorusGeometry(.34, .022, 8, 28, Math.PI * 2 - .64), rimMat);
      borda.rotation.set(Math.PI / 2, 0, Math.PI / 2 - .32); borda.position.y = .018; m.add(borda);
    }
    const r = 3.5 + Math.random() * 1.3, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4.6;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, -Math.abs(Math.sin(a)) * r * .5 - 1.25), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  const ck = {}, pulo = S(), giro = S(), inc = S(), eyeX = S(), eyeY = S();
  let pisca = 2.4, coaxa = 0;
  g.userData.offset = new THREE.Vector3(.2, -.1, 0);
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    const vis = g.parent && g.parent.userData && typeof g.parent.userData.p === 'number' ? g.parent.userData.p : 1;
    frogKey.intensity = 58 * vis; frogFill.intensity = 30 * vis;
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    // respira fundo (tronco + jaleco + estetoscópio); cabeça e olhos seguem o cursor
    const resp = Math.sin(t * 1.55), flex = coaxa * .045;
    tronco.scale.set(1 + resp * .014 + flex, 1 + resp * .018 + flex * .5, 1 + resp * .022 + flex);
    bracos.position.y = resp * .016 + flex * .4;
    bracos.scale.setScalar(1 + flex * .7);
    cabeca.rotation.y = spring(giro, P ? THREE.MathUtils.clamp(P.x * .28, -.48, .48) : Math.sin(t * .42) * .12, 16, 5.5, dt);
    cabeca.rotation.x = .08 + spring(inc, P ? THREE.MathUtils.clamp(-(P.y - 1.1) * .16, -.22, .22) : Math.sin(t * .31) * .04, 16, 5.5, dt);
    const ey = spring(eyeY, P ? THREE.MathUtils.clamp(P.x * .16, -.28, .28) : Math.sin(t * .7) * .06, 42, 9, dt);
    const ex = spring(eyeX, P ? THREE.MathUtils.clamp(-(P.y - 1.2) * .12, -.2, .2) : 0, 42, 9, dt);
    eyeBalls.forEach(eb => { eb.rotation.y = ey; eb.rotation.x = ex; });
    // piscada real pelas pálpebras superiores
    pisca -= dt;
    const blinkAmt = pisca < .14 ? Math.sin(Math.max(0, pisca) / .14 * Math.PI) : 0;
    if (pisca < 0) pisca = 2.4 + Math.random() * 2.8;
    upperLids.forEach(lid => { lid.rotation.x = -.28 + coaxa * .18 + blinkAmt * 1.35; });
    brows.forEach(br => { br.position.y = -coaxa * .045; });
    // clique: pulo com leve squash & stretch + papo inflado (coaxar)
    if (burst) { pulo.v += 7.8; coaxa = 1; }
    coaxa = Math.max(0, coaxa - dt * 1.45);
    const idlePulse = 1 + Math.sin(t * 2.4) * .045;
    const cPulse = 1 + Math.sin(coaxa * Math.PI * 2.5) * .68 * coaxa;
    papo.scale.set(.52 * cPulse * idlePulse, .20 * (1 + (cPulse - 1) * 1.15), .38 * cPulse * idlePulse);
    const hPulo = Math.max(0, spring(pulo, 0, 32, 5.2, dt));
    const stretch = 1 + Math.min(.09, hPulo * .06);
    sapo.scale.set(ESC / Math.sqrt(stretch), ESC * stretch, ESC / Math.sqrt(stretch));
    sapo.position.y = BASE + hPulo + Math.sin(t * 1.15) * .04;
    sapo.rotation.y = Math.sin(t * .32) * .16;
  };
  return g;
}

/* ======================= coração anatômico ======================= */
function bump(x, a, b) { if (x < a || x > b) return 0; return Math.sin((x - a) / (b - a) * Math.PI); }
function ventricleShape(v) {
  const phi = Math.atan2(v.x, v.z); let { x, y, z } = v;
  const tap = y < 0 ? 1 - .58 * Math.pow(-y, 1.55) : 1 - .14 * y * y;
  let r = 1;
  if (z > -.2 && y < .62) r -= .055 * Math.exp(-Math.pow((phi - .42) / .13, 2)); // sulco interventricular anterior
  r -= .045 * Math.exp(-Math.pow((y - .55) / .07, 2));                             // sulco coronário
  x *= tap * r; z *= tap * r * .84; y = y * 1.32 * r;
  if (y < 0) x += -y * .08;
  return new THREE.Vector3(x, y, z);
}
function deform(geo, fn) {
  const p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const o = fn(v); p.setXYZ(i, o.x, o.y, o.z); }
  geo.computeVertexNormals(); return geo;
}
function surf(phi, y, lift = 1.018) {
  const ry = Math.max(-.999, Math.min(.999, y)), rr = Math.sqrt(1 - ry * ry);
  return ventricleShape(new THREE.Vector3(Math.sin(phi) * rr, ry, Math.cos(phi) * rr)).multiplyScalar(lift);
}
function tube(points, r, mat, seg = 64, closed = false) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 16, closed), mat); }
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);

function makeHeart(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const flesh = (c, e) => new THREE.MeshPhysicalMaterial({
    color: c, roughness: .34, clearcoat: 1, clearcoatRoughness: .12, sheen: 1, sheenColor: new THREE.Color(0xff9aa8), sheenRoughness: .35,
    emissive: e || 0x3a000c, emissiveIntensity: .4, envMapIntensity: 1.2,
    ...(cheap ? {} : { transmission: .22, thickness: 2.2, ior: 1.4, attenuationColor: new THREE.Color(0xff1f3d), attenuationDistance: 1.4 })
  });
  const myo = flesh(0xb5132f), atrMat = flesh(0xc92a44);
  const vent = new THREE.Group(); root.add(vent);
  const vGeo = deform(new THREE.SphereGeometry(1, 96, 72), ventricleShape);
  const ventMesh = new THREE.Mesh(vGeo, myo); vent.add(ventMesh);
  // casca de vidro líquido em volta
  const shell = new THREE.Mesh(vGeo.clone().scale(1.07, 1.05, 1.07), glassMat(0xffffff, cheap, { transparent: true, opacity: cheap ? .18 : 1, roughness: .02, thickness: .3, iridescence: 1 }));
  if (cheap) shell.material.depthWrite = false;
  vent.add(shell);
  // coronárias (brilham a cada sístole)
  const corMat = new THREE.MeshStandardMaterial({ color: 0xff5a3c, emissive: 0xff3a1c, emissiveIntensity: .8, roughness: .3 });
  const veinMat = new THREE.MeshStandardMaterial({ color: 0x6d78ff, emissive: 0x2a2fff, emissiveIntensity: .4, roughness: .35 });
  const path = (f, n = 18) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  vent.add(tube(path(s => surf(.42 + s * .05, .6 - s * 1.55)), .032, corMat));                    // descendente anterior
  vent.add(tube(path(s => surf(.5 - s * 2.4, .56)), .03, corMat));                                // circunflexa
  vent.add(tube(path(s => surf(.25 + s * 2.6, .56)), .03, corMat));                               // coronária direita (anel)
  vent.add(tube(path(s => surf(2.85 + s * .1, .5 - s * 1.35)), .026, corMat));                    // descendente posterior
  [[.1, .3], [-.15, .05], [-.35, -.25]].forEach(([y0, y1]) => vent.add(tube(path(s => surf(.44 - s * .75, y0 - s * (y0 - y1))), .018, corMat, 24))); // diagonais
  vent.add(tube(path(s => surf(.3 - s * .1, .5 - s * 1.3), 14), .018, veinMat, 24));             // veia cardíaca magna
  // átrios e aurículas
  const atria = new THREE.Group(); root.add(atria);
  const blob = (sx, sy, sz, x, y, z, mat, rz = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.z = rz; atria.add(m); return m; };
  blob(.56, .5, .52, -.66, 1.0, .02, atrMat);           // átrio direito
  blob(.52, .42, .46, .36, 1.06, -.48, atrMat);         // átrio esquerdo
  blob(.3, .17, .2, -.5, 1.22, .48, atrMat, .5);        // aurícula direita
  blob(.24, .14, .15, .66, 1.08, .36, atrMat, -.6);     // aurícula esquerda
  // grandes vasos
  const aoMat = flesh(0xdf3448, 0x40000a), paMat = flesh(0x5a5cff, 0x10106a), cvMat = flesh(0x3f5bd6, 0x0b1a5a);
  [aoMat, paMat, cvMat].forEach(m => { m.sheenColor = new THREE.Color(0xffffff); });
  const vessels = new THREE.Group(); root.add(vessels);
  vessels.add(tube([P3(0, 1.0, .12), P3(0, 1.8, .15), P3(.15, 2.38, -.08), P3(.55, 2.45, -.45), P3(.82, 2.0, -.72), P3(.84, 1.1, -.78), P3(.84, -.1, -.78)], .27, aoMat, 96));
  [[.05, 2.38, .0], [.3, 2.47, -.18], [.52, 2.45, -.4]].forEach(([x, y, z], i) => vessels.add(tube([P3(x, y - .1, z), P3(x - .05 + i * .06, y + .35, z), P3(x - .1 + i * .1, y + .75, z + .05)], .085 - i * .008, aoMat, 24)));
  vessels.add(tube([P3(.36, .9, .58), P3(.44, 1.5, .42), P3(.5, 1.82, .1)], .24, paMat, 48));          // tronco pulmonar
  vessels.add(tube([P3(.5, 1.82, .1), P3(.85, 1.9, -.05), P3(1.25, 1.78, -.2)], .14, paMat, 32));       // pulmonar esquerda
  vessels.add(tube([P3(.5, 1.82, .1), P3(.05, 1.78, -.35), P3(-.75, 1.72, -.3)], .13, paMat, 32));      // pulmonar direita
  vessels.add(tube([P3(-.62, 2.45, .02), P3(-.64, 1.8, .02), P3(-.66, 1.25, .04)], .19, cvMat, 32));   // cava superior
  vessels.add(tube([P3(-.58, .62, -.22), P3(-.56, 0, -.25), P3(-.55, -.6, -.28)], .2, cvMat, 24));     // cava inferior
  [[-.3, 1.0, -.95], [-.1, 1.12, -.95]].forEach(([x, y, z]) => vessels.add(tube([P3(x + .55, y, -.55), P3(x, y, z), P3(x - .5, y + .05, z - .1)], .07, aoMat, 16))); // veias pulmonares
  root.rotation.z = -.42; root.rotation.y = -.25; root.position.y = -.35;
  g.scale.setScalar(o.scale || 1);
  // anéis de ECG (no hub)
  let rings = [];
  if (o.rings) {
    const pts = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 2, ph = (i % 50) / 50; let r = 2.9; if (ph > .42 && ph < .46) r += .5; else if (ph >= .46 && ph < .5) r -= .35; else if (ph > .6 && ph < .7) r += .12 * Math.sin((ph - .6) / .1 * Math.PI); pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const r1 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COL.th4 }));
    r1.rotation.x = 1.2; const r2 = r1.clone(); r2.rotation.set(1.2, 0, 1.1); r2.material = new THREE.LineBasicMaterial({ color: COL.th4, transparent: true, opacity: .35 });
    g.add(r1, r2); rings = [r1, r2];
  }
  // ritmo
  const st = { phase: 0, bpm: 68, drive: null, c: 0, a: 0, yaw: S(), pitch: S(), userYaw: 0, userPitch: 0, ck: {}, extra: 0 };
  g.userData.state = st;
  g.userData.setDrive = fn => { st.drive = fn; };
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I);
    let target = 64;
    if (P) { const d = P.length(); target = 64 + Math.max(0, 1 - d / 4) * 76; }
    if (clicked(st.ck, I) && P && P.length() < 3.2) { st.phase = .13; st.extra = 1; }
    st.extra = Math.max(0, st.extra - dt * .6); target += st.extra * 40;
    st.bpm += (target - st.bpm) * Math.min(1, dt * 1.5);
    let c, a;
    const dv = st.drive && st.drive();
    if (dv != null) { c = dv; a = Math.max(0, dv - .6) * .5; st.synced = true; }
    else {
      st.synced = false; st.phase = (st.phase + dt * st.bpm / 60) % 1;
      a = bump(st.phase, 0, .14); c = Math.pow(bump(st.phase, .14, .48), .8);
    }
    st.c += (c - st.c) * Math.min(1, dt * 22); st.a += (a - st.a) * Math.min(1, dt * 22);
    vent.scale.set(1 - .075 * st.c, 1 - .045 * st.c, 1 - .075 * st.c);
    atria.scale.setScalar(1 - .09 * st.a);
    vessels.scale.setScalar(1 + .025 * st.c);
    corMat.emissiveIntensity = .6 + st.c * 2.2;
    myo.emissiveIntensity = .3 + st.c * .9;
    g.rotation.y = spring(st.yaw, (P ? THREE.MathUtils.clamp(P.x * .25, -.9, .9) : Math.sin(t * .4) * .5) + st.userYaw, 14, 4, dt);
    g.rotation.x = spring(st.pitch, (P ? THREE.MathUtils.clamp(-P.y * .12, -.4, .4) : 0) + st.userPitch, 14, 4, dt);
    rings.forEach((r, i) => { r.rotation.z += (i ? .3 : -.5) * dt * (st.bpm / 68); });
  };
  return g;
}


/* ======================= lâmpada de cordinha (troca de tema) ======================= */
function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeLamp(o = {}) {
  const root = new THREE.Group(), pend = new THREE.Group(); root.add(pend);
  const L = o.wire || 1.7, acc = new THREE.Color(o.accent || 0xff4d6d);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .55 });
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xd8b27a, metalness: 1, roughness: .26, clearcoat: .6, envMapIntensity: 1.3 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xe9edf2, metalness: 1, roughness: .16, envMapIntensity: 1.5 });
  // fio
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, L + 7, 10), rubber); wire.position.y = -(L + 7) / 2 + 7; pend.add(wire);
  // soquete
  const sock = new THREE.Group(); sock.position.y = -L; pend.add(sock);
  const sp = [[.05, .02], [.1, 0], [.14, -.06], [.2, -.14], [.24, -.2], [.25, -.5], [.235, -.56], [.2, -.6]].map(([x, y]) => new THREE.Vector2(x, y));
  sock.add(new THREE.Mesh(new THREE.LatheGeometry(sp, 40), brass));
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.252, .014, 8, 40), brass); r.rotation.x = Math.PI / 2; r.position.y = -.26 - i * .075; sock.add(r); }
  const nip = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .44, 12), chrome); nip.position.set(.46, -.46, 0); nip.rotation.z = Math.PI / 2; sock.add(nip);
  // bulbo de vidro (perfil de lâmpada A19)
  const bp = [new THREE.Vector2(.19, 0)];
  for (let i = 1; i <= 8; i++) { const t = i / 8; bp.push(new THREE.Vector2(.19 + (.36 - .19) * t * t, -.39 * t)); }
  const R = .56, cy = -.82;
  for (let i = 1; i <= 28; i++) { const th = (40 + 140 * i / 28) * Math.PI / 180; bp.push(new THREE.Vector2(Math.max(.0001, R * Math.sin(th)), cy + R * Math.cos(th))); }
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .03, transmission: 1, thickness: .45, ior: 1.5, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6, attenuationColor: new THREE.Color(0xfff1dc), attenuationDistance: 2.5 });
  const bulb = new THREE.Group(); bulb.position.y = -L - .58; pend.add(bulb);
  bulb.add(new THREE.Mesh(new THREE.LatheGeometry(bp, 56), glass));
  // haste, suportes e filamento em espiral
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, thickness: .2, roughness: .05, ior: 1.5 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.04, .08, .42, 16), stemMat); stem.position.y = -.3; bulb.add(stem);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: .9, roughness: .3 });
  [-1, 1].forEach(sx => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .42, 6), wireMat); w.position.set(sx * .1, -.66, 0); w.rotation.z = sx * -.32; bulb.add(w); });
  const fp = [];
  for (let i = 0; i <= 240; i++) { const s = i / 240, a = s * Math.PI * 2 * 16; const bx = -.17 + .34 * s, by = -.86 - .07 * Math.sin(Math.PI * s); fp.push(new THREE.Vector3(bx + Math.cos(a) * .004, by + Math.sin(a) * .022, Math.cos(a) * .022)); }
  const filMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xffc070, emissiveIntensity: 0, roughness: .5 });
  bulb.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 480, .0075, 6), filMat));
  const core = new THREE.Mesh(new THREE.SphereGeometry(.4, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.position.y = cy; bulb.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,240,205,1)'], [.22, 'rgba(255,214,150,.6)'], [.55, 'rgba(255,180,100,.16)'], [1, 'rgba(255,170,90,0)']]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.y = cy; bulb.add(halo);
  const bulbLight = new THREE.PointLight(0xffd2a0, 0, 8, 1.6); bulbLight.position.y = cy; bulb.add(bulbLight);

  // corrente de bolinhas com puxador de vidro (verlet no espaço do root)
  const N = 21, SEG = .085, chainLen = SEG * (N - 1);
  const pts = [], prv = [], _p = V(), _t = V(), _dir = V(), DOWN = new THREE.Vector3(0, -1, 0);
  const anchorLocal = () => { _p.set(.68, -.46, 0); sock.localToWorld(_p); return root.worldToLocal(_p); };
  root.updateMatrixWorld(true); anchorLocal();
  for (let i = 0; i < N; i++) { pts.push(V().set(_p.x, _p.y - i * SEG, 0)); prv.push(pts[i].clone()); }
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.026, 10, 8), chrome, N); root.add(balls);
  const bead = new THREE.Group(); root.add(bead);
  const beadMat = new THREE.MeshPhysicalMaterial({ color: acc, metalness: 0, roughness: .04, transmission: 1, thickness: 1.6, ior: 1.52, clearcoat: 1, attenuationColor: acc, attenuationDistance: .35, envMapIntensity: 1.6 });
  const beadMesh = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .16, 8, 24), beadMat); beadMesh.position.y = -.17; bead.add(beadMesh);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .06, 16), chrome); cap.position.y = -.02; bead.add(cap);

  const st = { th: 0, w: 0, lit: 0, target: 0, flick: -1, slide: 0, slideV: 0, pulled: false, drag: null, auto: -1 };
  const FL_ON = [[0, 0], [.04, .9], [.08, .05], [.15, .7], [.2, .1], [.3, 1]];
  const lerpKeys = (K, t) => { for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return K[K.length - 1][1]; };
  const cLow = new THREE.Color(0xff4a12), cHigh = new THREE.Color(0xffe2b0);
  const ud = root.userData = {
    st, chainLen,
    beadWorld: out => bead.localToWorld(out.set(0, -.17, 0)),
    bulbWorld: out => core.getWorldPosition(out),
    setLit(v, instant) { st.target = v; if (instant) st.lit = v; },
    flickerOn() { st.flick = 0; st.target = 1; },
    kick(a) { st.w += a; },
    autoPull() { st.auto = 0; },
    onPull: null,
    tick(t, dt, P) {
      root.updateMatrixWorld(true);
      let torque = 0;
      // o ponteiro passando empurra a lâmpada
      if (P && P.has && !st.drag) {
        _t.copy(P.world); root.worldToLocal(_t); const bw = root.worldToLocal(core.getWorldPosition(V()));
        const d = Math.hypot(bw.x - _t.x, bw.y - _t.y); if (d < 1.4) torque += -(P.vx || 0) * 1.1 * (1 - d / 1.4);
      }
      const A = anchorLocal().clone();
      // alvo do puxador: arraste do usuário ou puxão automático
      let target = null;
      if (st.auto >= 0) {
        st.auto += dt; const a = st.auto;
        if (a > .5) st.auto = -1;
        else { const k = a < .26 ? Math.sin(a / .26 * Math.PI / 2) : a < .36 ? 1 : 1 - (a - .36) / .14; target = V().set(A.x + .04, A.y - chainLen - .46 * k, 0); if (a >= .36) target = null; }
      }
      if (st.drag) { target = root.worldToLocal(_t.copy(st.drag)).clone(); }
      let want = 0;
      if (target) { want = THREE.MathUtils.clamp(target.distanceTo(A) - chainLen, 0, .34); torque += THREE.MathUtils.clamp(target.x - A.x, -1.5, 1.5) * 2.2; }
      if (target) { st.slideV = 0; st.slide += (want - st.slide) * Math.min(1, dt * 30); }
      else { st.slideV += -st.slide * 900 * dt; st.slideV *= Math.exp(-14 * dt); st.slide += st.slideV * dt; }
      if (st.slide > .27 && !st.pulled) { st.pulled = true; st.w += .35; ud.onPull && ud.onPull(); }
      if (st.slide < .08) st.pulled = false;
      st.w += (-9 * Math.sin(st.th) + torque) * dt; st.w *= Math.exp(-1.1 * dt); st.th = THREE.MathUtils.clamp(st.th + st.w * dt, -.55, .55);
      pend.rotation.z = st.th; pend.rotation.x = Math.sin(t * .7) * .03;
      // corrente
      const a0 = A.clone(); a0.y -= st.slide;
      const g = -16 * dt * dt;
      for (let i = 1; i < N; i++) { const p = pts[i], q = prv[i]; const vx = (p.x - q.x) * .985, vy = (p.y - q.y) * .985, vz = (p.z - q.z) * .9; q.copy(p); p.x += vx; p.y += vy + g; p.z += vz; }
      let pin = null;
      if (target) { const dd = target.clone().sub(a0); const m = dd.length(); if (m > chainLen) dd.multiplyScalar(chainLen / m); pin = a0.clone().add(dd); }
      for (let it = 0; it < 16; it++) {
        pts[0].copy(a0); if (pin) pts[N - 1].copy(pin);
        for (let i = 0; i < N - 1; i++) {
          const p = pts[i], q = pts[i + 1]; _t.subVectors(q, p); const d = _t.length() || 1e-5, diff = (d - SEG) / d;
          const wa = i === 0 ? 0 : .5, wb = i === 0 ? 1 : (pin && i + 1 === N - 1 ? 0 : .5), sw = (wa + wb) || 1;
          p.addScaledVector(_t, diff * wa / sw); q.addScaledVector(_t, -diff * wb / sw);
        }
      }
      pts[0].copy(a0); if (pin) pts[N - 1].copy(pin);
      for (let i = 0; i < N; i++) { _m.compose(pts[i], _q.identity(), _s.set(1, 1, 1)); balls.setMatrixAt(i, _m); }
      balls.instanceMatrix.needsUpdate = true;
      bead.position.copy(pts[N - 1]); _dir.subVectors(pts[N - 1], pts[N - 2]).normalize(); bead.quaternion.setFromUnitVectors(DOWN, _dir);
      bead.rotateY(Math.PI / 2);
      // luz: tremida ao acender, brasa laranja ao apagar
      if (st.flick >= 0) { st.flick += dt; st.lit = lerpKeys(FL_ON, st.flick); if (st.flick > .3) st.flick = -1; }
      else st.lit += (st.target - st.lit) * Math.min(1, dt * (st.target > st.lit ? 10 : 2.4));
      const l = st.lit, hum = 1 + Math.sin(t * 50) * .012 * l;
      filMat.emissive.copy(cLow).lerp(cHigh, Math.min(1, l * 1.3)); filMat.emissiveIntensity = (l < .015 ? 0 : .8 + l * 7) * hum;
      core.material.opacity = l * .5 * hum; halo.material.opacity = Math.min(1, l * 1.1) * hum; halo.scale.setScalar(2.6 + l * 1.6);
      bulbLight.intensity = l * 9;
    }
  };
  return root;
}

/* ======================= tubo de coleta (propedêutica laboratorial) =======================
   Tubo a vácuo de vidro com tampa de borracha roxa (EDTA), etiqueta e sangue dentro. Em volta flutuam
   hemácias (discos bicôncavos) e tubos menores nas cores da ordem de coleta (azul, vermelho, amarelo,
   verde, roxo, cinza). Mouse perto: o tubo inclina e o sangue balança; as peças se afastam.
   Clique: o tubo faz a homogeneização (inversão suave, como se faz com o EDTA) e solta hemácias. */
function makeTubo(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const LAB = COL.lab || 0x4fe0cf;
  const CAPS = [0x3d7dff, 0xe0333c, 0xf2c230, 0x2fb36a, 0x9a5bff, 0x8c949e];
  const blood = new THREE.MeshPhysicalMaterial({ color: 0x9e0f1f, emissive: 0x5a0610, emissiveIntensity: .35, roughness: .18, clearcoat: 1 });
  const rbcMat = new THREE.MeshStandardMaterial({ color: 0xd42a3a, emissive: 0x6d0a14, emissiveIntensity: .3, roughness: .35 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xf6f8fb, roughness: .55, side: THREE.DoubleSide });
  const lineMat = new THREE.MeshStandardMaterial({ color: LAB, emissive: LAB, emissiveIntensity: .5, roughness: .4 });
  const barMat = new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: .6 });
  const glass = glassMat(0xffffff, cheap, { thickness: .35, side: THREE.DoubleSide });

  /* hemácia: toro achatado com centro fino (disco bicôncavo) */
  const rbcGeo = new THREE.TorusGeometry(.16, .085, 12, 28);
  const rbcCore = new THREE.CylinderGeometry(.13, .13, .05, 24);
  function hemacia() { const h = new THREE.Group(); h.add(new THREE.Mesh(rbcGeo, rbcMat)); const c = new THREE.Mesh(rbcCore, rbcMat); c.rotation.x = Math.PI / 2; h.add(c); return h; }
  /* tubinho com tampa colorida */
  const miniGeo = new THREE.CylinderGeometry(.13, .13, .62, 20, 1, true), miniBot = new THREE.SphereGeometry(.13, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const miniCap = new THREE.CylinderGeometry(.16, .16, .16, 20), miniFill = new THREE.CylinderGeometry(.11, .11, .34, 18);
  function tubinho(cor) {
    const t = new THREE.Group();
    t.add(new THREE.Mesh(miniGeo, glass));
    const b = new THREE.Mesh(miniBot, glass); b.position.y = -.31; t.add(b);
    const c = new THREE.Mesh(miniCap, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: .25, roughness: .45 })); c.position.y = .38; t.add(c);
    const f = new THREE.Mesh(miniFill, blood); f.position.y = -.12; t.add(f);
    return t;
  }
  for (let i = 0; i < 18; i++) {
    const m = i % 3 === 2 ? tubinho(CAPS[(i / 3 | 0) % CAPS.length]) : hemacia();
    const r = 1.7 + Math.random() * 1.6, a = Math.random() * Math.PI * 2, y = (Math.random() - .5) * 4;
    m.userData = { home: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * .8), off: V(), vel: V(), w: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.2), ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  /* tubo principal: eixo em y */
  const hero = new THREE.Group();
  const H = 2.6, R = .42;
  hero.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true), glass));
  const fundo = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass); fundo.position.y = -H / 2; hero.add(fundo);
  // tampa de borracha (EDTA = roxa), com aro e topo afundado
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x9a5bff, emissive: 0x4a1fa0, emissiveIntensity: .3, roughness: .4, clearcoat: .6 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R + .07, R + .07, .5, 48), capMat); cap.position.y = H / 2 + .18; hero.add(cap);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(R + .07, .045, 12, 48), capMat); aro.rotation.x = Math.PI / 2; aro.position.y = H / 2 + .43; hero.add(aro);
  const topo = new THREE.Mesh(new THREE.CylinderGeometry(R - .05, R - .05, .04, 40), new THREE.MeshStandardMaterial({ color: 0x5b2fb0, roughness: .6 })); topo.position.y = H / 2 + .42; hero.add(topo);
  // etiqueta (meia volta) com faixas de código de barras
  const label = new THREE.Mesh(new THREE.CylinderGeometry(R + .006, R + .006, 1.1, 40, 1, true, -Math.PI * .45, Math.PI * .9), labelMat); label.position.y = .15; hero.add(label);
  for (let i = 0; i < 11; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? .018 : .034, .32, .01), barMat);
    const ang = -.5 + i * .1; bar.position.set(Math.sin(ang) * (R + .015), .38, Math.cos(ang) * (R + .015)); bar.rotation.y = ang; hero.add(bar);
  }
  const faixa = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .01), lineMat); faixa.position.set(0, -.05, R + .016); hero.add(faixa);
  const faixa2 = faixa.clone(); faixa2.scale.x = .6; faixa2.position.y = -.17; hero.add(faixa2);
  // sangue: coluna com base no fundo + superfície que procura ficar de nível (balanço)
  const liq = new THREE.Group(); liq.position.y = -H / 2; hero.add(liq);
  const LV = 1.7;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(R - .03, R - .03, LV, 40), blood); col.position.y = LV / 2; liq.add(col);
  liq.add(new THREE.Mesh(new THREE.SphereGeometry(R - .03, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), blood));
  const supWrap = new THREE.Group(); supWrap.position.y = LV; liq.add(supWrap);
  const sup = new THREE.Mesh(new THREE.CircleGeometry(R - .03, 40), new THREE.MeshPhysicalMaterial({ color: 0xc81b2e, emissive: 0x7a0a18, emissiveIntensity: .45, roughness: .1, clearcoat: 1, side: THREE.DoubleSide }));
  sup.rotation.x = -Math.PI / 2; supWrap.add(sup);
  hero.scale.setScalar(.78); hero.rotation.z = -.35; g.add(hero);

  /* hemácias que saltam no clique */
  const DN = 40, drops = new THREE.InstancedMesh(new THREE.TorusGeometry(.07, .035, 8, 16), rbcMat, DN);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(drops);
  const dp = [], dv = [], dr = [], dl = new Float32Array(DN); for (let i = 0; i < DN; i++) { dp.push(V()); dv.push(V()); dr.push(V()); }
  const eul = new THREE.Euler();
  let nd = 0;
  const solta = n => {
    hero.updateMatrix();
    const top = _a.set(0, H / 2 + .5, 0).applyMatrix4(hero.matrix);
    for (let k = 0; k < n; k++) {
      const i = nd = (nd + 1) % DN;
      dp[i].copy(top); dv[i].set((Math.random() - .5) * 2.4, 1.5 + Math.random() * 2, (Math.random() - .5) * 2.4); dr[i].set(Math.random() * 6, Math.random() * 6, Math.random() * 6); dl[i] = 1;
    }
  };

  const tiltZ = S(-.35), tiltX = S(), slosh = S(), flip = S(), ck = {};
  let alvoFlip = 0;
  g.userData.offset = new THREE.Vector3(.3, .2, 0);
  g.userData.tick = (t, dt, I) => {
    g.rotation.y = Math.sin(t * .25) * .35;
    const P = localPointer(g, I), burst = clicked(ck, I);
    items.forEach(m => {
      const u = m.userData, p = _b.copy(u.home).add(u.off);
      p.y += Math.sin(t + u.ph) * .18;
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.6) { const n = _c.normalize(); u.vel.addScaledVector(n, (1 - d / 1.6) * 34 * dt); u.w.addScaledVector(new THREE.Vector3(n.y, -n.x, n.z), (1 - d / 1.6) * 14 * dt); }
        if (burst && d < 3.5) { u.vel.addScaledVector(_c.normalize(), 9 * (1 - d / 3.5)); u.w.multiplyScalar(4); }
      }
      if (I && I.sv) { u.vel.y += I.sv * (.7 + Math.abs(u.w.z) * .3) * dt * 3.2; u.vel.x += I.sv * Math.sin(u.w.y * 9) * dt; }
      u.vel.addScaledVector(u.off, -9 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.w.multiplyScalar(Math.exp(-.6 * dt)); if (u.w.length() < .5) u.w.setLength(.5);
      m.position.copy(p); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    });
    // clique: homogeneização (uma inversão completa e volta) + hemácias
    if (burst) { alvoFlip += Math.PI * 2; solta(24); }
    const fz = spring(flip, alvoFlip, 14, 5.5, dt);
    const tz = spring(tiltZ, P ? -.35 + THREE.MathUtils.clamp(-P.x * .18, -.5, .5) : -.35 + Math.sin(t * .7) * .08, 18, 4, dt);
    hero.rotation.z = tz + fz;
    hero.rotation.x = spring(tiltX, P ? THREE.MathUtils.clamp(P.y * .12, -.4, .4) : 0, 18, 4, dt);
    hero.position.y = Math.sin(t * 1.1) * .12;
    // a superfície do sangue gira ao contrário da inclinação, com atraso (balanço)
    supWrap.rotation.z = spring(slosh, THREE.MathUtils.clamp(-(tz + Math.sin(fz) * .6), -.5, .5), 22, 3.2, dt) * .9;
    for (let i = 0; i < DN; i++) {
      if (dl[i] > 0) {
        dl[i] -= dt * .7; dv[i].y -= 3.5 * dt; dv[i].multiplyScalar(Math.exp(-.7 * dt)); dp[i].addScaledVector(dv[i], dt); dr[i].x += dt * 3; dr[i].y += dt * 2;
        _m.compose(dp[i], _q.setFromEuler(eul.set(dr[i].x, dr[i].y, dr[i].z)), _s.setScalar(Math.max(.0001, dl[i] * 1.4)));
      } else _m.compose(dp[i], _q.identity(), _s.setScalar(.0001));
      drops.setMatrixAt(i, _m);
    }
    _s.set(1, 1, 1); drops.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/* ======================= leito da enfermaria (DIC IV) =======================
   Cama hospitalar de vidro com soro e monitor; os 10 leitos (números) orbitam.
   Ponteiro empurra os números e inclina a cama; clique levanta/abaixa a cabeceira, acelera o ECG e espalha os números. */
function makeLeito(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const AC = COL.dic || 0xb8f35a;
  const glass = glassMat(0xffffff, cheap, { thickness: .5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d2da, metalness: .85, roughness: .28 });
  const lenc = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fa, roughness: .6, clearcoat: .2 });
  const verde = new THREE.MeshStandardMaterial({ color: AC, emissive: AC, emissiveIntensity: .45, roughness: .4 });
  const tela = new THREE.MeshStandardMaterial({ color: 0x0b1410, emissive: 0x06120a, roughness: .3 });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  const hero = new THREE.Group();
  const L = 2.6, W = 1.2;
  const base = box(L, .08, W, metal); base.position.y = -.35; hero.add(base);
  const rodaGeo = new THREE.TorusGeometry(.07, .03, 8, 16);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => {
    const pe = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .45, 10), metal); pe.position.set(a * (L / 2 - .1), -.6, b * (W / 2 - .1)); hero.add(pe);
    const r = new THREE.Mesh(rodaGeo, metal); r.position.set(a * (L / 2 - .1), -.86, b * (W / 2 - .1)); hero.add(r);
  });
  // colchão (pé) + cabeceira articulada com travesseiro
  const colchao = box(L * .62, .22, W * .92, lenc); colchao.position.set(L * .19, -.2, 0); hero.add(colchao);
  const dobra = new THREE.Group(); dobra.position.set(-L * .12, -.2, 0); hero.add(dobra);
  const enc = box(L * .38, .22, W * .92, lenc); enc.position.x = -L * .19; dobra.add(enc);
  const trav = new THREE.Mesh(new THREE.CapsuleGeometry(.14, W * .5, 6, 14), lenc); trav.rotation.x = Math.PI / 2; trav.position.set(-L * .3, .2, 0); dobra.add(trav);
  // cobertor na cor da matéria
  const cob = box(L * .5, .05, W * .96, new THREE.MeshPhysicalMaterial({ color: AC, roughness: .55, clearcoat: .3, emissive: AC, emissiveIntensity: .12 })); cob.position.set(L * .22, -.06, 0); hero.add(cob);
  // cabeceira e peseira de vidro, grades laterais
  const cab = box(.08, .9, W, glass); cab.position.set(-L / 2, .05, 0); hero.add(cab);
  const pes = box(.08, .6, W, glass); pes.position.set(L / 2, -.08, 0); hero.add(pes);
  const grade = box(L * .45, .05, .04, metal); grade.position.set(.1, .12, W / 2 + .02); hero.add(grade);
  const grade2 = grade.clone(); grade2.position.z = -W / 2 - .02; hero.add(grade2);
  // suporte de soro + bolsa
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2.1, 10), metal); haste.position.set(-L / 2 - .25, .5, -W / 2); hero.add(haste);
  const bolsa = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .3, 6, 14), glassMat(0xd8f7c0, cheap, { thickness: .3 })); bolsa.position.set(-L / 2 - .25, 1.25, -W / 2 + .12); hero.add(bolsa);
  // monitor com traçado de ECG
  const mon = new THREE.Group(); mon.position.set(-L / 2 - .25, 1.1, W / 2 - .1); hero.add(mon);
  mon.add(box(.62, .44, .08, glass));
  const scr = box(.54, .36, .02, tela); scr.position.z = .045; mon.add(scr);
  const NP = 48, ecgPos = new Float32Array(NP * 3);
  const ecgGeo = new THREE.BufferGeometry(); ecgGeo.setAttribute('position', new THREE.BufferAttribute(ecgPos, 3));
  const ecg = new THREE.Line(ecgGeo, new THREE.LineBasicMaterial({ color: AC })); ecg.position.z = .06; mon.add(ecg);
  const bip = new THREE.Mesh(new THREE.SphereGeometry(.025, 10, 8), verde); mon.add(bip);
  const pulso = x => { const f = ((x % 1) + 1) % 1; return f > .42 && f < .46 ? (f - .42) * 30 : f > .46 && f < .5 ? (.5 - f) * 30 - .08 : Math.exp(-((f - .7) ** 2) * 400) * .25; };
  hero.scale.setScalar(.82); hero.rotation.set(.32, -.55, 0); g.add(hero);

  // números dos 10 leitos em plaquinhas de vidro
  const plaqGeo = new THREE.BoxGeometry(.5, .5, .08), numGeo = new THREE.PlaneGeometry(.42, .42);
  for (let i = 1; i <= 10; i++) {
    const m = new THREE.Group();
    m.add(new THREE.Mesh(plaqGeo, glassMat(i % 2 ? AC : 0xffffff, true, { opacity: .45 })));
    const n = new THREE.Mesh(numGeo, new THREE.MeshBasicMaterial({ map: numTex(i), transparent: true, depthWrite: false })); n.position.z = .05; m.add(n);
    m.userData = { a: (i / 10) * Math.PI * 2, r: 2.3 + (i % 3) * .35, y: (Math.random() - .5) * 2.6, off: V(), vel: V(), spin: 0, ph: Math.random() * 6 };
    g.add(m); items.push(m);
  }

  const tY = S(), tX = S(), ang = S(), ck = {}; let ergue = false, beat = 0;
  g.userData.offset = new THREE.Vector3(.2, .1, 0);
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    if (burst) { ergue = !ergue; beat = 1; }
    dobra.rotation.z = -spring(ang, ergue ? .75 : 0, 16, 5, dt);
    hero.rotation.y = -.55 + spring(tY, P ? THREE.MathUtils.clamp(P.x * .15, -.45, .45) : Math.sin(t * .3) * .15, 16, 4, dt);
    hero.rotation.x = .32 + spring(tX, P ? THREE.MathUtils.clamp(-P.y * .1, -.25, .25) : 0, 16, 4, dt);
    hero.position.y = Math.sin(t * .9) * .1;
    beat = Math.max(0, beat - dt * .4);
    const vel = 1 + beat * 1.5;
    for (let k = 0; k < NP; k++) { const x = k / (NP - 1); ecgPos[k * 3] = -.25 + x * .5; ecgPos[k * 3 + 1] = pulso(x * 1.6 - t * .9 * vel) * .45 - .03; ecgPos[k * 3 + 2] = 0; }
    ecgGeo.attributes.position.needsUpdate = true;
    bip.position.set(.25, ecgPos[(NP - 1) * 3 + 1], .06);
    items.forEach(m => {
      const u = m.userData, a = u.a + t * .12;
      const p = _b.set(Math.cos(a) * u.r, u.y + Math.sin(t * .8 + u.ph) * .15, Math.sin(a) * u.r * .7).add(u.off);
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.4) { u.vel.addScaledVector(_c.normalize(), (1 - d / 1.4) * 30 * dt); u.spin += (1 - d / 1.4) * 10 * dt; }
      }
      if (burst) { u.vel.addScaledVector(_c.copy(p).normalize(), 3 + Math.random() * 2); u.spin += 8; }
      if (I && I.sv) u.vel.y += I.sv * dt * 2.5;
      u.vel.addScaledVector(u.off, -8 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.spin *= Math.exp(-1.5 * dt);
      m.position.copy(p);
      m.rotation.y += u.spin * dt; m.rotation.y *= Math.exp(-.8 * dt); m.rotation.z = Math.sin(t + u.ph) * .12;
    });
  };
  return g;
}

/* ======================= Técnicas Operatórias: bisturi e agulhas de sutura ======================= */
function makeBisturi(o = {}) {
  const cheap = !!o.cheap, g = new THREE.Group(), items = [];
  const AC = COL.to || 0x6f86ff;
  const glass = glassMat(0xffffff, cheap, { thickness: .5 });
  const aco = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: .9, roughness: .18 });
  const cabo = new THREE.MeshPhysicalMaterial({ color: AC, emissive: AC, emissiveIntensity: .25, roughness: .3, clearcoat: 1 });
  const fioMat = new THREE.MeshStandardMaterial({ color: AC, emissive: AC, emissiveIntensity: .5, roughness: .4 });

  /* bisturi: cabo nº 4 + lâmina nº 22 (perfil extrudado) */
  const hero = new THREE.Group();
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, .2, .1), cabo); cab.position.x = -.9; hero.add(cab);
  const capa = new THREE.Mesh(new THREE.BoxGeometry(2.24, .24, .06), glass); capa.position.x = -.9; hero.add(capa);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.04, .21, .12), aco); r.position.x = -1.7 + i * .12; hero.add(r); }
  const sh = new THREE.Shape();
  sh.moveTo(0, -.1); sh.lineTo(.5, -.13); sh.quadraticCurveTo(1.25, -.2, 1.45, .1); sh.lineTo(.5, .12); sh.lineTo(0, .1); sh.lineTo(0, -.1);
  const lam = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: true, bevelThickness: .008, bevelSize: .01, bevelSegments: 1 }), aco);
  lam.position.set(.2, 0, -.01); hero.add(lam);
  const fio = new THREE.Mesh(new THREE.BoxGeometry(.95, .012, .03), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .6 })); fio.position.set(1.05, -.14, 0); fio.rotation.z = .12; hero.add(fio);
  hero.scale.setScalar(.95); hero.rotation.set(.35, -.4, -.35); g.add(hero);

  /* agulhas curvas (3/8 e 1/2 círculo) com fio, e nós de sutura */
  const agulha = (frac) => {
    const m = new THREE.Group();
    const arco = new THREE.Mesh(new THREE.TorusGeometry(.3, .022, 8, 32, Math.PI * 2 * frac), aco); m.add(arco);
    const pts = []; for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(new THREE.Vector3(.3 + u * .05, -u * .9, Math.sin(u * 6) * .12)); }
    m.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .012, 6, false), fioMat));
    return m;
  };
  const noGeo = new THREE.TorusKnotGeometry(.12, .03, 48, 8, 2, 3);
  for (let i = 0; i < 12; i++) {
    const m = i % 3 === 2 ? new THREE.Mesh(noGeo, fioMat) : agulha(i % 2 ? .375 : .5);
    m.userData = { a: (i / 12) * Math.PI * 2, r: 2.2 + (i % 3) * .4, y: (Math.random() - .5) * 2.8, off: V(), vel: V(), spin: 0, ph: Math.random() * 6 };
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(m); items.push(m);
  }

  const tY = S(), tX = S(), corte = S(), ck = {}; let golpe = 0;
  g.userData.offset = new THREE.Vector3(.2, .1, 0);
  g.userData.tick = (t, dt, I) => {
    const P = localPointer(g, I), burst = clicked(ck, I);
    if (burst) golpe = 1;
    golpe = Math.max(0, golpe - dt * 1.6);
    hero.rotation.z = -.35 + spring(corte, golpe > .5 ? -.55 : 0, 22, 6, dt);
    hero.rotation.y = -.4 + spring(tY, P ? THREE.MathUtils.clamp(P.x * .15, -.45, .45) : Math.sin(t * .3) * .2, 16, 4, dt);
    hero.rotation.x = .35 + spring(tX, P ? THREE.MathUtils.clamp(-P.y * .1, -.25, .25) : 0, 16, 4, dt);
    hero.position.y = Math.sin(t * .9) * .1;
    items.forEach(m => {
      const u = m.userData, a = u.a + t * .12;
      const p = _b.set(Math.cos(a) * u.r, u.y + Math.sin(t * .8 + u.ph) * .15, Math.sin(a) * u.r * .7).add(u.off);
      if (P) {
        _c.subVectors(p, P); const d = _c.length();
        if (d < 1.4) { u.vel.addScaledVector(_c.normalize(), (1 - d / 1.4) * 30 * dt); u.spin += (1 - d / 1.4) * 10 * dt; }
      }
      if (burst) { u.vel.addScaledVector(_c.copy(p).normalize(), 3 + Math.random() * 2); u.spin += 8; }
      if (I && I.sv) u.vel.y += I.sv * dt * 2.5;
      u.vel.addScaledVector(u.off, -8 * dt); u.vel.multiplyScalar(Math.exp(-2.6 * dt)); u.off.addScaledVector(u.vel, dt);
      u.spin *= Math.exp(-1.5 * dt);
      m.position.copy(p);
      m.rotation.y += (u.spin + .2) * dt; m.rotation.z = Math.sin(t + u.ph) * .2;
    });
  };
  return g;
}

return { COL, glassMat, makeHelix, makeRing, makePills, makeBugs, makeCells, makeTissue, makeMicroscope, makeVaccine, makeHandshake, makeDialogo, makeBook, makeRaiox, makeTubo, makeLeito, makeBisturi, makeFrog, makeHeart, makeLamp };
};
})();
