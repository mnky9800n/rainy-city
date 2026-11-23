// The game itself: Lisa, everything that wants her dead, and the three
// seconds she can take back.
//
// The simulation runs at a fixed 60 steps a second. Every entity is a flat
// object of numbers, strings and booleans, with its model kept elsewhere.
// That is what makes turning back time cheap: a snapshot is a shallow copy of
// each nearby entity, and a rewind copies them back.

import { THREE, RW, RH, shared, Particles } from "./gfx.js";
import { LEVELS, TEXT, DECO, buildLevel, decoMats, WALL, BOOK, ONEWAY, SPIKE } from "./world.js";
import { makeLisa, ATK_TIME } from "./lisa.js";
import { VIEWS, freeView } from "./actors.js";
import { sfx } from "./audio.js";

export const DT = 1 / 60, MAXHP = 8, MAXMANA = 8;
const GRAV = 60, RUN = 7.6, JUMP = 17, JUMP2 = 15, MAXFALL = 28, DASH = 21, EPS = 1e-4;
const SNAPS = 90; // one every other step, so three seconds
export const CLOAK_CD = 6, REW_CD = 9;
// Camera distance, and from it how close the camera's centre may come to the level's edge.
// The roof is seen from further back so the whole fight fits.
let CAMZ = 7, VIEW_X = 5.6, VIEW_Y = 4.4;
const setCam = (z) => { CAMZ = z; VIEW_X = z * 0.8; VIEW_Y = z * 0.435 + 1.35; };
const SAVE_KEY = "hex-libris-save-1";

export const G = {
  li: 0, L: null, W: 0, H: 0, grid: null, dyn: new Map(), ents: [], views: new Map(), lisa: null,
  tick: 0, time: 0, nid: 0, flags: new Set(), has: { book: false, charm: false, cloak: false }, treasure: 0,
  cp: 0, cpx: 0, cpy: 0, snaps: [], rew: 0, shake: 0, flash: 0, bolt: 6, prompt: null, promptE: null, hint: "",
  boss: null, god: false, cx: 0, cy: 0, sky: false, built: null, scene: null, cam: null, fx: null, lisaView: null,
  ui: { dialog() {}, puzzle() {}, toast() {}, ending() {}, level() {} },
};

// ---------------------------------------------------------------- setup

export function initGame() {
  G.scene = new THREE.Scene();
  G.cam = new THREE.PerspectiveCamera(47, RW / RH, 1, 90);
  G.fx = new Particles();
  G.scene.add(G.fx.mesh);
  G.lisaView = makeLisa(G.scene);
}

export function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ li: G.li, flags: [...G.flags], has: G.has, treasure: G.treasure })); } catch (e) { /* private mode */ }
}
export function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
}
export function newGame() {
  G.flags.clear(); G.has.book = G.has.charm = G.has.cloak = false; G.treasure = 0;
  loadLevel(0);
}
export function continueGame(s) {
  G.flags = new Set(s.flags); Object.assign(G.has, s.has); G.treasure = s.treasure || 0;
  loadLevel(Math.min(s.li || 0, LEVELS.length - 1));
}

export function loadLevel(i) {
  if (G.built) {
    G.scene.remove(G.built.group);
    G.built.group.traverse((c) => c.geometry && c.geometry.dispose());
  }
  G.li = i; G.L = LEVELS[i]();
  const m = G.L.map;
  G.W = m.w; G.H = m.h; G.grid = m.g; G.sky = !!m.sky;
  G.built = buildLevel(G.L);
  G.scene.add(G.built.group);
  const th = G.built.theme;
  setCam(G.L.map.sky ? 10.5 : 7);
  shared.uAmb.value.setRGB(th.amb[0], th.amb[1], th.amb[2]);
  shared.uFogCol.value.setRGB(th.fog[0], th.fog[1], th.fog[2]);
  shared.uFog.value.set(th.fogD[0], th.fogD[1]);
  G.scene.background = shared.uFogCol.value;
  const st = m.objs.find((o) => o.t === "start");
  G.cp = 0; G.cpx = st.x + 0.5; G.cpy = st.y;
  resetEnts();
  save();
  G.ui.level(G.L.name, i);
}

const DEF = {
  cultist: { w: 0.7, h: 1.7, hp: 3, dmg: 1, enemy: 1 }, acolyte: { w: 0.7, h: 1.8, hp: 2, dmg: 1, enemy: 1 },
  imp: { w: 0.6, h: 0.7, hp: 2, dmg: 1, enemy: 1 }, thing: { w: 1.2, h: 1.0, hp: 4, dmg: 1, enemy: 1, heavy: 1 },
  brute: { w: 1.5, h: 2.5, hp: 14, dmg: 2, enemy: 1, heavy: 1 }, boss: { w: 1.6, h: 3, hp: 70, dmg: 1, enemy: 1, heavy: 1 },
  drink: { w: 0.7, h: 0.9 }, treasure: { w: 0.7, h: 0.9 }, item: { w: 1, h: 2 }, note: { w: 1, h: 1.4 },
  puzzle: { w: 1.2, h: 1.6 }, check: { w: 0.9, h: 1.6 }, exit: { w: 1.6, h: 2.8 }, sw: { w: 0.9, h: 1 },
  door: {}, flame: { w: 1 }, hint: { w: 7, h: 5 },
  missile: { w: 0.8, h: 0.3 }, bolt: { w: 0.4, h: 0.4 }, shock: { w: 0.8, h: 0.8 }, pillar: { w: 1.3, h: 10 },
};

function spawn(o) {
  const d = DEF[o.t];
  const e = {
    id: ++G.nid, type: o.t, x: o.x + 0.5, y: o.y, w: d.w || 1, h: d.h || 1, vx: 0, vy: 0, face: -1,
    hp: d.hp || 0, dmg: d.dmg || 0, enemy: !!d.enemy, heavy: !!d.heavy, s: 0, t: 0, c: 0, n: 0, hurt: 0,
    dead: false, deadTick: 0, born: G.tick, onGround: false, hitWall: 0, hitCeil: false, drop: 0,
    hx: o.x + 0.5, hy: o.y, tx: o.x + 0.5, ty: o.y, swing: -1,
    lock: o.lock || "", flag: o.flag || "", pid: o.id || "", text: o.text || "", need: o.need || "",
    to: o.to === undefined ? -1 : o.to, tid: "",
  };
  if (o.t === "door") {
    e.x = o.x; e.w = o.w; e.h = o.h;
    for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) G.dyn.set(o.x + i + (o.y + j) * G.W, e);
  } else if (o.t === "flame") { e.h = o.h; e.c = -1; }
  G.ents.push(e);
  return e;
}

function proj(type, x, y, vx, vy, life) {
  const e = spawn({ t: type, x: x - 0.5, y });
  e.vx = vx; e.vy = vy; e.t = life;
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
  const L = G.lisa = {
    id: ++G.nid, type: "lisa", x: G.cpx, y: G.cpy, w: 0.6, h: 1.7, vx: 0, vy: 0, face: 1, hp: MAXHP, mana: MAXMANA,
    onGround: false, hitWall: 0, hitCeil: false, drop: 0, dead: false, deadT: 0, born: 0, deadTick: 0,
    inv: 0, dodge: 0, stun: 0, lockT: 0, atkT: 0, castT: 0, castCd: 0, dashT: 0, dashCd: 0, cloakT: 0, cloakCd: 0, rewCd: 0,
    jbuf: 0, coy: 0, air: 1, cut: false, wall: 0, wallCoy: 0, wallDir: 0, swing: 0, combo: 0, comboT: 0,
  };
  G.ents.push(L);
  G.L.map.objs.forEach((o, i) => {
    if (DECO[o.t] || o.t === "start") return;
    const tid = "t" + G.li + "_" + i;
    if (o.t === "treasure" && G.flags.has(tid)) return;
    if (o.t === "item" && G.has[o.id]) return;
    const e = spawn(o);
    e.tid = tid;
    if (o.t === "boss") { G.boss = e; e.tx = e.x; e.ty = e.y; e.t = 2.5; }
    if (o.t === "check" && Math.abs(e.x - G.cpx) < 0.1) G.cp = e.id;
  });
  G.cx = Math.max(VIEW_X, Math.min(G.W - VIEW_X, L.x)); G.cy = Math.max(L.y + 1.6, VIEW_Y);
  G.lisaView.reset();
}

// ---------------------------------------------------------------- tiles

const tile = (x, y) => (x < 0 || x >= G.W || y < 0 || y >= G.H ? 0 : G.grid[x + y * G.W]);
function solidT(x, y) {
  if (x < 0 || x >= G.W || y < 0) return true;
  if (y >= G.H) return !G.sky;
  const c = G.grid[x + y * G.W];
  if (c === WALL || c === BOOK) return true;
  const d = G.dyn.get(x + y * G.W);
  return d !== undefined && !G.flags.has(d.flag);
}

// Moves a body by its velocity and stops it against the tiles. x is the
// centre, y is the feet.
function moveBody(e) {
  const hw = e.w / 2;
  let nx = e.x + e.vx * DT;
  e.hitWall = 0;
  if (e.vx !== 0) {
    const dir = e.vx > 0 ? 1 : -1, tx = Math.floor(nx + dir * hw);
    const y0 = Math.floor(e.y + EPS), y1 = Math.floor(e.y + e.h - EPS);
    for (let ty = y0; ty <= y1; ty++) {
      if (solidT(tx, ty)) { nx = dir > 0 ? tx - hw - EPS : tx + 1 + hw + EPS; e.vx = 0; e.hitWall = dir; break; }
    }
  }
  e.x = nx;
  let ny = e.y + e.vy * DT;
  e.onGround = false; e.hitCeil = false;
  const x0 = Math.floor(e.x - hw + EPS), x1 = Math.floor(e.x + hw - EPS);
  if (e.vy <= 0) {
    const ty = Math.floor(ny);
    for (let tx = x0; tx <= x1; tx++) {
      // A shelf only catches feet that were above it, and not while dropping through.
      if (solidT(tx, ty) || (tile(tx, ty) === ONEWAY && e.drop <= 0 && e.y >= ty + 1 - 0.001)) { ny = ty + 1; e.vy = 0; e.onGround = true; break; }
    }
  } else {
    const ty = Math.floor(ny + e.h);
    for (let tx = x0; tx <= x1; tx++) if (solidT(tx, ty)) { ny = ty - e.h - EPS; e.vy = 0; e.hitCeil = true; break; }
  }
  e.y = ny;
}

const floorAhead = (e) => { const tx = Math.floor(e.x + e.face * (e.w / 2 + 0.35)), ty = Math.floor(e.y - 0.5); return solidT(tx, ty) || tile(tx, ty) === ONEWAY; };
const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y < b.y + b.h && b.y < a.y + a.h;
const near = (e, L, r = 1.3) => Math.abs(L.x - e.x) < r && L.y < e.y + e.h + 0.5 && L.y + L.h > e.y;
const locked = (e) => e.lock !== "" && !G.flags.has(e.lock);
const approach = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const kill = (e) => { e.dead = true; e.deadTick = G.tick; };

// ---------------------------------------------------------------- Lisa

export function hurtLisa(dmg, fromX) {
  const L = G.lisa;
  if (L.dead || L.inv > 0 || L.dodge > 0 || L.cloakT > 0 || G.god) return false;
  L.hp -= dmg; L.inv = 1.1; L.stun = 0.26; L.dashT = 0;
  L.vx = (L.x < fromX ? -1 : 1) * 7; L.vy = 8.5;
  G.shake = Math.max(G.shake, 0.35);
  G.fx.burst(L.x, L.y + 1, 10, 6, 0.4, 0.14, 0.8, 0.4, 1);
  sfx("hurt");
  if (L.hp <= 0) { L.hp = 0; L.dead = true; L.deadT = 0; sfx("die"); }
  return true;
}

function hitEnemy(e, dmg, dir) {
  if (e.type === "boss" && e.s === 8) return;
  e.hp -= dmg; e.hurt = 0.18;
  G.fx.burst(e.x, e.y + e.h * 0.6, 7, 7, 0.3, 0.13, 1, 0.9, 0.4);
  sfx("hit");
  if (!e.heavy) { e.vx = dir * 6; e.s = 9; e.t = 0.32; }
  if (e.hp > 0) return;
  G.fx.burst(e.x, e.y + e.h * 0.5, 22, 9, 0.7, 0.2, 1, 0.12, 0.06, 12);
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

function swingHits(L) {
  const x0 = L.face > 0 ? L.x - 0.1 : L.x - 1.6, x1 = x0 + 1.7, y0 = L.y - 0.2, y1 = L.y + 2.2;
  const ents = G.ents;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    if (e.dead || !(e.enemy || e.type === "bolt")) continue;
    if (e.x + e.w / 2 < x0 || e.x - e.w / 2 > x1 || e.y > y1 || e.y + e.h < y0) continue;
    if (e.type === "bolt") { kill(e); G.fx.burst(e.x, e.y, 6, 5, 0.3, 0.12, 1, 0.5, 0.2); sfx("hit"); continue; }
    if (e.swing === L.swing) continue;
    e.swing = L.swing;
    hitEnemy(e, L.combo === 2 ? 2 : 1, L.face);
  }
}

function tickLisa(L, I) {
  const dt = DT;
  if (L.inv > 0) L.inv -= dt; if (L.dodge > 0) L.dodge -= dt; if (L.stun > 0) L.stun -= dt; if (L.lockT > 0) L.lockT -= dt;
  if (L.atkT > 0) L.atkT -= dt; if (L.castT > 0) L.castT -= dt; if (L.castCd > 0) L.castCd -= dt; if (L.dashCd > 0) L.dashCd -= dt;
  if (L.cloakT > 0) L.cloakT -= dt; if (L.cloakCd > 0) L.cloakCd -= dt; if (L.rewCd > 0) L.rewCd -= dt;
  if (L.jbuf > 0) L.jbuf -= dt; if (L.coy > 0) L.coy -= dt; if (L.wallCoy > 0) L.wallCoy -= dt;
  if (L.drop > 0) L.drop -= dt; if (L.comboT > 0) L.comboT -= dt;
  if (L.dead) { L.deadT += dt; L.vx *= 0.9; L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt); moveBody(L); return; }

  const ax = (I.right ? 1 : 0) - (I.left ? 1 : 0), free = L.stun <= 0 && L.lockT <= 0;
  if (L.dashT > 0) { L.dashT -= dt; L.vx = L.face * DASH; L.vy = 0; }
  else {
    if (free) { L.vx = approach(L.vx, ax * RUN, (L.onGround ? 95 : 60) * dt); if (ax && L.atkT <= 0) L.face = ax; }
    L.vy = Math.max(-MAXFALL, L.vy - GRAV * dt);
  }

  L.wall = 0;
  if (!L.onGround && L.dashT <= 0 && ax && free) {
    const tx = Math.floor(L.x + ax * (L.w / 2 + 0.08));
    if (solidT(tx, Math.floor(L.y + 0.4)) && solidT(tx, Math.floor(L.y + 1.3))) {
      L.wallCoy = 0.12; L.wallDir = ax;
      if (L.vy < 0) { L.wall = ax; if (L.vy < -3.5) L.vy = -3.5; }
    }
  }

  if (I.jumpP) L.jbuf = 0.13;
  if (L.onGround) { L.coy = 0.1; L.air = 1; }
  if (L.jbuf > 0 && L.stun <= 0) {
    if (I.down && L.onGround && tile(Math.floor(L.x), Math.floor(L.y - 0.5)) === ONEWAY) { L.drop = 0.22; L.jbuf = 0; L.coy = 0; }
    else if (L.coy > 0) { L.vy = JUMP; L.coy = 0; L.jbuf = 0; L.cut = false; L.dashT = 0; sfx("jump"); }
    else if (L.wallCoy > 0) {
      L.vy = JUMP * 0.95; L.vx = -L.wallDir * 9.5; L.face = -L.wallDir; L.lockT = 0.16; L.wallCoy = 0; L.jbuf = 0; L.cut = false; L.air = 1;
      G.fx.burst(L.x + L.wallDir * 0.3, L.y + 0.5, 4, 3, 0.3, 0.1, 0.6, 0.6, 0.9); sfx("jump");
    } else if (L.air > 0) {
      L.air = 0; L.vy = JUMP2; L.jbuf = 0; L.cut = false; L.dashT = 0;
      G.fx.burst(L.x, L.y, 6, 3, 0.35, 0.12, 0.6, 0.5, 1); sfx("jump2");
    }
  }
  if (!I.jump && L.vy > 5 && !L.cut) { L.vy *= 0.5; L.cut = true; }

  if (I.dashP && L.dashCd <= 0 && L.stun <= 0) { L.dashT = 0.17; L.dashCd = 0.55; L.dodge = 0.2; if (ax) L.face = ax; sfx("dash"); }
  if (I.atkP && L.atkT <= 0 && L.stun <= 0) {
    L.atkT = ATK_TIME; L.swing++; L.combo = L.comboT > 0 ? (L.combo + 1) % 3 : 0; L.comboT = 0.6; sfx("swing");
  }
  if (L.atkT > 0.07 && L.atkT < 0.24) swingHits(L);
  if (I.castP && G.has.book && L.castCd <= 0 && L.stun <= 0) {
    if (L.mana >= 2) {
      L.mana -= 2; L.castCd = 0.34; L.castT = 0.22;
      proj("missile", L.x + L.face * 0.7, L.y + 0.9, L.face * 26, 0, 0.55).face = L.face;
      sfx("missile");
    } else { L.castCd = 0.3; sfx("fizz"); }
  }
  if (I.cloakP && G.has.cloak && L.cloakCd <= 0) { L.cloakT = 1.7; L.cloakCd = CLOAK_CD; sfx("cloak"); }
  if (G.has.book && L.mana < MAXMANA) L.mana = Math.min(MAXMANA, L.mana + 1.1 * dt);

  const fall = L.vy;
  moveBody(L);
  if (L.onGround && fall < -14) { G.fx.burst(L.x, L.y, 5, 3, 0.3, 0.1, 0.5, 0.5, 0.6); sfx("land"); }
  if (tile(Math.floor(L.x), Math.floor(L.y + 0.25)) === SPIKE && hurtLisa(1, L.x - L.face)) L.vy = 13;
}

// ---------------------------------------------------------------- everyone else

const FLIES = { missile: 1, bolt: 1, shock: 1, pillar: 1 };
const sees = (L) => !L.dead && L.cloakT <= 0;
const PATS = [["fan", "pil", "dive", "fan", "sum"], ["fan", "pil", "dive", "sum", "pil", "fan"], ["hell", "fan", "dive", "pil", "sum", "fan"]];

function bossRest(e, ph) {
  e.s = 0; e.t = [1.5, 1.15, 0.85][ph - 1];
  e.tx = 10 + Math.random() * (G.W - 20); e.ty = 8.2 + Math.random() * 2;
}

const U = {
  cultist(e, L) {
    const dx = L.x - e.x, see = sees(L) && Math.abs(dx) < 7 && Math.abs(L.y - e.y) < 2.2;
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      if (e.hitWall || (e.onGround && !floorAhead(e))) e.face = -e.face;
      e.vx = e.face * 1.8;
      if (see && e.t <= 0 && (Math.abs(dx) < 3 || (dx > 0) === (e.face > 0))) { e.face = dx < 0 ? -1 : 1; e.s = 1; e.t = 0.42; e.vx = 0; sfx("warn"); }
    } else if (e.s === 1) { e.vx = 0; if (e.t <= 0) { e.s = 2; e.t = 0.32; } }
    else if (e.s === 2) { e.vx = e.onGround && !floorAhead(e) ? 0 : e.face * 10; if (e.t <= 0) { e.s = 3; e.t = 0.75; } }
    else { e.vx *= 0.82; if (e.t <= 0) { e.s = 0; e.t = 0.3; } }
    moveBody(e);
  },

  acolyte(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 1.3), see = sees(L) && Math.abs(dx) < 13 && Math.abs(dy) < 8;
    if (e.s === 9) { e.vx *= 0.88; if (e.t <= 0) { e.s = 0; e.t = 0.8; } }
    else if (e.s === 0) {
      e.face = dx < 0 ? -1 : 1;
      e.vx = see && Math.abs(dx) < 3 ? -e.face * 2.2 : 0;
      if (see && e.t <= 0) { e.s = 1; e.t = 0.6; }
    } else {
      e.vx = 0;
      if (e.t <= 0) {
        const d = Math.hypot(dx, dy) || 1;
        proj("bolt", e.x + e.face * 0.4, e.y + 1.3, dx / d * 8, dy / d * 8, 3.2);
        e.s = 0; e.t = 2.1; sfx("bolt");
      }
    }
    e.vy = 0; moveBody(e);
  },

  imp(e, L) {
    const dx = L.x - e.x, dy = L.y + 0.9 - (e.y + 0.3), d = Math.hypot(dx, dy) || 1;
    if (e.s === 9) { e.x += e.vx * DT; e.vx *= 0.9; if (e.t <= 0) { e.s = 3; e.t = 1.2; } }
    else if (e.s === 0) {
      const ph = G.tick * DT;
      e.x += (e.hx + Math.sin(ph * 1.3 + e.id) * 2 - e.x) * 3 * DT;
      e.y += (e.hy + Math.cos(ph * 2.1 + e.id) * 0.6 - e.y) * 3 * DT;
      e.face = dx < 0 ? -1 : 1;
      if (d < 8.5 && e.t <= 0 && sees(L)) { e.s = 1; e.t = 0.45; sfx("warn"); }
    } else if (e.s === 1) { if (e.t <= 0) { e.s = 2; e.t = 0.75; e.vx = dx / d * 11.5; e.vy = dy / d * 11.5; } }
    else if (e.s === 2) { e.x += e.vx * DT; e.y += e.vy * DT; if (e.t <= 0) { e.s = 3; e.t = 1.4; } }
    else { e.x += (e.hx - e.x) * 2.5 * DT; e.y += (e.hy - e.y) * 2.5 * DT; if (e.t <= 0) { e.s = 0; e.t = 0.6; } }
  },

  thing(e, L) {
    const dx = L.x - e.x;
    if (e.s === 0) {
      if (Math.abs(dx) < 3.5 && Math.abs(L.y - e.y) < 2 && e.t <= 0 && sees(L)) { e.s = 1; e.t = 0.5; e.face = dx < 0 ? -1 : 1; sfx("warn"); }
    } else if (e.s === 1) { if (e.t <= 0) { e.s = 2; e.t = 0.2; sfx("lash"); } }
    else {
      const x0 = e.face > 0 ? e.x : e.x - 3.5;
      if (L.x + L.w / 2 > x0 && L.x - L.w / 2 < x0 + 3.5 && L.y < e.y + 1.4 && L.y + L.h > e.y + 0.2) hurtLisa(1, e.x);
      if (e.t <= 0) { e.s = 0; e.t = 1.3; }
    }
  },

  brute(e, L) {
    const dx = L.x - e.x, adx = Math.abs(dx), act = adx < 18 && !L.dead;
    e.vy -= GRAV * DT;
    if (e.s === 0) {
      e.face = dx < 0 ? -1 : 1;
      e.vx = act && adx > 1.2 ? e.face * 2.3 : 0;
      if (act && e.t <= 0) { e.vx = 0; if (adx > 4.5) { e.s = 1; e.t = 0.5; } else { e.s = 4; e.t = 0.45; } sfx("warn"); }
    } else if (e.s === 1) {
      e.vx = 0;
      if (e.t <= 0) { e.s = 2; e.t = 0.1; e.vy = 17; e.vx = Math.max(-13, Math.min(13, dx / 0.57)); }
    } else if (e.s === 2) {
      if (e.onGround && e.t <= 0) {
        e.vx = 0; e.s = 3; e.t = 0.8; G.shake = 0.5; sfx("slam");
        proj("shock", e.x - 1, e.y, -9, 0, 1.3); proj("shock", e.x + 1, e.y, 9, 0, 1.3);
      }
    } else if (e.s === 3) { e.vx = 0; if (e.t <= 0) { e.s = 0; e.t = 1.6; } }
    else if (e.s === 4) { if (e.t <= 0) { e.s = 5; e.t = 0.18; sfx("lash"); } }
    else {
      const x0 = e.face > 0 ? e.x : e.x - 2.7;
      if (L.x + L.w / 2 > x0 && L.x - L.w / 2 < x0 + 2.7 && L.y < e.y + 2.6) hurtLisa(2, e.x);
      if (e.t <= 0) { e.s = 3; e.t = 0.6; }
    }
    moveBody(e);
  },

  boss(e, L) {
    const ph = e.hp > 46 ? 1 : e.hp > 22 ? 2 : 3;
    if (e.s !== 4) { const k = Math.min(1, 2.4 * DT); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; }
    if (e.s !== 3 && e.s !== 4) e.face = L.x < e.x ? -1 : 1;
    switch (e.s) {
      case 0: {
        if (e.t > 0) break;
        const pat = PATS[ph - 1], a = pat[e.c % pat.length]; e.c++;
        if (a === "fan") { e.s = 1; e.t = 0.55; e.n = ph >= 2 ? 3 : 2; }
        else if (a === "pil") { e.s = 2; e.t = 0.6; }
        else if (a === "dive") { e.s = 3; e.t = 1.0; e.tx = L.x < G.W / 2 ? G.W - 5 : 5; e.ty = 3.3; e.face = e.tx > G.W / 2 ? -1 : 1; }
        else if (a === "sum") { e.s = 5; e.t = 0.8; }
        else { e.s = 6; e.t = 1.8; G.ui.toast("The sky is catching fire. Shroud yourself."); }
        sfx("warn");
        break;
      }
      case 1:
        if (e.t > 0) break;
        {
          const n = ph >= 2 ? 7 : 5, base = Math.atan2(L.y + 0.9 - (e.y + 1.8), L.x - e.x);
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.2; proj("bolt", e.x, e.y + 1.8, Math.cos(a) * 9, Math.sin(a) * 9, 3.5); }
          sfx("bolt");
          if (--e.n > 0) e.t = 0.5; else bossRest(e, ph);
        }
        break;
      case 2:
        if (e.t > 0) break;
        for (const off of ph >= 2 ? [-9, -5.5, -2, 2, 5.5, 9] : [-6, -2, 2, 6]) {
          const p = proj("pillar", Math.max(3.5, Math.min(G.W - 3.5, L.x + off + Math.random() - 0.5)), 3, 0, 0, 0.9); p.s = 0;
        }
        bossRest(e, ph);
        break;
      case 3: if (e.t <= 0) { e.s = 4; e.vx = e.face * 25; sfx("dash"); } break;
      case 4:
        e.x += e.vx * DT;
        if ((e.vx < 0 && e.x < 5) || (e.vx > 0 && e.x > G.W - 5)) bossRest(e, ph);
        break;
      case 5:
        if (e.t > 0) break;
        {
          let imps = 0; for (const o of G.ents) if (o.type === "imp" && !o.dead) imps++;
          for (let i = 0; i < 2 && imps + i < 3; i++) { const m = spawn({ t: "imp", x: e.x + (i ? 3 : -3), y: 7.5 }); m.y = e.y + 1; m.x = e.x; }
          bossRest(e, ph);
        }
        break;
      case 6: if (e.t <= 0) { e.s = 7; e.t = 0.9; e.n = 0; G.flash = 0.7; G.shake = 0.6; sfx("slam"); } break;
      case 7:
        if (!e.n && sees(L) && hurtLisa(3, e.x)) e.n = 1;
        if (e.t <= 0) bossRest(e, ph);
        break;
      case 8:
        if (G.tick % 6 === 0) G.fx.burst(e.x + (Math.random() - 0.5) * 2, e.y + Math.random() * 3, 10, 8, 0.6, 0.22, 1, 0.5, 0.1);
        if (e.t <= 0) { kill(e); G.flags.add("won"); save(); G.ui.ending(); }
        break;
    }
  },

  missile(e) {
    e.x += e.vx * DT;
    if (G.tick % 2 === 0) G.fx.spawn(e.x, e.y + 0.15, 0.3, -e.vx * 0.1, (Math.random() - 0.5) * 3, 0.3, 0.1, 0.6, 1, 0.2);
    let hit = e.t <= 0 || solidT(Math.floor(e.x), Math.floor(e.y + 0.15));
    const ents = G.ents;
    for (let i = 1; i < ents.length && !hit; i++) {
      const o = ents[i];
      if (o.dead || !(o.enemy || o.type === "sw") || !overlap(e, o)) continue;
      if (o.enemy) hitEnemy(o, 2, e.face);
      else if (!G.flags.has(o.flag)) { G.flags.add(o.flag); save(); sfx("unlock"); G.ui.toast("A seal breaks somewhere close."); }
      hit = true;
    }
    if (hit) { kill(e); G.fx.burst(e.x, e.y + 0.15, 8, 6, 0.35, 0.14, 0.7, 1, 0.3); }
  },
  bolt(e, L) {
    e.x += e.vx * DT; e.y += e.vy * DT;
    if (e.t <= 0 || solidT(Math.floor(e.x), Math.floor(e.y + 0.2)) || (overlap(e, L) && hurtLisa(1, e.x))) { kill(e); G.fx.burst(e.x, e.y + 0.2, 5, 4, 0.3, 0.12, 1, 0.3, 0.1); }
  },
  shock(e, L) {
    e.x += e.vx * DT;
    if (overlap(e, L)) hurtLisa(1, e.x);
    if (e.t <= 0 || solidT(Math.floor(e.x), Math.floor(e.y + 0.3)) || !solidT(Math.floor(e.x), Math.floor(e.y - 0.5))) kill(e);
  },
  pillar(e, L) {
    if (e.s === 0) { if (e.t <= 0) { e.s = 1; e.t = 0.55; sfx("fire"); } }
    else { if (overlap(e, L)) hurtLisa(2, e.x); if (e.t <= 0) kill(e); }
  },
  flame(e, L) {
    const inside = Math.abs(L.x - e.x) < 0.5 + L.w / 2 && L.y < e.y + e.h && L.y + L.h > e.y;
    if (!inside) { e.c = L.x < e.x ? -1 : 1; return; }
    if (L.cloakT > 0 || L.dead) return;
    // Fire is a wall without the cloak: she is thrown back the way she came.
    L.x = e.x + e.c * (0.56 + L.w / 2); L.vx = e.c * 8; L.dashT = 0;
    hurtLisa(2, e.x);
  },

  drink(e, L) {
    if (locked(e) || !overlap(e, L) || (L.hp >= MAXHP && L.mana >= MAXMANA)) return;
    L.hp = Math.min(MAXHP, L.hp + 4); L.mana = MAXMANA; kill(e);
    G.fx.burst(e.x, e.y + 0.5, 12, 5, 0.5, 0.14, 0.8, 1, 1); sfx("drink"); G.ui.toast("A white Monster. Cold, somehow.");
  },
  treasure(e, L) {
    if (locked(e) || !overlap(e, L)) return;
    G.treasure++; G.flags.add(e.tid); kill(e);
    G.fx.burst(e.x, e.y + 0.5, 12, 5, 0.5, 0.14, 1, 0.85, 0.3); sfx("coin");
  },
  item(e, L) {
    if (locked(e) || !overlap(e, L) || L.dead) return;
    G.has[e.pid] = true; G.flags.add("has_" + e.pid); kill(e); G.snaps.length = 0;
    L.hp = MAXHP; L.mana = MAXMANA;
    G.fx.burst(e.x, e.y + 1.3, 30, 8, 0.9, 0.2, 0.7, 1, 0.3); sfx("item"); save();
    G.ui.dialog(TEXT["got_" + e.pid]);
  },
  note(e, L) { if (near(e, L)) { G.prompt = "Read"; G.promptE = e; } },
  puzzle(e, L) { if (near(e, L, 1.5) && !G.flags.has(e.pid)) { G.prompt = "Examine"; G.promptE = e; } },
  exit(e, L) { if (near(e, L, 1.1)) { G.prompt = "Go on"; G.promptE = e; } },
  check(e, L) {
    if (G.cp === e.id || !overlap(e, L)) return;
    G.cp = e.id; G.cpx = e.x; G.cpy = e.y; L.hp = Math.min(MAXHP, L.hp + 2);
    sfx("check"); G.ui.toast("Reading lamp lit. You will wake here.");
  },
  hint(e, L) { if (overlap(e, L) && (e.need === "" || G.has[e.need])) G.hint = e.text; },
};

function use(e) {
  if (e.type === "note") G.ui.dialog(TEXT[e.text]);
  else if (e.type === "puzzle") G.ui.puzzle(e.pid);
  else if (e.type === "exit") { sfx("door"); loadLevel(e.to); }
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
    G.fx.spawn(L.x, L.y + 1, 0.4, 0, 0, 0.4, 0.5, 0.5, 0.9, 0.2);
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
    if (!G.sky && !FLIES[e.type] && (Math.abs(e.x - L.x) > 26 || Math.abs(e.y - L.y) > 18)) continue;
    const u = U[e.type];
    if (!u) continue;
    e.t -= DT; if (e.hurt > 0) e.hurt -= DT;
    u(e, L);
    if (e.enemy && !e.dead && e.s !== 8 && overlap(e, L)) hurtLisa(e.dmg, e.x);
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
const DYN = { missile: [0.5, 1, 0.3, 5], bolt: [1, 0.2, 0.1, 4], pillar: [1, 0.3, 0.1, 6], flame: [1, 0.3, 0.1, 6], boss: [0.9, 0.15, 0.1, 9], item: [0.5, 0.7, 0.15, 6], shock: [1, 0.25, 0.1, 4] };

function offer(d, x, y, z, r, g, b, rad) {
  let k = NL - 2;
  if (d >= pickD[k]) return;
  while (k > 0 && pickD[k - 1] > d) { pickD[k] = pickD[k - 1]; const a = pick[k], c = pick[k - 1]; a[0] = c[0]; a[1] = c[1]; a[2] = c[2]; a[3] = c[3]; a[4] = c[4]; a[5] = c[5]; a[6] = c[6]; k--; }
  pickD[k] = d; const p = pick[k]; p[0] = x; p[1] = y; p[2] = z; p[3] = r; p[4] = g; p[5] = b; p[6] = rad;
}
for (let i = 0; i < NL - 1; i++) pick[i] = new Float32Array(7);

// Called once per displayed frame: moves the models, the camera and the lights.
export function frame(dt) {
  const L = G.lisa, t = (G.time += dt), cam = G.cam;
  shared.uTime.value = t;

  // Lightning, on every floor that can see the sky.
  G.bolt -= dt;
  if (G.bolt <= 0) { G.bolt = 7 + Math.random() * 14; G.flash = Math.max(G.flash, 1); sfx("thunder"); }
  G.flash = Math.max(0, G.flash - dt * 2.2);
  shared.uFlash.value = G.flash * (0.6 + 0.4 * Math.sin(t * 50));

  const fx = Math.max(VIEW_X, Math.min(G.W - VIEW_X, L.x + L.face * 1.4));
  const fy = Math.max(VIEW_Y, Math.min(G.sky ? 99 : G.H - 3.9, L.y + 1.4));
  G.cx += (fx - G.cx) * Math.min(1, dt * 4.5); G.cy += (fy - G.cy) * Math.min(1, dt * 5);
  G.shake = Math.max(0, G.shake - dt);
  const sh = G.shake * 0.35;
  cam.position.set(G.cx + (Math.random() - 0.5) * sh, G.cy + 0.5 + (Math.random() - 0.5) * sh, CAMZ);
  cam.lookAt(G.cx, G.cy, 0);

  for (let i = 0; i < NL - 1; i++) pickD[i] = 1e9;
  for (const l of G.built.lights) {
    const d = Math.abs(l.x - G.cx) + Math.abs(l.y - G.cy) * 0.5;
    if (d > 22) continue;
    const f = l.flick ? 0.82 + 0.18 * Math.sin(t * 17 + l.x * 3) * Math.sin(t * 7.3 + l.x) : 1;
    offer(d, l.x, l.y, l.z, l.r * f, l.g * f, l.b * f, l.rad);
  }

  const ents = G.ents, views = G.views;
  for (let i = 1; i < ents.length; i++) {
    const e = ents[i];
    let v = views.get(e);
    if (e.dead) { if (v) v.obj.visible = false; continue; }
    const dx = Math.abs(e.x - G.cx);
    if (dx > 24) continue;
    if (!v) {
      const make = VIEWS[e.type];
      if (!make) continue;
      v = make(e); views.set(e, v); G.scene.add(v.obj);
    }
    v.obj.visible = true;
    v.update(e, t, dt, G);
    const dl = DYN[e.type];
    if (dl && v.obj.visible) offer(dx * 0.6, e.x, e.y + 1, 1, dl[0], dl[1], dl[2], dl[3]);
  }

  const P = shared.uLPos.value, C = shared.uLCol.value, R = shared.uLRad.value;
  const lk = L.cloakT > 0 ? 0.25 : 1;
  P[0].set(L.x, L.y + 1.3, 2.2); C[0].set(0.75 * lk, 0.68 * lk, 0.8 * lk); R[0] = 5.5;
  for (let i = 0; i < NL - 1; i++) {
    const p = pick[i];
    if (pickD[i] > 1e8) { C[i + 1].set(0, 0, 0); R[i + 1] = 1; continue; }
    P[i + 1].set(p[0], p[1], p[2]); C[i + 1].set(p[3], p[4], p[5]); R[i + 1] = p[6];
  }

  G.lisaView.update(L, G.has, dt, t, G.sky ? 2.2 + Math.sin(t * 1.3) * 1.2 : 0);
  if (L.cloakT > 0 && Math.random() < 0.5) G.fx.spawn(L.x + (Math.random() - 0.5) * 0.6, L.y + Math.random() * 1.7, 0.4, 0, 1, 0.4, 0.12, 0.3, 0.2, 0.7);
  G.fx.update(dt);
  const f = 0.85 + Math.sin(t * 23) * 0.1 + Math.sin(t * 7.1) * 0.05;
  decoMats().flameMat.uniforms.uTint.value.setScalar(f);
  if (G.built.blink) G.built.blink.visible = (t % 2) < 1;
}
