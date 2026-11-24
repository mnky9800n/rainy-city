// The game itself: Lisa, everything that wants her dead, and the three
// seconds she can take back.
//
// The simulation runs at a fixed 60 steps a second in three dimensions: x
// down the hall, y up, z across it. Every entity is a flat object of numbers,
// strings and booleans, with its model kept elsewhere. That is what makes
// turning back time cheap: a snapshot is a shallow copy of each nearby
// entity, and a rewind copies them back.

import { THREE, RW, RH, shared, Particles } from "./gfx.js";
import { LEVELS, TEXT, SPELLS, DECO, buildLevel, decoMats, isSolid, ONEWAY, SPIKE } from "./world.js";
import { makeLisa, ATK_TIME } from "./lisa.js";
import { VIEWS, freeView } from "./actors.js";
import { sfx } from "./audio.js";
import { tr, fmt } from "./i18n.js";

export const DT = 1 / 60, MAXHP = 8, MAXMANA = 8;
const GRAV = 60, RUN = 7.6, JUMP = 17, JUMP2 = 15, MAXFALL = 28, DASH = 21, EPS = 1e-4, PI = Math.PI;
const SNAPS = 90; // one every other step, so three seconds
export const CLOAK_CD = 6, REW_CD = 9;
const SAVE_KEY = "library-stories-save-1";

export const G = {
  li: 0, from: -1, L: null, W: 0, H: 0, D: 0, grid: null, dyn: new Map(), ents: [], views: new Map(), lisa: null,
  tick: 0, time: 0, nid: 0, flags: new Set(), has: { book: false, charm: false, cloak: false }, treasure: 0,
  cp: 0, cpx: 0, cpy: 0, cpz: 0, cpDir: PI / 2, camShift: [0, 0, 0], snaps: [], rew: 0, shake: 0, flash: 0, bolt: 6, prompt: null, promptE: null, hint: "",
  boss: null, god: false, sky: false, built: null, scene: null, cam: null, fx: null, lisaView: null,
  // The camera: which way it looks, and how long ago the player turned it by hand.
  cyaw: PI / 2, cpitch: 0.3, cdist: 5, camHold: 0, camFresh: true, camClose: false,
  ui: { dialog() {}, puzzle() {}, toast() {}, ending() {}, level() {} },
};

// An angle brought back into -PI..PI. A heading d points along (sin d, cos d) in x and z.
export const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };

// ---------------------------------------------------------------- setup

export function initGame() {
  G.scene = new THREE.Scene();
  G.cam = new THREE.PerspectiveCamera(62, RW / RH, 0.25, 140);
  G.fx = new Particles();
  G.scene.add(G.fx.mesh);
  G.lisaView = makeLisa(G.scene);
}

export function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ li: G.li, from: G.from, flags: [...G.flags], has: G.has, treasure: G.treasure })); } catch (e) { /* private mode */ }
}
export function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
}
export function newGame() {
  G.flags.clear(); G.has.book = G.has.charm = G.has.cloak = false; G.treasure = 0; G.lisa = null;
  loadLevel(0);
}
export function continueGame(s) {
  G.flags = new Set(s.flags); Object.assign(G.has, s.has); G.treasure = s.treasure || 0;
  loadLevel(Math.min(s.li || 0, LEVELS.length - 1), s.from === undefined ? -1 : s.from);
}

// from: the place Lisa has just left, or -1. She comes in at the door that leads back there.
export function loadLevel(i, from = -1) {
  if (G.built) {
    G.scene.remove(G.built.group);
    G.built.group.traverse((c) => c.geometry && c.geometry.dispose());
  }
  G.li = i; G.from = from; G.L = LEVELS[i]();
  const m = G.L.map;
  G.W = m.w; G.H = m.h; G.D = m.d; G.grid = m.g; G.sky = !!m.sky;
  G.built = buildLevel(G.L);
  G.scene.add(G.built.group);
  const th = G.built.theme;
  shared.uAmb.value.setRGB(th.amb[0], th.amb[1], th.amb[2]);
  shared.uFogCol.value.setRGB(th.fog[0], th.fog[1], th.fog[2]);
  shared.uFog.value.set(th.fogD[0], th.fogD[1]);
  G.scene.background = shared.uFogCol.value;
  G.cam.far = th.fogD[1] + 12; G.cam.updateProjectionMatrix();
  const st = m.objs.find((o) => o.t === "exit" && o.to === from) || m.objs.find((o) => o.t === "start") || m.objs.find((o) => o.t === "exit");
  G.cp = 0; G.cpx = st.x + 0.5; G.cpy = st.y; G.cpz = st.z; G.cpDir = st.face === undefined ? PI / 2 : st.face;
  resetEnts();
  save();
  G.ui.level(G.L.name, i);
}

const DEF = {
  cultist: { w: 0.7, h: 1.7, hp: 3, dmg: 1, enemy: 1 }, acolyte: { w: 0.7, h: 1.8, hp: 2, dmg: 1, enemy: 1 },
  imp: { w: 0.6, h: 0.7, hp: 2, dmg: 1, enemy: 1 }, thing: { w: 1.2, h: 1.0, hp: 4, dmg: 1, enemy: 1, heavy: 1 },
  brute: { w: 1.5, h: 2.5, hp: 14, dmg: 2, enemy: 1, heavy: 1 }, boss: { w: 1.6, h: 3, hp: 70, dmg: 1, enemy: 1, heavy: 1 },
  drink: { w: 0.7, h: 0.9 }, tome: { w: 0.8, h: 1.1 }, treasure: { w: 0.7, h: 0.9 }, item: { w: 1, h: 2 }, note: { w: 1, h: 1.4 },
  puzzle: { w: 1.2, h: 1.6 }, check: { w: 0.9, h: 1.6 }, exit: { w: 1.6, h: 2.8 }, sw: { w: 0.9, h: 1 },
  door: {}, secret: {}, flame: { w: 1 }, hint: { w: 7, h: 5 },
  missile: { w: 0.7, h: 0.5 }, bolt: { w: 0.45, h: 0.45 }, shock: { w: 0.8, h: 0.8 }, pillar: { w: 1.4, h: 10 },
};

function spawn(o) {
  const d = DEF[o.t], z = o.z === undefined ? G.D / 2 : o.z, id = ++G.nid;
  // Creatures start out facing one of the four ways; fixtures face out from their wall.
  const dir = d.enemy ? (id % 4) * PI / 2 : o.face === undefined ? -PI / 2 : o.face;
  const e = {
    id, type: o.t, x: o.x + 0.5, y: o.y, z, w: d.w || 1, h: d.h || 1, d: 0, vx: 0, vy: 0, vz: 0, dir,
    hp: d.hp || 0, dmg: d.dmg || 0, enemy: !!d.enemy, heavy: !!d.heavy, s: 0, t: 0, c: 0, n: 0, hurt: 0, frz: 0,
    dead: false, deadTick: 0, born: G.tick, onGround: false, hitX: 0, hitZ: 0, hitCeil: false,
    hx: o.x + 0.5, hy: o.y, hz: z, tx: o.x + 0.5, ty: o.y, tz: z, swing: -1,
    lock: o.lock || "", flag: o.flag || "", pid: o.id || "", text: o.text || "", need: o.need || "",
    to: o.to === undefined ? -1 : o.to, tid: "",
  };
  if (o.t === "door" || o.t === "secret") {
    // The hex fills the doorway: x is its near face, z its first row, d how many rows.
    e.x = o.x; e.w = o.w; e.h = o.h; e.z = o.z0; e.d = o.z1 - o.z0;
    for (let j = 0; j < o.h; j++) for (let k = o.z0; k < o.z1; k++) for (let i = 0; i < o.w; i++) G.dyn.set(vi(o.x + i, o.y + j, k), e);
  } else if (o.t === "flame") { e.h = o.h; e.w = o.w; }
  G.ents.push(e);
  return e;
}

function proj(type, x, y, z, vx, vy, vz, life) {
  const e = spawn({ t: type, x: x - 0.5, y, z });
  e.vx = vx; e.vy = vy; e.vz = vz; e.t = life;
  return e;
}

function clearViews() {
  for (const v of G.views.values()) { G.scene.remove(v.obj); freeView(v); }
  G.views.clear();
}

// Puts every creature and object back where the level has it. Called on
// entering a level and after each death.
export function resetEnts() {
  clearViews();
  G.ents.length = 0; G.dyn.clear(); G.snaps.length = 0; G.rew = 0; G.boss = null; G.fx.clear();
  // The spell book in her hand comes with her through a door and through a death.
  const old = G.lisa;
  const L = G.lisa = {
    spell: old ? old.spell : "", charges: old ? old.charges : 0,
    id: ++G.nid, type: "lisa", x: G.cpx, y: G.cpy, z: G.cpz, px: G.cpx, pz: G.cpz, w: 0.6, h: 1.7, vx: 0, vy: 0, vz: 0, dir: G.cpDir, hp: MAXHP, mana: MAXMANA, seq: "",
    onGround: false, hitX: 0, hitZ: 0, hitCeil: false, dead: false, deadT: 0, born: 0, deadTick: 0,
    inv: 0, dodge: 0, stun: 0, lockT: 0, atkT: 0, castT: 0, castCd: 0, dashT: 0, dashCd: 0, cloakT: 0, cloakCd: 0, rewCd: 0,
    jbuf: 0, coy: 0, air: 1, cut: false, wall: 0, swing: 0, combo: 0, comboT: 0,
    hang: 0, hangT: 0, hangY: 0, hangX: 0, hangZ: 0, grabCd: 0, gy: G.cpy,
  };
  G.ents.push(L);
  G.L.map.objs.forEach((o, i) => {
    if (DECO[o.t] || o.t === "start") return;
    const tid = "t" + G.li + "_" + i;
    if (o.t === "treasure" && G.flags.has(tid)) return;
    if (o.t === "item" && G.has[o.id]) return;
    const e = spawn(o);
    e.tid = tid;
    if (o.t === "boss") { G.boss = e; e.t = 2.5; }
    if (o.t === "check" && Math.abs(e.x - G.cpx) < 0.1) G.cp = e.id;
  });
  G.cyaw = G.cpDir; G.cpitch = 0.3; G.camHold = 0; G.camFresh = true;
  G.lisaView.reset();
}

// ---------------------------------------------------------------- blocks

const vi = (x, y, z) => x + G.W * (z + G.D * y);
const inside = (x, y, z) => x >= 0 && x < G.W && y >= 0 && y < G.H && z >= 0 && z < G.D;
const block = (x, y, z) => (inside(x, y, z) ? G.grid[vi(x, y, z)] : 0);
function solidV(x, y, z) {
  if (x < 0 || x >= G.W || z < 0 || z >= G.D || y < 0) return true;
  if (y >= G.H) return !G.sky;
  if (isSolid(G.grid[vi(x, y, z)])) return true;
  const d = G.dyn.get(vi(x, y, z));
  return d !== undefined && !G.flags.has(d.flag);
}
const solidAt = (x, y, z) => solidV(Math.floor(x), Math.floor(y), Math.floor(z));

// Whether a body with its feet at y and its centre at x, z would be inside a block.
function hits(e, x, y, z) {
  const hw = e.w / 2, x0 = Math.floor(x - hw + EPS), x1 = Math.floor(x + hw - EPS), z0 = Math.floor(z - hw + EPS), z1 = Math.floor(z + hw - EPS);
  for (let ty = Math.floor(y + EPS), y1 = Math.floor(y + e.h - EPS); ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
    if (solidV(tx, ty, tz)) return true;
  }
  return false;
}

// Moves a body by its velocity and stops it against the blocks, one axis at
// a time. x and z are the centre, y is the feet. Lisa walks up a step one
// block high without being asked, which is what makes stairs stairs.
function moveBody(e) {
  const hw = e.w / 2, step = e === G.lisa && e.onGround && !e.dead;
  e.hitX = 0; e.hitZ = 0;
  if (e.vx !== 0) {
    let nx = e.x + e.vx * DT;
    if (hits(e, nx, e.y, e.z)) {
      const up = Math.floor(e.y + EPS) + 1;
      if (step && !hits(e, nx, up, e.z) && !hits(e, e.x, up, e.z)) e.y = up;
      else { const dir = e.vx > 0 ? 1 : -1, tx = Math.floor(nx + dir * hw); nx = dir > 0 ? tx - hw - EPS : tx + 1 + hw + EPS; e.vx = 0; e.hitX = dir; }
    }
    e.x = nx;
  }
  if (e.vz !== 0) {
    let nz = e.z + e.vz * DT;
    if (hits(e, e.x, e.y, nz)) {
      const up = Math.floor(e.y + EPS) + 1;
      if (step && !hits(e, e.x, up, nz) && !hits(e, e.x, up, e.z)) e.y = up;
      else { const dir = e.vz > 0 ? 1 : -1, tz = Math.floor(nz + dir * hw); nz = dir > 0 ? tz - hw - EPS : tz + 1 + hw + EPS; e.vz = 0; e.hitZ = dir; }
    }
    e.z = nz;
  }
  let ny = e.y + e.vy * DT;
  e.onGround = false; e.hitCeil = false;
  const x0 = Math.floor(e.x - hw + EPS), x1 = Math.floor(e.x + hw - EPS), z0 = Math.floor(e.z - hw + EPS), z1 = Math.floor(e.z + hw - EPS);
  if (e.vy <= 0) {
    const ty = Math.floor(ny);
    scan: for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
      // A shelf only catches feet that were above it.
      if (solidV(tx, ty, tz) || (block(tx, ty, tz) === ONEWAY && e.y >= ty + 1 - 0.001)) { ny = ty + 1; e.vy = 0; e.onGround = true; break scan; }
    }
  } else {
    const ty = Math.floor(ny + e.h);
    scan: for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
      if (solidV(tx, ty, tz)) { ny = ty - e.h - EPS; e.vy = 0; e.hitCeil = true; break scan; }
    }
  }
  e.y = ny;
}

const floorAhead = (e) => {
  const r = e.w / 2 + 0.35, tx = Math.floor(e.x + Math.sin(e.dir) * r), ty = Math.floor(e.y - 0.5), tz = Math.floor(e.z + Math.cos(e.dir) * r);
  return solidV(tx, ty, tz) || block(tx, ty, tz) === ONEWAY;
};
const overlap = (a, b) => { const r = (a.w + b.w) / 2; return Math.abs(a.x - b.x) < r && Math.abs(a.z - b.z) < r && a.y < b.y + b.h && b.y < a.y + a.h; };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (e, L, r = 1.5) => flat(e, L) < r && L.y < e.y + e.h + 0.5 && L.y + L.h > e.y;
const locked = (e) => e.lock !== "" && !G.flags.has(e.lock);
const approach = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const kill = (e) => { e.dead = true; e.deadTick = G.tick; };
const aim = (e, L) => { e.dir = Math.atan2(L.x - e.x, L.z - e.z); };

// ---------------------------------------------------------------- Lisa

export function hurtLisa(dmg, fromX, fromZ) {
  const L = G.lisa;
  if (L.dead || L.inv > 0 || L.dodge > 0 || L.cloakT > 0 || G.god) return false;
  L.hp -= dmg; L.inv = 1.1; L.stun = 0.26; L.dashT = 0; L.hang = 0;
  const dx = L.x - fromX, dz = L.z - fromZ, d = Math.hypot(dx, dz) || 1;
  L.vx = dx / d * 7; L.vz = dz / d * 7; L.vy = 8.5;
  G.shake = Math.max(G.shake, 0.35);
  G.fx.burst(L.x, L.y + 1, L.z, 10, 6, 0.4, 0.14, 0.8, 0.4, 1);
  sfx("hurt");
  if (L.hp <= 0) { L.hp = 0; L.dead = true; L.deadT = 0; sfx("die"); }
  return true;
}

function hitEnemy(e, dmg, kx, kz) {
  if (e.type === "boss" && e.s === 8) return;
  e.hp -= dmg; e.hurt = 0.18;
  G.fx.burst(e.x, e.y + e.h * 0.6, e.z, 7, 7, 0.3, 0.13, 1, 0.9, 0.4);
  sfx("hit");
  if (!e.heavy) { e.vx = kx * 6; e.vz = kz * 6; e.s = 9; e.t = 0.32; }
  if (e.hp > 0) return;
  G.fx.burst(e.x, e.y + e.h * 0.5, e.z, 22, 9, 0.7, 0.2, 1, 0.12, 0.06, 12);
  G.shake = Math.max(G.shake, 0.25);
  if (e.type === "boss") {
    // His fire and his imps go with him, so nothing can kill Lisa while he falls apart.
    e.s = 8; e.t = 3.2; e.hp = 0; G.snaps.length = 0; sfx("bossdie");
    for (const o of G.ents) if (!o.dead && (FLIES[o.type] || o.type === "imp")) kill(o);
    return;
  }
  kill(e); sfx("kill");
  if (e.flag) { G.flags.add(e.flag); G.snaps.length = 0; save(); }
}

// The book reaches everything within an arm and a half in front of her.
function swingHits(L) {
  const fx = Math.sin(L.dir), fz = Math.cos(L.dir), ents = G.ents;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead || !(e.enemy || e.type === "bolt")) continue;
    const dx = e.x - L.x, dz = e.z - L.z, d = Math.hypot(dx, dz);
    if (d > 1.75 + e.w / 2 || e.y > L.y + 2.2 || e.y + e.h < L.y - 0.2) continue;
    if (d > 0.8 && (dx * fx + dz * fz) / d < 0.15) continue;
    if (e.type === "bolt") { kill(e); G.fx.burst(e.x, e.y, e.z, 6, 5, 0.3, 0.12, 1, 0.5, 0.2); sfx("hit"); continue; }
    if (e.swing === L.swing) continue;
    e.swing = L.swing;
    hitEnemy(e, L.combo === 2 ? 2 : 1, d ? dx / d : fx, d ? dz / d : fz);
  }
}

// The nearest thing worth hitting inside a cone ahead of her, or null.
function target(L, range, cone, sw) {
  const fx = Math.sin(L.dir), fz = Math.cos(L.dir), ents = G.ents;
  let best = null, bd = range;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead || !(e.enemy || (sw && e.type === "sw" && !G.flags.has(e.flag)))) continue;
    const dx = e.x - L.x, dz = e.z - L.z, d = Math.hypot(dx, dz);
    if (d >= bd || (d > 0.5 && (dx * fx + dz * fz) / d < cone)) continue;
    best = e; bd = d;
  }
  return best;
}

// I: mx and mz are the stick, right and forward as the camera sees them.
function tickLisa(L, I) {
  const dt = DT;
  if (L.inv > 0) L.inv -= dt; if (L.dodge > 0) L.dodge -= dt; if (L.stun > 0) L.stun -= dt; if (L.lockT > 0) L.lockT -= dt;
  if (L.atkT > 0) L.atkT -= dt; if (L.castT > 0) L.castT -= dt; if (L.castCd > 0) L.castCd -= dt; if (L.dashCd > 0) L.dashCd -= dt;
  if (L.cloakT > 0) L.cloakT -= dt; if (L.cloakCd > 0) L.cloakCd -= dt; if (L.rewCd > 0) L.rewCd -= dt;
  if (L.jbuf > 0) L.jbuf -= dt; if (L.coy > 0) L.coy -= dt;
  if (L.comboT > 0) L.comboT -= dt; if (L.grabCd > 0) L.grabCd -= dt;
  if (L.dead) { L.deadT += dt; L.vx *= 0.9; L.vz *= 0.9; L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt); moveBody(L); return; }
  L.px = L.x; L.pz = L.z;
  if (L.hang) { hang(L, I); return; }

  // Turn the stick into a direction in the world.
  const cf = Math.sin(G.cyaw), cz = Math.cos(G.cyaw);
  let wx = cf * I.mz - cz * I.mx, wz = cz * I.mz + cf * I.mx;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const moving = wl > 0.1, free = L.stun <= 0 && L.lockT <= 0;

  if (L.dashT > 0) { L.dashT -= dt; L.vx = Math.sin(L.dir) * DASH; L.vz = Math.cos(L.dir) * DASH; L.vy = 0; }
  else {
    if (free) {
      const acc = (L.onGround ? 95 : 60) * dt;
      L.vx = approach(L.vx, wx * RUN, acc); L.vz = approach(L.vz, wz * RUN, acc);
      if (moving && L.atkT <= 0) L.dir = Math.atan2(wx, wz);
    }
    L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt);
  }

  if (I.jumpP) L.jbuf = 0.13;
  if (L.onGround) { L.coy = 0.1; L.air = 1; L.gy = L.y; }
  if (L.jbuf > 0 && L.stun <= 0) {
    if (L.coy > 0) { L.vy = JUMP; L.coy = 0; L.jbuf = 0; L.cut = false; L.dashT = 0; sfx("jump"); }
    else if (L.air > 0) {
      L.air = 0; L.vy = JUMP2; L.jbuf = 0; L.cut = false; L.dashT = 0;
      G.fx.burst(L.x, L.y, L.z, 6, 3, 0.35, 0.12, 0.6, 0.5, 1); sfx("jump2");
    }
  }
  if (!I.jump && L.vy > 5 && !L.cut) { L.vy *= 0.5; L.cut = true; }

  if (I.dashP && L.dashCd <= 0 && L.stun <= 0) { L.dashT = 0.17; L.dashCd = 0.55; L.dodge = 0.2; if (moving) L.dir = Math.atan2(wx, wz); sfx("dash"); }
  if (I.atkP && L.atkT <= 0 && L.stun <= 0) {
    // She turns to whoever is closest, so a swing in a crowd finds someone.
    const e = target(L, 2.8, -0.3, false);
    if (e) aim(L, e);
    L.atkT = ATK_TIME; L.swing++; L.combo = L.comboT > 0 ? (L.combo + 1) % 3 : 0; L.comboT = 0.6; sfx("swing");
  }
  if (L.atkT > 0.07 && L.atkT < 0.24) swingHits(L);
  if (I.castP && L.charges > 0 && L.castCd <= 0 && L.stun <= 0) castTome(L);
  else if (I.castP && G.has.book && L.castCd <= 0 && L.stun <= 0) {
    if (L.mana >= 2) {
      L.mana -= 2; L.castCd = 0.34; L.castT = 0.22;
      // The ray bends toward a target that is roughly ahead, up or down as needed.
      const e = target(L, 15, 0.8, true);
      let vx = Math.sin(L.dir), vy = 0, vz = Math.cos(L.dir);
      if (e) {
        aim(L, e);
        vx = e.x - L.x; vy = e.y + e.h / 2 - (L.y + 1.1); vz = e.z - L.z;
        const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d;
      }
      proj("missile", L.x + vx * 0.6, L.y + 0.85, L.z + vz * 0.6, vx * 26, vy * 26, vz * 26, 0.6);
      sfx("missile");
    } else { L.castCd = 0.3; sfx("fizz"); }
  }
  if (I.cloakP && G.has.cloak && L.cloakCd <= 0) { L.cloakT = 1.7; L.cloakCd = CLOAK_CD; sfx("cloak"); }
  if (G.has.book && L.mana < MAXMANA) L.mana = Math.min(MAXMANA, L.mana + 1.1 * dt);

  const fall = L.vy;
  moveBody(L);
  if (!L.onGround && L.vy < 3 && (L.hitX || L.hitZ) && L.grabCd <= 0 && L.stun <= 0 && L.dashT <= 0) grab(L);
  if (L.onGround && fall < -14) { G.fx.burst(L.x, L.y, L.z, 5, 3, 0.3, 0.1, 0.5, 0.5, 0.6); sfx("land"); }
  if (block(Math.floor(L.x), Math.floor(L.y + 0.25), Math.floor(L.z)) === SPIKE && hurtLisa(1, L.x - Math.sin(L.dir), L.z - Math.cos(L.dir))) L.vy = 13;
  warp(L);
}

// Catching a ledge. She has jumped at a wall and is no longer rising: if the
// top of it is within reach of her hands, with room to stand on it, she
// takes hold. A ledge has to be one she could have reached with both jumps
// from where she last stood, so a drop meant to be one way stays one way.
const REACH = 1.9, CLIMB = 0.5;
function grab(L) {
  const dx = L.hitX, dz = dx ? 0 : L.hitZ, bx = Math.floor(L.x + dx * (L.w / 2 + 0.3)), bz = Math.floor(L.z + dz * (L.w / 2 + 0.3));
  for (let ty = Math.floor(L.y + 1.1); ty <= Math.floor(L.y + 2.15); ty++) {
    if (!solidV(bx, ty, bz) || solidV(bx, ty + 1, bz)) continue;
    const top = ty + 1;
    if (top - L.gy > 4.4 || hits(L, L.x + dx * 0.8, top, L.z + dz * 0.8) || hits(L, L.x, top - REACH, L.z)) return;
    L.hang = 1; L.hangT = 0; L.hangY = top; L.hangX = L.x; L.hangZ = L.z; L.y = top - REACH;
    L.vx = L.vy = L.vz = 0; L.dir = Math.atan2(dx, dz); L.air = 1; L.atkT = 0; L.onGround = false; sfx("land");
    return;
  }
}
// Hanging by her hands (1), then pulling herself up and over (2).
function hang(L, I) {
  const fx = Math.round(Math.sin(L.dir)), fz = Math.round(Math.cos(L.dir));
  L.vx = L.vy = L.vz = 0; L.hangT += DT;
  if (L.hang === 1) {
    // What the wall was may have gone: a seal breaking, time turned back.
    if (!solidAt(L.hangX + fx * 0.8, L.hangY - 0.5, L.hangZ + fz * 0.8)) { L.hang = 0; return; }
    const cf = Math.sin(G.cyaw), cz = Math.cos(G.cyaw), push = (cf * I.mz - cz * I.mx) * fx + (cz * I.mz + cf * I.mx) * fz;
    if (I.jumpP || (push > 0.5 && L.hangT > 0.25)) { L.hang = 2; L.hangT = 0; sfx("jump"); }
    else if (I.dashP || (push < -0.5 && L.hangT > 0.15)) { L.hang = 0; L.grabCd = 0.45; }
    return;
  }
  // Up until her feet clear the edge, then forward onto it.
  const k = Math.min(1, L.hangT / CLIMB), up = Math.min(1, k / 0.65), on = Math.max(0, (k - 0.65) / 0.35);
  L.y = L.hangY - REACH * (1 - up); L.x = L.hangX + fx * 0.8 * on; L.z = L.hangZ + fz * 0.8 * on;
  if (k >= 1) { L.hang = 0; L.onGround = true; L.gy = L.y; L.coy = 0.1; }
}

// A missile or a ray finding one of the cult's sigils on a wall.
function trip(o) {
  if (G.flags.has(o.flag)) return;
  G.flags.add(o.flag); save(); sfx("unlock"); G.ui.toast("A seal breaks somewhere close.");
}

// A line of sparks from one point to another.
function streak(x0, y0, z0, x1, y1, z1, jit, size, r, g, b) {
  const n = Math.min(26, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.7));
  for (let i = 1; i <= n; i++) {
    const k = i / n, j = () => (Math.random() - 0.5) * jit;
    G.fx.spawn(x0 + (x1 - x0) * k + j(), y0 + (y1 - y0) * k + j(), z0 + (z1 - z0) * k + j(), 0, 0, 0, 0.3 + k * 0.15, size, r, g, b);
  }
}

// Casts the spell in the book she is carrying and uses up one casting of it.
function castTome(L) {
  const sp = SPELLS[L.spell], ents = G.ents, hy = L.y + 1.1;
  let done = false;
  if (L.spell === "ray") {
    const e = target(L, 22, 0.8, true);
    let vx = Math.sin(L.dir), vy = 0, vz = Math.cos(L.dir);
    if (e) { aim(L, e); vx = e.x - L.x; vy = e.y + e.h / 2 - hy; vz = e.z - L.z; const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d; }
    // It runs until it meets a wall and strikes everything it passes through.
    let len = 0.5;
    while (len < 24 && !solidAt(L.x + vx * len, hy + vy * len, L.z + vz * len)) len += 0.5;
    for (let i = 1; i < ents.length; i++) {
      const o = ents[i];
      if (o.dead || !(o.enemy || o.type === "sw")) continue;
      const dx = o.x - L.x, dy = o.y + o.h / 2 - hy, dz = o.z - L.z, along = dx * vx + dy * vy + dz * vz;
      if (along < 0 || along > len + 0.5) continue;
      const r = 0.6 + o.w / 2, px = dx - vx * along, py = dy - vy * along, pz = dz - vz * along;
      if (px * px + pz * pz > r * r || Math.abs(py) > o.h / 2 + 0.6) continue;
      if (o.enemy) hitEnemy(o, 5, vx, vz); else trip(o);
    }
    streak(L.x, hy, L.z, L.x + vx * len, hy + vy * len, L.z + vz * len, 0.15, 0.3, 0.8, 0.3, 1);
    G.shake = Math.max(G.shake, 0.2); sfx("missile"); sfx("fire"); done = true;
  } else {
    // Both of the others work on whoever is close, nearest first.
    const range = L.spell === "storm" ? 13 : 11, list = [];
    for (let i = 1; i < ents.length; i++) { const o = ents[i]; if (o.enemy && !o.dead && Math.abs(o.y - L.y) < 9 && flat(o, L) < range && !(o.type === "boss" && o.s === 8)) list.push(o); }
    list.sort((a, b) => flat(a, L) - flat(b, L));
    if (L.spell === "storm") {
      for (const o of list.slice(0, 4)) {
        const d = flat(o, L) || 1;
        streak(L.x, hy, L.z, o.x, o.y + o.h / 2, o.z, 0.5, 0.2, 1, 0.95, 0.35);
        hitEnemy(o, 3, (o.x - L.x) / d, (o.z - L.z) / d);
      }
      if (list.length) { G.flash = Math.max(G.flash, 0.5); sfx("bolt"); sfx("slam"); done = true; }
    } else {
      for (const o of list) { o.frz = o.heavy ? 2.5 : 5; o.vx = o.vz = 0; G.fx.burst(o.x, o.y + o.h / 2, o.z, 8, 3, 0.6, 0.14, 0.55, 1, 0.9); }
      if (list.length) { G.fx.burst(L.x, L.y + 0.4, L.z, 24, 11, 0.5, 0.16, 0.55, 1, 0.9); sfx("cloak"); done = true; }
    }
  }
  if (!done) { L.castCd = 0.3; sfx("fizz"); return; }
  L.castCd = 0.5; L.castT = 0.3;
  if (--L.charges <= 0) { L.spell = ""; G.ui.toast(fmt("{0}: the last page goes blank.", tr(sp.name))); }
}

// The folded stacks. Where a corridor is joined to its twin, stepping across
// the join moves Lisa to the other end, and the way she left the middle room
// is written down. The right four in a row break the seal.
function warp(L) {
  const m = G.L.map;
  if (!m.seq || G.flags.has(m.seq.flag)) return;
  for (const w of m.warps) {
    if (L.x < w.x0 || L.x >= w.x1 || L.z < w.z0 || L.z >= w.z1) continue;
    const was = w.ax === "x" ? L.px : L.pz, now = w.ax === "x" ? L.x : L.z;
    if (w.s < 0 ? !(was >= w.p && now < w.p) : !(was < w.p && now >= w.p)) continue;
    L.x += w.d[0]; L.y += w.d[1]; L.z += w.d[2]; L.px = L.x; L.pz = L.z;
    for (let k = 0; k < 3; k++) G.camShift[k] += w.d[k];
    const want = m.seq.order, next = L.seq + w.name;
    if (next === want) {
      L.seq = ""; G.flags.add(m.seq.flag); G.snaps.length = 0; save(); sfx("unlock");
      G.ui.toast("The stacks let go. A seal breaks in the middle room.");
    } else if (want.startsWith(next)) { L.seq = next; sfx("check"); G.ui.toast(fmt("The shelves shift. {0} of {1}.", next.length, want.length)); }
    else { if (L.seq) { sfx("fizz"); G.ui.toast("The shelves slide back to where they were."); } L.seq = want[0] === w.name ? w.name : ""; }
    return;
  }
}

// ---------------------------------------------------------------- everyone else

const FLIES = { missile: 1, bolt: 1, shock: 1, pillar: 1 };
const sees = (L) => !L.dead && L.cloakT <= 0;
const PATS = [["fan", "pil", "dive", "fan", "sum"], ["fan", "pil", "dive", "sum", "pil", "fan"], ["hell", "fan", "dive", "pil", "sum", "fan"]];

function bossRest(e, ph) {
  e.s = 0; e.t = [1.5, 1.15, 0.85][ph - 1];
  e.tx = 10 + Math.random() * (G.W - 20); e.ty = 7.6 + Math.random() * 2; e.tz = 5 + Math.random() * (G.D - 10);
}

const U = {
  cultist(e, L) {
    const d = flat(e, L), see = sees(L) && d < 7 && Math.abs(L.y - e.y) < 2.2;
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      if (e.hitX || e.hitZ || (e.onGround && !floorAhead(e))) e.dir = wrap(e.dir + PI);
      e.vx = Math.sin(e.dir) * 1.8; e.vz = Math.cos(e.dir) * 1.8;
      if (see && e.t <= 0) { aim(e, L); e.s = 1; e.t = 0.42; e.vx = e.vz = 0; sfx("warn"); }
    } else if (e.s === 1) { e.vx = e.vz = 0; if (e.t <= 0) { e.s = 2; e.t = 0.32; } }
    else if (e.s === 2) {
      const v = e.onGround && !floorAhead(e) ? 0 : 10;
      e.vx = Math.sin(e.dir) * v; e.vz = Math.cos(e.dir) * v;
      if (e.t <= 0) { e.s = 3; e.t = 0.75; }
    } else { e.vx *= 0.82; e.vz *= 0.82; if (e.t <= 0) { e.s = 0; e.t = 0.3; } }
    moveBody(e);
  },

  acolyte(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 1.3), dz = L.z - e.z, hd = Math.hypot(dx, dz);
    const see = sees(L) && hd < 13 && Math.abs(dy) < 8;
    if (e.s === 9) { e.vx *= 0.88; e.vz *= 0.88; if (e.t <= 0) { e.s = 0; e.t = 0.8; } }
    else if (e.s === 0) {
      aim(e, L);
      const back = see && hd < 3 ? -2.2 : 0;
      e.vx = Math.sin(e.dir) * back; e.vz = Math.cos(e.dir) * back;
      if (see && e.t <= 0) { e.s = 1; e.t = 0.6; }
    } else {
      e.vx = e.vz = 0;
      if (e.t <= 0) {
        const d = Math.hypot(dx, dy, dz) || 1;
        proj("bolt", e.x + Math.sin(e.dir) * 0.4, e.y + 1.3, e.z + Math.cos(e.dir) * 0.4, dx / d * 8, dy / d * 8, dz / d * 8, 3.2);
        e.s = 0; e.t = 2.1; sfx("bolt");
      }
    }
    e.vy = 0; moveBody(e);
  },

  imp(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 0.3), dz = L.z - e.z, d = Math.hypot(dx, dy, dz) || 1;
    const drift = () => { e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT; };
    const home = (k, ox, oy, oz) => { e.x += (e.hx + ox - e.x) * k * DT; e.y += (e.hy + oy - e.y) * k * DT; e.z += (e.hz + oz - e.z) * k * DT; };
    if (e.s === 9) { e.vy = 0; drift(); e.vx *= 0.9; e.vz *= 0.9; if (e.t <= 0) { e.s = 3; e.t = 1.2; } }
    else if (e.s === 0) {
      const ph = G.tick * DT;
      home(3, Math.sin(ph * 1.3 + e.id) * 1.2, Math.cos(ph * 2.1 + e.id) * 0.5, Math.cos(ph * 1.1 + e.id) * 1.2);
      aim(e, L);
      if (d < 8.5 && e.t <= 0 && sees(L)) { e.s = 1; e.t = 0.45; sfx("warn"); }
    } else if (e.s === 1) { aim(e, L); if (e.t <= 0) { e.s = 2; e.t = 0.75; e.vx = dx / d * 11.5; e.vy = dy / d * 11.5; e.vz = dz / d * 11.5; } }
    else if (e.s === 2) { drift(); if (e.t <= 0) { e.s = 3; e.t = 1.4; } }
    else { home(2.5, 0, 0, 0); if (e.t <= 0) { e.s = 0; e.t = 0.6; } }
  },

  // It does not move. Its eye follows her, and one tentacle lashes straight out along the look.
  thing(e, L) {
    const d = flat(e, L), level = Math.abs(L.y - e.y) < 2;
    if (e.s === 0) {
      if (d < 9 && sees(L)) e.dir += wrap(Math.atan2(L.x - e.x, L.z - e.z) - e.dir) * Math.min(1, 4 * DT);
      if (d < 3.5 && level && e.t <= 0 && sees(L)) { e.s = 1; e.t = 0.5; aim(e, L); sfx("warn"); }
    } else if (e.s === 1) { if (e.t <= 0) { e.s = 2; e.t = 0.2; sfx("lash"); } }
    else {
      const fx = Math.sin(e.dir), fz = Math.cos(e.dir), dx = L.x - e.x, dz = L.z - e.z, along = dx * fx + dz * fz;
      if (along > 0 && along < 3.8 && Math.abs(dx * fz - dz * fx) < 0.9 && L.y < e.y + 1.4 && L.y + L.h > e.y + 0.2) hurtLisa(1, e.x, e.z);
      if (e.t <= 0) { e.s = 0; e.t = 1.3; }
    }
  },

  brute(e, L) {
    const dx = L.x - e.x, dz = L.z - e.z, d = Math.hypot(dx, dz), act = d < 18 && !L.dead;
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      aim(e, L);
      const v = act && d > 1.2 ? 2.3 : 0;
      e.vx = Math.sin(e.dir) * v; e.vz = Math.cos(e.dir) * v;
      if (act && e.t <= 0) { e.vx = e.vz = 0; if (d > 4.5) { e.s = 1; e.t = 0.5; } else { e.s = 4; e.t = 0.45; } sfx("warn"); }
    } else if (e.s === 1) {
      e.vx = e.vz = 0;
      if (e.t <= 0) {
        // He jumps to where she is standing now.
        const v = Math.min(13, d / 0.57);
        e.s = 2; e.t = 0.1; e.vy = 17; e.vx = d ? dx / d * v : 0; e.vz = d ? dz / d * v : 0;
      }
    } else if (e.s === 2) {
      if (e.onGround && e.t <= 0) {
        e.vx = e.vz = 0; e.s = 3; e.t = 0.8; G.shake = 0.5; sfx("slam");
        // A ring of fire runs out along the floor from where he comes down.
        for (let k = 0; k < 8; k++) { const a = k * PI / 4; proj("shock", e.x + Math.sin(a), e.y, e.z + Math.cos(a), Math.sin(a) * 9, 0, Math.cos(a) * 9, 1.3); }
      }
    } else if (e.s === 3) { e.vx = e.vz = 0; if (e.t <= 0) { e.s = 0; e.t = 1.6; } }
    else if (e.s === 4) { if (e.t <= 0) { e.s = 5; e.t = 0.18; sfx("lash"); } }
    else {
      if (d < 3 && dx * Math.sin(e.dir) + dz * Math.cos(e.dir) > 0 && L.y < e.y + 2.6 && L.y + L.h > e.y) hurtLisa(2, e.x, e.z);
      if (e.t <= 0) { e.s = 3; e.t = 0.6; }
    }
    moveBody(e);
  },

  boss(e, L) {
    const ph = e.hp > 46 ? 1 : e.hp > 22 ? 2 : 3;
    if (e.s !== 4) { const k = Math.min(1, 2.4 * DT); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.z += (e.tz - e.z) * k; }
    if (e.s !== 4) aim(e, L);
    switch (e.s) {
      case 0: {
        if (e.t > 0) break;
        const pat = PATS[ph - 1], a = pat[e.c % pat.length]; e.c++;
        if (a === "fan") { e.s = 1; e.t = 0.55; e.n = ph >= 2 ? 3 : 2; }
        else if (a === "pil") { e.s = 2; e.t = 0.6; }
        else if (a === "dive") {
          // He drops to her height at the far end and comes straight through her.
          e.s = 3; e.t = 1.0; e.tx = L.x < G.W / 2 ? G.W - 6 : 6; e.ty = 3.3; e.tz = Math.max(4, Math.min(G.D - 4, L.z));
        } else if (a === "sum") { e.s = 5; e.t = 0.8; }
        else { e.s = 6; e.t = 1.8; G.ui.toast("The sky is catching fire. Shroud yourself."); }
        sfx("warn");
        break;
      }
      case 1:
        if (e.t > 0) break;
        {
          const n = ph >= 2 ? 7 : 5, dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 1.8), dz = L.z - e.z;
          const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz)), h = Math.cos(pitch) * 9;
          for (let i = 0; i < n; i++) { const a = yaw + (i - (n - 1) / 2) * 0.2; proj("bolt", e.x, e.y + 1.8, e.z, Math.sin(a) * h, Math.sin(pitch) * 9, Math.cos(a) * h, 3.5); }
          sfx("bolt");
          if (--e.n > 0) e.t = 0.5; else bossRest(e, ph);
        }
        break;
      case 2:
        if (e.t > 0) break;
        // One pillar under her feet and a scatter round it. Standing still is the wrong answer.
        for (let i = 0, n = ph >= 2 ? 7 : 5; i < n; i++) {
          const a = Math.random() * 2 * PI, r = i ? 2.4 + Math.random() * 4 : 0;
          const p = proj("pillar", Math.max(2.5, Math.min(G.W - 2.5, L.x + Math.sin(a) * r)), 3, Math.max(2.5, Math.min(G.D - 2.5, L.z + Math.cos(a) * r)), 0, 0, 0, 0.9);
          p.s = 0;
        }
        bossRest(e, ph);
        break;
      case 3: if (e.t <= 0) { e.s = 4; e.t = 2.2; e.vx = Math.sin(e.dir) * 25; e.vz = Math.cos(e.dir) * 25; sfx("dash"); } break;
      case 4:
        e.x += e.vx * DT; e.z += e.vz * DT;
        if (e.t <= 0 || e.x < 4 || e.x > G.W - 4 || e.z < 2.5 || e.z > G.D - 2.5) bossRest(e, ph);
        break;
      case 5:
        if (e.t > 0) break;
        {
          let imps = 0; for (const o of G.ents) if (o.type === "imp" && !o.dead) imps++;
          for (let i = 0; i < 2 && imps + i < 3; i++) {
            const m = spawn({ t: "imp", x: e.x + (i ? 3 : -3), y: 7, z: e.z + (i ? -3 : 3) });
            m.x = e.x; m.y = e.y + 1; m.z = e.z;
          }
          bossRest(e, ph);
        }
        break;
      case 6: if (e.t <= 0) { e.s = 7; e.t = 0.9; e.n = 0; G.flash = 0.7; G.shake = 0.6; sfx("slam"); } break;
      case 7:
        if (!e.n && sees(L) && hurtLisa(3, e.x, e.z)) e.n = 1;
        if (e.t <= 0) bossRest(e, ph);
        break;
      case 8:
        if (G.tick % 6 === 0) G.fx.burst(e.x + (Math.random() - 0.5) * 2, e.y + Math.random() * 3, e.z, 10, 8, 0.6, 0.22, 1, 0.5, 0.1);
        if (e.t <= 0) { kill(e); G.flags.add("won"); save(); G.ui.ending(); }
        break;
    }
  },

  missile(e) {
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (G.tick % 2 === 0) G.fx.spawn(e.x, e.y + 0.25, e.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.3, 0.1, 0.6, 1, 0.2);
    let hit = e.t <= 0 || solidAt(e.x, e.y + 0.25, e.z);
    const ents = G.ents;
    for (let i = 1; i < ents.length && !hit; i++) {
      const o = ents[i];
      if (o.dead || !(o.enemy || o.type === "sw") || !overlap(e, o)) continue;
      const v = Math.hypot(e.vx, e.vz) || 1;
      if (o.enemy) hitEnemy(o, 2, e.vx / v, e.vz / v); else trip(o);
      hit = true;
    }
    if (hit) { kill(e); G.fx.burst(e.x, e.y + 0.25, e.z, 8, 6, 0.35, 0.14, 0.7, 1, 0.3); }
  },
  bolt(e, L) {
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (e.t <= 0 || solidAt(e.x, e.y + 0.2, e.z) || (overlap(e, L) && hurtLisa(1, e.x, e.z))) { kill(e); G.fx.burst(e.x, e.y + 0.2, e.z, 5, 4, 0.3, 0.12, 1, 0.3, 0.1); }
  },
  shock(e, L) {
    e.x += e.vx * DT; e.z += e.vz * DT;
    if (overlap(e, L)) hurtLisa(1, e.x, e.z);
    if (e.t <= 0 || solidAt(e.x, e.y + 0.3, e.z) || !solidAt(e.x, e.y - 0.5, e.z)) kill(e);
  },
  pillar(e, L) {
    if (e.s === 0) { if (e.t <= 0) { e.s = 1; e.t = 0.55; sfx("fire"); } }
    else { if (overlap(e, L)) hurtLisa(2, e.x, e.z); if (e.t <= 0) kill(e); }
  },
  // Fire is a wall without the cloak: she is put back where she stood and burned.
  flame(e, L) {
    const r = e.w / 2 + L.w / 2;
    if (Math.abs(L.x - e.x) >= r || Math.abs(L.z - e.z) >= r || L.y >= e.y + e.h || L.y + L.h <= e.y || L.cloakT > 0 || L.dead) return;
    const dx = L.px - e.x, dz = L.pz - e.z, d = Math.hypot(dx, dz) || 1;
    L.x = L.px; L.z = L.pz; L.dashT = 0;
    if (!hurtLisa(2, e.x, e.z)) { L.vx = dx / d * 5; L.vz = dz / d * 5; }
  },

  drink(e, L) {
    if (locked(e) || !overlap(e, L) || (L.hp >= MAXHP && L.mana >= MAXMANA)) return;
    L.hp = Math.min(MAXHP, L.hp + 4); L.mana = MAXMANA; kill(e);
    G.fx.burst(e.x, e.y + 0.5, e.z, 12, 5, 0.5, 0.14, 0.8, 1, 1); sfx("drink"); G.ui.toast("A white Monster. Cold, somehow.");
  },
  // A book with a spell in it. She picks it up by walking over it, unless
  // that would mean dropping a different one, which is hers to decide.
  tome(e, L) {
    if (!overlap(e, L) || L.dead) return;
    if (L.charges > 0 && L.spell !== e.pid) { G.prompt = fmt("Swap for {0}", tr(SPELLS[e.pid].name)); G.promptE = e; return; }
    if (L.charges >= 9) return;
    takeTome(e, L);
  },
  treasure(e, L) {
    if (locked(e) || !overlap(e, L)) return;
    G.treasure++; G.flags.add(e.tid); kill(e);
    G.fx.burst(e.x, e.y + 0.5, e.z, 12, 5, 0.5, 0.14, 1, 0.85, 0.3); sfx("coin");
  },
  item(e, L) {
    if (locked(e) || !overlap(e, L) || L.dead) return;
    G.has[e.pid] = true; G.flags.add("has_" + e.pid); kill(e); G.snaps.length = 0;
    L.hp = MAXHP; L.mana = MAXMANA;
    G.fx.burst(e.x, e.y + 1.3, e.z, 30, 8, 0.9, 0.2, 0.7, 1, 0.3); sfx("item"); save();
    G.ui.dialog(TEXT["got_" + e.pid]);
  },
  note(e, L) { if (near(e, L)) { G.prompt = "Read"; G.promptE = e; } },
  puzzle(e, L) { if (near(e, L, 1.8) && !G.flags.has(e.pid)) { G.prompt = "Examine"; G.promptE = e; } },
  exit(e, L) { if (near(e, L, 2)) { G.prompt = e.to ? "Go in" : "Back to the Main Library"; G.promptE = e; } },
  // A stretch of wall that gives when pushed. e.x and e.z are its corner.
  secret(e, L) {
    if (G.flags.has(e.flag) || L.y >= e.y + e.h || L.y + L.h <= e.y) return;
    const dx = Math.max(e.x - L.x, 0, L.x - (e.x + e.w)), dz = Math.max(e.z - L.z, 0, L.z - (e.z + e.d));
    if (Math.hypot(dx, dz) < 0.9) { G.prompt = "Push"; G.promptE = e; }
  },
  check(e, L) {
    if (G.cp === e.id || !near(e, L, 1.2)) return;
    G.cp = e.id; G.cpx = e.x; G.cpy = e.y; G.cpz = e.z; G.cpDir = L.dir; L.hp = Math.min(MAXHP, L.hp + 2);
    sfx("check"); G.ui.toast("Reading lamp lit. You will wake here.");
  },
  hint(e, L) { if (flat(e, L) < 5 && L.y < e.y + e.h && L.y + L.h > e.y && (e.need === "" || G.has[e.need])) G.hint = e.text; },
};

function takeTome(e, L) {
  const sp = SPELLS[e.pid];
  L.charges = L.spell === e.pid ? Math.min(9, L.charges + sp.n) : sp.n; L.spell = e.pid; kill(e);
  G.fx.burst(e.x, e.y + 0.6, e.z, 14, 5, 0.5, 0.14, sp.col[0], sp.col[1], sp.col[2]); sfx("item");
  G.ui.toast(fmt("{0} C or K to cast.", tr(sp.text)));
}

function use(e) {
  if (e.type === "note") G.ui.dialog(TEXT[e.text]);
  else if (e.type === "tome") takeTome(e, G.lisa);
  else if (e.type === "puzzle") G.ui.puzzle(e.pid);
  else if (e.type === "exit") { sfx("door"); loadLevel(e.to, G.li); }
  else if (e.type === "secret") {
    G.flags.add(e.flag); G.snaps.length = 0; save(); sfx("unlock");
    let n = 0; for (const f of G.flags) if (f.startsWith("sec_")) n++;
    G.ui.toast(fmt("The wall swings in. A hidden room. ({0} found)", n));
  }
}

// Called by the puzzle screen when a puzzle comes right.
export function solved(id) {
  G.flags.add(id); G.snaps.length = 0; save();
  sfx("unlock");
}

// ---------------------------------------------------------------- time

function snapshot() {
  const L = G.lisa, list = [];
  for (const e of G.ents) {
    if (e === L || (Math.abs(e.x - L.x) < 30 && Math.abs(e.y - L.y) < 20) || e.type === "boss") list.push(e, { ...e });
  }
  G.snaps.push({ tick: G.tick, list });
  if (G.snaps.length > SNAPS) G.snaps.shift();
}

export const canRewind = () => G.has.charm && G.lisa.rewCd <= 0 && G.snaps.length > 15;

function stepRewind() {
  let s = null;
  for (let k = 0; k < 3 && G.snaps.length; k++) s = G.snaps.pop();
  if (s) {
    for (let i = 0; i < s.list.length; i += 2) Object.assign(s.list[i], s.list[i + 1]);
    for (const e of G.ents) if (e.born > s.tick) { e.dead = true; e.deadTick = -1e9; }
    const L = G.lisa;
    G.fx.spawn(L.x, L.y + 1, L.z, 0, 0, 0, 0.4, 0.5, 0.5, 0.9, 0.2);
  }
  if (!G.snaps.length) {
    G.rew = 0;
    const L = G.lisa;
    L.rewCd = REW_CD; L.inv = Math.max(L.inv, 0.8);
  }
}

// One step of the simulation. I is the input for this step.
export function tick(I) {
  if (G.rew) { stepRewind(); return; }
  const L = G.lisa, ents = G.ents;
  if (I.rewP && canRewind()) { G.rew = 1; sfx("rewind"); return; }
  G.tick++;
  G.prompt = null; G.promptE = null; G.hint = "";
  tickLisa(L, I);
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead) continue;
    // Far-off creatures sleep. Shots in flight never do, and on the roof nothing does.
    if (!G.sky && !FLIES[e.type] && (Math.abs(e.x - L.x) > 22 || Math.abs(e.z - L.z) > 22 || Math.abs(e.y - L.y) > 18)) continue;
    const u = U[e.type];
    if (!u) continue;
    if (e.hurt > 0) e.hurt -= DT;
    if (e.frz > 0) {
      // Frozen: it does nothing and can be walked up to and hit.
      e.frz -= DT;
      if (G.tick % 10 === 0) G.fx.spawn(e.x + (Math.random() - 0.5) * e.w, e.y + Math.random() * e.h, e.z + (Math.random() - 0.5) * e.w, 0, 0.6, 0, 0.5, 0.1, 0.55, 1, 0.9);
      continue;
    }
    e.t -= DT;
    u(e, L);
    if (e.enemy && !e.dead && e.s !== 8 && overlap(e, L)) hurtLisa(e.dmg, e.x, e.z);
  }
  if (I.useP && G.promptE && !L.dead) { use(G.promptE); return; }
  if (G.tick % 2 === 0) snapshot();
  if (G.tick % 120 === 0) compact();
  if (L.dead && L.deadT > (canRewind() ? 2.8 : 1.5)) { resetEnts(); sfx("check"); }
}

// Drops entities that have been dead for longer than the rewind can reach.
function compact() {
  const ents = G.ents;
  let n = 0;
  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead && e !== G.lisa && G.tick - e.deadTick > 200) {
      const v = G.views.get(e);
      if (v) { G.scene.remove(v.obj); freeView(v); G.views.delete(e); }
    } else ents[n++] = e;
  }
  ents.length = n;
}

// ---------------------------------------------------------------- drawing

const NL = 6, pick = new Array(NL - 1), pickD = new Float32Array(NL - 1);
const DYN = { missile: [0.5, 1, 0.3, 6], bolt: [1, 0.2, 0.1, 5], pillar: [1, 0.3, 0.1, 7], flame: [1, 0.3, 0.1, 7], boss: [0.9, 0.15, 0.1, 10], item: [0.5, 0.7, 0.15, 7], shock: [1, 0.25, 0.1, 5] };

function offer(d, x, y, z, r, g, b, rad) {
  let k = NL - 2;
  if (d >= pickD[k]) return;
  while (k > 0 && pickD[k - 1] > d) { pickD[k] = pickD[k - 1]; const a = pick[k], c = pick[k - 1]; a[0] = c[0]; a[1] = c[1]; a[2] = c[2]; a[3] = c[3]; a[4] = c[4]; a[5] = c[5]; a[6] = c[6]; k--; }
  pickD[k] = d; const p = pick[k]; p[0] = x; p[1] = y; p[2] = z; p[3] = r; p[4] = g; p[5] = b; p[6] = rad;
}
for (let i = 0; i < NL - 1; i++) pick[i] = new Float32Array(7);

const pivot = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), lead = [0, 0];

// A free orbit camera, the way a modern third-person game does it. The
// player aims it (mouse, drag, or Q and E); it circles a point at Lisa's
// head that follows her smoothly, and the game only nudges it back behind
// her once the player has left it alone for a moment. Anything solid between
// the camera and her pulls it in at once; it eases back out when the way is clear.
function moveCamera(dt) {
  const L = G.lisa, cam = G.cam;
  G.camHold = Math.max(0, G.camHold - dt);
  const run = L.dead ? 0 : Math.hypot(L.vx, L.vz);
  if (G.camHold <= 0 && run > 3) {
    const diff = wrap(L.dir - G.cyaw);
    // It swings round behind her as she runs. Running at the camera leaves
    // it alone, so she can come back toward it.
    if (Math.abs(diff) < 2.5) G.cyaw += diff * Math.min(1, dt * 2.1);
    G.cpitch += (0.3 - G.cpitch) * Math.min(1, dt * 1.5);
  }
  G.cyaw = wrap(G.cyaw);
  G.cpitch = Math.max(-0.55, Math.min(1.25, G.cpitch));

  // A join in the folded stacks moves the view by exactly as much as it moved her.
  pivot.x += G.camShift[0]; pivot.y += G.camShift[1]; pivot.z += G.camShift[2];
  if (G.camShift[0] || G.camShift[2]) G.lisaView.shift(G.camShift[0], G.camShift[1], G.camShift[2]);
  G.camShift[0] = G.camShift[1] = G.camShift[2] = 0;
  const want = G.sky ? 7 : 5.2, ty = L.y + 1.45;
  if (G.camFresh) { pivot.set(L.x, ty, L.z); lead[0] = lead[1] = 0; G.cdist = want; G.camFresh = false; }
  else {
    // Quick to follow across the floor, slower up and down, so a jump does not jerk the view.
    // It also leads her a little, so there is more to see of where she is going.
    const kx = Math.min(1, dt * 14), kl = Math.min(1, dt * 3);
    const ok = !solidAt(L.x + L.vx * 0.12, ty, L.z + L.vz * 0.12) && L.dashT <= 0 ? 0.12 : 0;
    lead[0] += (L.vx * ok - lead[0]) * kl; lead[1] += (L.vz * ok - lead[1]) * kl;
    pivot.x += (L.x + lead[0] - pivot.x) * kx; pivot.z += (L.z + lead[1] - pivot.z) * kx; pivot.y += (ty - pivot.y) * Math.min(1, dt * 9);
  }

  // b points from the pivot back to the camera; r is to the camera's right.
  const cp = Math.cos(G.cpitch), bx = -Math.sin(G.cyaw) * cp, by = Math.sin(G.cpitch), bz = -Math.cos(G.cyaw) * cp;
  const rx = -Math.cos(G.cyaw) * 0.28, rz = Math.sin(G.cyaw) * 0.28;
  let free = want;
  for (let d = 0.3; d <= want; d += 0.2) {
    const x = pivot.x + bx * d, y = pivot.y + by * d, z = pivot.z + bz * d;
    // Probes to either side and above, so the view does not clip a wall or a ceiling it is sliding along.
    if (solidAt(x, y, z) || solidAt(x + rx, y, z + rz) || solidAt(x - rx, y, z - rz) || solidAt(x, y + 0.3, z)) { free = Math.max(0.15, d - 0.5); break; }
  }
  G.cdist = free < G.cdist ? free : G.cdist + (free - G.cdist) * Math.min(1, dt * 3.5);
  // Right up behind her head she is not drawn, so the view is her own.
  G.camClose = G.cdist < 0.9;
  G.shake = Math.max(0, G.shake - dt);
  const sh = G.shake * 0.3;
  cam.position.set(pivot.x + bx * G.cdist + (Math.random() - 0.5) * sh, pivot.y + by * G.cdist + (Math.random() - 0.5) * sh, pivot.z + bz * G.cdist + (Math.random() - 0.5) * sh);
  cam.lookAt(pivot.x - bx, pivot.y - by + 0.2, pivot.z - bz);
  cam.updateMatrixWorld();
}

// Called once per displayed frame: moves the models, the camera and the lights.
export function frame(dt) {
  const L = G.lisa, t = (G.time += dt), cam = G.cam;
  shared.uTime.value = t;

  // Lightning, on every floor that can see the sky.
  G.bolt -= dt;
  if (G.bolt <= 0) { G.bolt = 7 + Math.random() * 14; G.flash = Math.max(G.flash, 1); sfx("thunder"); }
  G.flash = Math.max(0, G.flash - dt * 2.2);
  shared.uFlash.value = G.flash * (0.6 + 0.4 * Math.sin(t * 50));

  moveCamera(dt);

  for (let i = 0; i < NL - 1; i++) pickD[i] = 1e9;
  for (const l of G.built.lights) {
    const d = Math.abs(l.x - L.x) + Math.abs(l.y - L.y) * 0.5 + Math.abs(l.z - L.z) * 0.5;
    if (d > 26) continue;
    const f = l.flick ? 0.82 + 0.18 * Math.sin(t * 17 + l.x * 3) * Math.sin(t * 7.3 + l.x) : 1;
    offer(d, l.x, l.y, l.z, l.r * f, l.g * f, l.b * f, l.rad);
  }

  const ents = G.ents, views = G.views;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    let v = views.get(e);
    if (e.dead) { if (v) v.obj.visible = false; continue; }
    const dx = Math.max(Math.abs(e.x - L.x), Math.abs(e.z - L.z));
    if (dx > 40) { if (v) v.obj.visible = false; continue; }
    if (!v) {
      const make = VIEWS[e.type];
      if (!make) continue;
      v = make(e, G); views.set(e, v); G.scene.add(v.obj);
      // Glow cards are flat; note which ones must be kept turned toward the camera.
      v.bb = []; v.obj.traverse((c) => { if (c.userData.bb) v.bb.push(c); });
    }
    v.obj.visible = true;
    v.update(e, t, dt, G);
    for (const c of v.bb) c.quaternion.copy(c.parent.getWorldQuaternion(tmpQ).invert()).multiply(cam.quaternion);
    const dl = DYN[e.type];
    if (dl && v.obj.visible) offer(dx * 0.6, e.x, e.y + 1, e.z, dl[0], dl[1], dl[2], dl[3]);
  }

  const P = shared.uLPos.value, C = shared.uLCol.value, R = shared.uLRad.value;
  const lk = L.cloakT > 0 ? 0.25 : 1;
  // A small light that travels with her, a little behind and above, so she is never lost.
  P[0].set(L.x - Math.sin(G.cyaw) * 1.5, L.y + 2, L.z - Math.cos(G.cyaw) * 1.5); C[0].set(0.7 * lk, 0.64 * lk, 0.76 * lk); R[0] = 7;
  for (let i = 0; i < NL - 1; i++) {
    const p = pick[i];
    if (pickD[i] > 1e8) { C[i + 1].set(0, 0, 0); R[i + 1] = 1; continue; }
    P[i + 1].set(p[0], p[1], p[2]); C[i + 1].set(p[3], p[4], p[5]); R[i + 1] = p[6];
  }

  G.lisaView.update(L, G.has, dt, t, G.sky ? 2.2 + Math.sin(t * 1.3) * 1.2 : 0, cam.quaternion, G.camClose);
  if (L.cloakT > 0 && Math.random() < 0.5) G.fx.spawn(L.x + (Math.random() - 0.5) * 0.6, L.y + Math.random() * 1.7, L.z + (Math.random() - 0.5) * 0.6, 0, 1, 0, 0.4, 0.12, 0.3, 0.2, 0.7);
  G.fx.update(dt, cam);
  const f = 0.85 + Math.sin(t * 23) * 0.1 + Math.sin(t * 7.1) * 0.05;
  decoMats().flameMat.uniforms.uTint.value.setScalar(f);
  if (G.built.blink) G.built.blink.visible = (t % 2) < 1;
}
